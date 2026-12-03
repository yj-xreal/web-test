# 性能规范（xreal-site）

目标：营销页 LCP ≤ 2.5s、CLS ≤ 0.1、INP ≤ 200ms（p75，分移动/桌面评估）。**字段数据（CrUX/Search Console）判结果，实验室数据（Lighthouse/DevTools）判原因**，单次本地通过不等于字段数据达标。规则基于项目已落地的优化（参考 `openspec/specs/` 中已验收的 `media-lazy-loading`、`js/css-bundle-optimization`、`animation-fps-optimization`、`observer-consolidation`、`listener-passive-optimization` spec）。改动现有页面时**先读这些 spec**，不要推翻已验收的实现。

## 规则分级

- **【强制】**：违反即 bug。
- **【建议】**：默认遵守，页面特性冲突时说明原因后可偏离。
- **【验证】**：必须实测。

## 图片（强制 + 建议）

1. `next/image` 仅用于 `resource.xreal.com` 域（`next.config.ts` remotePatterns 白名单）。CMS 图片（MinIO/COS 域）用原生 `<img>` + 文件顶部 `eslint-disable @next/next/no-img-element`（现有约定，保持一致）。
2. **LCP 图**（首屏主视觉）：`<img loading="eager" fetchPriority="high">`，参考 `src/components/home-2026/HeroSection/index.tsx`。`fetchPriority` 属性名注意 React 拼写（不是 `fetchpriority`）。若改用 `next/image`：**Next.js 16 已弃用 `priority`，改用 `preload`**，且 `preload` 只能给确认的关键资源，禁止多个 hero 竞争预加载。
3. 非首屏图片一律 `loading="lazy"` + 显式 `width`/`height`（或容器 aspect-ratio）避免 CLS。
4. 格式【建议】：优先 WebP/AVIF（推荐格式，非 Google 硬性要求）。营销大图体积预算：首屏 ≤ 300KB、非首屏 ≤ 200KB；超预算交给 `.trae/skills/xreal-site-audit-media-weight/` 的 audit 工具判定与压缩。
5. 重要信息禁止只做成图片文字（同时违反 SEO 可读性）。

## 视频（强制）

1. 首屏 hero 视频：`autoPlay muted loop playsInline preload="auto"`，其余可见区视频 `preload="metadata"`，非可见区 `preload="none"`。参考 `src/components/home-2026/HeroSection/index.tsx` 的分档策略与 HTTP 缓存复用注释。
2. 离屏视频懒加载**必须复用现有组件**，不要新写 IntersectionObserver：
   - `src/components/common/DeferredVideo.tsx`（rootMargin 360px 预加载、source 注入避免双请求）
   - `src/components/home-2026/HomeVideo/index.tsx`（`prefers-reduced-motion` + visibilitychange 暂停策略——新组件必须保留这两个行为）
   - `src/components/common/VideoAutoPlay.tsx`（0.7 可见度播放一次）
3. `muted` + `playsInline` 是移动端 autoplay 的前提，缺一不可。
4. 视频必须有 poster（封面图）【建议，hero 视频为强制】——避免视频加载前黑块与 LCP 抢占。
5. 视频体积预算与压缩走 `.trae/skills/xreal-site-audit-media-weight/` + `xreal-site-compress-media`，营销背景视频 1080p/30fps 封顶。

## 动画（强制）

1. GSAP 只动画 `transform` / `opacity`，禁止直接动画 width/height/top/left（layout thrash）。
2. 不要嵌套 `backdrop-filter`；实色/近黑背景上的 glass 效果直接去掉 backdrop-blur（详见 CLAUDE.md 的 scroll-shimmer 约定）。
3. `IntersectionObserver` 复用/合并，不要每个组件一个独立 observer（见 `observer-consolidation` spec）。
4. 事件监听（scroll/resize/touch）传 `{ passive: true }`。
5. 所有动效必须响应 `prefers-reduced-motion`【建议→营销页强制】。

## 组件与打包（强制）

1. 默认 Server Component，交互逻辑下沉为 `'use client'` 叶子组件，不要整页标 client。
2. 重依赖（three/ogl/react-webcam/@mediapipe）必须动态 import 且只在交互触发后加载，禁止进入首屏 bundle（见 `js/css-bundle-optimization` spec）。
3. 新依赖先评估体积与必要性。

## 第三方脚本（强制，改坏即事故）

| 脚本 | strategy | 原因 | 位置 |
| --- | --- | --- | --- |
| Secure Privacy CMP | `beforeInteractive` | 必须先于所有 consent-gated tracker | `src/app/layout.tsx` |
| GTM | `lazyOnload` | 拉起 ~900KB 营销脚本，保护 TBT | `src/components/common/ConditionalGTM.tsx` |
| reCAPTCHA | `afterInteractive` | 客服组件按需 | `CustomerServiceChat` |

新第三方脚本必须声明 strategy 并说明理由；consent 相关必须走 CMP 之后。

## 渲染与缓存（强制）

1. 营销页默认 ISR：`export const revalidate = 3600`（CMS 内容）或更长（纯静态）。
2. CMS 动态列表/详情（blog/news/support）参考现状用 60。
3. 禁止随手加 `dynamic = 'force-dynamic'`；真需要时在 PR 说明理由。
4. CMS 请求走 `src/services/cmsClient.ts`（自带 cache tag），新 service 挂到现有 revalidate webhook 的 tag 体系。

## 验证【验证】

1. `pnpm check:all` 通过。
2. 新页面/新组件对关联页面指标的影响，用 `.trae/skills/feature-metrics-gate/` 跑 LCP/INP/CLS 门禁对比基线。
3. 媒体体积：`.trae/skills/xreal-site-audit-media-weight/` 无 blocker 级超标。
4. 生产构建本地 `pnpm build && pnpm start` 抽查首屏 HTML（结合 SEO 验证一起做）。
