# Quality

## 检查命令

```bash
pnpm format
pnpm lint
pnpm lint:styles
pnpm typecheck
pnpm test
pnpm check:all
```

`pnpm check:all` 是提交前的完整检查，包含格式、ESLint、Stylelint 和 TypeScript。只修改了样式时至少运行 `pnpm lint:styles`；只修改类型或服务时至少运行 `pnpm typecheck`；共享组件或跨模块行为变化时补充相关测试。

## 质量要求

- 图片有 `alt`，按钮有可访问名称，优先使用语义化 HTML。
- 监听器、订阅、Observer、requestAnimationFrame 和 GSAP tween 必须清理。
- 重型组件按项目模式使用 `dynamic(..., { ssr: false })`。
- SCSS class 使用 camelCase，遵循 Stylelint 属性顺序。
- 使用 Conventional Commits：`type(scope): subject`。
- 提交前确认没有未处理的 lint、类型错误、格式变化或测试失败。

## 移动端视口单位陷阱（dvh 导致整页跳动）

**症状**：移动端 Chrome 上连续上下滑动（工具栏反复收放）时，页面内容在两套几何间来回跳动——如第 7 屏 ↔ 末屏反复横跳。

**根因**：

- 全屏段落高度写成 `calc(N * var(--home-vh, 1dvh))` 这类依赖兜底值的写法，若变量从未定义，永远落到 `1dvh` 动态视口单位。
- 手机 Chrome 工具栏收放会改变动态视口高度（如 844 ↔ 750），`scrollY` 不变但整页高度按「光标以上屏数 × 视口变化」整体重排，内容就在两套几何间来回跳。

**规则**：

- 全屏段落、跑道、分屏高度的 CSS 变量必须真实定义，禁止依赖未定义变量的 dvh 兜底。
- 决定整页几何的高度单位用 `1lvh`（最大视口高度，工具栏收放时恒定）或 `100vh`，不用 `1dvh`/`1svh`；`dvh` 仅用于单屏内部、不参与整页高度计算的元素。
- 迁移旧站时若源项目用了动态视口单位或 JS 动态设置 `--vh`，落地为 `lvh` 等稳定单位，并在 diff 记录中说明该必要适配。
