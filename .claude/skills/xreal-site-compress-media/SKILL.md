---
name: xreal-site-compress-media
description: 按巡检结论直接执行 xreal-site 的媒体压缩，图片走 sharp、视频走 ffmpeg，产出同名可直接上传的目录与清单，用于真正削减 CDN 与 CMS 的出口流量。当用户要执行压缩、批量压缩媒体、落地压缩整改、压缩 CDN 或 CMS 的图片视频时使用。不自动回写线上。
---

# 媒体压缩执行

前两个 skill 只巡检给建议，本 skill 把建议落成**真实产物**：按巡检判级挑出超标项，下载源文件，图片用 sharp 重编码、视频用 ffmpeg 转码，复核后再产出「与线上路径同构、可直接覆盖上传」的目录 + 清单。

**只写本地目录**（默认 `~/Downloads/xreal-site-compress/<时间戳>`，在仓库外，不污染 `git status`），不碰仓库源码，不上传、不回写 CDN/CMS。产物、报告、回滚副本都在这一层目录里，Finder 直接能找到。

## 与另外两个 skill 的关系

| skill | 干什么 | 是否改文件 |
| --- | --- | --- |
| `xreal-site-audit-media-weight` | 巡检源码引用的 CDN 资源，出整改清单 | 只读 |
| `xreal-site-audit-cms-media-weight` | 巡检线上页面加载的 CMS 媒体，出整改清单 | 只读 |
| **本 skill** | 按上面的结论执行压缩，产出可上传的产物与报告 | 只写本地工作目录 |
| `xreal-site-publish-media` | 读本 skill 的 `manifest.json`，覆盖到 COS、刷 EO 缓存并验证线上 | 上传 + 刷新缓存 |

阈值与参数**不另起一套**：判定复用 `budgets.json`，编码参数取自同一份 `video.targets` / `image.targets`，改一处三个 skill 同时生效。

## 快速开始

在仓库根目录执行：

```bash
# 压常量文件定义的 CDN 资源（保持原格式，同名覆盖，源码零改动）
node .trae/skills/xreal-site-compress-media/scripts/compress-media.mjs \
  src/constants/images/home.js src/constants/videos/home.js

# 先看计划不下载：谁会被处理、谁会被跳过
node .trae/skills/xreal-site-compress-media/scripts/compress-media.mjs --dry-run --format webp src/constants/images/home.js

# 转格式压到极限（WebP/AVIF 逐张取小者），产物换扩展名，报告会列出要改的引用
node .trae/skills/xreal-site-compress-media/scripts/compress-media.mjs --format auto src/constants/images/home.js

# 压 CMS 媒体：只处理 /support 下的页面
node .trae/skills/xreal-site-compress-media/scripts/compress-media.mjs \
  --cms --sitemap --page-filter /support

# 复用巡检结果，不重复探测
node .trae/skills/xreal-site-audit-media-weight/scripts/audit-media.mjs --json /tmp/media.json
node .trae/skills/xreal-site-compress-media/scripts/compress-media.mjs --from /tmp/media.json

# 每次压缩结束都会自动在 <work>/compare.html 落一份静态对比页，双击即可对比原资源与产物
# 想一次看完多个产物目录（历史上多次 run），再起本地服务：
node .trae/skills/xreal-site-compress-media/scripts/serve-compare.mjs
```

退出码：有失败条目为 `1`，压缩本身跑不起来为 `2`。

## 选项

| 选项 | 默认 | 说明 |
| --- | --- | --- |
| `--from <file>` | 无 | 直接复用巡检 skill 的 `--json` 结果，跳过一次线上探测 |
| `--cms` | 关 | 来源换成 CMS 线上页面（而不是源码引用的 CDN） |
| `--page <path>` | 默认页面集 | CMS 指定页面，可重复；给了就不再用默认页面集 |
| `--sitemap` | 关 | CMS 从 sitemap 发现页面，覆盖各 locale 与详情页 |
| `--page-filter <s>` | 无 | CMS 只保留路径包含该片段的页面（`/support` 一条就能盖住全部 locale） |
| `--max-pages <n>` | `200` | sitemap 最多发现多少页 |
| `--host <host>` | `cms-media.xreal.com` | CMS 媒体主机，可重复，换环境时用 |
| `--base <url>` | `https://www.xreal.com` | CMS 站点地址 |
| `--env <name>` | `production` | CDN 读 `.env.<name>` 的 `NEXT_PUBLIC_RESOURCE_URL` |
| `--min-severity <l>` | `warn` | 处理到哪一档：`blocker` / `warn` / `info` / `ok`（`ok` = 全量） |
| `--format <mode>` | `keep` | 图片输出：`keep` 保持原格式 / `webp` / `avif` / `auto` 取小者 |
| `--quality <n>` | 见下 | 图片质量覆盖（默认 WebP 与 JPEG 80、AVIF 60） |
| `--crf-delta <n>` | `0` | 视频 CRF 微调；画质复核不过关时用 `-2` / `-3` 重压 |
| `--limit <n>` | `0` | 最多处理多少条 |
| `--keep-bigger` | 关 | 产物没变小时也保留（默认丢弃，不让白传的产物混进上传目录） |
| `--budget <file>` | 复用 CDN skill 的 | 换一套阈值文件 |
| `--work <dir>` | `~/Downloads/xreal-site-compress/<时间戳>` | 工作目录，`src/` 存源文件即回滚副本 |
| `--out <dir>` | `<work>/out` | 产物目录，目录结构复刻线上路径 |
| `--report <file>` / `--manifest <file>` | `<work>/report.md` / `<work>/manifest.json` | 报告与机器可读清单 |
| `--no-preview` | 关 | 跳过生成 `<work>/compare.html` 对比页（默认生成：双击即可对比原资源与产物） |
| `--max-source-mb <n>` | `64` | 单个源文件体积上限，护栏用 |
| `--concurrency <n>` | `5` | 探测/抓页并发（编码是串行的，避免抢 CPU） |
| `--dry-run` | 关 | 只列计划 |

