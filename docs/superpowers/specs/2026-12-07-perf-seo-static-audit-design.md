# xreal-site 性能与 SEO 主动巡检方案

版本：v0.2 设计稿（对齐 skill 标准 + 第一层独立 webhook）
日期：2026-12-07
范围：xreal-site（先在 web-test 验证机制，再迁入）

## 1. 结论

采用 B 方案：一套报告与通知出口，两个探针，分阶段落地。

- 第一层，新增代码静态 diff 扫描：规则以 `website-agent-skills` 的 `xreal-web-standards` 和 `feature-metrics-gate` 为准，复用并扩展其 `seo-audit.mjs`，只检查本次新增的行，输出 `file:line`、规则和修改建议。第一层使用独立的飞书 bot webhook，不和 Lighthouse 告警混在一个群。
- 第二层，代表页面 Lighthouse CI：对少量代表页面做可重复的实验室测量和预算判断，覆盖 LCP、TBT、CLS 等真实指标。它回答“页面是不是变慢了”，不回答“是哪一行代码变慢”。
- 第三层，定时全站 SEO 与性能爬取：本期不实现，等前两层稳定后再做。它覆盖 CMS 内容变更、线上配置和全 locale。

关键判断：Vercel preview 默认带 noindex，SEO 分类在 preview 上不可信。因此 PR 阶段用 preview 测性能，SEO 主要靠静态规则，深度 SEO 放到线上或 uat 的定时巡检。

## 2. 目标与非目标

### 2.1 目标

- 新增代码在合入前发现性能反模式和 SEO 不合规写法，给出可执行的修改位置。
- 静态扫描的规则和级别直接对齐 skill，不自行发明标准。
- 代表页面在合入前发现真实性能回归，避免等外部用户或客户反馈。
- 告警进入现有通道：PR 评论、飞书、可选的 Jarvis 分析。
- 先提醒、后阻断；先建立基线，再设硬门槛。

### 2.2 非目标

- 不做 56 个页面乘 18 个 locale 的全量扫描。
- 不替代 CrUX、RUM、Vercel Speed Insights 等真实用户数据。
- 不替代 ESLint、Prettier、Stylelint、SonarQube。
- 不让 AI 自动改代码、自动建 Issue 或自动合并。
- 不把实验室分数当成业务 KPI。

### 2.3 反目标

- 误报过多，团队习惯性忽略告警或使用 `--no-verify`。
- 阻断所有提交，影响正常开发节奏。
- 每个 PR 都刷飞书，形成告警疲劳。
- 规则只写在文档里，没有基线、没有负责人、没有退出机制。

## 3. 现状与缺口

### 3.1 web-test 已跑通的链路

| 组件                       | 当前行为                                                                                                                                            | 评价                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `ci.yml`                   | PR 和任意分支 push 后安装依赖、`next typegen`、`check:all`、`build`，把 `public` 和 `.next/static` 复制进 standalone，LHCI 启动本地 standalone 服务 | 链路完整，可复用                            |
| `lighthouserc.json`        | 首页和 `/1-pro-plus/`，1 次采集，Performance 最低 0.70，LCP 最高 4000ms                                                                             | 页面少，单次采集波动大                      |
| 断言级别                   | 配置写 `error`，workflow 用 `continue-on-error: true`                                                                                               | 实际等价于提醒，不阻断                      |
| `summarize-lighthouse.mjs` | 按路由汇总 Performance、SEO、LCP、FCP、TBT、CLS、Speed Index、超限项和最多 3 个高收益诊断项                                                         | 结构可直接复用                              |
| 飞书                       | 仅在 PR 且 LHCI 步骤失败时发卡片，卡片包含页面汇总                                                                                                  | 触发条件依赖步骤失败                        |
| `lighthouse-jarvis.yml`    | ci 成功后下载 artifact，在 PR 维护一条汇总评论；预算超限时把签名事件转给 Jarvis                                                                     | 依赖 `workflow_run.conclusion == 'success'` |
| 文档定位                   | 实验室回归检查，不替代 RUM；阈值是演示值                                                                                                            | 定位准确                                    |

### 3.2 实测波动证据

文档记录同一套代码的两次运行：首页 Performance 一次 69、一次 64；产品页一次 97、一次 87。单次采集差 5 到 10 分，说明 1 次运行不足以作为门槛。

### 3.3 缺口

1. 测的是构建出来的页面，不是新增代码。指标退化定位不到文件行号，也不能在 commit 阶段运行。
2. 只有 2 个 scaffold 页面。xreal-site 有 56 个 `page.tsx`、18 个 locale、内容来自 CMS。
3. 没有基线。0.70 是硬编码绝对值，没有和 main 或 uat 比较。
4. 断言聚合默认是 optimistic，容易掩盖回归；当前没有显式设置。
5. SEO 只有 Lighthouse SEO 分类，很浅；preview 还有 noindex。
6. 只在 PR 跑，没有定时巡检，也没有线上监控。
7. 移植到 xreal-site 时，构建依赖 CMS、runner、preview 保护和飞书凭据都需要单独处理。

## 4. 总体设计

```text
commit / push
  |
  +-- pre-commit（warn，目标 5 秒内）
  |     +-- 静态 diff 扫描
  |
  +-- PR CI
        +-- 静态 diff 扫描（warn 或 error，目标 60 秒内）
        +-- Lighthouse CI（preview，3 次，8 个代表页）
              +-- 汇总 JSON / Markdown
                    +-- PR 评论
                    +-- 飞书（仅 error 或相对基线回归）
                    +-- Jarvis（可选，仅预算失败）
```

