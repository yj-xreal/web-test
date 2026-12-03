---
name: xreal-site-publish-media
description: 把 xreal-site-compress-media 的压缩产物发布上线——覆盖上传到 COS resource 桶、刷新 EdgeOne 缓存并验证线上体积生效，让压缩结果真正在线上落地。当用户要发布/上线媒体、覆盖 CDN 资源、刷 EO 缓存、把压缩结果应用到线上、或验证线上体积是否已切换时使用。
---

# 媒体产物发布

`xreal-site-compress-media` 只产出本地 `out/`，回写一直靠人工。本 skill 把「上传 COS → 刷 EO 缓存 → 验证线上」串成一条命令，并守住两个安全边界：**默认只打印计划（只读），加 `--apply` 才动线上**；**逐条记录覆盖前后的 Version-Id**，随时可回滚。

**会写线上**：覆盖 COS 对象、提交 EdgeOne 缓存刷新任务。不删任何文件，不改仓库源码。

## 与另外两个 skill 的关系

| skill | 干什么 | 是否改线上 |
| --- | --- | --- |
| `xreal-site-audit-media-weight` | 巡检源码引用的 CDN 资源，出整改清单 | 只读 |
| `xreal-site-compress-media` | 按结论压缩，产出 `out/` + `manifest.json` | 只写本地 |
| **本 skill** | 把 `manifest.json` 指向的产物覆盖到 COS、刷 EO 缓存、验证 | 上传 + 刷新缓存 |

只消费 `xreal-site-compress-media` 的 `manifest.json`，不重新探测、不重新判定。**CMS 媒体（`cms-media.xreal.com`）不在范围**：那类要走 Strapi 媒体库替换条目。

## 快速开始

```bash
# 计划模式（默认只读）：列出每条 产物 → COS key、当前体积 → 目标体积
node .trae/skills/xreal-site-publish-media/scripts/publish-media.mjs

# 指定某次压缩的 manifest
node .trae/skills/xreal-site-publish-media/scripts/publish-media.mjs \
  --manifest ~/Downloads/xreal-site-compress/merged-20261202/manifest.json

# 真正执行：上传 → 刷新缓存 → 验证
node .trae/skills/xreal-site-publish-media/scripts/publish-media.mjs --apply

# 只上传不刷缓存（例如想先自己看对比页）
node .trae/skills/xreal-site-publish-media/scripts/publish-media.mjs --apply --no-purge

# 落一份逐条结果（含覆盖前后 Version-Id）
node .trae/skills/xreal-site-publish-media/scripts/publish-media.mjs --apply --json /tmp/publish.json
```

退出码：`1` 有任一上传/刷新/验证失败，`2` 参数或环境错误（如 manifest 缺失、tccli 不可用）。

## 选项

| 选项 | 默认 | 说明 |
| --- | --- | --- |
| `--manifest <file>` | 最新一份 | compress 产出的 `manifest.json`；不传时取 `~/Downloads/xreal-site-compress/*/manifest.json` 里最新修改的一份 |
| `--work <dir>` | 无 | 等价于 `--manifest <dir>/manifest.json` |
| `--bucket <name>` | `xreal-resource-cn-1307891353` | COS 桶 |
| `--prefix <key>` | `www-xreal-com/` | COS key 前缀，对应 `NEXT_PUBLIC_RESOURCE_URL` 的路径段 |
| `--region <region>` | `ap-beijing` | 桶区域 |
| `--zone <id>` | `zone-2sj9q0sd379m` | EdgeOne 站点 ID（`xreal.com` / global，`resource.xreal.com` 所在区） |
| `--domain <host>` | `resource.xreal.com` | 验证用的加速域名 |
| `--apply` | 关 | 真正上传与刷新；不加就是只读计划 |
| `--no-purge` | 关 | 只上传，不刷新缓存 |
| `--method <m>` | `invalidate` | EO 缓存清除方式：`invalidate` 标记过期（回源校验），`delete` 直接删节点缓存 |
| `--skip-same-size` | 关 | 源站体积已等于产物体积时跳过上传（只比体积、不比字节） |
| `--json <file>` | 无 | 逐条结果落盘 |

