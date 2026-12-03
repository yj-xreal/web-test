---
name: feature-metrics-gate
description: 新组件/新页面开发或既有页面修改时，检测开发部分对关联页面性能指标的影响。生产构建下实测关联路由的 LCP/INP/CLS 与资源体积，与基线对比给出 PASS/WARN/BLOCK 判定，防止上线后指标回退。当用户要求做上线前指标门禁、检测新功能对页面指标影响时使用。不用于全站普查、线上 RUM 分析或与本次开发无关的性能审计。
---

# Feature Metrics Gate（功能性能门禁）

在功能分支合并/上线前，量化该功能对所在页面 Core Web Vitals 的影响。所有测量**必须在生产构建上**（dev server 无效），固定口径 **Fast-4G + 4×CPU + 移动视口 390×844**。

## Step 0 影响面判定（只测关联页面，不做全站普查）

目标：找出**本次开发实际影响的路由**，只对这些页面做门禁。不相关页面不测。

```bash
git diff --name-only $(git merge-base HEAD origin/main)
```

按 diff 结果反查引用链，收敛出受影响路由：

1. **改动的是 `src/app/[locale]/<page>/**`** → 影响路由就是 `<page>` 本身
2. **改动的是某组件/工具（`src/components/**`、`src/lib/**`、`src/assets/**`、`src/hooks/**`）** → 用引用链反查：

```bash
# 找出引用了被改组件的页面（以组件名 CustomerServiceChat 为例）
rg -l "CustomerServiceChat" src/app --glob '*.tsx'
rg -l "from '@/components/common/CustomerServiceChat'" src
```

3. **组件被全局 layout 引用（全站生效）** → 属于全站影响，需用户确认测量范围（通常用户明确知道“这个组件挂在哪些页面”）；仅当无法收敛时才退回抽样：功能直接所在页 + 首页验证共享资源

**判定规则**：diff 里每个改动文件都能映射到 ≥1 个路由；映射不到任何路由的（如仅类型定义、注释、未引用文件）剔除。最终路由列表向用户确认一次再开测。

历史事故提示：全局 layout / common 组件 / assets 桶文件的改动影响面极易被低估（2.29MB SVG 事故即此），引用链反查必须做，不能只看改动文件名。

## Step 1 基线

- 优先复用 `.trae/perf-baselines/<基线commit>.json`（存在即跳过重建）。
- 没有则用 `git worktree` 检出基线，构建并测量后保存。命令序列见 [references/measurement-protocol.md](references/measurement-protocol.md)。

## Step 2 生产构建

```bash
pnpm build && npx next start -p 3111
```

## Step 3 测量

两条腿并用（本会话已验证的分工）：

1. **Chrome DevTools MCP**（LCP 四分段 + 官方 insight）：`emulate` 设口径 → `navigate_page` → `performance_start_trace(reload+autoStop+ignoreCache)` → `performance_analyze_insight` 下钻 `LCPBreakdown` / `RenderBlocking` / `CLSCulprits`。具体参数见 measurement-protocol.md。
2. **数值统一用探针脚本**（MCP 合成事件拿不到 interactionId，INP 必须真实输入）。测量集合 = Step 0 收敛出的关联路由：

```bash
# 例：本次只改了 aura 页及其私有组件
node .trae/skills/feature-metrics-gate/scripts/cwv-probe.mjs \
  --urls http://localhost:3111/us/aura \
  --out .trae/perf-baselines/<branch-or-commit>.json
```

测量集合为 1–3 页时直接深测（3 次 + INP 交互）；页面多时（4+）先每页 1 次快扫筛异常，异常页再深测。判定处于阈值边缘时每页复测 2–3 次取中位数。

## Step 4 判定阈值

| 维度 | WARN | BLOCK（不准上线） |
|---|---|---|
| LCP | +10% 或 +150ms | +25% 且 +300ms，或绝对值 >4s |
| CLS | +0.02 | +0.05 或绝对值 >0.1 |
| INP（最差交互 duration） | >150ms 或 +50ms | >200ms |
| 页面 JS 传输量 | +50KB | +150KB |
| **全站共享 chunk**（多页都加载的） | +30KB | +100KB（ask-ai 事故即此类） |
| 新增渲染阻塞 CSS | 任何新增 | 阻塞链变长且 LCP render delay 占比 >50% |

## Step 5 归因（通用决策树为主，雷区表只是快捷路径）

WARN/BLOCK 时按指标进入归因树——**不依赖已知模式，任何新问题都能定位到分支**：

**LCP 劣化 → 看四分段哪段涨了**
- TTFB 涨 → 新增 SSR 阻塞数据获取 / 动态渲染（force-dynamic）？→ 查页面/组件的数据获取
- load delay 涨 → LCP 资源发现变晚：JS 注入 `<img>`、CSS background 引图、字体？→ 对比基线瀑布中 LCP 资源的发起时刻
- load duration 涨 → 资源变大/变慢 → 对比基线同角色资源体积（图片/字体/视频）
- render delay 涨 → 新增阻塞 CSS/JS、hydration/初始化长任务占主线程？→ RenderBlocking insight + longtask 时刻对照

**INP 劣化 → 拆三段归因**
- input delay 高 → 交互时刻主线程被占 → 找 interaction 前后的 longtask 是谁（新增监听器/定时器/动画？）
- processing 高 → handler 自身变慢 → 对新功能 handler 做 profile
- presentation 高 → 渲染负担：新增 fixed 层/backdrop-filter/大 DOM/强制回流

**CLS 劣化 → CLSCulprits 偏移链**
- 偏移元素 + previous/start rect → 谁后到推挤：异步内容注入、字体替换、图片无尺寸、脚本改布局

**资源增长 → 基线对比审计**
- 新增了哪些请求 / 谁 size 变大 → 从请求名反查 diff 的 import 链（含 barrel、动态导入、CSS import）

**雷区表用法**：先扫一眼 [references/repo-pitfalls.md](references/repo-pitfalls.md)，命中已知模式直接拿修复方案；未命中走上面的树。**每轮门禁走完树找到新根因后，把新模式追加进 repo-pitfalls.md**——雷区表靠门禁执行自增长，不是封闭清单。

## Step 6 报告格式

按页面输出对照表（指标 / 基线 / 当前 / 差值 / 判定），BLOCK 必须附：根因（引用代码文件）、证据（chunk 构成或 insight 输出）、修复建议。修复后重跑本门禁直至 PASS。