共用组件：

| 组件                                        | 作用                                        |
| ------------------------------------------- | ------------------------------------------- |
| `perf-seo-rules.json`                       | 规则级别、allowlist、基线指纹               |
| `xreal-web-standards/scripts/seo-audit.mjs` | 复用并扩展 `--diff` 模式，规则以 skill 为准 |
| `FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK`        | 第一层独立的飞书 bot webhook                |
| `lighthouserc.json`                         | 页面矩阵、采集次数、断言、按页面类型的预算  |
| `scripts/summarize-lighthouse.mjs`          | 页级汇总、预算结果、相对基线比较            |
| `.github/workflows/perf-seo.yml`            | 静态扫描和 Lighthouse 的统一入口            |
| 通知模板                                    | PR 评论和飞书卡片共用字段                   |
| 基线文件                                    | 存量债豁免和性能基线                        |

## 5. 第一层：静态 diff 扫描

### 5.0 规则来源：以 skill 标准为准

第一层的规则不另起一套，直接以 `website-agent-skills` 仓库为准：

| 来源                                                             | 用途                                                                                        |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `skills/xreal-web-standards/references/seo-standards.md`         | metadata、canonical/hreflang、导航、H1、可访问性、sitemap、结构化数据                       |
| `skills/xreal-web-standards/references/performance-standards.md` | 图片/视频、动画、打包、第三方脚本、缓存                                                     |
| `skills/xreal-web-standards/references/design-guidelines.md`     | 媒体体积预算                                                                                |
| `skills/feature-metrics-gate/references/repo-pitfalls.md`        | 已知事故模式：SVG base64、barrel 导入、layout 重组件、fixed + blur、阻塞 CSS、3D 同步初始化 |
| `skills/xreal-web-standards/scripts/seo-audit.mjs`               | 已有的源码静态审计实现                                                                      |

三条原则：

1. **复用优先**：`seo-audit.mjs` 已有的检查直接复用，不在新脚本里重写。新增脚本只补它没覆盖的性能规则。
2. **级别沿用 skill**：skill 里【强制】对应 error，【建议】对应 warn；新规则先 warn，稳定后再升级。报告里标明规则来源章节，方便回溯。
3. **单一事实源**：规则修改先发生在 `website-agent-skills`，再同步到 xreal-site；不允许在 xreal-site 私改规则后不回写。

### 5.1 脚本安装与版本固定

现状：xreal-site 的 `.trae/` 整体被 `.gitignore` 排除（只有少数 spec 被强制跟踪），不能作为 CI 依赖路径。`seo-audit.mjs` 默认用 `REPO_ROOT = 脚本目录向上四级` 定位仓库根，因此固定 vendor 到受版本控制的 `tools/` 目录，并给脚本加 `--root` 参数：

```text
xreal-site/tools/web-standards/scripts/seo-audit.mjs
```

所有调用都显式传 `--root <仓库根>`，不依赖脚本所在层级。

建议：

- 把 `xreal-web-standards` 以固定 commit vendor 到上述路径，记录 `SOURCE` 文件（仓库地址、commit SHA、文件哈希）。
- CI 跑 `node scripts/check-skill-sync.mjs` 校验哈希；哈希不一致就失败，避免规则悄悄漂移。
- 不推荐在 CI 运行时执行 `npx skills add`：需要访问 GitLab，凭据和网络都是额外依赖，而且版本会漂移。
- 扩展 `--diff` 模式的顺序：先在 `website-agent-skills` 改脚本并评审，再同步到 xreal-site。

### 5.2 触发位置

| 位置                    | 行为                                                                                | 耗时目标 | 是否阻断                               |
| ----------------------- | ----------------------------------------------------------------------------------- | -------- | -------------------------------------- |
| pre-commit，lint-staged | `seo-audit.mjs --root . --staged`，只扫 staged 文件的新增行                         | 5 秒内   | 不阻断，始终退出 0                     |
| PR CI                   | `seo-audit.mjs --root . --diff origin/${{ github.base_ref }}...HEAD`                | 60 秒内  | 可配置，先 warn，稳定后对 error 级阻断 |
| 全站周检                | `seo-audit.mjs --root .`（无 diff 参数）                                            | 60 秒内  | 只发日报，不阻断                       |
| 本地手动                | `node tools/web-standards/scripts/seo-audit.mjs --root . --diff origin/main...HEAD` | 60 秒内  | 不阻断                                 |

不把 pre-commit 作为唯一闸门的原因：`--no-verify` 可以绕过，新克隆的仓库不一定装了 husky，CI 才是可靠的事实源。pre-commit 只负责即时提醒。

### 5.3 扫描范围与 diff 模式

- 用 `git diff --unified=0 --diff-filter=AMR <base>...HEAD --` 取新增行。
- 文件范围：`src/**/*.{ts,tsx,scss,css}`、`messages/*.json`、`public/**`。
- 排除：`node_modules`、`.next`、生成文件、`next-env.d.ts`、测试 fixture。
- 只报新增行，历史债不重复报。
- 两类 finding：
  - 文件级检查：缺 metadata、手写 alternates、缺 `meta_title`，只对新增或修改的页面/消息文件报告。
  - 行级检查：video poster、div onClick、next/link、重依赖导入、backdrop-blur，只对新增行报告。
