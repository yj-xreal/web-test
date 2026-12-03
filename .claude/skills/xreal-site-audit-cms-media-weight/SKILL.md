---
name: xreal-site-audit-cms-media-weight
description: 巡检 xreal-site 线上页面从 CMS（Strapi，媒体主机 cms-media.xreal.com）实际加载的图片与视频体积，按预算判定超标严重度并给出压缩整改命令，用于削减 CMS 媒体的出口流量。当用户要检查 CMS 上传的图片/视频是否过大、CMS 媒体超标、缩小 CMS 媒体流量、或做 CMS 媒体资源审计时使用。
---

# CMS 媒体资源体积巡检

CMS（Strapi）里的图片/视频由内容字段在运行时注入，仓库源码里不存在这些 URL，所以静态扫源码扫不到。本 skill 改为**抓线上页面的渲染产物**，从 HTML 里提取 CMS 媒体主机上的图片/视频地址，再对照预算定级，输出带 ffmpeg 命令的整改清单。

**只读**：不修改任何仓库文件，不下载完整媒体文件，不上传/回写 CMS。

## 与其他两个 skill 的关系

| skill | 巡检对象 | 发现方式 |
| --- | --- | --- |
| `xreal-site-audit-media-weight` | CDN（`NEXT_PUBLIC_RESOURCE_URL`）上被源码引用的资源 | TypeScript AST 静态求值 |
| **本 skill** | CMS 媒体主机（`cms-media.xreal.com`）上被页面加载的资源 | 抓页面 HTML 提取 URL |

两者**互补、不重叠**：同一个文件走 CDN 还是走 CMS 决定它归谁管。

探测层（`probe.mjs`）与判定层（`budget.mjs` + `budgets.json`）直接**复用** `xreal-site-audit-media-weight`，所以两个 skill 的阈值、算法、判据口径永远一致，改一处两边同时生效。

## 快速开始

在仓库根目录执行：

```bash
# 默认巡检 CMS 消费页面（首页 / 门店 / 关于 / Aura / 404 页），报告打到 stdout
node .trae/skills/xreal-site-audit-cms-media-weight/scripts/audit-cms-media.mjs

# 报告落盘，并落一份原始 JSON
node .trae/skills/xreal-site-audit-cms-media-weight/scripts/audit-cms-media.mjs --out /tmp/cms.md --json /tmp/cms.json

# 从 sitemap 铺开巡检（覆盖各 locale 与 support / news 详情页）
node .trae/skills/xreal-site-audit-cms-media-weight/scripts/audit-cms-media.mjs --sitemap --max-pages 200 --out /tmp/cms-full.md

# 只盯某几个页面
node .trae/skills/xreal-site-audit-cms-media-weight/scripts/audit-cms-media.mjs --page /support --page /cn/aura
```

退出码：`broken + blocker > 0` 时为 `1`，可直接接进 CI。`2` 表示巡检本身失败。

## 选项

| 选项 | 默认 | 说明 |
| --- | --- | --- |
| `--base <url>` | `https://www.xreal.com` | 站点地址。指测试环境即可巡检测试环境的 CMS 内容 |
| `--page <path>` | 见下 | 巡检指定页面路径，可重复；**给了就不再用默认页面集** |
| `--sitemap` | 关 | 从 `sitemap.xml` 递归发现页面并一并巡检（自动带 locale 前缀，覆盖详情页） |
| `--max-pages <n>` | `200` | sitemap 模式最多抓多少页 |
| `--host <host>` | `cms-media.xreal.com` | CMS 媒体主机，可重复；**给了就替掉默认主机**，换环境（如测试用 MinIO 域名）时用 |
| `--budget <file>` | 复用 CDN skill 的 | 换一套阈值文件 |
| `--out <file>` | stdout | 报告写入文件 |
| `--json <file>` | 无 | 额外输出原始结果 JSON（含每条资产探测详情、判据与出现页面） |
| `--concurrency <n>` | `5` | 页面抓取与媒体探测共用的并发 |
| `--top <n>` | `30` | 整改建议最多展开多少条，`0` 表示不限 |
| `--no-trial` | 关 | 跳过图片内存试编码，快很多但拿不到实测收益 |
| `--trial-all` | 关 | 对所有栅格图片做试编码（默认只做体积偏大或编码倍率过高的） |

默认页面集：`/`、`/stores`、`/about`、`/aura`、`/__cms_404_probe__` —— 即站内全部消费 CMS 数据的路由。最后一个是故意打到不存在的路径，用来抓 not-found 页的 sticker 图（404 响应体里仍是完整 HTML）。

## 三阶段原理

### 1 抓页面 → 提取引用（`scripts/lib/cms-inventory.mjs`）

**为什么不直连 Strapi API**：`/api/upload/files` 需要 Bearer token（`STRAPI_API_TOKEN` 只注入在 K8s Secret，仓库和本地都没有），匿名请求返回 403。渲染产物里出现的正是「线上每页真正会加载的」媒体，口径与 CDN 巡检一致，也天然覆盖了 `fixMediaUrl` 之后的最终形态（绝对 URL / 相对 URL 拼 `STRAPI_URL` 前缀）以及各 locale 的差异。

