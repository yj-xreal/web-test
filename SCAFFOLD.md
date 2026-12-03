# 脚手架交接清单

> 这个文件是设计侧与开发侧之间唯一的交接契约。
> `## Reference pages` 由导出脚本生成，**不要手改**；`## Shared changes` 由改动共享文件的人手写。

## Reference pages

| 路由 | 入口 | 组件目录 |
|---|---|---|
| `/` | `src/app/[locale]/page.tsx` | `src/components/home-2026/**` |
| `/1-pro-plus` | `src/app/[locale]/1-pro-plus/page.tsx` | `src/components/hebe/**` |

这两页与 `src/app/[locale]/design-template/` 是样例，**永远不要迁移**，也不要修改它们来「顺手改一下公共行为」。

## Shared changes

新页面默认只能新增这些路径，**不要改共享文件**：

- `src/app/[locale]/<slug>/`
- `src/components/<slug>/`
- `messages/*.json`（只新增 key）
- `src/assets/`（只新增文件）

确实需要改共享文件（`globals.css`、layout、`components/common/**`、`next.config.ts` 等）时，在下表追加一行：

| path                  | change                         | reason               | merge-strategy |
| --------------------- | ------------------------------ | -------------------- | -------------- |
| `src/app/globals.css` | 新增 `--color-brand-mint` 变量 | 新产品页需要该品牌色 | 合并           |
| `.github/workflows/ci.yml`, `lighthouserc.json` | 构建后扫描首页与 1-pro-plus 的性能并上传报告 artifact | 验证 PR 代码的 Lighthouse 性能回归 | 合并 |

`merge-strategy` 只能填 `覆盖` / `合并` / `放弃`。
