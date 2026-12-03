import { createHmac, randomBytes } from 'node:crypto';

/**
 * 为发往 partner-api 的 C 端公开请求生成签名（见 partner-api §10.2）。
 *
 * 签名负载（以 `\n` 连接）：`<t>.<n>.<METHOD>.<path+query>.<rawBody>`
 * Header：`X-Partner-Signature: t=<t>,n=<n>,v1=<hex>`
 *
 * 本函数只在 Next.js 服务端（API Route）调用，密钥不暴露给浏览器。
 */

const SIGNATURE_HEADER = 'x-partner-signature';

export function buildPartnerSignature({ method, path, rawBody, secret }: { method: string; path: string; rawBody: string; secret: string }): {
  t: string;
  n: string;
  headerValue: string;
} {
  const t = Math.floor(Date.now() / 1000).toString();
  const n = randomBytes(12).toString('hex');
  const payload = [t, n, method.toUpperCase(), path, rawBody].join('\n');
  const v1 = createHmac('sha256', secret).update(payload).digest('hex');
  return {
    t,
    n,
    headerValue: `t=${t},n=${n},v1=${v1}`
  };
}

/**
 * 透传到 partner-api 的 C 端公开端点。
 * 在服务端附加签名 header，避免把 HMAC 密钥暴露给浏览器。
 */
export async function proxyToPartnerApi(request: Request, targetPath: string): Promise<Response> {
  const baseUrl = process.env.PARTNER_API_BASE_URL;
  const secret = process.env.PARTNER_API_HMAC_SECRET;

  if (!baseUrl || !secret) {
    return Response.json({ error: 'Partner API not configured' }, { status: 500 });
  }

  const method = request.method;
  const rawBody = method === 'GET' || method === 'HEAD' ? '' : await request.text();

  // 透传 query string（partner-api 签名中的 path 含 query，见 §10.2）。
  const queryString = new URL(request.url).search;

  // partner-api 签名中的 path 是其收到的完整请求路径（含 `/api/public/v1` 前缀），
  // 因此需要从 baseUrl 提取路径前缀，与 targetPath 拼接后参与签名。
  const basePath = new URL(baseUrl).pathname.replace(/\/$/, '');
  const signedPath = `${basePath}${targetPath}${queryString}`;
  const { headerValue } = buildPartnerSignature({
    method,
    path: signedPath,
    rawBody,
    secret
  });

  const url = `${baseUrl}${targetPath}${queryString}`;
  const headers: Record<string, string> = {
    [SIGNATURE_HEADER]: headerValue
  };
  if (rawBody) {
    headers['content-type'] = 'application/json';
  }

  const upstream = await fetch(url, {
    method,
    headers,
    body: rawBody || undefined
  });

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: {
      'content-type': upstream.headers.get('content-type') ?? 'application/json'
    }
  });
}
