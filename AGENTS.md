# xreal-site-scaffold

XREAL 官网的设计脚手架，基础设施与 xreal-site 一致。新页面只能新增在这四类路径里：

- `src/app/[locale]/<slug>/`
- `src/components/<slug>/`
- `messages/*.json`（只新增 key）
- `src/assets/`（只新增文件）

改了共享文件时，在 `SCAFFOLD.md` 的 `## Shared changes` 表格追加一行（path / change / reason / merge-strategy）。开发迁移时只按这张表合并。

## 必守规则

1. 路由与链接用 `@/i18n/navigation`，不用 `next/link` 或 `next/navigation`。
2. 所有用户可见文案走 `next-intl`，不硬编码；8 个语言文件同步补 key。
3. 样式用 Tailwind 4 + 同目录 `*.module.scss`；不改 `src/app/globals.css`。
4. 图片用原生 `<img>`（保留 eslint-disable 注释）或 `next/image`（仅 `resource.xreal.com`）；地址走 `NEXT_PUBLIC_RESOURCE_URL`。
5. 不新增 npm 依赖。
6. 参考页 `/`（`components/home-2026`）、`/1-pro-plus`（`components/hebe`）只读；首页重型 three.js 动效不要照抄进普通页面。

## 流程

复制 `design-template` → 改成 `<slug>` → `pnpm check:all && pnpm build` → 推 `page/<slug>` 分支交付（不走 PR 合并）。

完整规范：`CLAUDE.md` 与 `.claude/skills/xreal-site-conventions/SKILL.md`。

## 命令

```bash
pnpm dev
pnpm check:all
pnpm build
```