- 参数设计：
  - `--files <path...>`：lint-staged 直接传文件列表。
  - `--staged`：等价于对 staged 文件跑 diff。
  - `--diff <base>`：CI 用，读取 `git diff` 的新增行范围。
  - `--format text|json`：默认 text，CI 用 json；Markdown 和飞书卡片由 `tools/static-audit-report.mjs` 从 JSON 渲染，避免审计脚本承担通知格式。
- 退出码沿用现有约定：0 通过，1 存在 error，2 审计自身失败。

### 5.4 已有检查：直接复用 seo-audit.mjs

| skill 规则                          | 现有检查                                                    | 级别                         | diff 模式行为       |
| ----------------------------------- | ----------------------------------------------------------- | ---------------------------- | ------------------- |
| 新页面必须有 metadata               | 页面或祖先 layout 是否有 `generateMetadata`/`metadata`      | error；sitemap 已排除降 warn | 新增或修改页面文件  |
| 路由文件不能整页 `'use client'`     | page.tsx 首行指令且无自有 metadata                          | error                        | 新增或修改页面文件  |
| 禁止手写 alternates                 | `alternates:` 且未走 helper 或地区窄化                      | error                        | 新增或修改页面文件  |
| 站内链接用 `@/i18n/navigation`      | 检测 `next/link` 和手拼 `/${locale}/`                       | warn                         | 新增行              |
| hero 视频必须有 poster              | `<video>` 缺 `poster`，跳过属性透传组件                     | warn                         | 新增行              |
| 8 个 messages 文件补 `meta_title`   | 按 namespace 检查 `meta_title`                              | warn                         | 新增或修改 messages |
| `div`/`span` 绑 onClick 必须有 role | 无 role 的交互 div                                          | warn                         | 新增行              |
| 图片 alt                            | 已由 ESLint `jsx-a11y/alt-text` 覆盖，`pnpm lint:ci` 已执行 | error（lint）                | 不重复实现          |

`seo-audit.mjs` 的降噪约定也直接继承：跳转/存根页不查 metadata；剥离注释和字符串；属性透传组件跳过 poster；每文件只报首例 a11y。

规则依据：仓库当前有 70 个文件使用原始 `img`、35 处 `backdrop-blur`、只有 2 个文件使用 `next/dynamic`、56 个页面中 33 个调用 `generatePageMetadata`。这些是存量现状，diff 扫描只针对新增行，不会一次性报出全部历史债。

### 5.5 新增性能规则：补 seo-audit.mjs 未覆盖的部分

规则全部来自 `performance-standards.md` 和 `repo-pitfalls.md`，不是自创：

| ID  | 级别 | 规则                                                    | 检测方式                                                                                                             | 规范来源                                      |
| --- | ---- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| P1  | warn | LCP 图应 `loading="eager"` + `fetchPriority="high"`     | 新增 `img` 在 hero 目录或首屏组件缺这两个属性                                                                        | performance-standards 图片 2                  |
| P2  | warn | 非首屏图必须 `loading="lazy"` + 显式宽高或 aspect-ratio | 新增 `img` 缺 loading 或 width/height                                                                                | performance-standards 图片 3                  |
| P3  | warn | 重依赖必须动态导入                                      | 新增静态 import `three`、`three-homepage`、`three-optics`、`@react-three/*`、`gsap`、`swiper`、`ogl`、`@mediapipe/*` | performance-standards 组件与打包 2            |
| P4  | warn | 禁止嵌套 `backdrop-filter`；实色背景去掉 backdrop-blur  | className 和 CSS 文本检测                                                                                            | performance-standards 动画 2；repo-pitfalls 4 |
| P5  | warn | 第三方脚本必须声明 strategy                             | 新增 `next/script` 缺 strategy，或直接 `script` 标签                                                                 | performance-standards 第三方脚本              |
| P6  | warn | 营销页默认 ISR                                          | 新增或修改营销页缺 `revalidate`，或出现 `dynamic = 'force-dynamic'`                                                  | performance-standards 渲染与缓存              |
| P7  | warn | 新增 SVG 不得内嵌 base64 位图                           | 新增 `.svg` 含 `data:image/...;base64`，或体积 >5KB 且 `<path>` 很少                                                 | repo-pitfalls 1                               |
| P8  | warn | 不要新增 `@/assets/svg` barrel 导入                     | 新增 `from '@/assets/svg'` 的整桶导入                                                                                | repo-pitfalls 2                               |
| P9  | warn | 全局 layout 不得静态挂载重客户端组件                    | `src/app/[locale]/layout.tsx` 新增静态 import 的重组件                                                               | repo-pitfalls 3                               |
| P10 | warn | 新增资源体积预算                                        | 新增图片 >300KB（首屏）或 >200KB（非首屏），视频 >5MB（hero）或 >2MB（背景）                                         | design-guidelines 体积预算                    |
| P11 | warn | 新增第三方或分析脚本走统一入口                          | 直接使用 `gtag`、`dataLayer`、`posthog`                                                                              | performance-standards 第三方脚本              |

P6 的“缺 revalidate”只在营销页新增时提示；blog/news/support 的 60 秒是现有约定，不要求新增。

### 5.6 输出与退出码

```json
{
  "version": 1,
  "skill": { "name": "xreal-web-standards", "commit": "<sha>" },
  "summary": { "error": 1, "warn": 2 },
  "findings": [
    {
      "rule": "seo-audit:metadata",
      "source": "seo-standards.md#metadata",
      "severity": "error",
      "file": "src/app/[locale]/example/page.tsx",
      "line": 1,
      "message": "页面无自有 metadata",
      "hint": "导出 generateMetadata 并委托 generatePageMetadata"
    }
  ]
}
```

