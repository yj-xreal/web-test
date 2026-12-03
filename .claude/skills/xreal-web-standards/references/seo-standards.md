# SEO 规范（xreal-site）

本规范基于项目现有实现（`src/lib/seo/metadata.ts`、`next-sitemap.config.js`、`src/i18n/*`）。所有新页面必须复用现有机制，禁止重新发明。

## 规则分级

- **【强制】**：违反即视为 bug，必须修复后才能交付。AI 不得自行豁免。内部再分来源等级：
  - **P0**：平台正确性（可爬、可索引、可正确解释），违反会导致收录或解释错误。
  - **P1**：XREAL 工程契约（locale 路由、CMS 缓存、CDN 源、sitemap 归属等），除所有者批准外必须保持。
- **【建议】（=P2）**：应尽量遵守；确有页面特性冲突时可偏离，但需在 PR/交付说明中写明原因。
- **【视情况】（=P3）**：依赖页面/受众/设备的取舍，不做全局强制，须记录决策依据。
- **【验证】**：不是等级，是「必须实测」的标记（与分级正交）。不靠 AI 自述，必须跑命令或看构建产物确认。

各条规则的官方来源与「不得夸大」清单见 `official-sources.md`。

## Metadata（全部强制）

每个 `src/app/[locale]/` 下的 `page.tsx`（或其 `layout.tsx`，二选一，页面内只能有一个来源）必须导出 `generateMetadata` 并委托统一 helper：

```ts
import { generatePageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return generatePageMetadata({ locale, path: '1s', namespace: '1SPage' });
}
```

规则：

1. `path` 是**不含 locale 前缀**的页面路径。首页不传 `path`。
2. `namespace` 对应 `messages/*.json` 中的顶层 key，且该 namespace 下必须存在 `meta_title` / `meta_description`，**8 个语言文件全都要补**（en/zh/ja/ko/th/de/fr/it）。缺任何一种语言会产生 fallback 文案或空 metadata。
3. CMS 动态页（blog/news slug）用 `overrides`：`{ title, description, image, type: 'article' }`，CMS 数据优先于 i18n。
4. `canonical` 与 `hreflang` 由 helper 生成，**禁止在页面内手写 `alternates`**。现有语义（不要破坏）：
   - 英文区域变体（`us/uk/de-en/...` 共 11 个）canonical 归一到无前缀主版本 `/path`；
   - 非英文 locale canonical 自指 `/{locale}/path`；
   - hreflang 全 18 locale + `x-default` 指向无前缀版本。
   - 注：`x-default` 属本站多区域分发**策略**（官方层面为可选），不要移除；hreflang 须自指 + 互指，且只指向真实存在的语言/地区版本。
5. 地区限定页（只发布部分 locale）：复制 `src/lib/aurathon/seo.ts` 模式——`requireJpLocale()` 重定向 + 收窄后的 hreflang（只有已发布语言 + x-default）。不要用 `'use client'` + `notFound()` 兜底（`gamecreators/page.tsx` 是历史遗留反例：无 metadata 且客户端判断，新页面禁止）。
6. 禁止输出 `robots: { noindex }`，除非产品明确要求（此时必须同步加入 sitemap exclude 并在 PR 说明）。

## URL 与导航（强制）

1. 站内链接一律 `import { Link } from '@/i18n/navigation'`。禁止 `next/link`、禁止手拼 `/${locale}/...` 字符串（无前缀的 `en` 会拼错）。
2. 编程式跳转用 `@/i18n/navigation` 的 `redirect` / `useRouter`。
3. 外链（shop 子域、社交）用绝对 URL，跨站不需要 locale 处理。

## 标题层级（强制·P1）

1. 每页设**一个主 H1**（本站约定，用于 SEO 语义与无障碍），内容为页面主题（与 meta_title 语义一致，文案不必逐字相同）。
2. H2 = 页面模块，H3 = 模块内分组。禁止 H1→H3 跳级。
3. 页面组件内的标题必须是真实 `<h1>-<h6>` 标签，不允许用样式化的 `div` 冒充标题（可读性 + 无障碍）。

> 注：**「唯一 H1」是本站约定，不是 Google 硬性要求**；多 H1 不自动构成 SEO 违规。依据见 `official-sources.md`。但**层级混乱/模块误用 h1** 会削弱语义结构信号，属本项要修的质量问题。

## 可访问性与语义结构（强制，与 SEO 高度重叠）

> **定位**：Google 未把「无障碍」列为独立排名因素，但**语义化 HTML、描述性链接、图片 `alt`、清晰标题大纲**既是无障碍（a11y）要求，也是搜索引擎理解页面内容的**同一批信号**；a11y 同时直接改善真实用户（含屏幕阅读器用户）体验与停留。故本项按**强制**执行，不作为"可选质量项"降级处理。

