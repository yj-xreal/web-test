# Architecture

## 技术栈

- Next.js 16 App Router，页面入口位于 `src/app/[locale]/`。
- React 19 函数组件与 Hooks。
- TypeScript `strict: true`，优先使用 `type` 别名。
- Tailwind CSS 4 + SCSS Modules；GSAP 用于动效。
- `next-intl` 负责 region/locale 路由和翻译。
- Strapi 服务位于 `src/services/`，使用 ISR 与 cache tags。

## 目录归属

- `src/app/`：路由页面、layout、页面级 client wrapper。
- `src/components/`：页面组件和跨页面 common 组件；组件目录提供 `index.ts` barrel。
- `src/hooks/`：可复用 React Hooks，命名为 `use<Name>`。
- `src/services/`：CMS/API 数据服务，命名为 `get<Domain>`。
- `src/constants/`：静态数据、配置、图片/视频 URL。
- `src/types/`：跨组件共享类型，并从 `src/types/index.ts` 统一导出。
- `src/utils/`：无副作用纯函数；含 JSX 使用 `.tsx`。
- `src/lib/`：SEO、analytics、Three.js 等基础设施。
- `src/assets/`：字体、SVG、图片、视频和共享样式。
- `messages/`：8 个 locale 的翻译文件。

## 页面与组件

页面默认使用 Server Component；交互逻辑拆到 client component。页面通常设置 `revalidate = 3600`，并通过 `generateStaticParams` 覆盖所有 locale。

`generateMetadata` 只能由服务端模块导出，`'use client'` 文件不能导出。

新页面一律采用方案 A：`page.tsx` 保持 server Component，内联 `generateMetadata`；需要客户端交互/浏览器 API/GSAP 的部分拆成 `'use client'` 子组件引入，不设目录级 `layout.tsx`。

- 纯内容、无客户端交互 → 单文件 server `page.tsx`，`generateMetadata` 内联。
- 有客户端交互 → server `page.tsx`（内联 `generateMetadata`）+ 拆 `'use client'` 子组件。

目录级 `layout.tsx` 仅在需要"真实共享 segment 外壳"时引入（该目录承载多个子路由、子页共享同一套 UI，如统一侧边导航/选项卡）；此时 layout 只做外壳，metadata 仍放各自的 `page.tsx`。注意：目录级 layout 的 metadata 会作用于其下所有子路由。

组件使用 PascalCase 文件名，CSS Module class 使用 camelCase。单一职责；复杂组件拆分，避免单文件持续膨胀。

## TypeScript 与导入

- Props 显式声明，纯类型使用 `import type`。
- React/Next 核心、第三方库、`@/` 内部模块、`@/assets`、样式依次导入。
- 禁止 `any`；无法避免时使用 `unknown` 与类型守卫。
- 禁止 class 组件、隐式 any 和跨层深度相对导入。