- pre-commit 每条一行，最后汇总，不阻断。
- CI 生成 Markdown，更新 PR 里带 marker 的评论；error 级同时发第一层 webhook。
- 卡片限制条目数量，默认前 10 条，完整内容放 artifact。

### 5.7 第一层的飞书 bot webhook

第一层单独使用一个新的飞书自定义机器人 webhook，不和 Lighthouse 告警混在同一个群或同一条卡片流里。

- 仓库 Secret：`FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK`。
- 群：新建或指定一个“官网静态巡检”群或话题，只接收静态扫描和全站周检结果。
- 触发策略：
  - PR CI 出现 error：立即发卡片。
  - PR CI 只有 warn：只更新 PR 评论；如需推送，按日汇总一次，不逐 PR 发。
  - pre-commit：只在本机终端输出，不发 webhook。
  - 全站周检：发一条日报，包含 error/warn 数量、Top 10 规则和规则版本。
- 卡片字段：规则版本（skill commit）、error/warn 数、Top 10 findings（规则 ID、file:line、message、hint）、PR/commit/run 链接、artifact 链接。
- 去重：按 `commit + rule + file + line` 生成指纹；同一 commit 的同一 finding 只发一次。
- 限长：卡片最多 10 条明细，完整 JSON/Markdown 放 artifact。
- 和 Lighthouse 的区别：第一层用这个新 webhook；第二层继续用现有的 `FEISHU_BOT_WEBHOOK` 或 xreal-site 现有飞书应用模板。

### 5.8 存量债与豁免

- 只扫新增行，历史文件不重报。
- 确实需要保留的，写入 `perf-seo-rules.json` 的 allowlist，必须带规则 ID、文件、原因、负责人、过期时间，默认 90 天。
- 不接受按目录整体关闭规则。
- 文件被大范围重写时，用归一化代码片段的哈希做指纹，避免把旧债当成新债。

### 5.9 误报控制

- 前两周只开 warn，每周看一次误报，记录规则调整。
- 目标：稳定后误报率低于 20%。
- 每条规则都要有明确的修改建议，不能只报错。
- 规则变更走一次小范围评审，避免规则本身成为噪音源。

## 6. 第二层：Lighthouse CI

### 6.1 测量环境选择

| 方案                | 优点                                             | 缺点                                                                      | 建议                             |
| ------------------- | ------------------------------------------------ | ------------------------------------------------------------------------- | -------------------------------- |
| 打 Vercel preview   | 使用真实环境变量和 CMS，不用重复构建，最接近线上 | preview 可能有访问保护；preview 默认 noindex；需要发现 URL 并等待部署完成 | 性能、无障碍、最佳实践用 preview |
| CI 本地构建         | 自包含，不受 preview 保护影响                    | 需要 CMS 凭据；构建时间长；字体和资源下载；本地构建与线上可能有差异       | 作为 preview 不可用时的退路      |
| 线上或 uat 定时扫描 | SEO 可信，覆盖 CMS 内容                          | 不是每个 PR 都有，反馈晚                                                  | SEO 深度检查放这里               |

关键约束：Vercel preview 默认返回 noindex，Lighthouse 的 `is-crawlable` 会失败，SEO 分类不可信。所以 PR 阶段不把 SEO 分数当门槛，SEO 由静态规则和线上定时爬取负责。

### 6.2 numberOfRuns

- LHCI 默认就是 3 次。建议保持 3 次，不要用 1 次。
- 理由：web-test 同一份代码首页出现过 69 和 64，单次波动足以让门槛误判。
- 必须显式设置 `aggregationMethod: "median"`。LHCI 的默认值是 `optimistic`，会偏向最容易通过的那次，掩盖回归。
- 成本估算：8 个页面乘 3 次等于 24 次采集，preview 模式下每次约 20 到 40 秒，总共约 8 到 15 分钟。可以按页面分组拆成两个 job，或者先减到 6 个页面，但不要减到 1 次。
- 基线任务和 PR 任务必须使用相同的次数、设备、节流和页面集合，否则数字不可比。

### 6.3 页面矩阵

第一版建议 8 个页面，覆盖模板而不是穷举路由：

| 编号 | URL 路径           | 覆盖内容                      | 预算侧重          |
| ---- | ------------------ | ----------------------------- | ----------------- |
| 1    | `/us/`             | 英文首页，three.js 和首屏动效 | TBT、JS 体积、LCP |
| 2    | `/jp/`             | CJK 字体和非英文首页          | 字体、LCP、CLS    |
| 3    | `/1-pro-plus/`     | 产品详情模板                  | LCP、图片、CLS    |
| 4    | `/aura/`           | 重交互页面                    | TBT、JS 体积      |
| 5    | `/blog/`           | CMS 列表页                    | LCP、图片、第三方 |
| 6    | `/support/`        | 支持列表页                    | 首屏、第三方      |
| 7    | `/privacy-policy/` | 静态法务页                    | CLS、文本渲染     |
| 8    | `/stores/`         | 地图和门店定位                | 第三方脚本、TBT   |

写 URL 的规则：