1. **语义化标签（强制）**：导航用 `<nav>`、主内容用 `<main>`（每页仅一个）、区块用 `<section>`、文章用 `<article>`、交互用 `<button>`、跳转用 `<a href>`。禁止用 `<div onClick>` 冒充按钮/链接——爬虫与屏幕阅读器都识别不到其语义与可聚焦性。
2. **标题真实且层级正确（强制·P1）**：用真实 `<h1>`–`<h6>`，禁止样式化 `div` 冒充；层级规则见「标题层级」节。标题大纲是屏幕阅读器跳读与爬虫理解结构的**共用依据**。
3. **图片 `alt`（强制）**：内容图提供描述性 `alt`；纯装饰图给空 `alt=""`（空字符串，不是省略属性）。禁止把关键信息只做成图片文字。
4. **表单可访问（强制）**：每个输入控件关联 `<label htmlFor>` 或 `aria-label`；错误提示用 `aria-describedby` 关联到控件。
5. **键盘可达（强制）**：所有交互可 `Tab` 到达并可操作；自定义控件补 `role` + 键盘处理（Enter/Space/Esc）；不得用全局 `outline: none` 抹掉焦点样式。
6. **landmark 与 `lang`（强制）**：每页一个 `<main>`；`<html lang>` 随 locale 正确（由 i18n 保证，勿手改）。
7. **视频字幕（建议·P2）**：含语音的视频提供 `<track kind="captions">` 或文字稿；纯演示无音轨可省。
8. **颜色对比（建议·P2）**：正文文本对比度 ≥ 4.5:1，大字 ≥ 3:1（WCAG AA）。
9. **动效（建议·P2）**：响应 `prefers-reduced-motion`（细则见 `performance-standards.md`）。

> SEO 关联：描述性链接锚文本（内链信号）、`alt`（图片搜索 + 上下文）、语义标签与标题大纲（结构理解）都是 a11y 与 SEO 的共享收益点，修复方向一致。

## 可索引性（强制）

1. 核心文字内容必须在 SSR 输出中可见。页面可以是 `'use client'` 组件（路由本身是 RSC 时 metadata 仍生效），但**页面路由文件本身不要标 `'use client'`**——否则无法导出 `generateMetadata` 且数据加载前 HTML 为空。
2. 首屏主内容不允许依赖用户交互（点击/滚动解锁）后才出现 DOM。
3. 需要爬虫收录的页面不要放在 `h5/`（sitemap 已排除）或用 hash 路由。

## Sitemap（强制）

1. 新页面默认收录（postbuild 由 next-sitemap 自动爬取，无需登记）。
2. 地区限定页：在 `next-sitemap.config.js` 的 `exclude` 补 `*/${locale}/${path}`（参照 `NON_JP_LOCALES.flatMap` 写法）。
3. 应用端落地页/协议页：按 `xreal-link` 的现有模式排除。
4. 空 locale 占位 slug（`__no-data__`）已全局排除，不要移除该规则。

## 结构化数据（建议，验证）

现状：全站仅 `src/app/[locale]/layout.tsx` 输出 Organization JSON-LD，用 `src/components/common/JsonLd.tsx`（自带 XSS 转义，**必须复用它，不要手写 script 标签**）。

- 产品页：建议补 `Product` + `Offer`（价格、库存状态）。
- blog/news 文章页：建议补 `Article`（headline、datePublished、dateModified、image）。
- 教程/FAQ：建议 `FAQPage`。
- 视频：首屏说明视频可补 `VideoObject`（需 thumbnailURL）。
- 新增任何 JSON-LD 后，用 [validator.schema.org](https://validator.schema.org/) 验证【验证】。
- 有效 JSON-LD 只让页面**有资格**进入富结果，**不保证展示、也不提升排名**（依据见 `official-sources.md`）。

## OG 分享图（建议）

- 每个营销页面提供 1200×630 的 `og-<page>.png` 放 `public/`，通过 `overrides.image` 传入。
- 未提供时 helper 兜底 `/og-home.png`（全站品牌图），可接受但非最优。

## 交付验证清单【验证】

AI 完成开发后必须逐项执行并汇报结果，不允许只口头声称通过：

```bash
pnpm check:all                                              # lint + format + typecheck
node .trae/skills/xreal-web-standards/scripts/seo-audit.mjs <scope>  # SEO 静态审计
pnpm build                                                  # 构建产物确认（含 next-sitemap）
```

构建后抽查：`curl -s https://www.xreal.com/<new-path> | grep -c 'canonical\|hreflang'` 或本地 `pnpm start` 后用 curl 检查 SSR HTML 中的 `<title>`、`<meta name="description">`、`link[rel=canonical]`、`hreflang` 集合是否齐全（应为 18 + x-default）。

## 常见错误对照表

| 症状 | 根因 | 修复 |
| --- | --- | --- |
| 页面无 title/description | 缺 `generateMetadata` 或 namespace 无 `meta_title` | 补导出 + 补 8 个 messages 文件 |
| hreflang 指向 404 | 地区限定页没跳转或没排除 | 用 `requireJpLocale` 模式 + sitemap exclude |
| canonical 与 URL 不一致 | 手写了 alternates | 删掉，交给 `generatePageMetadata` |
| 收录了空 locale 页 | blog 空数据占位 slug | 确认 `__no-data__` 排除规则未被改动 |
| OG 分享无图 | 未传 overrides.image | 提供 1200×630 图片 |
| 屏幕阅读器/爬虫读不到结构 | `div` 冒充标题/按钮，或模块标题全用 h1 | 改真实 `h1`–`h6`/`button`/`a`，模块标题降为 h2/h3 |
| 图片无 alt / 关键信息只在图里 | 缺 `alt` 或纯图文字 | 内容图补描述性 `alt`，装饰图 `alt=""`，关键信息改用文本 |
