---
name: xreal-site-audit-media-weight
description: 巡检 xreal-site 源码引用的 CDN 图片与视频体积，按预算判定超标严重度并给出可执行的压缩整改命令，用于削减 EdgeOne 出口流量。当用户要检查资源是否过大、图片或视频超标、压缩媒体资源、排查 CDN 流量与带宽成本、或做页面级资源体积审计时使用。
---

# CDN 媒体资源体积巡检

xreal-site 的营销图片/视频全部托管在 CDN（`NEXT_PUBLIC_RESOURCE_URL`），仓库里只有引用字符串。本 skill 静态解析源码拿到引用清单，再用 HTTP `HEAD` / `Range` 分段探测线上真实体积与编码参数，对照 `references/budgets.json` 定级，最后输出带 ffmpeg 命令的整改清单。

**只读**：不修改任何仓库文件，不下载完整媒体文件，不上传/回写 CDN。

## 快速开始

在仓库根目录执行：

```bash
# 全站巡检，报告打到 stdout
node .trae/skills/xreal-site-audit-media-weight/scripts/audit-media.mjs

# 只巡检单个目录 / 文件 / glob，并把报告落盘
node .trae/skills/xreal-site-audit-media-weight/scripts/audit-media.mjs --out /tmp/report.md src/constants/videos/home.js

# 同时落一份原始 JSON 供后续处理
node .trae/skills/xreal-site-audit-media-weight/scripts/audit-media.mjs --json /tmp/media.json
```

退出码：`broken + blocker > 0` 时为 `1`，可直接接进 CI。`2` 表示巡检本身失败。

## 选项

| 选项 | 默认 | 说明 |
| --- | --- | --- |
| `--env <name>` | `production` | 读 `.env.<name>` 的 `NEXT_PUBLIC_RESOURCE_URL`（回退 `.env.local` / `.env`）。对比测试环境资源用 `--env development` |
| `--out <file>` | stdout | 报告写入文件 |
| `--json <file>` | 无 | 额外输出原始结果 JSON（含每条资产的探测详情与命中判据） |
| `--concurrency <n>` | `5` | 探测并发，调高可加速但会给 CDN 压力 |
| `--top <n>` | `30` | 整改建议最多展开多少条，`0` 表示不限 |
| `--no-trial` | 关 | 跳过图片内存试编码，快很多但拿不到实测收益 |
| `--trial-all` | 关 | 对所有栅格图片做试编码（默认只做体积偏大或编码倍率过高的） |
| `--include-external` | 关 | 把非 CDN 主机的媒体也纳入统计 |

## scope 怎么写

位置参数，可传多个；**不传即全站**。支持三种写法：

- **目录**：`src/app/[locale]/home` —— 递归取其下源文件
- **单个源文件**：`src/constants/videos/home.js`
- **glob**：`src/components/**/*.tsx` —— 需要 Node 22+

scope 不是「只解析这些文件」，而是**只保留这些文件 import 图闭包内真正用到的资源**。所以给一个页面目录，得到的是该页面会加载的资源；给一个常量文件，得到的是它定义的全部资源。目录/文件写法走文件系统，不受 `[locale]` 这类 Next.js 动态段目录名的 glob 语法干扰。

## 三阶段原理

### 1 扫描（`scripts/lib/inventory.mjs`）

用 TypeScript Compiler API 静态求值，把 `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/home/hero.webp` 这类模板串还原成完整 URL。求值器支持模板串、常量引用、`+` 拼接、helper 函数调用、`||` / `??` 兜底、同值三元，并会追踪 `export ... from` 的 barrel re-export 以定位资源的真实使用方。

求不出来的引用分两类落进报告：

- `unresolved` —— 常量链断裂（跨文件循环、外部包导出等），需人工看一眼
- `dynamic` —— 由运行时变量拼出（如按 locale 或 CMS 字段拼路径），静态不可知

### 2 探测（`scripts/lib/probe.mjs`）

不下载整个文件：

- **体积**：`HEAD` 的 `content-length`；CDN 不给时退回 `Range: bytes=0-0` 从 `content-range` 反推
- **图片**：取头部 256KB 切片。JPEG/PNG/AVIF 交给 `sharp` 读宽高与透明通道；WebP 直接解析 RIFF 容器头（`VP8X` / `VP8 ` / `VP8L`），绕开解码器对截断输入的限制
- **视频**：按容器结构定位元数据段。MP4 沿 `ftyp` → `moov` 走 box 链，`moov` 在文件尾时会按 `mdat` 的 size 算偏移补一次小 Range；WebM 解析 EBML 的 `Info` + `Tracks`。从 `mvhd` 拿时长、`stsz` 拿帧数、`stsd` 拿 codec、`tkhd` 拿宽高（含竖屏 matrix 旋转的宽高互换）
- **收益**：图片在内存里真跑一次 WebP q80 与 AVIF q60 试编码取更小者（`confidence: measured`）；视频本机无 ffmpeg，用码率模型推算（`confidence: modeled`）

