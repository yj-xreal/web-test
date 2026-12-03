/**
 * 报名提交的服务端处理（design.md D5，tasks 6.1/6.2）。
 * route.ts 只负责获取请求头与生成响应，所有逻辑集中在这里
 * （依赖可注入，便于测试）。
 */
import { createCipheriv, randomBytes, randomUUID } from 'node:crypto';
import { validateApplication, type ApplicationPayload } from './application';
import { registerKlaviyoApplication, type KlaviyoProgressStage } from './klaviyo';
import { jstDateTimeKey } from '@/lib/jst';

export type ApplicationProgressStage = 'validated' | KlaviyoProgressStage;

type SinkConfig = { type?: string; url?: string; key?: string; privateKey?: string; listId?: string };

interface HandleApplicationDeps {
  /** 为便于测试注入的 JST 日期（默认使用真实时间） */
  jstDate?: string;
  /** 限流桶（测试时注入新的 Map） */
  rateBuckets?: Map<string, { count: number; resetAt: number }>;
  /** sink 配置（默认读取服务端环境变量）。key 为 AES-256-GCM 共享密钥（base64, 32B） */
  sink?: SinkConfig;
  fetchImpl?: typeof fetch;
  ip?: string;
  /** 流式进度回调；仅在调用方需要 NDJSON 进度时传入 */
  onProgress?: (stage: ApplicationProgressStage) => void;
}

interface HandleApplicationResult {
  status: number;
  body: { ok?: boolean; error?: string; fields?: string[] };
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT = 5;
const WEBHOOK_TIMEOUT_MS = 10_000;

/**
 * 报文级 AES-256-GCM 信封：加密整个 application，
 * id / receivedAtJst 保持明文，用于幂等与对账（doc: 对接方案 4.2）。
 */
interface EncryptedEnvelope {
  alg: 'A256GCM';
  /** base64 编码的 12B 随机 IV */
  iv: string;
  /** base64, 暗号文 || 16B authTag */
  data: string;
}

function encryptEnvelope(payload: unknown, keyB64?: string): EncryptedEnvelope {
  const key = Buffer.from(keyB64 ?? '', 'base64');
  if (key.length !== 32) throw new Error('AURA_TOUR_SINK_KEY must be base64 of 32 bytes');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  const data = Buffer.concat([ciphertext, cipher.getAuthTag()]);
  return { alg: 'A256GCM', iv: iv.toString('base64'), data: data.toString('base64') };
}

/** 默认限流桶存储（假设 Serverless 单实例的内存实现） */
const defaultBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string, buckets: Map<string, { count: number; resetAt: number }>): boolean {
  const now = Date.now();
  if (buckets.size > 10_000) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }
  const bucket = buckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT;
}

function accepted(id: string, city: string | undefined, jstDate: string): HandleApplicationResult {
  console.log(`[aura-tour] application accepted id=${id} city=${city} jstDate=${jstDate}`);
  return { status: 200, body: { ok: true } };
}

