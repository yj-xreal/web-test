# 压缩参数与命令

本文件解释 `budgets.json` 里每个数字的来历，以及拿到巡检报告后怎么落地压缩。
阈值是**判定的唯一来源**，改这里不需要动脚本。

## 一、为什么按「编码倍率」判而不是只看体积

同样 3MB，一个 720p 15 秒的片子和一个 1080p 30 秒的片子，浪费程度完全不同。绝对体积受分辨率和时长影响，不能跨资产比较。所以引入两个归一化指标：

- **图片 bpp** = 文件字节 × 8 ÷ (宽 × 高)。含义是平均每像素花了几个 bit
- **视频 BPPS** = 码率(bps) ÷ (宽 × 高 × 帧率)。含义是平均每像素每帧花了几个 bit

这两个值在同类内容之间可比：一张普通营销照片 JPEG q80 大约 0.5–1.0 bpp；H.264 的 1080p30 背景视频，3.7 Mbps 对应 BPPS 0.06。超过参考值 1.5 倍才开始提示，2.5 倍算偏高，4 倍算严重。

**体积判据仍然是主判据**——它直接对应 EO 出口流量。编码倍率用于识别「体积还没超标但编码方式明显浪费」的资产，以及解释「体积超标到底是因为码率过高还是因为片子太长」。

## 二、图片阈值

| 判据 | info | warn | blocker | 依据 |
| --- | --- | --- | --- | --- |
| bytes | 150KB | 400KB | 1MB | 首屏 hero 图片的常见预算上限。400KB 在 4G 下约 0.8s 下载，1MB 就明显拖慢 LCP |
| pngBytes | — | 200KB | 600KB | PNG 是无损格式，照片类内容存 PNG 体积通常放大 3–10 倍 |
| svgBytes | 50KB | — | — | 矢量图标正常在几 KB；超 50KB 多半是内嵌了位图或未精简的路径 |
| longEdge | 3200px | 4096px | — | 交付上限取 2880px（1440 CSS px × 2 DPR）。3200 起提示，4096 起偏高 |
| bitsPerPixel | 1.0 | 2.0 | — | 抓近无损编码。普通照片 JPEG q80 在 1.0 以下 |

### 交付目标

- **长边上限 2880px**：覆盖 1440px 宽的桌面容器在 2× DPR 下的全宽 hero。再大对肉眼无收益
- **WebP q80**：与 JPEG q80 画质持平（SSIM 差异 < 1%），体积约为 JPEG 的 60–70%
- **AVIF q60**：体积约为 WebP 的 70–80%，但编码慢、老浏览器兼容性差

试编码就是按这两组参数在内存里真跑一次，取更小者作为 `bestBytes`。**只有跑过的资产才输出「实测可省」，其比例参与定级**；没跑过的 `savingsRatio` 保持 `null`，报告里不给推测值。

### 命令

单张，输出 WebP：

```bash
# 有 sharp-cli 时
npx sharp-cli -i hero.jpg -o hero.webp --format webp --quality 80

# 用 cwebp（通常画质/体积比更好）
cwebp -q 80 -m 6 -mt hero.jpg -o hero.webp

# 输出 AVIF
npx sharp-cli -i hero.jpg -o hero.avif --format avif --quality 60
# 或
avifenc --min 20 --max 30 -s 4 hero.jpg hero.avif
```

需要缩尺寸时先缩再压，避免先压后缩的二次损失：

```bash
npx sharp-cli -i hero.png -o hero.webp --format webp --quality 80 resize 2880
```

PNG 图标类（需要保持无损或近无损）：

```bash
pngquant --quality=70-90 --speed 1 --strip icon.png -o icon-opt.png
# 或转 WebP 无损
cwebp -lossless -z 9 icon.png -o icon.webp
```

**透明图片**（logo、PNG 图标）转 WebP 时保留 alpha 通道，别降级成 JPEG。

**注意**：如果源文件已经是 WebP/AVIF（`alreadyOptimized`），报告里的收益主要来自 AVIF 编码器对 WebP 的优势，压缩前先肉眼对比一张，确认画质可接受再批量。

## 三、视频阈值

| 判据 | info | warn | blocker | 依据 |
| --- | --- | --- | --- | --- |
| bytes | 1.5MB | 4MB | 10MB | 首页背景视频 3MB 左右是流量与观感的平衡点；10MB 基本等于放弃移动端 |
| BPPS 倍率 | 1.5× | 2.5× | 4× | 相对下方参考值。超过 1.5 倍说明码率明显高于内容所需 |
| fps | 31 | 61 | — | 营销背景视频 30fps 与 60fps 肉眼差别可忽略，但体积差一倍 |

BPPS 参考上限：

| codec | 参考 BPPS | 折算 1080p30 的码率 |
| --- | --- | --- |
| avc1 (H.264) | 0.060 | ≈ 3.7 Mbps |
| hvc1 / hev1 (H.265) | 0.045 | ≈ 2.8 Mbps |
| av01 (AV1) | 0.040 | ≈ 2.5 Mbps |
| vp09 (VP9) | 0.045 | ≈ 2.8 Mbps |

H.265/AV1 的参考值更低，是因为同等画质下它们的码率本来就该更低——用 H.264 的码率去编 H.265，等于没拿到新编码器的红利。

### 体积判据为什么要按编码倍率封顶