scope 写法与 `xreal-site-audit-media-weight` 一致：目录 / 源文件 / glob，不传即全站。

## 流程

### 1 计划

来源三选一：`--from` 复用巡检 JSON、`--cms` 抓页面、默认扫源码。走一遍与巡检相同的探测 + 判定，再按 `--min-severity` 挑出要动的条目，并逐条决定能不能压：

- **图片**：`sharp` 不支持的（SVG）跳过——SVG 是文本，收益在 CDN 的 gzip/brotli，重编码无意义
- **视频**：先算 BPPS，**已达标的片子直接跳过**。这类资产是「片子长」而不是「编码浪费」，重压一遍产物反而可能更大（判据见 `compression-playbook.md` 第三节）
- **视频**：本机没有 `ffmpeg` 时全部跳过并在报告里给安装命令（`brew install ffmpeg`）
- **不可用资源**（403/404）：先修可用性，不参与压缩

### 2 下载

源文件落到 `<work>/src/<相对路径>`，这份就是**回滚副本**，所以不再额外备份。下载带体积护栏（`--max-source-mb`），并记录 sha256。

### 3 压缩

图片（`lib/image.mjs`）：

- 长边超过 `image.targets.longEdgeCap`（2880px）先缩再压，顺序固定「原图 → 缩放 → 编码」，避免二次损失
- `keep`：原格式重编码。JPEG 走 mozjpeg、PNG 走无损优化（`compressionLevel 9`）、WebP/AVIF/GIF/TIFF 各按原格式参数
- `webp` / `avif` / `auto`：转格式；`auto` 会把 WebP 与 AVIF 都编一遍取更小者。透明通道由 WebP/AVIF 保留，不会掉成 JPEG

视频（`lib/ffmpeg.mjs`）：参数与巡检报告里的命令同源——CRF 恒定质量（不用码率目标）、`-preset slow`、长边超 1920 先缩放、帧率超 30 先降、有音轨转 AAC 128k（无音轨 `-an`）、MP4 带 `+faststart`。编码器按源 codec 选：H.264 → libx264、H.265 → libx265、AV1 → libaom-av1、WebM → libvpx-vp9，避免「用 H.264 的码率编 H.265」这种拿不到新编码器红利的情况。

### 4 复核

- **图片**：与源图算 PSNR（各自缩到同一尺寸后逐像素比，只量编码损失），并给出 bpp 前后值。PSNR 只是筛查，**低于 38dB 会在报告里标「务必肉眼复核」**
- **视频**：`ffprobe` 读产物宽高/帧率/码率，回算 BPPS 与 codec 参考上限比；仍超上限就提示调 `--crf-delta`
- **体积没变小的一律丢弃**（`--keep-bigger` 可关掉这个行为）。PNG 在 `keep` 模式下重压常常变大，这类收益只能用 `--format auto` 拿，报告里会写明
- **肉眼复核默认就有页面**：压缩结束时会在 `<work>/compare.html` 生成静态对比页（相对路径引用 `src/` 与 `out/`），浏览器打开即可逐条做滑动对比 / 并排 / 仅原图 / 仅产物，视频默认并排播放、`muted loop autoplay`。要看多个 run 的历史产物，再起 `serve-compare.mjs`——两者是同一套界面。改动扩展名的条目尤其要看——渲染尺寸变了也要确认观感没退化

### 5 产物与清单

- `<out>/` 下按线上相对路径落产物。`keep` 模式下文件名与线上完全一致，**上传即覆盖，源码零改动**
- `<work>/report.md`：结论、逐条前后对比、计划内跳过及原因、巡检预估 vs 实测、落地步骤
- `<work>/manifest.json`：机器可读，含每条资源的 URL、源/产物路径与 sha256、体积、质量校验值，可直接驱动后续批处理
- `<work>/compare.html`：静态对比页，双击就能在原资源与产物之间做滑动对比 / 并排播放，不需要起服务；`--no-preview` 可关掉

