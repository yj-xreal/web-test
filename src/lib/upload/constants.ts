// 报名材料上传常量与校验；objectKey 规则 `registration/{yyyyMM}/{uuid}.{ext}`。
export const UPLOAD_MODULE_CODE = 'aurathon';

export const ALLOWED_UPLOAD_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'] as const;
export const ALLOWED_UPLOAD_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_UPLOAD_RETRIES = 2;

const rawApiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';
export const API_BASE_URL = rawApiBase.replace(/\/+$/, '');

// 未登录 STS 接口，与表单提交同一网关；NEXT_PUBLIC_API_BASE_URL 必须配置。
export const STS_CREDENTIAL_URL = `${API_BASE_URL}/cloud-resource/v1/isc/obtain/tem/credential`;
export const FORM_SUBMISSION_URL = `${API_BASE_URL}/nebula/v1/isc/form/submissions`;

export const UPLOAD_FIELD_KEY = 'supplement';

export type UploadErrorCode = 'file_type' | 'file_size' | 'unsupported_vendor' | 'credential_failed' | 'upload_failed' | 'config_missing';

export class UploadError extends Error {
  code: UploadErrorCode;

  constructor(code: UploadErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'UploadError';
    this.code = code;
  }
}

export function getFileExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot + 1).toLowerCase() : '';
}

/** 返回 i18n 错误 key，通过校验时返回 null。 */
export function validateUploadFile(file: File): 'file_type' | 'file_size' | null {
  const extension = getFileExtension(file.name);
  const extensionAllowed = (ALLOWED_UPLOAD_EXTENSIONS as readonly string[]).includes(extension);
  const mimeAllowed = !file.type || (ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type);
  if (!extensionAllowed || !mimeAllowed || file.size === 0) return 'file_type';
  if (file.size > MAX_UPLOAD_SIZE_BYTES) return 'file_size';
  return null;
}