### 3 判定（`scripts/lib/budget.mjs` + `references/budgets.json`）

每条资产按多条判据分别定级，**最终严重度取最重的一档**。

| 类型 | 判据 | 看什么 |
| --- | --- | --- |
| 图片 | 体积 / PNG 体积 / SVG 体积 | 绝对字节数，PNG、SVG 有单独的更严阈值 |
| 图片 | 分辨率 | 长边是否超过 2880px（1440 CSS px × 2 DPR） |
| 图片 | 编码倍率 | 每像素比特数 bpp，抓「PNG 存照片」「JPEG q95」这类浪费 |
| 图片 | 试编码收益 | 实测可省比例，**仅 `measured` 参与定级** |
| 视频 | 体积 | 绝对字节数，直接对应出口流量成本。编码倍率已达标时封顶到 warn（见下） |
| 视频 | 编码倍率 | BPPS = 码率 ÷ (宽 × 高 × 帧率)，与 codec 参考上限比，跨分辨率可比 |
| 视频 | 帧率 / 分辨率 | 营销背景视频超 30fps、长边超 1920px 只提示 |

**体积判据与时长强相关**：长视频即便编码效率已达标也会超线，而这类资产转码压不出空间。所以当 BPPS 达标时，体积判据最高只判 `warn`（阈值表里的 `bytesCapByEfficiency`），让「严重超标」等价于「改编码能省」，而不是把「片子太长」也算进去。体积信号仍保留在 warn 档可见——毕竟 10MB 的片子确实要花 10MB 流量。

这类资产报告里会标注「编码倍率已达标…转码压不出空间」并**不给 ffmpeg 命令**，因为对已经编码到位的片子重压一遍，产物体积反而可能变大。

视频的模型收益**不参与定级**，只在结论里作参考——它没有真实转码验证过。

## 报告怎么读

- **不可用**：源码引用了线上不存在的资源（404/403），这是 bug 不是体积问题，优先修
- **严重超标 / 偏高 / 关注**：按最重判据分档，表里「命中判据」列说明是哪几条触发的
- **整改建议**：每条给出实测/模型可省量与直接可跑的 ffmpeg 命令。命令里的 `-crf` 按 codec 选（H.264 用 24、H.265 用 28、AV1/VP9 用 32），需要缩分辨率或降帧率时才带 `-vf`
- **未估算收益的资源**：体积没超标或没跑试编码，不给推测值

读视频条目时把**体积**和**编码倍率**两列对着看，它们分别回答不同问题：

| 体积 | 编码倍率 | 含义 | 怎么办 |
| --- | --- | --- | --- |
| 超标 | 超标 | 码率明显高于内容所需 | 转码就能省，命令已给出 |
| 超标 | 达标 | 编码没问题，纯粹是片子长 | 转码无收益，只能剪短 / 换 AV1 / 降分辨率 |
| 达标 | 超标 | 体积还没到线但编码方式浪费 | 转码收益明显，趁早处理 |

例如 720p 却跑 2.8 Mbps 的（BPPS 0.123，2.1×），转码能省一半；而 1080p 28 秒 10MB 但 BPPS 只有 0.057 的，可省空间几乎为零。

## 调整阈值

`references/budgets.json` 是判定的**单一事实来源**，脚本只读它。改阈值不需要动代码：

- 觉得太吵 → 调高对应判据的 `info` / `warn` / `blocker`
- 修了新问题想把基线收紧 → 调低
- 换压制策略 → 改 `targets`（`crfByCodec`、`longEdgeCap`、`fpsCap`），报告里的命令会跟着变

每个数字的依据、以及为什么这么取，见 `references/compression-playbook.md`。

## 已知边界

- 求不出的引用只能列出来，不能探测——`dynamic` 段需人工确认
- SVG 与 GIF 不做试编码，只按体积判级
- 试编码源文件上限 12MB，超过的图片跳过试编码（仍能做体积与分辨率判定）
- glob scope 需要 Node 22+；目录/文件 scope 在旧版本也能用
- 探测的是**当前环境 CDN 上的文件**，源码改了但没上传 CDN 时，报告反映的是线上旧资源
- 视频收益需 ffmpeg 实转后复核。本机装 `ffmpeg` 后可用 `ffprobe` 验证产物码率

## 文件构成

```
xreal-site-audit-media-weight/
├── SKILL.md
├── references/
│   ├── budgets.json                 # 阈值单一事实来源
│   └── compression-playbook.md      # 参数依据与压缩命令
└── scripts/
    ├── audit-media.mjs              # CLI 入口：扫描 → 探测 → 判定 → 报告
    └── lib/
        ├── inventory.mjs            # AST 静态求值 + import 图 + scope 过滤
        ├── probe.mjs                # HTTP 探测 + 容器解析 + 试编码
        └── budget.mjs               # 判据定级 + 汇总
```
