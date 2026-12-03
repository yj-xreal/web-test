import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { createHmac, timingSafeEqual } from 'node:crypto';

const SIGNATURE_SECRET = process.env.REVALIDATE_SIGNATURE_SECRET;

/**
 * 命中这些 tag 时用 `{ expire: 0 }`：不服务旧内容，下一次请求直接阻塞重建。
 * 其余 tag 一律保持 `'max'`（stale-while-revalidate：先返回旧内容、后台刷新），行为不变。
 *
 * 仅用于要求「发布即生效」的内容。Next 官方对 webhook 这类外部调用的建议同样是 `{ expire: 0 }`。
 * 新增 tag 前先确认该内容的消费者能接受首次请求的阻塞重建耗时。
 */
const IMMEDIATE_EXPIRE_TAGS = new Set(['return-refund-policy']);

const validateSignature = async (req: NextRequest, body: unknown) => {
  if (!SIGNATURE_SECRET) {
    console.error('[Revalidate] REVALIDATE_SIGNATURE_SECRET is not configured');
    return false;
  }

  const timestamp = req.headers.get('x-timestamp');
  const nonce = req.headers.get('x-nonce');
  const signature = req.headers.get('x-signature');

  if (!timestamp || !nonce || !signature) {
    console.warn('[Revalidate] Missing signature headers');
    return false;
  }

  // Prevent replay attacks (e.g., 5 minutes tolerance)
  const now = Date.now();
  if (Math.abs(now - Number(timestamp)) > 5 * 60 * 1000) {
    console.warn('[Revalidate] Timestamp out of range');
    return false;
  }

  const payloadString = JSON.stringify(body);
  const expectedSignature = createHmac('sha256', SIGNATURE_SECRET).update(`${timestamp}.${nonce}.${payloadString}`).digest('hex');

  // Use timingSafeEqual to prevent timing attacks
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (signatureBuffer.length !== expectedBuffer.length) {
    console.warn('[Revalidate] Invalid signature length');
    return false;
  }

  return timingSafeEqual(signatureBuffer, expectedBuffer);
};

const revalidateItems = (items: string | string[] | undefined, revalidateFn: (item: string) => void, type: 'path' | 'tag'): string[] => {
  if (!items) return [];
  const list = Array.isArray(items) ? items : [items];
  const succeeded: string[] = [];

  for (const item of list) {
    try {
      revalidateFn(item);
      succeeded.push(item);
      console.log(`[Revalidate] Successfully revalidated ${type}: ${item}`);
    } catch (err) {
      console.error(`[Revalidate] Failed to revalidate ${type} "${item}":`, err);
    }
  }
  return succeeded;
};

const validateToken = (req: NextRequest) => {
  const token = req.headers.get('x-strapi-webhook-token');

  if (!process.env.STRAPI_WEBHOOK_TOKEN || token !== process.env.STRAPI_WEBHOOK_TOKEN) {
    console.warn('[Revalidate] Invalid x-strapi-webhook-token');
    return false;
  }
  return true;
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    console.debug('[Revalidate] Received webhook payload:', JSON.stringify(body));

    // 1. Validate Strapi Token
    if (!validateToken(req)) {
      return NextResponse.json({ message: 'Invalid token' }, { status: 401 });
    }

    // 2. Validate HMAC Signature (Extra Security)
    const isSignatureValid = await validateSignature(req, body);
    if (!isSignatureValid) {
      console.warn('[Revalidate] Signature verification failed');
      return NextResponse.json({ message: 'Invalid signature' }, { status: 401 });
    }

    const revalidatedPaths = revalidateItems(body.paths, revalidatePath, 'path');
    const revalidatedTags = revalidateItems(
      body.tags,
      tag => {
        const immediate = IMMEDIATE_EXPIRE_TAGS.has(tag);
        console.log(`[Revalidate] tag "${tag}" → ${immediate ? '{ expire: 0 }（阻塞重建）' : "'max'（SWR）"}`);
        return revalidateTag(tag, immediate ? { expire: 0 } : 'max');
      },
      'tag'
    );

    const result = {
      revalidatedPaths,
      revalidatedTags,
      timestamp: new Date().toISOString()
    };

    console.log('[Revalidate] Completed:', JSON.stringify(result));

    return NextResponse.json(result);
  } catch (err) {
    console.error('[Revalidate] Webhook error:', err);
    return NextResponse.json({ message: 'Internal error' }, { status: 500 });
  }
}
