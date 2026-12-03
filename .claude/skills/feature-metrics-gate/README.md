# feature-metrics-gate — 功能性能门禁 Skill

## 一、这是什么

项目级 Trae Skill（随仓库分发，零安装）。用于**新组件/新页面开发、或既有页面修改时**，在上线前检测开发部分对关联页面性能指标的影响，防止"功能上线、指标回退"。

诞生背景：本仓发生过全局智能客服引入 2.29MB SVG 图标、导致全站 LCP 从 ~1.4s 恶化到 ~34s 的事故——此类问题在 CR 阶段肉眼不可见，必须靠量化门禁拦截。

## 二、使用原理

Skill 本质是**给 Trae Agent 的操作手册**（非可执行程序），分析由"手册 + 工具 + Agent 推理"三者协作完成：

```
用户触发（"跑下门禁"）
   ↓
① 定范围：git diff 反查引用链 → 收敛出本次开发实际影响的路由（只测关联页，不普查）
   ↓
② 备基线：复用或用 git worktree 在基线 commit 上构建、测量并存档（.trae/perf-baselines/）
   ↓
③ 采数据：生产构建（pnpm build，dev server 无效）+ 固定口径实测
   • 腿1：Chrome DevTools MCP → LCP 四分段 / RenderBlocking / CLSCulprits 官方 insight
   • 腿2：探针脚本（Playwright 真实输入）→ LCP/INP/CLS/JS 体积/长任务数值
     （INP 必须真实输入：合成事件无 interactionId，MCP 测不了）
   ↓
④ 判定：与基线逐项对比，按阈值表给出 PASS / WARN / BLOCK
   ↓
⑤ 归因：异常走通用归因树（LCP 看四分段哪段涨 / INP 拆 input delay·processing·presentation 三段
   / CLS 查偏移链 / 资源增长反查 import 链），命中已知事故库直接给修复方案
   ↓
⑥ 报告：指标对照表；BLOCK 必附根因文件+证据+修复建议；修复后重跑至 PASS
```

**固定测量口径**（保证可对比）：Fast-4G（1.6Mbps/150ms RTT）+ CPU 4× 节流 + 移动视口 390×844，边缘数据复测取中位数。

## 三、功能清单

| 能力 | 说明 |
|---|---|
| 影响面收敛 | diff → 引用链反查 → 只测关联路由；全局组件改动会强制提示与用户确认范围 |
| 指标采集 | LCP（含四分段）、INP（最差交互+三段归因）、CLS、页面 JS 传输量/chunk 数、渲染阻塞 CSS、长任务 |
| 基线对比 | worktree 检出基线构建实测，JSON 存档可复用 |
| 三级判定 | LCP +25%且+300ms / CLS >0.1 / INP >200ms / 共享 chunk +100KB 等即 **BLOCK（不准上线）** |
| 通用归因 | 不依赖已知模式，任何新问题沿决策树定位到具体分段/资源/代码 |
| 事故模式库 | 内置 8 类本仓真实事故（base64 SVG、barrel 放大、全局挂载、隐藏毛玻璃层等），命中即出方案；库随每轮门禁自增长 |
| 全站快扫（可选） | sweep-probe.mjs 遍历全部 41 路由，仅在全站影响且用户要求时使用 |

## 四、文件结构

```
.trae/skills/feature-metrics-gate/
├── SKILL.md                       # 门禁 6 步主流程 + 阈值表 + 归因树
├── scripts/
│   ├── cwv-probe.mjs              # 深测探针（3次取中位+INP交互）
│   └── sweep-probe.mjs            # 全站快扫（每页1次）
└── references/
    ├── measurement-protocol.md    # 口径定义、MCP 参数、INP 采集、基线管理
    └── repo-pitfalls.md           # 事故模式库（持续追加）
```

## 五、前置条件（均非 skill，无需安装前置 skill）

- 项目内有 `playwright` 依赖（脚本从项目 node_modules 解析，无硬编码路径）
- Chrome DevTools MCP：**可选**——不可用时自动降级纯脚本模式，判定不受影响
- 产出物基线存 `.trae/perf-baselines/`（建议 gitignore 数据文件、保留目录）

## 六、边界（不做什么）

不做全站普查（默认）、不做线上 RUM/CrUX 分析、不分析与本次开发无关页面的存量问题、不覆盖 SEO/可访问性等非性能维度。
