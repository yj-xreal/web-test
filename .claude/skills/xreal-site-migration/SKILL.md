---
name: 'xreal-site-migration'
description: '将任意源项目（旧站、活动页、其他仓库等）的页面或组件迁移到 xreal-site，保持原逻辑、状态、默认值、资源切换和文案一致。用户明确提出迁移页面/组件到 xreal-site 时使用。'
---

# XREAL Site Migration

你现在是在把某个源项目的页面或组件迁移到 `xreal-site`。这是迁移任务，不是普通新开发；以原实现一致性为最高优先级，除非用户明确要求重构，不改变业务逻辑、默认值、状态分支、资源切换、文案或 HTML 标签。

## 触发条件

仅当用户明确要求“把某个源项目的页面/组件迁移到 xreal-site”或等价迁移任务时启用本 Skill。普通的 xreal-site 新页面、组件、样式、服务开发使用 `xreal-site-conventions`，不要加载迁移流程。

## 源项目定位

迁移源可能是任意项目（www-ipd、旧官网、活动站、其他仓库等），不要假设源项目一定是 www-ipd 或技术栈与 xreal-site 相同：

1. **确认源项目**：从用户输入或上下文确认源项目名称、仓库路径和技术栈；不确定时先问用户。
2. **先探查源项目结构**：用 Glob/Read 找到源项目对应的页面、组件、样式、资源和翻译文件，确认其框架、路由方式、i18n 方案和资源引用方式后再动手。
3. **按源项目实际技术栈读取**：不要套用 xreal-site 的目录约定去猜源项目文件位置；源项目可能是 Vue、原生 HTML、WordPress 或其他任意技术栈。
4. **建立项目间映射**：源项目的状态管理、路由、i18n、资源引用方式与 xreal-site 不同时，先列出两侧概念映射（如源项目的 store → React state、源项目的 i18n 函数 → next-intl），再迁移。

## Skill 组合关系

本 Skill 必须与 `xreal-site-conventions` 一起使用：

- 本 Skill 负责迁移过程、原实现一致性、状态映射和 diff。
- `xreal-site-conventions` 负责迁移结果在 `xreal-site` 中的目录结构、组件边界、TypeScript、样式、i18n、资源、CMS、SEO 和质量检查。

迁移时先按本 Skill 分析原代码和建立映射表，再按 `xreal-site-conventions` 完成目标代码落地。

## 强制流程

1. **确认源项目**：明确迁移源项目及其路径、技术栈，按“源项目定位”一节探查结构。
2. **先读原代码**：找到源项目对应页面、组件、样式、资源和翻译。
3. **分析状态分支**：逐个记录 if/else、三元、条件 className、条件渲染、默认参数和初始状态。
4. **建立状态映射表**：至少覆盖默认态、激活/推荐态、异常态、空态。
5. **确认默认值**：保留原实现的 props 默认值、初始 state、fallback 和排序方式。
6. **确认资源切换逻辑**：核对 region、端型、交互状态、加载状态下的图片、视频、按钮和 className。
7. **确认文案**：保持原文案逐字一致，保留标签、标点、大小写、空格和空值。
8. **迁移**：按 xreal-site 的目录、组件、服务和 i18n 约定实现，但不重写原业务语义。
9. **diff**：逐文件对比原代码与迁移结果，检查逻辑和展示差异。
10. **check**：运行针对性 lint、typecheck、测试和 `pnpm check:all`。

## 参考文档

- `references/migration-rules.md`：原码优先、状态映射、默认值与资源逻辑。
- `references/i18n-migration.md`：多语言和富文本文案的逐字迁移。
- `references/migration-checklist.md`：迁移前、中、后的验收清单。

## 禁止

- 禁止假设源项目一定是某个指定项目（如 www-ipd）或与 xreal-site 同技术栈。
- 禁止凭视觉猜测实现而不读原代码。
- 禁止只迁移主流程，忽略边界状态。
- 禁止擅自合并条件分支、修改默认值或调换资源分支。
- 禁止自行翻译、润色、简化或延后补齐其他语言。
- 禁止把本 Skill 的迁移规则加入 `xreal-site-conventions` 的普通开发流程。
