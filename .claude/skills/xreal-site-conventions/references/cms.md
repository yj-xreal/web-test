# CMS And Services

## 服务层

所有 Strapi 请求经过 `src/services/cmsClient.ts`。业务封装放在 `cms.ts` 或 `cms<Domain>.ts`，使用 `async get<Domain>()` 返回纯数据对象。媒体 URL 使用项目已有的 `fixMediaUrl()`。

服务端请求按现有模式处理错误：404 使用 `console.warn` 并返回 `null`，其他错误使用 `console.error` 并返回 `null`。不要在组件内直接拼接 Strapi 请求。

## 缓存与环境变量

默认 ISR 为 `revalidate = 3600`，需要刷新时使用既有 cache tags 和 `/api/revalidate/` 机制。服务使用项目已有的 `STRAPI_URL`、`STRAPI_API_TOKEN`、`SITE_URL`、`DEFAULT_REVALIDATE` 等环境变量。

## 页面集成

Server Component 负责获取 CMS 数据并传给 client component。CMS 动态页面的 SEO 使用 `generatePageMetadata` 的 `overrides` 传入动态 title、description、image 或 type。