async function deliverToSink(
  payload: ApplicationPayload,
  jstDate: string,
  sink: SinkConfig,
  fetchImpl: typeof fetch,
  id: string,
  onProgress?: (stage: ApplicationProgressStage) => void
): Promise<HandleApplicationResult> {
  if (sink.type === 'klaviyo') {
    const privateKey = sink.privateKey?.trim();
    const listId = sink.listId?.trim();
    if (!privateKey || !listId) {
      console.error(`[aura-tour] klaviyo config incomplete; rejecting application id=${id} city=${payload.city}`);
      return { status: 500, body: { error: 'sink_not_configured' } };
    }

    const result = await registerKlaviyoApplication(payload, { privateKey, listId, appliedAtJst: jstDate }, fetchImpl, onProgress);
    if (!result.ok) {
      if (result.reason === 'already_applied') {
        console.log(`[aura-tour] duplicate application rejected id=${id} city=${payload.city}`);
        return { status: 409, body: { error: 'already_applied' } };
      }
      console.error(`[aura-tour] klaviyo delivery failed id=${id} city=${payload.city} reason=${result.reason}`);
      return { status: 502, body: { error: 'klaviyo_delivery_failed' } };
    }

    return accepted(id, payload.city, jstDate);
  }

  if (sink.type !== 'webhook' || !sink.url) {
    // 硬性约束：sink 未配置时不得静默丢弃数据（design.md 风险栏）
    console.error(`[aura-tour] sink not configured; rejecting application id=${id} city=${payload.city} jstDate=${jstDate}`);
    return { status: 500, body: { error: 'sink_not_configured' } };
  }

  if (!/^https:\/\//i.test(sink.url)) {
    // PII 传输必须使用 https：拒绝误配到明文接收端点
    console.error(`[aura-tour] sink url must be https; rejecting application id=${id}`);
    return { status: 500, body: { error: 'sink_not_configured' } };
  }

  let enc: EncryptedEnvelope;
  try {
    enc = encryptEnvelope(payload, sink.key);
  } catch {
    console.error(`[aura-tour] sink key invalid; rejecting application id=${id}`);
    return { status: 500, body: { error: 'sink_not_configured' } };
  }

  try {
    const res = await fetchImpl(sink.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, receivedAtJst: jstDate, enc }),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS)
    });
    if (!res.ok) throw new Error(`webhook responded ${res.status}`);
  } catch (error) {
    console.error(`[aura-tour] sink delivery failed id=${id} city=${payload.city} reason=${(error as Error).message}`);
    return { status: 502, body: { error: 'sink_delivery_failed' } };
  }

  // 仅记录不含 PII 的接收日志
  return accepted(id, payload.city, jstDate);
}

/**
 * 1. 结构校验 → 2. 蜜罐 → 3. IP 限流 → 4. 时间窗守卫 → 5. sink 转发。
 * 顺序意图：命中蜜罐时假装成功返回（不向机器人泄露信息）。
 */
export async function handleApplication(input: unknown, deps: HandleApplicationDeps = {}): Promise<HandleApplicationResult> {
  const jstDate = deps.jstDate ?? jstDateTimeKey();
  const buckets = deps.rateBuckets ?? defaultBuckets;
  const ip = deps.ip ?? 'unknown';

  if (typeof input !== 'object' || input === null) {
    return { status: 400, body: { error: 'invalid_request' } };
  }
  const payload = input as Partial<ApplicationPayload>;

  // 蜜罐：有输入时不写入，假装成功
  if (typeof payload.website === 'string' && payload.website.trim() !== '') {
    return { status: 200, body: { ok: true } };
  }

  if (isRateLimited(ip, buckets)) {
    return { status: 429, body: { error: 'rate_limited' } };
  }

  const errors = validateApplication(payload as ApplicationPayload, jstDate);
  const cityError = errors.city;
  if (cityError === 'apply_window_closed') {
    return { status: 403, body: { error: 'apply_window_closed' } };
  }
  if (cityError === 'invalid_city' || Object.keys(errors).length > 0) {
    return { status: 400, body: { error: 'invalid_request', fields: Object.keys(errors) } };
  }

  deps.onProgress?.('validated');

  const sink = deps.sink ?? {
    type: process.env.AURA_TOUR_SINK,
    url: process.env.AURA_TOUR_WEBHOOK_URL,
    key: process.env.AURA_TOUR_SINK_KEY,
    privateKey: process.env.AURA_TOUR_KLAVIYO_PRIVATE_KEY,
    listId: process.env.AURA_TOUR_KLAVIYO_LIST_ID
  };
  const fetchImpl = deps.fetchImpl ?? fetch;
  const id = randomUUID();
  return deliverToSink(payload as ApplicationPayload, jstDate, sink, fetchImpl, id, deps.onProgress);
}
