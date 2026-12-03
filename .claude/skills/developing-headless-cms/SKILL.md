---
name: developing-headless-cms
description: '在 headless-cms.xreal.com（Strapi v5 CMS，为 xreal.com 提供内容）或其消费仓库 xreal-site 中开发时使用，动手写代码之前——新增/修改 content type、字段，或涉及跨仓库 API 契约。范围仅限代码开发。'
---

# 开发 headless-cms.xreal.com

## 核心原则

**动手前先把「阻塞项」问齐。任何一项阻塞项没有答案 → 先只输出问题清单，不给方案、不写代码。**

每个问题的上下文放进选项描述里（为什么问、选它会走向哪里），但**不要先甩一份完整方案/schema、把问题附在末尾** —— 那样用户得读完长文档才看到问题，等于没问。**问题在前，方案在后。**

这个项目的失败模式不是写错代码，而是**带着假设写完**：后台配置、各环境 locale、Token 权限、跨仓库契约都存在 DB 或另一个仓库里，代码里推不出来。猜错一处就要返工，而且有些错（比如 locale 没启用）要到线上才暴露。

基线测试里，agent 的典型做法是把未决问题列在方案最后、标注「不阻塞」然后继续推进 —— **不要这样做**。分不清阻塞项和可默认项，等于没问。

## 阻塞项（缺一不可，先问再动）

### A. 需求侧

| # | 要问的 | 不问会怎样 |
|---|---|---|
| 1 | **单例还是集合？**（一个市场一份 vs 可建多条） | `kind` 定错 → 端点形态（`data` 是对象还是数组）和前端取值全错，且很难事后改 |
| 2 | **字段清单**：名字、类型、必填、额外校验规则 | 返工重建 schema + 重新导一遍数据 |
| 3 | **要分市场吗？哪些市场？** | 该 locale 没启用 → 接口 404，页面空白；要重新导内容 |
| 4 | **官网怎么读它**：页面路径、接口形态、是否要清缓存 | 端点 / 取值 / cache tag 三处对不上，页面拿不到数 |
| 5 | **命名**：UID / displayName / collectionName | UID 会固化进端点、cache tag、官网代码，改名 = 破坏契约 |

### B. 跨仓库侧

| # | 要问的 | 为什么 |
|---|---|---|
| 6 | **改这个要动官网仓库吗？** | 官网在 `~/IdeaProjects/xreal-site`，同一次需求常常两边都要改 |
| 7 | **接口契约谁定？** | 端点单复数、`data` 形态、未配置 locale 的行为，两边必须逐条对齐 |

**范围限定**：本 skill 只管代码开发。环境事实（各环境 locale 启用列表、API Token 类型、目标环境）与运营配置**不进提问**；revalidate 仅在需求要求「发布即时生效」时按「收尾提示」出现。

## 提问输出形式：选项式，不写长文

阻塞问题一律用 AskUserQuestion 以「决策点 + 选项」发出，禁止一大段编号长文清单：

- 一个决策点 = 一个问题，2–4 个选项；每个选项说清「选它会走向哪」，推荐项排第一并标（推荐）
- 单次最多 4 问，超出按 A → B 分批；正交的决策（如 kind 与字段清单）不许合并成一问
- 只问「不同答案会把实现带向不同方向、且无法安全默认」的决策（即上表 A/B 节）；环境事实、运营配置动作一律不问
- 预解决结论、已采用的默认决策仍用紧凑表格/短文本 —— 长文只允许出现在选项描述里，且 ≤1 行/选项

反面基线（都真实发生过）：
1. 把全部阻塞项写成带解释的大段编号清单 —— 阅读负担等同于「方案末尾附问题」，不合格
2. 把环境确认项（Token 类型、目标环境、revalidate 勾选）塞进提问 —— 与代码开发无关，只进收尾提示，不合格

## 可以默认的（用了要主动说出来）

- `options.draftAndPublish: true` —— 官网只读 published
- 分市场用 **i18n locale**，不自建 `region` 字段
- **每个字段都显式标** `pluginOptions.i18n.localized: true`
- 政策类正文里的日期保留在正文中，不单开字段
- 沿用现有命名风格（如 `ifOutLink` 的 `if` 前缀）

说出来，别沉默地默认 —— 默认值也是决策。

## 生成哪些文件

新增内容类型 `<name>`：

```
src/api/<name>/
├── content-types/<name>/schema.json    kind / 字段 / i18n / 草稿发布
├── content-types/<name>/lifecycles.ts  校验钩子（按需：schema 表达不了的规则）
├── controllers/<name>.ts               标准工厂样板 —— 必写
├── services/<name>.ts                  标准工厂样板 —— 必写
└── routes/<name>.ts                    标准工厂样板 —— 必写
types/generated/contentTypes.d.ts       重新生成，与 schema 一起提交
```

改现有内容类型：只改 `schema.json`（+ `lifecycles.ts`），然后重新生成类型。

## 必须验证的

1. **建表是自动的** —— Strapi 启动时 `db.schema.sync()` 做 3-way diff 自动建表/加列。**不要手建表、不要写 SQL**
2. 每个已配置 locale 都能取到自己那份，互不串
3. 未配置的 locale → **HTTP 404**
4. 单例类型无 `create` 端点 → `POST` 返回 **405**
5. 空串 / 纯空白正文**被拒**（`required` 只挡 null，挡不住 `''`）
6. `npx tsc --noEmit` 和 `yarn build` 通过

## 本项目的坑（都是真实踩过的）

| 坑 | 事实 |
|---|---|
| 以为加字段 Strapi 会自动生成文件 | 三个 factory 文件必须自己提供，框架**不会**补 |
| 以为 `required: true` 够了 | 走 yup `.notNil()`，**空串和纯空白能存进去** |
| 以为类型级标了 i18n 字段就隔离了 | 字段必须**显式** `localized: true`，否则跨语言共享 |
| 条目标题显示一串 `documentId` | 条目标题 = schema 里**第一个 `type: "string"` 属性**（`text` 不算），没有就回落 documentId |
| 改了 CMS 但官网不更新 | cache tag 是**两端各自推导**的：CMS 取 `singularName`，官网取 URL 第一段，必须相等 |
| `yarn` 报 engines 不兼容 | 本项目要 Node 20（`>=20 <=22`）；本机 Node 25 时用 `yarn --ignore-engines` |
| 手改版本号 | 走 semantic-release，别动 |

## 收尾提示（仅在需要缓存清除时）

**触发条件**：需求要求「发布/保存即时生效」或「前端要清缓存」。不满足 → 整节跳过，不提任何运营配置。

- 该类型要进 revalidate 插件的 `autoRevalidateContentTypes`（DB 设置里的**显式数组**，新内容类型必须人工勾选，开关打开 ≠ 生效）
- 环境变量两边**成对**：CMS 的 `REVALIDATE_TOKEN` ↔ 官网的 `STRAPI_WEBHOOK_TOKEN`（**变量名不一样**）；`REVALIDATE_SIGNATURE_SECRET` 两边同名同值
- 上线后**发一次**验证链路，看 CMS 日志有没有 `[revalidate] Request ...` 和 `Response=`，别等运营报障