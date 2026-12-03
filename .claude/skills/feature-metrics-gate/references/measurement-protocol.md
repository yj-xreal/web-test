# 测量协议（固定口径，不可混用）

统一环境：Fast-4G（下行 1.6Mbps / 上行 750Kbps / RTT 150ms）+ CPU 4× + 视口 390×844@3x mobile/touch。

## MCP 链路（LCP 四分段 / RenderBlocking / CLSCulprits）

```
emulate           → { networkConditions: "Fast 4G", cpuThrottlingRate: 4, viewport: "390x844x3,mobile,touch" }
navigate_page     → { pageId, type: "url", url }
performance_start_trace → { pageId, reload: true, autoStop: true, ignoreCache: true }
performance_analyze_insight → { pageId, insightSetId: "NAVIGATION_0", insightName: "LCPBreakdown" | "RenderBlocking" | "CLSCulprits" }
```

读取顺序：trace 摘要里的 LCP/四分段/CLS → 对 RenderBlocking 记录 CSS URL 与预估节省 → CLSCulprits 记录 shift 元素与时间戳。

## INP 采集（必须真实输入）

合成 `dispatchEvent(click)` 不产生 interactionId，MCP `evaluate_script` 测不了 INP。必须用 Playwright 真实输入（本仓 `node_modules/playwright`）：

- `page.mouse.wheel` 滚动 15 次 × 700px，间隔 90ms
- 滚动中 `page.mouse.click(195, 400)` × 6
- Event Timing：`PerformanceObserver type=event, durationThreshold:16`，收集 `interactionId>0` 的 `{name, startTime, processingStart, duration}`
- INP-like = 所有交互 duration 最大值；同时记录 input delay（processingStart - startTime）用于归因（长任务抢占 vs handler 自身慢）

## 基线管理

```bash
# 重建基线（在基线 commit 上）
git worktree add /tmp/xreal-baseline <baseline-commit>
cd /tmp/xreal-baseline && pnpm i --frozen-lockfile && pnpm build && npx next start -p 3112
node .trae/skills/feature-metrics-gate/scripts/cwv-probe.mjs --urls http://localhost:3112/us,... --out <repo>/.trae/perf-baselines/<commit>.json
git worktree remove /tmp/xreal-baseline
```

基线 JSON 结构：`{ meta: { commit, date, profile }, pages: [{ name, url, lcp, lcpBreakdown, cls, inpLike, worstInteractions[], jsBytes, chunkCount, longTasksTotalMs }] }`

## 注意事项

- 测量页面前先移除 cookie banner（`document.getElementById('main-cookie-banner')?.remove()`），否则横幅遮挡导致点击落点不稳定。
- dev server 数据一律作废（无压缩、无代码分割）。
- 每页 2–3 次取中位数；报中位数外的极值时注明。
- 共享 chunk 判定：≥2 个页面都请求的 chunk 即共享；对比基线同名角色的 chunk 体积（文件名会变，按「全页面都加载的 JS」聚合统计）。
