# Assets

## 资源归属（默认：CDN 优先）

页面正文/视觉图（hero、区块大图、背景、KOL/partner logo、产品图等）**一律归 CDN**：

- 真实文件托管在资源桶前缀 `www-xreal-com/images/<page>/`（文件名语义化，如 `hero-kv-pc.webp`）；
- 组件侧在 `src/constants/images/<page>.js` 定义常量并经 `NEXT_PUBLIC_RESOURCE_URL` 拼接：
  `const HeroKvPc = `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/<page>/hero-kv-pc.webp`;`
- 远程图片和视频 URL 必须定义在 constants，**组件禁止硬编码资源 URL**。

**上传是接线前置**：CDN 图没上传前不要写引用它的代码。会话里没有上传通道（mc / 内部脚本 / 控制台）时，**问用户怎么传**，不要擅自改走本地 barrel 来绕过（大图归本地 = 偏离约定）。

**本地 `src/assets/images/<page>/` 只用于真正本地的素材**：SVG（也可放 `src/assets/svg/`）、二维码、客服 logo 等小图。campaign/hero/区块大图不属于本地 barrel。

## 命名

分「文件层」与「常量层」，同页内保持一种风格、两两对应：

- **文件层（CDN 落盘名）**：新落地页用全小写连字符的语义化名，段位「区块-描述-端型|变体」（见 `asset-rename.md`），如 `hero-kv-pc.webp`；去除 `_2x`/`@2x`/数字前缀。已有存量页沿用同页既有形态（老产品页多为同名下划线，如 `XREAL_1S_Cover_Desktop.webp`）。
- **常量层（`src/constants/images|videos/<page>.js`）**：经 `NEXT_PUBLIC_RESOURCE_URL` 拼接同一条路径，命名跟随文件层：
  - 新落地页：由文件名派生 PascalCase，`HeroKvPc` ← `hero-kv-pc.webp`；
  - 老产品页：常量名即文件名，「产品_区块_描述_端型」，如 `XREAL_1S_Cover_Desktop`、`home_Air2Ultra_Desktop`；视频常量含 `_video_`。

Desktop/Mobile 变体按实际资源各定义一份。

## 使用

- 图片使用 `next/image`，提供准确 `alt`、`width`、`height`；远程 CDN 按项目配置使用 `unoptimized`。
- 视频使用 `autoPlay`、`muted`、`loop`、`playsInline` 时遵循目标页面已有行为。
- 只有规律明确且数量较多的批量资源才允许在组件中循环拼接。
- 检查 `next.config.ts` 的 remotePatterns 后再接入新 CDN 域名。
- `NEXT_PUBLIC_RESOURCE_URL` 随环境指向不同资源域名（test / production），验证资源以当前运行环境为准，不要跨环境假设同一条路径。