- 用绝对 URL，带协议和域名；preview 的 base URL 由 workflow 注入，不写死在配置里。
- 路径统一带结尾斜杠，和 canonical 保持一致。
- 显式写 locale，比如 `/us/`、`/jp/`，不要只写根路径 `/`。根路径会触发客户端 IP 跳转，影响测量稳定性。
- 不带查询参数、不带登录态、不选个性化页面。
- 动态详情页只选 1 个稳定 slug；CMS 删除该内容时同步更新矩阵。

是否全量：不做全量。原因：

- 56 个页面乘 18 个 locale 乘 3 次，runner 时间和成本不可接受。
- 同模板页面共享组件，重复测量收益很低。
- CMS 内容差异大，全量会让阈值难以统一。
- 正确做法是新模板加 1 个代表页；新 locale 只有在布局、字体或第三方脚本不同时才加；全量覆盖交给第三阶段的定时爬取抽样。

### 6.4 断言建议

原则：以指标为主，分类分数为辅。Performance 分类分数受多项审计影响，波动比单个指标大。

| 断言                                 | 初始 warn | 初始 error | 目标值                     | 说明                                                |
| ------------------------------------ | --------- | ---------- | -------------------------- | --------------------------------------------------- |
| `categories:performance`             | 0.80      | 0.70       | warn 0.90 / error 0.80     | 分类分数只做兜底                                    |
| `largest-contentful-paint`           | 3000ms    | 4000ms     | warn 2500ms / error 3000ms | Core Web Vitals 良好线是 2500ms，实验室移动端先放宽 |
| `total-blocking-time`                | 800ms     | 1200ms     | warn 300ms / error 600ms   | 首页重交互可单独放宽，产品页收紧                    |
| `cumulative-layout-shift`            | 0.05      | 0.10       | 0.05 / 0.10                | 良好线是 0.10                                       |
| `first-contentful-paint`             | 2000ms    | 3000ms     | warn 1800ms / error 2500ms | 良好线是 1800ms                                     |
| `speed-index`                        | 3400ms    | 5800ms     | 3400ms / 4500ms            | 良好线是 3400ms                                     |
| `categories:accessibility`           | 0.90      | 0.80       | 0.95 / 0.90                | 和 SEO 有重叠，比如 alt、链接文本                   |
| `categories:best-practices`          | 0.90      | 0.80       | 0.95 / 0.90                | 兜底                                                |
| `categories:seo`                     | 0.95      | 0.90       | 1.00 / 0.95                | 只在非 preview 环境启用                             |
| `resource-summary:script:size`       | 1.5MB     | 2.5MB      | 按基线收紧                 | 字节数，不是 KB                                     |
| `total-byte-weight`                  | 3MB       | 5MB        | 按基线收紧                 | 总传输体积                                          |
| `resource-summary:image:size`        | 1MB       | 2MB        | 按基线收紧                 | 图片体积                                            |
| `resource-summary:font:count`        | 6         | 10         | 6 / 8                      | 字体请求数                                          |
| `resource-summary:third-party:count` | 8         | 12         | 8 / 10                     | 第三方请求数                                        |
| `dom-size`                           | 1500      | 2500       | 1500 / 2000                | DOM 节点数                                          |
| `server-response-time`               | 600ms     | 1000ms     | 600ms / 800ms              | preview 和 Vercel 波动较大，先 warn                 |

SEO 审计项（只在线上或 uat 启用）：`document-title`、`meta-description`、`hreflang`、`canonical`、`is-crawlable`、`robots-txt`、`image-alt`、`link-text`，目标都是 `minScore: 1`。

补充说明：

- `resource-summary:<type>:size` 的单位是字节；Lighthouse 的 `budget.json` 用 KB，不要混用。
- 如果设置 `onlyCategories`，某些不在分类里的隐藏审计可能不采集，`resource-summary` 断言会失效。要用资源预算时不要开 `onlyCategories`。
- `unused-javascript` 这类机会项没有 `numericValue`，不适合直接做数值断言；用 `resource-summary:script:size` 做体积门槛，把机会项放在报告里作为排查线索。
- 分类分数和指标都建议显式写 `aggregationMethod: "median"`。

#### 6.4.1 与 feature-metrics-gate 对齐的相对阈值

绝对阈值只是护栏，真正的回归判断用 `feature-metrics-gate` 的 WARN/BLOCK 口径，和基线比较：

| 维度             | WARN            | BLOCK                                   | 来源                                                    |
| ---------------- | --------------- | --------------------------------------- | ------------------------------------------------------- |
| LCP              | +10% 或 +150ms  | +25% 且 +300ms，或绝对值 >4s            | feature-metrics-gate 阈值                               |
| CLS              | +0.02           | +0.05 或绝对值 >0.1                     | 同上                                                    |
| INP              | >150ms 或 +50ms | >200ms                                  | 同上；Lighthouse 不测 INP，用 TBT 代理，真实 INP 看 RUM |
| 页面 JS 传输量   | +50KB           | +150KB                                  | 同上                                                    |
| 全站共享 chunk   | +30KB           | +100KB                                  | 同上                                                    |
| 新增渲染阻塞 CSS | 任何新增        | 阻塞链变长且 LCP render delay 占比 >50% | 同上                                                    |
| SEO 审计         | 新增失败项      | 强制项失败                              | seo-standards.md                                        |

说明：