## 流程

### 1 计划（只读）

读 `manifest.json` 中 `status === 'compressed'` 的条目，逐条：

- `outRel` 拼上 `--prefix` 得到 COS key
- `cos head` 读当前 `Content-Length` 与 `Version-Id`，和产物体积对比
- 打印「当前体积 → 目标体积」和将要执行的动作

不加 `--apply` 到此为止，不产生任何变更。

### 2 上传

逐条 `tccli cos upload` 覆盖同名对象，随后 `cos head` 核对 `Content-Length` 是否等于 `outputBytes`。失败条目不会进入刷新阶段。

### 3 刷新 EdgeOne

把上传成功的 URL 按批提交 `CreatePurgeTask`（`Type=purge_url`，`Method` 用 `--method`，默认 `invalidate`），再用 `DescribePurgeTasks`（按 `job-id` 过滤）轮询到 `success` / `failed` / `timeout`。

- `invalidate`：标记过期，用户请求时回源校验；源站 `Last-Modified` 已变 → 返回 200 并更新缓存（本 skill 的场景）
- `delete`：直接删除节点缓存，适合个别边缘顽固不更新的情况

### 4 验证

对每条 `https://<domain>/<key>`（不带任何 query，刻意避开缓存穿透）发 `HEAD`，重试若干次直到 `Content-Length` 等于产物体积。刚提交刷新时个别边缘可能还返回旧值，重试即可；超过次数仍未切换会记失败并以退出码 `1` 结束。

## 默认环境

| 项 | 值 |
| --- | --- |
| COS 桶 | `xreal-resource-cn-1307891353`（`ap-beijing`） |
| key 前缀 | `www-xreal-com/` |
| CDN 域名 | `resource.xreal.com`（EdgeOne） |
| EO 站点 | `zone-2sj9q0sd379m`（xreal.com / global） |

`resource.xreal.com` 的这条路径只在 cn 桶有对象（jp / us 的 resource 桶没有该 key），所以覆盖一次即可，不涉及多桶同步。换环境（UAT 等）用 `--bucket` / `--zone` / `--domain` 覆盖。

## 回滚

- 每次覆盖前后的 `Version-Id` 都会打印，`--json` 里也留存；桶开了版本控制，可用旧版本恢复
- 压缩产物目录里保留了 `src/`（原片回滚副本），重新上传原片 + 再刷一次缓存即可回到旧版本
- 回滚同样遵循「上传 → 刷缓存 → 验证」，可用 `--manifest` 指向旧 manifest 走同一套流程

## 已知边界

- **只发布 CDN resource 桶**：CMS 媒体请到 Strapi 媒体库替换条目
- **依赖本机 `tccli`**：需已 `tccli configure` 且账号具备该桶的 COS 权限与 EO `CreatePurgeTask` / `DescribePurgeTasks` 权限；缺了会直接报错，不会部分执行静默跳过
- **验证只看体积**：`Content-Length` 匹配即判定生效，不做逐字节下载比对（需要时可手动 `curl` + `sha256`）
- **`invalidate` 依赖源站 `Last-Modified`**：覆盖上传会更新它；若个别边缘仍不更新，改用 `--method delete`
- **不并发**：上传/验证按顺序执行，条数少时足够；大批量运行耗时会线性增长
- **`--skip-same-size` 只比体积**：同体积不同字节的文件会被误跳过，默认关闭

## 文件构成

```
xreal-site-publish-media/
├── SKILL.md
└── scripts/
    └── publish-media.mjs   # CLI：计划 → 上传 → 刷 EO → 验证 → 结果（可选 JSON）
```
