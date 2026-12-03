# 本仓已知雷区（事故模式库，持续追加）

> 定位：门禁 Step 5 归因树的**快捷路径**——命中即直接给修复方案，跳过决策树。
> 未命中走 SKILL.md 的通用归因树。**每轮门禁发现新模式后必须追加到本文件**（模式特征 + 修复方案 + 首次发现日期），让库随门禁执行自增长。

## 1. SVG 资产内嵌 base64 位图（已发生 2 次）

- 事故：`ask-ai.svg` 2.29MB（736×1308 PNG 套壳）拖垮全站 LCP 至 34s；遗留 `White-HONSVR.svg` 111KB / `Jd.svg` 21KB / `Tmall.svg` 5KB / `Black-HONSVR.svg` 3.7KB / `TUV-*.svg` 574KB。
- 特征：`.svg` 文件 >5KB；`grep -c 'data:image/png;base64'` > 0；`<path` 数为 0 或个位数但文件巨大。
- 修复：base64 解码为 PNG 外置 → `<img>` 或静态导入；SVG 仅保留真矢量。

## 2. `src/assets/svg/index.ts` barrel 导入放大

- 全站组件 `import { X } from '@/assets/svg'`，SVGR 组件无法摇树 → 整桶进共享 chunk。
- 修复：动态 `import()` 按文件路径引入重图标；或迁出 barrel。

## 3. 全局 layout 静态挂载重客户端组件（ask-ai 事故链）

- `src/app/[locale]/layout.tsx` 静态 import 的客户端组件会进 1243/1244 个页面。
- 特征：新组件放 `src/components/common/**` 且被 layout 静态引用；依赖 react-markdown/remark-gfm（micromark 全家桶 ≈144KB chunk）。
- 修复：`dynamic(() => import(...), { ssr:false })` + `requestIdleCallback` 空闲加载（参照 `LazyCustomerServiceChat.tsx` 现成模式）。

## 4. 隐藏常驻的 fixed + backdrop-blur 层

- ChatPanel 曾用 `invisible/opacity-0` 常驻渲染（fixed z-[130] + backdrop-blur-[50px]）。
- 修复：关闭态条件渲染 `{open && <ChatPanel/>}`，挂载用双 rAF 保住过渡动画（参照 index.tsx 挂载门实现）。

## 5. 渲染阻塞 CSS 链（当前全站 render delay 76–81%）

- 8 个同步 CSS：prose 全量 29.5KB(gz)（typography 插件被全站加载）、swiper 全模块 14.5KB(gz)。
- 特征：RenderBlocking insight 预估节省 >500ms 即需处理。
- 修复方向：typography 插件下放到使用页；swiper 只 import 用到的模块；首屏关键 CSS 内联。

## 6. 滚动期 3D/gsap 同步初始化（home INP 208ms 破线）

- `IndustryFirstSection` 等 three 场景滚动进视口才初始化，主线程峰值抢占。
- 特征：INP 归因里 input delay 高（>100ms）而 handler 快 → 主线程被抢占。
- 修复：requestIdleCallback 预热 / IntersectionObserver rootMargin 提前量 / 分帧编译。

## 7. CMS banner / cookie iframe 推挤（全站 CLS 0.08 贴线）

- `advanced-banner`、`ifrmCookieBanner` 在 ~4.3s 注入推挤内容，class 不在源码（CMS 模板）。
- 修复：容器预留高度或改 overlay 不参与文档流。

## 8. hero 视频 preload="none" 且无 poster（aura 主视觉 13.3s 空白）

- LCP 达标但视觉完整度差；视频首帧不参与 LCP 候选，指标看不到此问题。
- 修复：poster 首帧图 + preload="metadata" 或 head preload。