- Lighthouse 的 `assert` 只做当前运行的绝对值判断；相对基线比较放在 `summarize-lighthouse.mjs` 里。
- 实验室 TBT 不能替代 INP；TBT 只作为主线程阻塞的代理指标，INP 结论以 CrUX / RUM 为准。
- 媒体预算沿用 design-guidelines：首屏图 ≤300KB、非首屏图 ≤200KB、hero 视频 ≤5MB、背景视频 ≤2MB。这些是资源级预算，Lighthouse 页面级总量只能近似。
- “页面 JS 传输量 +50KB / +150KB”更适合用构建产物或 feature-metrics-gate 判定；Lighthouse 的 `resource-summary:script:size` 是整页总量，不能直接等同新增量。

### 6.5 按页面类型分预算

用 `assertMatrix` 给不同模板不同阈值：首页和重交互页放宽 TBT 和 JS 体积，法务页和内容页收紧 CLS 和总体积。

```json
{
  "ci": {
    "collect": {
      "url": [
        "https://<preview>/us/",
        "https://<preview>/jp/",
        "https://<preview>/1-pro-plus/",
        "https://<preview>/aura/",
        "https://<preview>/blog/",
        "https://<preview>/support/",
        "https://<preview>/privacy-policy/",
        "https://<preview>/stores/"
      ],
      "numberOfRuns": 3,
      "settings": {
        "formFactor": "mobile",
        "throttlingMethod": "simulate",
        "extraHeaders": {
          "x-vercel-protection-bypass": "<token>"
        }
      }
    },
    "assert": {
      "assertMatrix": [
        {
          "matchingUrlPattern": "https://[^/]+/(us|jp)/?$",
          "assertions": {
            "categories:performance": ["warn", { "minScore": 0.8, "aggregationMethod": "median" }],
            "largest-contentful-paint": ["error", { "maxNumericValue": 4000, "aggregationMethod": "median" }],
            "total-blocking-time": ["warn", { "maxNumericValue": 1200, "aggregationMethod": "median" }],
            "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1, "aggregationMethod": "median" }],
            "resource-summary:script:size": ["warn", { "maxNumericValue": 2500000, "aggregationMethod": "median" }]
          }
        },
        {
          "matchingUrlPattern": "https://[^/]+/(1-pro-plus|aura)/?$",
          "assertions": {
            "categories:performance": ["warn", { "minScore": 0.85, "aggregationMethod": "median" }],
            "largest-contentful-paint": ["error", { "maxNumericValue": 3000, "aggregationMethod": "median" }],
            "total-blocking-time": ["warn", { "maxNumericValue": 600, "aggregationMethod": "median" }],
            "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1, "aggregationMethod": "median" }]
          }
        },
        {
          "matchingUrlPattern": "https://[^/]+/(blog|support|privacy-policy|stores)/?$",
          "assertions": {
            "categories:performance": ["warn", { "minScore": 0.85, "aggregationMethod": "median" }],
            "largest-contentful-paint": ["error", { "maxNumericValue": 3000, "aggregationMethod": "median" }],
            "total-blocking-time": ["warn", { "maxNumericValue": 600, "aggregationMethod": "median" }],
            "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1, "aggregationMethod": "median" }],
            "resource-summary:script:size": ["warn", { "maxNumericValue": 1500000, "aggregationMethod": "median" }]
          }
        }
      ]
    },
    "upload": {
      "target": "filesystem",
      "outputDir": "lighthouse-reports"
    }
  }
}
```

注意：`assertMatrix` 里没有匹配到的 URL 不会应用未匹配的规则；新增页面前先补 pattern，否则该页面不会被断言。

### 6.6 采集设置

- 设备：和 `feature-metrics-gate` 保持同一口径——移动视口 390×844@3x、touch、CPU 4 倍降速、Fast-4G（下行 1.6Mbps、上行 750Kbps、RTT 150ms）。在 `settings` 里显式写 `formFactor: "mobile"`、`screenEmulation` 和 `throttling`，不要依赖 Lighthouse 默认的 Moto G Power 模拟。桌面端如果业务需要，另开一组 URL 加 `--additive`，不要混在同一组里比较。
- 节流：`throttlingMethod: "simulate"`，比 apply 更稳定，适合 CI。Lighthouse 的 simulated 数值和 feature-metrics-gate 的 trace 数值不会完全相同，跨工具只能看趋势，不能逐 ms 对比；同一工具内必须保持口径一致。
- 报告：filesystem，artifact 保留 14 天，不生成公开链接。
- 第三方：保留真实第三方脚本，因为要测真实体验；调试时可以临时用 `blockedURLPatterns`，但不要作为基线配置。
- 预热：如果 preview 首次访问冷启动明显，可以在 LHCI 前先请求一次页面，或者把 `server-response-time` 只设为 warn。

### 6.7 基线与相对回归

LHCI 的 `assert` 只做当前运行的绝对阈值判断，不负责和上一次比较。建议两种做法：

1. 轻量方案：main 或 uat 的定时任务跑同一套矩阵，产出 `lighthouse-baseline.json`，作为 artifact 或缓存保存；PR 任务下载最新基线，在 `summarize-lighthouse.mjs` 里做相对比较。相对门槛直接采用 6.4.1 的 feature-metrics-gate 口径：LCP +10% 或 +150ms 为 WARN，+25% 且 +300ms 或绝对值 >4s 为 BLOCK；CLS +0.02 / +0.05；页面 JS +50KB / +150KB；共享 chunk +30KB / +100KB；SEO 审计新增失败项。
2. 重型方案：部署 LHCI server，用 `lhci upload --target=lhci` 保存历史，再做趋势和对比。第一版不建议。

