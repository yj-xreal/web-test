# 官方来源与规则溯源

版本：0.2.0
最后核对：2026-12-02
范围：SEO、Core Web Vitals、Next.js App Router 与媒体交付。

本文件把站内规则映射到官方文档。链接只是"该条具体论断"的出处，**不代表本 skill 的每条建议都是官方强制**。升级依赖时需重新核对链接与框架行为。

## 规则分级

| 分级 | 含义 | AI 应如何行动 |
| --- | --- | --- |
| **P0 — 正确性 / 搜索资格** | 有文档依据的平台要求，或很可能阻断抓取、索引、正确解释页面的缺陷。 | 在改动范围内必须标记并修复，不得静默豁免；先确认页面是否确实需要被索引。 |
| **P1 — XREAL 工程契约** | 项目架构或发布约束，如 locale 路由、CMS 缓存、CDN 源、sitemap 归属。 | 除所有者明确批准外必须保持；实现前对照真实仓库核实。 |
| **P2 — 推荐实践** | 官方建议或广泛接受的工程实践，能提升质量，但不是普遍的排名或平台硬性要求。 | 合适时采用；说明取舍并验证效果。 |
| **P3 — 视情况选择** | 依赖页面、受众、设备或度量的设计/实现取舍。 | 不全局强制；收集证据并记录决策。 |

> 与 `seo-standards.md` / `performance-standards.md` 的【强制 / 建议 / 视情况 / 验证】分级对应关系：
> 【强制】= P0（平台正确性）+ P1（工程契约）；【建议】= P2；【视情况】= P3；【验证】是"必须实测"的标记，与分级正交。

## SEO 来源映射

