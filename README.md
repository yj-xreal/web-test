# xreal-site-scaffold

XREAL 官网的设计脚手架。和线上站点用同一套 Next.js / Tailwind / i18n / 组件，只是没有业务页面——
设计在这里用 AI 生成新页面，开发再把它迁移进 xreal-site。

> **不要手工复制本仓库。** 它是 `xreal-site` 的导出产物，只能由 `xreal-site/scripts/export-scaffold.mjs` 生成。
> 手工复制会绕过导出期的处理（移除 Sentry / 埋点 / cookie 脚本、裁剪组件与文案、修正依赖与 lint 配置），
> 让脚手架和 xreal-site 的规则分叉。需要更新时，回到 xreal-site 重新导出。

## 环境要求

- Node.js >= 20.18.2（推荐 22）
- pnpm 10.17.1（`packageManager` 已锁定，用 `corepack enable` 即可）

## 快速开始

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

打开 `/` 是真实首页（数据来自 `src/mocks`），`/1-pro-plus` 是产品页样例，`/design-template` 是新页面模板。

> 首次 `pnpm build` 需要联网：`next/font/google` 会下载 Poppins / Barlow / Inter / Playfair Display。

## 性能巡检（Lighthouse CI）

GitHub Actions 会在构建完成后启动 Next.js standalone 产物，并扫描首页和 `/1-pro-plus/`。分数低于配置预算时先在日志中提醒，不会阻断 CI。每次 Actions 运行完成后，可在运行详情页下载 `lighthouse-reports` artifact 查看 HTML 报告。

扫描页面和预算位于 `lighthouserc.json`。此流程测量本次 PR 的构建产物；将断言级别从 `warn` 改为 `error` 可让预算超限时 CI 失败。

预算超限时，`scripts/summarize-lighthouse.mjs` 会按页面整理 Performance、LCP、FCP、TBT、CLS、Speed Index、SEO 分数、超限断言和 Lighthouse 高收益诊断项。PR 上会更新一条汇总评论，并请求 Jarvis 分析原因和建议；不会自动创建 Issue 或修改代码。

要启用 Jarvis 转发，需要在仓库 Actions secrets 中配置 `JARVIS_WEBHOOK_URL`、`JARVIS_WEBHOOK_SECRET`。如果 Jarvis webhook 只能从公司内网访问，还需要把 Actions variable `JARVIS_RUNNER` 设为可访问该服务的 runner label（xreal-site 当前使用 `github-arc-runner-inner-devops`）；否则可省略该 variable，默认使用 `ubuntu-latest`。没有配置 webhook 时仍会更新 PR 汇总评论，但不会请求 Jarvis。

## 做一个新页面

1. 从 `main` 切 `page/<slug>` 分支
2. 复制 `src/app/[locale]/design-template/` → `src/app/[locale]/<slug>/`
3. 复制 `src/components/design-template/` → `src/components/<slug>/`
4. 全局替换 `design-template` → `<slug>`、`TemplatePage` → `<Slug>Page`
5. 8 个 `messages/*.json` 补 `<Slug>Page` 文案
6. 交付前：`pnpm check:all && pnpm build`
7. 提交并推 `page/<slug>` 分支，把分支或压缩包交给迁移开发（不走 PR 合并）

## 不要做的事

- 不要改参考页 `/` 和 `/1-pro-plus`
- 不要改共享文件（`globals.css`、layout、`components/common/**`、构建配置）。确有必要时登记到 `SCAFFOLD.md`
- 不要提交密钥；`.env*` 里只有公开值

## 目录速览

| 路径                                 | 说明                                                     |
| ------------------------------------ | -------------------------------------------------------- |
| `src/app/[locale]/`                  | 路由；`page.tsx` 是首页，`design-template/` 是新页面模板 |
| `src/components/common/`             | 通用组件（只读）                                         |
| `src/components/home-2026/`、`hebe/` | 参考页组件（只读）                                       |
| `src/mocks/`                         | 脚手架专用 CMS 假数据，不会迁移                          |
| `messages/`                          | 8 个语言的文案                                           |
| `SCAFFOLD.md`                        | 交接清单                                                 |
| `.claude/skills/`                    | 与 xreal-site 同一份开发规范                             |

## 迁移（开发侧）

见 `SCAFFOLD.md` 与 `docs/cms-migration-checklist.md`。
