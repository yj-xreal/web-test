/**
 * STRAPI_URL 与 cmsClient.ts 同一默认值，但刻意不 import 该模块：
 * cmsClient 实例绑定了 STRAPI_API_TOKEN（与「Public 只读接口」契约不符，且破坏撤权限回滚机制），
 * 本服务必须发无鉴权请求，同时避免引入 @strapi/client bundle。
 */
const STRAPI_URL = process.env.STRAPI_URL || 'http://localhost:1337';

/**
 * 官网 /brand 短链记录（Strapi v5 REST 列表响应，字段平铺、camelCase）。
 * CMS 侧契约：headless-cms 仓库 src/api/short-link/（schema.json + lifecycles.ts），
 * 跨仓库方案见 https://xreal.feishu.cn/wiki/MgQNwd7SQibEKWkcWzJcJQKCnYd
 */
export interface ShortLinkRecord {
  slug: string;
  targetUrl: string;
  enabled: boolean;
}

/** slug 字符集白名单：与 CMS schema 的 regex 约束一致 */
const SLUG_PATTERN = /^[a-z0-9-]+$/;

const SHORT_LINKS_URL = `${STRAPI_URL.replace(/\/$/, '')}/api/short-links`;

/**
 * 按 slug 查询启用中的短链记录，命中返回记录，其余一律返回 null（由调用方走 404）。
 *
 * 三个关键约定，改动前务必读 design.md（D3/D4/D5）：
 * 1. fetch 显式传 `next.revalidate: 0`——cmsClient 的全局 fetch 拦截器会给所有 Strapi GET
 *    缺省注入 revalidate 3600（1 小时 Data Cache），0 非 nullish 才能穿透，保证「编辑保存立即生效」；
 * 2. 不可同时传 `cache: 'no-store'`——Next.js 官方文档明确二者同传属冲突选项、会被双双忽略；
 * 3. 不携带 STRAPI_API_TOKEN——官网依赖 Strapi Public find 权限，与「撤销权限即全站 404」的上线/回滚机制一致。
 */
export async function getShortLinkBySlug(slug: string): Promise<ShortLinkRecord | null> {
  // 入口白名单：不合法 slug 不发起 CMS 查询
  if (!SLUG_PATTERN.test(slug)) {
    return null;
  }

  const query = new URLSearchParams({
    'filters[slug][$eq]': slug,
    'filters[enabled][$eq]': 'true'
  });

  try {
    const res = await fetch(`${SHORT_LINKS_URL}?${query.toString()}`, {
      // 限时 3s：CMS hang 住时快速失败、fail-closed 到 404
      signal: AbortSignal.timeout(3000),
      // 理由见函数头约定 1
      next: { revalidate: 0 }
    });
    if (!res.ok) {
      console.error(`[short-link] CMS 查询失败 "${slug}": ${res.status} ${res.statusText}`);
      return null;
    }

    const json = (await res.json()) as { data?: unknown };
    const rows = Array.isArray(json.data) ? (json.data as Partial<ShortLinkRecord>[]) : [];
    const hit = rows.find(row => row?.slug === slug);
    if (!hit?.targetUrl) {
      return null;
    }

    // 目标协议白名单（纵深防御，封堵开放重定向）；非法 URL 在此抛错并由下方 catch 兜底
    const url = new URL(hit.targetUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      console.error(`[short-link] "${slug}" 的 targetUrl 协议非法，拒绝跳转`);
      return null;
    }

    return { slug, targetUrl: hit.targetUrl, enabled: hit.enabled === true };
  } catch (error) {
    // fail-closed：Strapi 不可达 / JSON 解析失败等一律视为未命中（上层走 404），不抛 500、不跳错目标
    console.error(`[short-link] 查询异常 "${slug}":`, error);
    return null;
  }
}
