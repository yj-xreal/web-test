export type Messages = Record<string, unknown>;

type PageRecord = {
  page: string;
  content: unknown;
};

const TRANSLATIONS_TAG = 'page-translations';
const REQUEST_TIMEOUT_MS = 3000;
const FAILURE_TTL_MS = 30_000;
// 开发环境不缓存，改完 CMS 刷新即可看到；生产保持 1 小时 + 发布时按 tag 失效。
const TRANSLATIONS_REVALIDATE = process.env.NODE_ENV === 'development' ? 0 : 3600;
const STRAPI_URL = (process.env.STRAPI_URL || 'http://localhost:1337').replace(/\/$/, '');
const STRAPI_API_TOKEN = process.env.STRAPI_API_TOKEN;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const failureCache = new Map<string, number>();

function isFailureCached(language: string): boolean {
  const until = failureCache.get(language);
  return until !== undefined && Date.now() < until;
}

function rememberFailure(language: string): void {
  failureCache.set(language, Date.now() + FAILURE_TTL_MS);
}

function warnInDev(message: string): void {
  if (process.env.NODE_ENV !== 'production') {
    console.warn(message);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function mergeKnown(baseline: unknown, override: unknown): unknown {
  if (override === undefined) return baseline;

  if (isPlainObject(baseline) && isPlainObject(override)) {
    const merged: Record<string, unknown> = { ...baseline };

    for (const [key, value] of Object.entries(override)) {
      if (FORBIDDEN_KEYS.has(key) || !Object.hasOwn(baseline, key)) {
        warnInDev(`[i18n] ignore unknown CMS key: ${key}`);
        continue;
      }

      merged[key] = mergeKnown(baseline[key], value);
    }

    return merged;
  }

  if (Array.isArray(baseline) && Array.isArray(override)) {
    return override;
  }

  if (typeof baseline === 'string' && typeof override === 'string') {
    return override;
  }

  return baseline;
}

export function applyPageRecords(codeMessages: Messages, records: PageRecord[]): Messages {
  const result: Messages = { ...codeMessages };

  for (const record of records) {
    if (!isPlainObject(record.content)) continue;

    if (FORBIDDEN_KEYS.has(record.page) || !Object.hasOwn(codeMessages, record.page)) {
      warnInDev(`[i18n] ignore unknown CMS page: ${record.page}`);
      continue;
    }

    result[record.page] = mergeKnown(codeMessages[record.page], record.content);
  }

  return result;
}

async function loadCodeMessages(language: string): Promise<Messages> {
  const mod = await import(`../../messages/${language}.json`);
  return (mod.default ?? mod) as Messages;
}

async function fetchPageRecords(language: string): Promise<PageRecord[]> {
  if (process.env.I18N_CMS_ENABLED === 'false') return [];
  if (isFailureCached(language)) return [];

  const url =
    `${STRAPI_URL}/api/page-translations` +
    `?locale=${encodeURIComponent(language)}` +
    '&status=published' +
    '&pagination[pageSize]=100' +
    '&fields[0]=page' +
    '&fields[1]=content';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: STRAPI_API_TOKEN ? { Authorization: `Bearer ${STRAPI_API_TOKEN}` } : undefined,
      next: { tags: [TRANSLATIONS_TAG], revalidate: TRANSLATIONS_REVALIDATE },
      signal: controller.signal
    } as RequestInit & { next: { tags: string[]; revalidate: number } });

    if (!response.ok) {
      rememberFailure(language);
      console.warn(`[i18n] Strapi returned ${response.status}; falling back to code messages`);
      return [];
    }

    const body = (await response.json()) as {
      data?: Array<{ page?: string; content?: unknown }>;
    };

    const records = (body.data ?? [])
      .filter((entry): entry is { page: string; content?: unknown } => typeof entry.page === 'string')
      .map(entry => ({ page: entry.page, content: entry.content }));

    failureCache.delete(language);
    return records;
  } catch (error) {
    rememberFailure(language);
    console.warn('[i18n] failed to load CMS translations; falling back to code messages', error);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function getMessages(language: string): Promise<Messages> {
  const codeMessages = await loadCodeMessages(language);

  if (process.env.I18N_CMS_ENABLED === 'false') {
    return codeMessages;
  }

  const records = await fetchPageRecords(language);
  if (records.length === 0) return codeMessages;

  return applyPageRecords(codeMessages, records);
}
