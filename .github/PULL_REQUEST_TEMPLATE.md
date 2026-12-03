> 交付方式：推 `page/<slug>` 分支即可，不需要合并到脚手架主干。
> 如果你们在自己的仓库里用 PR，本文件可以直接作为 PR 描述。

## 页面

- [ ] 路由：`/<slug>`（文件：`src/app/[locale]/<slug>/page.tsx`）
- [ ] 组件目录：`src/components/<slug>/`
- [ ] 文案 namespace：`<Slug>Page`（8 个语言文件均已补 key）

## 交付前自查

- [ ] `pnpm check:all` 通过
- [ ] `pnpm build` 通过
- [ ] 只新增了 `src/app/[locale]/<slug>/`、`src/components/<slug>/`、`messages/*.json` 的 key、`src/assets/` 的文件
- [ ] 没有修改参考页（`/`、`/1-pro-plus`）与 `design-template`
- [ ] 没有新增 npm 依赖

## 共享文件改动

如果改了共享文件，请把 `SCAFFOLD.md` 的 `## Shared changes` 表格贴在这里；没有改动就写「无」。

| path | change | reason | merge-strategy |
| ---- | ------ | ------ | -------------- |
|      |        |        |                |