体积阈值（1.5 / 4 / 10 MB）量的是**出口流量成本**，它跟时长强相关：一条 30 秒的片子即便编码得无可挑剔，也会比 5 秒的片子大好几倍，很容易越过 blocker 线。但这类资产**转码压不出空间**——目标码率已经高于实际码率，重压一遍产物体积反而可能变大。

所以 `bytesCapByEfficiency` 规定：BPPS 达标时，体积判据最高只判 `warn`。这样「严重超标」重新等价于「改编码能省」，CI 退出码也不会被长视频污染；体积信号本身仍保留在 warn 档，因为流量确实是要花的。

落地上这两类问题的处置完全不同：

- **浪费型**（BPPS 超标）→ 按下面的命令转码，`-crf` 是恒定质量，不会为了达标牺牲画质
- **时长型**（BPPS 达标但体积大）→ 转码无用。可选项：剪短片子、换 AV1（同画质再省 20–30%）、降分辨率/帧率、或产品侧做懒加载与可见即播

注意这里的压缩**从不使用码率目标**（没有 `-b:v`、没有两遍编码）。画质由 `-crf` 锁定，产物体积是结果而不是目标，所以时长差异不会导致「为了压到某个体积而失真」。

### 交付目标

| 参数 | 值 | 说明 |
| --- | --- | --- |
| 长边上限 | 1920px | 全宽背景视频在 1440px 容器里，1080p 足够；再高浪费 |
| 帧率上限 | 30fps | 超过就降到 30 |
| CRF | avc1: 24 / hvc1·hev1: 28 / av01·vp09: 32 | CRF 是恒定质量模式，数值越低画质越高。这几个值对应「肉眼看不出与源片差异」的档位 |
| preset | slow | 编码慢一倍，体积省 5–10%。CRF 模式下不影响画质，只影响耗时 |
| 音频 | AAC 128kbps | 背景视频通常静音或只有环境音，128k 足够；能去音轨就直接 `-an` |
| faststart | 开启 | 把 `moov` 移到文件头，浏览器可以边下边播，否则要等下完整个文件才能起播 |

### 命令

报告里的命令是这个模板的实例，直接复制到能访问源文件的机器上执行：

```bash
ffmpeg -y -i input.mp4 \
  -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p \
  -c:a aac -b:a 128k \
  -movflags +faststart \
  out-input.mp4
```

需要缩分辨率时，`-vf` 用条件缩放，横竖屏都不会被拉变形：

```bash
-vf "scale='if(gt(iw,ih),min(1920,iw),-2)':'if(gt(iw,ih),-2,min(1920,ih))'"
```

需要降帧率时叠加：

```bash
-vf "scale='if(gt(iw,ih),min(1920,iw),-2)':'if(gt(iw,ih),-2,min(1920,ih))',fps=30"
```

换更省流量的编码器（浏览器兼容性允许时）：

```bash
# H.265：体积约为 H.264 的 60%
-c:v libx265 -crf 28 -preset slow -pix_fmt yuv420p -tag:v hvc1

# AV1：体积约为 H.264 的 50%，编码很慢
-c:v libaom-av1 -crf 32 -preset 4 -pix_fmt yuv420p
```

静音背景视频直接丢掉音轨：

```bash
ffmpeg -y -i input.mp4 -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -an -movflags +faststart out.mp4
```

给视频配一张 poster，避免起播前留白：

```bash
ffmpeg -y -i input.mp4 -vf "select=eq(n\,0)" -frames:v 1 poster.webp
```

### 验证产物

转码后确认体积与码率真的降下来了：

```bash
ls -lh out-input.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=bit_rate,width,height,avg_frame_rate -of default=noprint_wrappers=1 out-input.mp4
```

用 BPPS 公式复核：`码率 ÷ (宽 × 高 × 帧率)`。落在参考值以内就算达标。

**务必肉眼对比**：`ffmpeg` 抽出同一时间点的两帧并排看，或直接播一遍。CRF 值对某些高动态、暗部多的素材可能偏低，必要时把 CRF 调小 2–3 再压。

## 四、批量处理

巡检报告里的 `--json` 输出可以直接驱动批处理。拿到全部超标项后：

1. 从 CDN 拉源文件到本地临时目录（报告只给文件名，路径要按 `resources/` 结构对应）
2. 按类型跑上面的命令，输出到 `/tmp/compressed/`
3. 抽帧肉眼对比 + `ffprobe` 复核码率
4. 确认后上传回 CDN 同名覆盖，并刷新 EO 缓存

同名覆盖的好处是源码不用改。也正因如此，**上线前必须逐条对比画质**——覆盖之后没有回滚余地，除非源文件另有备份。

## 五、容易踩的坑

- **先缩后压**：已经压过的文件再缩尺寸会二次损失，正确顺序是「原片 → 缩放 → 编码」
- **PNG 存照片**：抓到这种直接转 WebP/AVIF，收益通常 5–10 倍
- **透明通道丢失**：WebP 转 JPEG 会丢 alpha，logo 类素材要显式保留
- **竖屏素材宽高颠倒**：MP4 里竖屏常靠 `tkhd` 的 matrix 旋转表达。脚本已处理宽高互换，手工核规格时也别忘了
- **`moov` 在文件尾**：不做 `+faststart` 的 MP4 要下完才能播，视觉上表现为首屏视频「卡很久才出来」
- **CDN 缓存**：覆盖同名文件后旧缓存可能还在，要主动刷新，否则线上量到的还是旧体积
- **SVG 传输压缩**：SVG 是文本，确认 CDN 对 `.svg` 开了 gzip/brotli，通常能再省 60–70%，这一步零画质损失
