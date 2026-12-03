---
name: xreal-web-standards
description: XREAL 官网专属 SEO 与性能开发规范，覆盖新建页面、修改页面、审查页面三类任务。当用户要求开发或修改 xreal-site 页面、生成页面设计方案、审查 SEO/性能问题、排查 metadata/canonical/hreflang/sitemap 问题时必须使用。不用于纯文案翻译、CMS 内容运营或与官网无关的项目。
---

# XREAL Web Standards

XREAL 官网（xreal-site）的前端开发规范。任何在该仓库内的页面开发、修改、审查任务，先读本 skill，再动手。

## 工作模式

根据任务类型选择模式，规则细节在对应 reference 文件中：

| 任务 | 模式 | 必读 reference |
| --- | --- | --- |
| 设计师讨论/生成新页面方案 | Design Mode | `references/design-guidelines.md` + `templates/page-seo-brief.md` + `templates/design-to-development-handoff.md` |
| 开发实现/修改页面代码 | Development Mode | `references/seo-standards.md` + `references/performance-standards.md` + `references/i18n.md` |
| 审查页面/排查 SEO 问题 | Audit Mode | 先跑本 skill 的 audit 脚本，再对照 `references/seo-standards.md` 逐项核对 |

## 项目事实（不可自行发明的约束）

修改任何页面前，先确认这些架构事实，不要另起炉灶：

- **URL 结构**：`/{country}/{path}`，默认 locale `en` 不带前缀（`https://www.xreal.com/1s` vs `/jp/1s`）。locale 是 18 个国家 key（`en/us/uk/cn/jp/kr/th/de/fr/it/de-en/fr-en/it-en/cz-en/nl-en/es-en/au/ca`），映射见 `src/constants/regions.ts` 的 `countryLocales`。
- **Metadata**：统一走 `src/lib/seo/metadata.ts` 的 `generatePageMetadata()`。它自动产出 canonical（英文区域变体归一到无前缀主版本）、18 语言 hreflang + x-default、OG/Twitter。**禁止手写 alternates**。注：`x-default` 属本站多区域分发的**策略**（官方层面为可选），不要移除。
- **导航**：必须用 `src/i18n/navigation.ts` 导出的 `Link/router`，禁止直接 `next/link`（唯一的现存例外 `src/components/xbxa01/HeaderCommon.tsx` 不要扩散）。
- **Sitemap**：`next-sitemap.config.js` postbuild 生成；地区限定页（如 jp-only）必须同步加 exclude。
- **媒体**：`next/image` 只允许 `resource.xreal.com` 域（见 `next.config.ts`）；CMS 域图片用 `<img>` + 现有 eslint-disable 约定。
- **验证**：`pnpm check:all`（prettier + eslint --max-warnings=0 + stylelint + tsc）。改完必跑。

## 交付前必须满足

1. **新页面必须有 metadata**：导出 `generateMetadata`，委托 `generatePageMetadata({ locale, path, namespace })`，并在全部 8 个 `messages/*.json` 补 `meta_title`/`meta_description`。
2. **HTML 可索引**：核心文字内容必须在 SSR HTML 中可见，不能整页 `'use client'` + 数据加载后渲染。
3. **标题层级与语义结构**：每页设**一个主 H1**（本站约定，用于 SEO 语义与无障碍），H2/H3 按模块层级递进，禁止跳级；标题用真实 `<h1>`–`<h6>`。注：**「唯一 H1」是本站约定，非 Google 硬性要求**，多 H1 不自动构成违规（依据见 `references/official-sources.md`），但层级混乱/模块误用 h1 属要修的质量问题。
4. **可访问性与语义结构**：语义标签（`nav`/`main`/`button`/`a`，禁止 `div` 冒充交互）、图片 `alt`、表单 `label`、键盘可达、每页一个 `<main>`——这些与 SEO 是共享信号，细则见 `references/seo-standards.md` 的「可访问性与语义结构」节。
5. **跑 `pnpm check:all` 通过，且 `node .trae/skills/xreal-web-standards/scripts/seo-audit.mjs <改动范围>` 无 error**。
6. **新路由**：检查是否需要更新 `next-sitemap.config.js` 的 exclude（地区限定页）、`src/app/[locale]/layout.tsx` 不需要动（locale 级 static params 已全局生成）。

强制/建议/验证三类规则的完整清单见 `references/seo-standards.md` 的「规则分级」节。

## Audit 脚本

### 源码静态审计（本项目，主要）

审查模式第一步。扫描页面是否缺 metadata、路由是否误标 `'use client'`、是否手写 alternates、是否用了 `next/link` 而非 `@/i18n/navigation`、`<video>` 是否缺 poster、`messages/*.json` 是否缺 `meta_title`、`<div>`/`<span>` 是否绑了 `onClick` 却无 `role`（a11y）：

```bash
node .trae/skills/xreal-web-standards/scripts/seo-audit.mjs                    # 全站
node .trae/skills/xreal-web-standards/scripts/seo-audit.mjs src/app/[locale]/1s # 指定页面
```

退出码：发现 error 为 1。报告读法与判级见 `references/seo-standards.md`。

### 线上 URL 冒烟（部署后）

抓取线上 URL 返回的 HTML，检查 title/description/canonical/robots/hreflang/JSON-LD 语法，以及 H1 数量、`<main>`/`<nav>` landmark、图片 `alt`（不执行 JS，非 Lighthouse，非字段数据）：

```bash
node .trae/skills/xreal-web-standards/scripts/audit-url.mjs https://www.xreal.com/1s
```

定位与局限见 `scripts/README.md`。作为上线冒烟，不作为唯一发布门禁。

## 参考资料与模板

| 文件 | 用途 |
| --- | --- |
| `references/seo-standards.md` | SEO 规则（强制/建议/验证分级 + 常见错误对照） |
| `references/performance-standards.md` | 性能规则（CWV、媒体、打包、缓存） |
| `references/i18n.md` | locale 模型、CMS 地区逻辑、地区限定页模式 |
| `references/design-guidelines.md` | 设计阶段交付物、设计红线、体积预算 |
| `references/official-sources.md` | 规则的官方来源溯源与 P0–P3 分级、「不得夸大」清单 |
| `templates/page-seo-brief.md` | 新页面 SEO/性能需求 brief |
| `templates/design-to-development-handoff.md` | 设计 → 开发交接单 |

## 与其他 skill 的关系

- 媒体体积审计（CDN 流量）：`.trae/skills/xreal-site-audit-media-weight/`
- CMS 媒体体积审计：`.trae/skills/xreal-site-audit-cms-media-weight/`
- 媒体压缩落地：`.trae/skills/xreal-site-compress-media/`
- 新组件对页面指标的影响门禁：`.trae/skills/feature-metrics-gate/`

本 skill 管规则，上述 skill 管专项执行。
