import { strapi } from '@strapi/client';

export const STRAPI_URL = process.env.STRAPI_URL || 'http://localhost:1337';
export const STRAPI_API_TOKEN = process.env.STRAPI_API_TOKEN;

const BASE_URL = STRAPI_URL.replace(/\/$/, '');
const DEFAULT_REVALIDATE = Number.parseInt(process.env.DEFAULT_REVALIDATE ?? '', 10) || 3600;

export const cmsClient = strapi({
  baseURL: BASE_URL,
  auth: STRAPI_API_TOKEN
});

const injectCacheTags = (url: string, fetchInit: RequestInit & { next?: { tags?: string[]; revalidate?: number } }) => {
  fetchInit.next = fetchInit.next ?? {};
  fetchInit.next.tags = fetchInit.next.tags || [];

  // 默认缓存 1 小时 (3600s)，避免每次 SSR 都回源 Strapi
  fetchInit.next.revalidate ??= DEFAULT_REVALIDATE;

  // 尝试从 URL 中提取 Collection Name 作为 Tag
  // 例如: http://.../api/en-xreal-newses?foo=bar -> tag: en-xreal-newses
  try {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname; // e.g. /api/en-xreal-newses
    const match = /\/api\/([^/]+)/.exec(pathname);

    if (match?.[1]) {
      fetchInit.next.tags.push(match[1]);
    }
  } catch (error) {
    console.error('[CMS Client] Error in fetch interceptor:', error);
  } finally {
    fetchInit.next.tags.push('cms-content');
  }
};

const prepareCmsFetchInit = (url: string, input: unknown, init: unknown) => {
  const fetchInit = { ...(init as RequestInit) } as RequestInit & { next?: { tags?: string[]; revalidate?: number } };
  const method = fetchInit?.method ?? (typeof input === 'string' ? undefined : (input as Request).method) ?? 'GET';

  // 注入 Next.js Cache Tags 和 Revalidation
  if (method === 'GET') {
    injectCacheTags(url, fetchInit);
  }

  return fetchInit;
};

// 仅服务端拦截 fetch，请求 Strapi 时注入 Next.js Cache Tags
if (typeof window === 'undefined' && globalThis.fetch !== undefined) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input: unknown, init?: unknown) => {
    try {
      const url = typeof input === 'string' ? input : (input as Request).url;

      if (typeof url === 'string' && url.startsWith(BASE_URL)) {
        const fetchInit = prepareCmsFetchInit(url, input, init);
        return typeof input === 'string' ? originalFetch(input, fetchInit) : originalFetch(input as Request, fetchInit);
      }
    } catch (e) {
      console.error('[CMS Client] Error in fetch interceptor:', e);
    }

    return typeof input === 'string' ? originalFetch(input, init as RequestInit) : originalFetch(input as Request, init as RequestInit);
  };
}