## 两种落地姿势

| 模式 | 产物 | 源码要不要改 | 适用 |
| --- | --- | --- | --- |
| `--format keep` | 同名同格式 | 不用 | 首选出货路径。上传同名覆盖 + 刷 EO 缓存即可，无回滚风险之外的额外成本 |
| `--format webp/avif/auto` | 换扩展名 | 要改引用 | 收益最大（PNG 照片、近无损 WebP 能省 90%+）。报告会列出每条要改的 `模块:行号`（CDN）或「出现页面」（CMS） |

换扩展名时**源码与 CDN 必须同时改**：先传新文件到 CDN，再改源码引用并发布，最后才删旧文件；顺序反了会线上坏图。

## 回写仍然人工

本 skill 不碰线上。产物确认后：

1. 抽帧/整图肉眼对比，重点看暗部、高光渐变、文字与细边缘（打开 `<work>/compare.html` 最快，视频默认并排播放）
2. CDN：把 `<out>/` 的相对路径原样覆盖到源站（根目录对应 `NEXT_PUBLIC_RESOURCE_URL`）。这一步和下一步可以用 `xreal-site-publish-media --apply` 直接完成（它读本 skill 的 `manifest.json`，上传 + 刷 EO + 验证）
3. CMS：在媒体库里替换对应条目，或用 Strapi 上传接口覆盖同名文件（CMS 不经 publish-media）
4. **刷新 EdgeOne 缓存**，否则线上量到的还是旧体积（`cms-media.xreal.com` 与 `resource.xreal.com` 都走 EO）
5. 复跑对应巡检确认体积真的降下来了

## 报告怎么读

| 列 | 看什么 |
| --- | --- |
| 结果 | `已压缩` / `丢弃（未变小）` / `失败` |
| 削减 | 相对源文件的削减比例；这是实测值，不是模型推算 |
| 规格 | 前 → 后；带「已缩到长边上限」说明做过缩放 |
| 质量校验 | 图片看 PSNR 与 bpp 前后值，视频看 BPPS 与所用编码器/CRF |
| 产物路径 | 相对 `<out>/` 的路径，也是上传到线上的路径 |

「巡检预估 vs 实测」表用来验证巡检的模型推算准不准：视频预估来自码率模型，实测通常更接近真实产物。

## 已知边界

- **视频强依赖本机 ffmpeg**。没装就跳过全部视频（图片不受影响），报告会写明。装好后重跑即可，不需要换参数
- **SVG 与动图不转格式**。SVG 走 CDN 传输压缩；动图（多帧 GIF）转 WebP/AVIF 风险高，转换模式下默认跳过
- **`keep` 模式压不动 PNG**。PNG 无损重压常常更大，会被丢弃。照片类 PNG 要收益就得 `--format auto`
- **PSNR 不替代肉眼**。它是全局均方误差，对高动态、暗部、文字细边缘不敏感
- **CMS 模式下会带上全站共用的 sticker 图**。它们在每页都出现，属正常现象，不是 scope 失效
- **抓的是线上现状**。源码改了但没上传 / CMS 改了但没 revalidate 时，压的是线上旧文件
- **源文件上限 64MB**（`--max-source-mb`）。超大素材需要先手工拉取
- **转换模式产出的引用清单仅供参考**，改源码与顺序仍由人执行
- **静态对比页只覆盖单次运行**：`compare.html` 用相对路径引用同一次 run 的 `src/` 与 `out/`，所以整个工作目录要一起移动或保留；要跨 run 对比就用 `serve-compare.mjs`

## 文件构成

```
xreal-site-compress-media/
├── SKILL.md
└── scripts/
    ├── compress-media.mjs        # CLI 入口：计划 → 下载 → 压缩 → 复核 → 报告 + 清单 + 对比页
    ├── serve-compare.mjs         # 本地对比服务：扫多个产物目录，并排喂给浏览器
    └── lib/
        ├── plan.mjs              # 选条目 + 决定能不能压（复用探测层与判定层）
        ├── asset-io.mjs          # URL→相对路径、下载（带护栏）、sha256
        ├── compare-page.mjs      # 对比页 HTML 生成（静态页与 serve-compare 共用）
        ├── image.mjs             # sharp 重编码 + PSNR 复核
        └── ffmpeg.mjs            # ffmpeg 检测、ffprobe 读规格、转码
```

复用（不在本目录，改它们会同时影响巡检 skill）：

```
xreal-site-audit-media-weight/
├── references/budgets.json         # 阈值与编码目标的单一事实来源
├── references/compression-playbook.md
└── scripts/lib/{inventory,probe,budget}.mjs

xreal-site-audit-cms-media-weight/
└── scripts/lib/cms-inventory.mjs   # CMS 页面发现与媒体提取
```
