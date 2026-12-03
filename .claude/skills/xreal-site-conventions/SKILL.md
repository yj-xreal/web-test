---
name: 'xreal-site-conventions'
description: 'XREAL 官网开发规范，覆盖 Next.js、React、TypeScript、Tailwind、SCSS、i18n、组件、资源、CMS 与质量检查。在 xreal-site 中新增、修改或迁移落地代码时使用；旧站迁移需同时遵循 xreal-site-migration。'
---

# XREAL Site 日常开发规范

你现在是在 `xreal-site` 中开发或落地代码。遵循项目现有的 Next.js 16 App Router、React 19、TypeScript、next-intl、Tailwind CSS 4、SCSS Modules、GSAP 和 Strapi 约定。

对于旧站迁移任务，本 Skill 负责迁移结果在 `xreal-site` 中的实现方式；`xreal-site-migration` 负责原代码分析、状态映射和迁移一致性。两者需要同时遵循。

## 适用范围

本 Skill 适用于：

- 新增或修改页面、组件、hooks、services、常量和样式
- 维护项目的 i18n、资源、CMS、SEO、性能与可访问性
- 运行代码质量检查

迁移任意源项目的页面/组件到本仓库时，同时使用 `xreal-site-migration` Skill：它负责迁移流程和一致性，本 Skill 负责目标代码的工程实现规范。不要把迁移专属流程混入本 Skill。

## 新增页面：先完成需求收集

在 `src/app/[locale]/` 下新增页面或落地页时，动手前先按 `references/new-page-intake.md` 完成需求收集：盘点会话中已给的字段，**只补问缺失项**，复述「输入清单」确认后再进入实现。修改已有页面、组件、hooks、services 时跳过本步。

## 开发前

1. 先阅读目标目录中相邻页面、组件和样式的现有实现。
2. 优先复用项目已有组件、hooks、services、constants 和类型。
3. 遵循 `references/architecture.md` 的目录、分层和 TypeScript 规则。
4. 涉及 Figma 设计稿、需照稿实现时阅读 `references/design-figma.md`；涉及用户可见文案时阅读 `references/i18n.md`；涉及图片、视频或 SVG 时阅读 `references/assets.md`；用户提供本地素材目录、文件名不符合命名规则时再读 `references/asset-rename.md`；涉及 Strapi 或服务端数据时阅读 `references/cms.md`。

## 必须遵守

- 使用 `pnpm`，不要使用 npm 或 yarn。
- 使用 `@/` 路径别名；仅同目录文件使用 `./`，禁止深层相对路径。
- 使用函数组件和严格类型；Props 必须类型化。
- Server/Client 边界明确；使用状态、事件、浏览器 API 或 GSAP 的组件必须声明 `'use client'`。
- 所有用户可见文案走 i18n，所有远程资源从常量文件引用。
- 导航统一从 `@/i18n/navigation` 导入。
- 图片提供 `alt`，按钮提供可访问名称，副作用必须清理。
- 不擅自引入与当前需求无关的重构或抽象。

## 完成前

按照 `references/quality.md` 执行针对性的 lint、typecheck、测试和 `pnpm check:all` 检查，并确认没有引入硬编码文案、资源 URL、未清理的监听器或无类型 Props。