单个页面的 HTML 要扫三处，缺一不可：

| 位置 | 为什么要扫 |
| --- | --- |
| DOM 属性（`src` / `href` / `srcset` / `poster` / `og:image`…） | 裸的绝对 URL，最常见的形态 |
| `/_next/image?url=…` | 原图地址被 percent-encode 在 query 里，不解码就只能看到优化端点 |
| RSC flight 数据（`self.__next_f.push`） | 服务端组件传给客户端组件的 props 也在里面；且 JSON 串里 `/` 被转义成 `\/`，必须先还原再匹配，否则整段漏掉 |

提取后按 URL 去重，并汇总**每个资源出现在哪些页面**（这是 CMS 资源唯一的定位手段）。

### 2 探测（复用 `.../xreal-site-audit-media-weight/scripts/lib/probe.mjs`）

不下载整个文件：`HEAD` 拿体积（不给 `content-length` 时退回 `Range: bytes=0-0` 反推）；图片取头部 256KB 切片交给 `sharp` 读宽高与透明通道（WebP 自己解析 RIFF 容器头）；视频按 `ftyp`→`moov` box 链 / EBML 结构只取元数据段；图片在内存里真跑 WebP q80 与 AVIF q60 试编码取更小者（`confidence: measured`）。细节见 CDN skill 的 SKILL.md。

### 3 判定（复用 `.../xreal-site-audit-media-weight/scripts/lib/budget.mjs` + `references/budgets.json`）

每条资产按多条判据（体积 / PNG 体积 / 分辨率 / 编码倍率 bpp / 试编码收益 / BPPS…）分别定级，**最终严重度取最重的一档**。视频的模型收益不参与定级，只作参考。

## 报告怎么读

- **不可用**：页面上引用了 403/404 的 CMS 媒体——通常是 CMS 里删了档或改了权限，**先修这个**，它是线上坏图
- **严重 / 偏高 / 关注**：按最重判据分档，「命中判据」列说明是哪几条触发的
- **可省**：`≈` 后面的数字，实测（图片）或模型（视频）推算的削减量；`（模型）` 表示需转码复核
- **出现页面**：该资源被哪些页面加载。CMS 资源没有源码行号，这是唯一的定位线索；**要改就去 CMS 里改对应条目**

读的时候把**体积**和**编码倍率**分开看，它们回答不同问题：

| 体积 | 编码倍率 | 含义 | 怎么办 |
| --- | --- | --- | --- |
| 超标 | 超标 | 编码方式浪费（PNG 存照片、JPEG 近无损） | 重新导出/转码，命令已给出 |
| 超标 | 达标 | 尺寸或片长本身就大 | 降分辨率、换格式、剪短 |
| 达标 | 超标 | 体积还没到线但编码浪费 | 趁早处理 |

**CMS 图片没有 Next.js 优化兜底**：`cms-media.xreal.com` 不在 `next.config.ts` 的 `images.remotePatterns` 白名单里，站内又多处使用 `unoptimized`，所以报告里的字节数基本等于用户实际下载的体积。CMS 侧压缩的收益会 1:1 落到出口流量上。

## 已知边界

- **只能看到被引用的媒体**。CMS 里上传了但没有任何页面引用的孤儿文件扫不到——那类要用 Strapi 后台的媒体库或带 token 的 `/api/upload/files` 盘点
- **不是所有 CMS 路由都能自动发现**。默认页面集覆盖首页与四个固定路由；`/support/[slug]`、`/news/[slug]` 这类详情页要靠 `--sitemap` 或 `--page` 明确指定
- **sticker 图会出现在每一页**。not-found 的 11 张 sticker 被打进了全站共用的产物里，所以它们的「出现页面」总是全部页面，属正常现象
- **小图标的高 bpp 是误报**。几十 KB 以下的透明 PNG 图标，每像素比特数天然偏高，会命中「编码倍率」判据。要压掉这类噪声就调高 `budgets.json` 里的 `image.bitsPerPixel.info`（该阈值与 CDN skill 共用）
- **抓的是线上现状**。CMS 内容改了但页面还没 revalidate 时，报告反映的是旧内容
- 探测的是**媒体主机上的文件**，与 CMS 后台里看到的条目一一对应，但不含 `draftMode` 预览态的内容
- 图片试编码源文件上限 12MB，超过的跳过试编码（仍能做体积与分辨率判定）

## 文件构成

```
xreal-site-audit-cms-media-weight/
├── SKILL.md
└── scripts/
    ├── audit-cms-media.mjs        # CLI 入口：抓页面 → 提取 → 探测 → 判定 → 报告
    └── lib/
        └── cms-inventory.mjs      # 抓 HTML + 三处提取 + sitemap 发现 + 按 URL 去重
```

共用（不在本目录，改它们会同时影响 CDN skill）：

```
xreal-site-audit-media-weight/
├── references/budgets.json          # 阈值单一事实来源
├── references/compression-playbook.md
└── scripts/lib/
    ├── probe.mjs                    # HTTP 探测 + 容器解析 + 试编码
    └── budget.mjs                   # 判据定级 + 汇总
```