基线文件不要自动提交到 main。可以用 artifact、Actions cache，或者单独的性能基线分支，由人和 PR 审核更新。

### 6.8 通知

- PR 评论：每个 PR 维护一条带 marker 的评论，展示页面指标、超限项、高收益诊断项和报告 artifact 链接。
- 飞书：只在 error 级或相对基线回归时发送，卡片包含页面、指标、当前值、基线值、PR 链接。不要每个 PR 都发。
- 第一层静态扫描使用独立 webhook（见 5.7），第二层 Lighthouse 使用现有 webhook 或 app 模板，两者不要混在同一个群。
- Jarvis：保留可选分析，只给建议，不自动改代码。xreal-site 已有 `forward-jarvis.yml` 在转发 PR 事件，接入前先确认不会重复评论。
- 日报或周报：第三阶段再做，汇总趋势和未处理项。

### 6.9 触发时机（web-test 实现）

| 检查                       | 触发事件                                                         | 范围                                                         | 结果去向                              | 是否阻断                                                        |
| -------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------- | --------------------------------------------------------------- |
| `ci` 里的 Lighthouse CI    | `push` 到 `main`；`pull_request` opened / synchronize / reopened | 构建当前分支或 PR 合并提交，测 2 个代表页，`numberOfRuns: 1` | Actions artifact、LHCI 日志           | 不阻断（`continue-on-error`）                                   |
| `perf-seo-static` 静态巡检 | 仅 `pull_request` opened / synchronize / reopened                | `base...HEAD` 的新增行                                       | PR 评论；error 发第一层飞书；artifact | 默认不阻断；仓库变量 `PERF_SEO_STATIC_BLOCK=true` 时 error 阻断 |
| `lighthouse-jarvis`        | `ci` 在 PR 上成功后                                              | 读取 `ci` 的 artifact                                        | PR 汇总评论；可选 Jarvis 分析         | 不阻断，不重跑 Lighthouse                                       |

补充：

- feature 分支的 `push` 不再触发 `ci`；只有 `main` 的 `push` 触发，避免同一个 commit 被 push 和 PR 事件各测一遍。xreal-site 迁移时 `push.branches` 用 `[main, uat]`。
- `ci` 和 `perf-seo-static` 都配置了 concurrency；连续推送时旧 run 会被取消，不会排队跑完。
- stacked PR 按其 base 分支上的 workflow 定义触发；workflow 合并到 `main` 后，后续 PR 以 `main` 的定义为准。
- `lighthouse-jarvis` 只消费 `ci` 产出的 artifact，不重新执行 Lighthouse。

## 7. 迁到 xreal-site 的问题与应对

| 问题                      | 现状或证据                                                                                                             | 应对                                                                                                                              | 建议决策                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| CI 构建依赖 CMS           | `STRAPI_URL` 默认 `http://localhost:1337`，xreal-site 当前没有构建 CI                                                  | 优先打 Vercel preview；退路是给 CI 配置只读 Strapi 地址和 token                                                                   | 先 preview，构建 CI 不作为第一版前提          |
| preview 访问保护          | Vercel 可能开启 Authentication 或密码保护，LHCI 会拿到 401                                                             | 关闭 preview 保护，或使用 Protection Bypass for Automation token，通过 `extraHeaders` 传入                                        | 优先申请 bypass token                         |
| preview 默认 noindex      | Vercel preview 通常返回 `x-robots-tag: noindex`，Lighthouse `is-crawlable` 失败                                        | PR 阶段不把 SEO 分类当门槛；SEO 用静态规则；深度 SEO 在线上或 uat 定时跑                                                          | 性能和无障碍在 preview，SEO 不在 preview      |
| preview URL 发现          | 需要知道某个 commit 对应的 preview 地址，并等部署完成                                                                  | 监听 `deployment_status` 事件，状态 success 时取 `environment_url`；或用 Vercel API 按 commit SHA 查询并轮询到 READY              | 用 `deployment_status`，失败再退回 Vercel API |
| runner 和 Chrome          | xreal-site 的 Jarvis 和 Sonar 使用 `github-arc-runner-inner-devops`，不一定预装 Chrome                                 | 显式安装 Chromium，或在 LHCI 设置 `chromeFlags: ["--no-sandbox"]`；确认 runner 能访问 preview                                     | 复用现有内网 runner，先做一次冒烟             |
| 页面和 locale 太多        | 56 个 `page.tsx`，18 个 locale                                                                                         | 第一版 8 个代表页；按模板加页；locale 只抽 en、jp、cn 等差异明显的                                                                | 矩阵由前端负责人确认                          |
| 根路径 IP 跳转            | `IpRedirect` 在根路径按 localStorage 或 IP 跳转到国家页                                                                | 测量显式 locale 路径，比如 `/us/`、`/jp/`，不测 `/`                                                                               | 矩阵全部使用显式 locale                       |
| 飞书凭据不一致            | web-test 用 `FEISHU_BOT_WEBHOOK`；xreal-site 现有 `feishu.yml` 用 `FEISHU_APP_ID`、`FEISHU_APP_SECRET`、模板和 chat_id | 第二层复用现有 app 凭据和新模板；第一层按 5.7 新增独立 bot webhook；两套凭据分开配置                                              | 第二层复用现有飞书应用，第一层新增 webhook    |
| skill 未安装到 xreal-site | `.trae/` 被 `.gitignore` 排除；`seo-audit.mjs` 默认按脚本目录向上四级定位仓库根                                        | 固定 commit vendor 到受版本控制的 `tools/web-standards/`，记录 `SOURCE` 和哈希；调用显式传 `--root`；CI 跑 `check-skill-sync.mjs` | 第一版就 vendor，不在 CI 运行时拉取           |
| 规则双份维护              | 规则在 `website-agent-skills`，执行在 xreal-site                                                                       | 先改 skill 再同步；xreal-site 只放配置和 allowlist，不放规则实现                                                                  | 规则变更走 skill 仓评审                       |
| 第一层独立 webhook        | 用户要求第一层新增 bot webhook                                                                                         | Secrets 增加 `FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK`，单独群；第二层继续用现有 webhook 或 app                                        | 第一层 error 即时推，warn 走日报              |
| Jarvis 重复触发           | xreal-site 的 `forward-jarvis.yml` 已转发 PR 事件                                                                      | 只在预算失败时追加分析请求，评论加 marker，避免和现有流程重复                                                                     | 第一版可先不接 Jarvis                         |
| 断言失败与通知条件        | 当前飞书靠 LHCI 步骤失败触发；改成 warn 后步骤不会失败，飞书不会发                                                     | 通知条件改成读取 `has_failures` 输出，而不是步骤 outcome                                                                          | 迁移时一并修正                                |
| 阻断与分支保护            | 第一版不应阻断                                                                                                         | 先 `continue-on-error` 和 warn；稳定后把 error 检查和 branch protection 绑定                                                      | 至少两周 warn 后再讨论阻断                    |
| 第三方脚本波动            | GTM、PostHog、客服组件受网络影响                                                                                       | 3 次采集加 median；固定设备和节流；需要时单独做“去掉第三方”的调试运行                                                             | 基线保持真实第三方                            |
| 存量债                    | 70 个文件用原始 `img`，35 处 `backdrop-blur`，大量静态 gsap 导入                                                       | 静态扫描只扫新增行；Lighthouse 阈值按真实基线设定，不按理想值                                                                     | 不要求一次性清理历史债                        |
| 报告留存和访问            | 报告可能包含内部页面和指标                                                                                             | artifact 保留 14 天，不生成公开链接；飞书卡片只放摘要                                                                             | 保持现状                                      |
| 负责人和退出机制          | 没有明确谁看告警                                                                                                       | 指定一名前端负责人每周看一次误报和回归；规则和基线变更走小评审                                                                    | 需要团队确认                                  |

