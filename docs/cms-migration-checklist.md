# 页面 CMS 化清单（开发侧）

设计侧交付的页面是**纯静态**的：数据写死在组件或页面里，不连 CMS。迁进 xreal-site 后，是否 CMS 化、CMS 到什么程度，由开发在本清单里逐项确认。

## 1. 先判断要不要 CMS 化

| 页面类型                            | 建议       |
| ----------------------------------- | ---------- |
| 一次性活动页（CES、赛事、招募）     | 通常不需要 |
| 产品页 / 落地页，运营会改文案或素材 | 需要       |
| 列表 / 详情类                       | 需要       |

## 2. 数据落地位置

1. 在 `src/services/cms.ts`（或对应领域 service）新增 `getXxx(locale)`，遵循现有函数形状：
   - 首行 `if (!locale) return null;`
   - `getCMSLocaleFromCountry(locale as CountryCode)` 取 CMS locale
   - `draftMode()` 决定 `status: 'draft' | 'published'`
   - 查询失败时 `catch` → 返回 `null`（**不要 throw**，否则 CMS 抖动会拖垮构建）
2. 类型加到 `src/types/`，与 CMS 组件字段一一对应。
3. 页面里把静态数据替换成 `await getXxx(locale)`，组件 props 保持不变。

## 3. 缓存与失效

- 页面导出 `revalidate`：营销页 3600；列表/详情 60；内容由 webhook 主动失效的可写 `false`。
- 若 CMS 数据需要按 collection 精确失效，在 `src/services/cmsClient.ts` 的 fetch 拦截器里确认 cache tag 规则（collection 名 + `cms-content`）。
- 新增 collection 时同步 `src/app/api/revalidate/route.ts` 的 `IMMEDIATE_EXPIRE_TAGS`。

## 4. 区域与语言

- 区域：`getRegionByLocale(locale)` → `jp | cn | us | eu | global`，region-scoped collection 必须用 `${region}-xxx` 路径。
- 语言：详情页用 `getCMSLocaleFromCountry()`；部分列表 service 只支持 `de/it/fr` 并回退 `en`，改动前先读该 service 的实际实现。
- 文案仍优先走 `messages/*.json`，CMS 的 `page-translations` 只做覆盖（key 必须已存在于代码文案里，否则会被忽略）。

## 5. 验收

- CMS 不可达时：页面渲染空态而不是 500，`pnpm build` 仍然通过。
- `pnpm check:all && pnpm build` 通过。
- 若新增了环境变量，同步到部署配置（不要提交真实值）。
