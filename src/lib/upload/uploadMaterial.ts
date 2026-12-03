// 报名材料直传 COS：仅支持 STS type=tencent（cos-js-sdk-v5），其余类型显式报错。
import { getFileExtension, MAX_UPLOAD_RETRIES, MAX_UPLOAD_SIZE_BYTES, UploadError, validateUploadFile } from './constants';
import { getStsCredential, invalidateStsCredential, type StsCredential } from './sts';

export type UploadProgressCallback = (percent: number) => void;

export type UploadMaterialResult = {
  objectKey: string;
};

type CosSdk = typeof import('cos-js-sdk-v5');

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function formatYearMonth(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}${month}`;
}

function randomUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const random = (Math.random() * 16) | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

/** `uploadPath` 常为 `/registration`，去掉前导/尾部斜杠后拼 objectKey。 */
export function buildObjectKey(uploadPath: string, file: File): string {
  const base = (uploadPath || 'registration').replace(/^\/+|\/+$/g, '') || 'registration';
  return `${base}/${formatYearMonth(new Date())}/${randomUUID()}.${getFileExtension(file.name)}`;
}

function assertSupportedVendor(credential: StsCredential): void {
  if (credential.type !== 'tencent') {
    throw new UploadError('unsupported_vendor', `Unsupported storage type: ${credential.type}`);
  }
}

function isCredentialError(error: unknown): boolean {
  const candidate = error as { statusCode?: number; status?: number; code?: string; error?: { Code?: string; statusCode?: number } } | null;
  const code = candidate?.code ?? candidate?.error?.Code ?? '';
  const status = candidate?.statusCode ?? candidate?.status ?? candidate?.error?.statusCode ?? 0;
  return status === 403 || /expired|invalidaccesskey|signature|token/i.test(code);
}

async function uploadWithCredential(file: File, credential: StsCredential, onProgress?: UploadProgressCallback): Promise<string> {
  const cosModule = await import('cos-js-sdk-v5');
  const COS = ((cosModule as unknown as { default?: CosSdk }).default ?? cosModule) as CosSdk;
  const cos = new COS({
    SecretId: credential.accessKey,
    SecretKey: credential.secretAccessKey,
    SecurityToken: credential.securityToken
  });

  const objectKey = buildObjectKey(credential.uploadPath, file);

  await cos.uploadFile({
    Bucket: credential.bucket,
    Region: credential.region,
    Key: objectKey,
    Body: file,
    // 单文件上限即 5MB：强制简单 PUT，避免分片上传先发 `GET ?uploads`（STS 策略未授权）。
    SliceSize: MAX_UPLOAD_SIZE_BYTES,
    Headers: { 'Content-Type': file.type || 'application/octet-stream' },
    onProgress: (progress: { percent: number }) => {
      onProgress?.(Math.max(0, Math.min(100, Math.round((progress.percent ?? 0) * 100))));
    }
  });

  return objectKey;
}

export async function uploadMaterial(file: File, onProgress?: UploadProgressCallback): Promise<UploadMaterialResult> {
  const invalidReason = validateUploadFile(file);
  if (invalidReason) {
    throw new UploadError(invalidReason);
  }

  let credential = await getStsCredential();
  assertSupportedVendor(credential);

  for (let attempt = 0; attempt <= MAX_UPLOAD_RETRIES; attempt += 1) {
    try {
      const objectKey = await uploadWithCredential(file, credential, onProgress);
      return { objectKey };
    } catch (error) {
      if (attempt === MAX_UPLOAD_RETRIES) {
        if (error instanceof UploadError) throw error;
        throw new UploadError('upload_failed', error instanceof Error ? error.message : 'Upload failed');
      }

      // 凭证过期：清缓存重新获取后重试。
      if (isCredentialError(error)) {
        invalidateStsCredential();
        credential = await getStsCredential();
        assertSupportedVendor(credential);
      }

      await delay(600 * (attempt + 1));
    }
  }

  throw new UploadError('upload_failed');
}