| 站内规则 | 分级 | 官方来源 | 来源支持 / 限制的内容 |
| --- | --- | --- | --- |
| 有用且准确的标题与描述；描述性链接；可抓取内容 | P0/P2 | [Google SEO 入门指南](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) | 支持标题、描述、链接与内容可发现性；**未规定普遍适用的标题字符数上限**。 |
| canonical 与重复 URL 处理 | P0 | [Google：合并重复 URL](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) | 支持 canonical 信号与一致的偏好 URL。canonical 是信号，不是绝对命令。 |
| robots 指令与抓取控制 | P0 | [Google：robots meta 标签与 X-Robots-Tag](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag) | 支持页面级与 HTTP 头的 robots 指令；`robots.txt` 不是访问控制，也不保证去索引。 |
| sitemap URL 资格与格式 | P0/P2 | [Google：构建并提交 sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) | 支持绝对 URL、canonical URL、体积限制与发现；提交 sitemap 不保证收录或排名。 |
| 本地化页面 alternates | 有国际版本时 P0 | [Google：本地化版本](https://developers.google.com/search/docs/specialty/international/localized-versions) | 每个版本应自指并列出所有等价版本；`x-default` 是未匹配 locale 的兜底，**非普遍要求**；`hreflang` 本身不检测页面语言。 |
| 结构化数据语法与资格 | P2 | [Google：结构化数据通用指南](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)、[简介](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data) | 结构化数据必须与可见内容一致；有效标记可让页面**有资格**进入富结果，不保证展示，也不直接提升排名。 |
| 永久 URL 迁移 | P0 | [Google：站点迁移与 URL 变更](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes) | 支持重定向与迁移实践；按永久/临时选择重定向状态码。 |
| 图片 alt 与图片发现 | P2 | [Google：图片最佳实践](https://developers.google.com/search/docs/appearance/google-images) | 支持描述性 alt 与上下文信息；装饰性图片不应有冗余描述。 |
| 语义化 HTML 与可访问性 | P2（与 SEO 高度重叠） | [W3C：WCAG 2.2](https://www.w3.org/TR/WCAG22/)、[MDN：HTML 语义](https://developer.mozilla.org/en-US/docs/Glossary/Semantics) | 无障碍标准要求语义标签、标题大纲、`alt`、键盘可达；Google **未将无障碍列为独立排名因素**，但语义结构 / 描述性链接 / `alt` 与搜索理解是**共享信号**。 |
| 标题在大纲中的作用 | P2/P3 | [MDN：Heading elements](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/Heading_Elements) | 标题表达层级与结构，供屏幕阅读器与解析器使用；**未规定"每页恰好一个 H1"**。 |

## 性能来源映射

| 站内规则 | 分级 | 官方来源 | 来源支持 / 限制的内容 |
| --- | --- | --- | --- |
| LCP / INP / CLS 良好阈值 | P2 目标；仅当 XREAL 定义发布门禁时才作为门禁 | [Search Console：Core Web Vitals 报告](https://support.google.com/webmasters/answer/9205520) | 良好：LCP ≤ 2.5s、INP ≤ 200ms、CLS ≤ 0.1；在 p75 真实用户数据上、按设备分段评估。 |
| 字段数据 vs 实验室数据 | P2 | [web.dev：Web Vitals](https://web.dev/articles/vitals) | 字段数据反映真实访问；实验室工具诊断可复现条件。单次 Lighthouse/DevTools 不等于字段数据达标。 |
| LCP 候选发现与优先级 | P2/P3 | [web.dev：优化 LCP](https://web.dev/articles/optimize-lcp) | 支持识别真实 LCP 资源、使其可发现、避免懒加载；正确动作取决于观测到的 LCP 元素与瀑布图。 |
| CLS 稳定性 | P2 | [web.dev：优化 CLS](https://web.dev/articles/optimize-cls) | 支持预留空间、避免意外位移；未强制特定 CSS 单位或视口策略。 |
| INP 响应性 | P2 | [web.dev：优化 INP](https://web.dev/articles/optimize-inp) | 支持减少长任务与交互延迟；需诊断交互及其处理/渲染阶段。 |
| 响应式图片与尺寸 | P2 | [Next.js Image 组件](https://nextjs.org/docs/app/api-reference/components/image) | 使用匹配已安装 Next.js 版本的框架行为。Next.js 16 弃用 `priority`，改用 `preload`；不要无差别加 preload。 |
| App Router 的 metadata 实现 | P1/P2 | [Next.js Metadata API](https://nextjs.org/docs/app/api-reference/functions/generate-metadata) | `metadata` 与 `generateMetadata` 是 Server Component 导出；metadata 按路由段合并，嵌套对象可能被替换；核实版本行为。 |
| 视频加载与媒体提示 | P2/P3 | [MDN：video 元素](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/video) | `preload` 是提示，浏览器行为不一；按实际体验与度量选择 poster、preload、autoplay 与源变体。 |

## 不得夸大的规则

- Google **不要求**每页恰好一个 H1。清晰的标题层级是语义与无障碍建议；多个 H1 不自动构成 SEO 违规。
- Google **未发布** title/description 的普遍固定字符数上限。写简洁有用的文案，并观察搜索中的实际展示。
- `x-default` 是可选项，最适合作为兜底目标（通常是语言选择页）。
- JSON-LD **不保证**富结果展示，不得描述为直接排名加分。
- AVIF/WebP 是格式选项，**非 Google 强制**；按浏览器支持、视觉质量、编码成本、CDN 支持与实际传输字节来选择。
- 不要预加载每个 hero 图或视频；仅在浏览器会较晚发现确认的关键资源时才 preload，避免竞争性预加载。
- Core Web Vitals 通过**不保证**排名位置；将其视为用户体验指标与更广泛 Search 系统的一部分。
- 实验室分数不能替代 CrUX / Search Console 字段数据；对比时需记录设备、缓存状态、视口、节流与重复次数。

## 复核与更新流程

1. 改规则时，定位其来源行，只引用/转述来源实际说了什么。
2. 重新核对官方文档与项目已安装依赖版本。
3. 在变更记录中写明日期、改动规则、理由与受影响文件。
4. XREAL 专有约束与外部平台要求分开维护。
5. 官方指引含糊或属取舍时，降级为 P2/P3 并要求人工复核，不要臆造确定性。