## 8. 分阶段计划

| 阶段      | 内容                                                                                                                                  | 交付物                                                                                                            | 预计工作量 | 退出条件                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------ |
| 0         | 在 `website-agent-skills` 给 `seo-audit.mjs` 加 `--diff`、`--staged`、`--files`、`--format`，准备正反例 fixture；在 web-test 验证链路 | skill 仓脚本 PR、`perf-seo-rules.json`、测试样例                                                                  | 1 到 2 天  | 20 个正反例全部符合预期，pre-commit 5 秒内 |
| 1         | 固定 commit vendor 到 xreal-site，pre-commit 和 PR 只开 warn；接入第一层独立 webhook                                                  | `tools/web-standards/`、`SOURCE`、`check-skill-sync.mjs`、workflow、PR 评论、`FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK` | 2 到 3 天  | 连续两周误报率低于 20%                     |
| 2         | LHCI 打 preview，8 个页面，3 次采集，median，warn；口径对齐 feature-metrics-gate                                                      | `lighthouserc.json`、汇总脚本、artifact、飞书                                                                     | 3 到 5 天  | 3 次采集波动可接受，基线建立               |
| 3         | 相对基线回归、error 级、branch protection、线上 SEO 定时爬取、全站周检                                                                | 基线文件、定时 workflow、`audit-url.mjs` 周检                                                                     | 3 到 5 天  | 误报可控，团队同意阻断                     |
| 4（可选） | LHCI server、趋势看板、RUM 对照                                                                                                       | 历史趋势和看板                                                                                                    | 按需       | 有持续运营需求                             |

## 9. 验收标准

- pre-commit 静态扫描 5 秒内完成，PR 静态扫描 60 秒内完成。
- 规则 fixture 覆盖每条 error 和 warn 规则，正反例都通过。
- 稳定后误报率低于 20%，每条 finding 都有可执行建议。
- LHCI 每个页面 3 次采集，使用 median；同一代码多次运行的分数差异明显小于单次运行。
- 飞书只在 error 或相对基线回归时发送，PR 评论始终可查。
- 前两周不阻断任何提交；阻断必须经过团队确认。

## 10. 需要拍板的问题

1. Vercel preview 是否能提供 Protection Bypass token，或者是否关闭 preview 访问保护。
2. 第一版 8 个页面矩阵是否合适，是否替换或增加页面；谁负责维护矩阵。
3. 第一层独立 webhook 发到哪个群、用哪个机器人；第二层是否继续复用现有飞书应用。
4. 两周 warn 期由谁每周看误报，规则调整由谁评审。
5. 性能基线保存在 artifact、Actions cache，还是单独分支。
6. 第三阶段的线上 SEO 爬取是否有频率限制或需要白名单。
7. `website-agent-skills` 的同步节奏和负责人；是否接受固定 commit vendor 而不是 CI 实时拉取。

## 11. 附：本地副本

本设计稿的本地副本位于 `xreal-site/.claude/perf-seo-audit-design.md`，不进入 Git。飞书文档为评审主版本。
