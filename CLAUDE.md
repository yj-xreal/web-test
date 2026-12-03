# xreal-site-scaffold

这是 XREAL 官网（xreal-site）的**设计脚手架**：基础设施与线上完全一致，页面内容为空。
设计侧用 AI 在这里生成新页面，开发再把这个页面迁移回 xreal-site。

**迁移只拷两样东西**：`src/app/[locale]/<slug>/` 和 `src/components/<slug>/`（外加 `messages/*.json` 新增的 key、`src/assets/` 新增文件）。
所以：**不要改共享文件**。非要改，按 `SCAFFOLD.md` 的 `## Shared changes` 登记。

## 命令

```bash
pnpm dev          # localhost:3000，打开 / 是真实首页（数据来自 src/mocks）
pnpm check:all    # format + eslint + stylelint + tsc
pnpm build        # 必须通过；首次会联网下载 next/font/google 的字体
```

## 新页面怎么做

1. 复制 `src/app/[locale]/design-template/` → `src/app/[locale]/<slug>/`
2. 复制 `src/components/design-template/` → `src/components/<slug>/`
3. 全局替换 `design-template` → `<slug>`、`TemplatePage` → `<Slug>Page`
4. 在 `messages/*.json` 8 个文件里新增 `<Slug>Page` namespace（先写英文，翻译后续补）
5. `pnpm check:all && pnpm build` 通过后，提交并推 `page/<slug>` 分支交付（不走 PR 合并）

## 硬规则

- **路由与链接**：用 `@/i18n/navigation` 的 `Link` / `useRouter` / `usePathname`，不要用 `next/link`、`next/navigation`。
- **文案**：一律走 `next-intl`（`getTranslations` / `useTranslations`），不硬编码用户可见文字；改文案要同时补 8 个语言文件。
- **样式**：Tailwind 4 + 同目录 `*.module.scss`。不要新增全局样式（`src/app/globals.css` 属共享文件）。
- **图片**：站内 CDN 资源用原生 `<img>` 并保留 `/* eslint-disable @next/next/no-img-element */`；`next/image` 只允许 `resource.xreal.com`。资源地址走 `process.env.NEXT_PUBLIC_RESOURCE_URL`，不要写死域名。
- **依赖**：不新增 npm 依赖。滚动动画用 `gsap`，其他动效用 `motion` 或 CSS。
- **目录**：页面组件放 `src/components/<slug>/`，不要塞进 `components/common`。
- **参考页**：`/`（`components/home-2026`）和 `/1-pro-plus`（`components/hebe`）是样例，**只读**。
  - 新页面以 `/1-pro-plus` 为起点参考；首页的重型 three.js 动效不要照抄进普通落地页。

## 详细规范

`.claude/skills/xreal-site-conventions/SKILL.md` 及其 `references/`（架构、资源、i18n、CSS、质量、Figma 建页、需求收集）。
开工前先读它；它和 xreal-site 用的是同一份规范。

## 禁止

- 不改 `next.config.ts`、`tsconfig.json`、eslint/stylelint 配置
- 不改 `src/components/common/**`、`NewHeader`、`NewFooter`、`src/app/layout.tsx`、`src/app/[locale]/layout.tsx`
- 不改 `src/services/**`（CMS mock 由服务层开关控制，页面代码保持与线上一致）
- 不提交任何密钥；`.env*` 只允许现有公开值
