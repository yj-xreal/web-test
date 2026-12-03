// cloud-resource-manager STS 临时凭证：AES-CBC / Pkcs7 / Base64，IV = key 前 16 位（与后端一致）。
import CryptoJS from 'crypto-js';
import { STS_CREDENTIAL_URL, UPLOAD_MODULE_CODE, UploadError } from './constants';

export type StsCredential = {
  type: string;
  accessKey: string;
  secretAccessKey: string;
  securityToken: string;
  region: string;
  bucket: string;
  endpoint?: string;
  uploadPath: string;
  /** 凭证过期时间（ISO 字符串或秒/毫秒时间戳），用于缓存。 */
  expiration?: string | number;
  roleSessionName?: string;
};

type StsEnvelope = {
  code: number;
  success?: boolean;
  msg?: string;
  data?: StsCredential;
};

const CREDENTIAL_TTL_MS = 20 * 60 * 1000;

let cachedCredential: { credential: StsCredential; expiresAt: number } | null = null;
let inflightRequest: Promise<StsCredential> | null = null;

function getAesKeyString(): string {
  // NEXT_PUBLIC_* 为构建期内联，必须通过环境配置注入，不设默认兜底。
  const key = process.env.NEXT_PUBLIC_UPLOAD_AES_KEY;
  if (!key || key.length < 16) {
    throw new UploadError('config_missing', 'NEXT_PUBLIC_UPLOAD_AES_KEY is not configured');
  }
  return key;
}

function encryptPayload(data: unknown): string {
  const keyString = getAesKeyString();
  const encrypted = CryptoJS.AES.encrypt(JSON.stringify(data), CryptoJS.enc.Utf8.parse(keyString), {
    iv: CryptoJS.enc.Utf8.parse(keyString.slice(0, 16)),
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7
  });
  return CryptoJS.enc.Base64.stringify(encrypted.ciphertext);
}

function decryptPayload<T>(cipherText: string): T {
  const keyString = getAesKeyString();
  // 服务端响应为 NoPadding + 非标准尾部填充：解密后截到最后一个 '}' 再解析。
  const decrypted = CryptoJS.AES.decrypt(
    CryptoJS.lib.CipherParams.create({ ciphertext: CryptoJS.enc.Base64.parse(cipherText) }),
    CryptoJS.enc.Utf8.parse(keyString),
    {
      iv: CryptoJS.enc.Utf8.parse(keyString.slice(0, 16)),
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.NoPadding
    }
  );
  let plain = decrypted.toString(CryptoJS.enc.Utf8);
  const jsonEnd = plain.lastIndexOf('}');
  if (jsonEnd >= 0) plain = plain.slice(0, jsonEnd + 1);
  if (!plain) {
    throw new UploadError('credential_failed', 'Failed to decrypt STS credential response');
  }
  return JSON.parse(plain) as T;
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function parseExpiration(value?: string | number): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number') {
    const ms = value > 1e12 ? value : value * 1000;
    return Number.isFinite(ms) ? ms : null;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** 优先按后端返回的 expiration 缓存，留 1 分钟余量；缺省 20 分钟。 */
function credentialTtlMs(credential: StsCredential): number {
  const expiresAt = parseExpiration(credential.expiration);
  if (expiresAt) return Math.max(0, expiresAt - Date.now() - 60_000);
  return CREDENTIAL_TTL_MS;
}

async function requestCredential(code: string): Promise<StsCredential> {
  // 覆盖变量未配置时必须能从 NEXT_PUBLIC_API_BASE_URL 拼出绝对地址。
  if (!STS_CREDENTIAL_URL.startsWith('http')) {
    throw new UploadError('config_missing', 'NEXT_PUBLIC_API_BASE_URL is not configured');
  }
  // 实测：接口只接受原始 Base64 密文（text/plain），JSON { data } 会 500。
  const body = encryptPayload({ code });
  const options: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body
  };

  let response = await fetch(STS_CREDENTIAL_URL, options);
  // 文档：接口有限流，被限流时退避 1 次重试。
  if (response.status === 429) {
    await delay(1000);
    response = await fetch(STS_CREDENTIAL_URL, options);
  }

  if (!response.ok) {
    throw new UploadError('credential_failed', `STS endpoint responded ${response.status}`);
  }

  const envelope = decryptPayload<StsEnvelope>(await response.text());
  if (envelope.code !== 200 || !envelope.data) {
    throw new UploadError('credential_failed', envelope.msg ?? `credential code ${envelope.code}`);
  }
  return envelope.data;
}

export function invalidateStsCredential(): void {
  cachedCredential = null;
  inflightRequest = null;
}

export function getStsCredential(code: string = UPLOAD_MODULE_CODE): Promise<StsCredential> {
  if (cachedCredential && Date.now() < cachedCredential.expiresAt) {
    return Promise.resolve(cachedCredential.credential);
  }
  if (inflightRequest) {
    return inflightRequest;
  }
  inflightRequest = requestCredential(code)
    .then(credential => {
      cachedCredential = { credential, expiresAt: Date.now() + credentialTtlMs(credential) };
      return credential;
    })
    .finally(() => {
      inflightRequest = null;
    });
  return inflightRequest;
}
