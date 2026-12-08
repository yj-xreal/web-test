# 静态性能 / SEO 巡检（web-test 验证版）

第一层巡检：只扫本次新增代码，规则来自 `website-agent-skills` 的
`xreal-web-standards` 与 `feature-metrics-gate/references/repo-pitfalls.md`。

## 组成

| 文件                                    | 作用                                       |
| --------------------------------------- | ------------------------------------------ |
| `tools/web-standards/seo-audit.mjs`     | 静态审计，支持全站、diff、staged、显式文件 |
| `tools/static-audit-report.mjs`         | 把审计 JSON 渲染成 PR Markdown 和飞书卡片  |
| `perf-seo-rules.json`                   | 规则级别和 ignore 列表                     |
| `.github/workflows/perf-seo-static.yml` | PR 巡检、PR 评论、飞书、artifact           |

## 本地用法

```bash
# 全站
node tools/web-standards/seo-audit.mjs --root .

# 本次改动（和 main 比）
node tools/web-standards/seo-audit.mjs --root . --diff origin/main...HEAD

# 只看 staged（pre-commit 用）
node tools/web-standards/seo-audit.mjs --root . --staged --fail-on none

# 只扫指定文件
node tools/web-standards/seo-audit.mjs --root . --files src/components/Foo.tsx

# 机器可读
node tools/web-standards/seo-audit.mjs --root . --diff HEAD~1...HEAD --format json
```

退出码：`0` 通过；`1` 存在 error（受 `--fail-on error|warn|none` 控制）；`2` 审计自身失败。
pre-commit 使用 `--fail-on none`，只提醒、不阻断。

## PR 巡检

`.github/workflows/perf-seo-static.yml` 在 PR 创建或更新时：

1. checkout 全量历史，按 PR base 到 HEAD 跑 diff 审计。
2. 在 PR 上维护一条带 `<!-- perf-seo-static-audit -->` 的汇总评论。
3. 出现 error 时，把摘要发到第一层专用飞书机器人。
4. 上传 `audit-report.json` 和 `audit-report.md`，保留 14 天。
5. 默认不阻断；仓库变量 `PERF_SEO_STATIC_BLOCK=true` 后，error 会让 job 失败。

飞书 Secret：`FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK`。未配置时只打印 warning，不影响 PR。

## 触发时机

| 检查                 | 触发事件                                             | 说明                                                         |
| -------------------- | ---------------------------------------------------- | ------------------------------------------------------------ |
| `ci` / Lighthouse CI | `push` 到 `main`；PR opened / synchronize / reopened | feature 分支 push 不再触发；concurrency 会取消被覆盖的旧 run |
| `perf-seo-static`    | 仅 PR opened / synchronize / reopened                | 扫 `base...HEAD` 的新增行；PR 评论；error 发飞书             |
| `lighthouse-jarvis`  | `ci` 的 PR run 成功后                                | 只读 artifact、发 PR 汇总，不重跑 Lighthouse                 |

`ci` 的 `push.branches` 目前是 `[main]`；迁到 xreal-site 时改为 `[main, uat]`。

## 规则

- SEO：`seo-audit:*`，复用 `website-agent-skills` 的 `seo-audit.mjs` 检查。
- 性能：`P1`–`P11`，对应 `performance-standards.md` 和 `repo-pitfalls.md`。
- 图片 `alt` 不在这里重复检查，由 ESLint `jsx-a11y/alt-text` 负责。

临时关闭单条规则，编辑 `perf-seo-rules.json`：

```json
{
  "rules": { "P4": "off" },
  "ignore": [
    {
      "rule": "P8",
      "file": "src/components/legacy.tsx",
      "reason": "历史 barrel 导入，待迁移",
      "expires": "2027-03-01"
    }
  ]
}
```

`ignore` 必须写原因和过期时间；过期后规则会重新生效。

## 边界

- 这是静态模式检查，不测真实 LCP/TBT/CLS；真实指标由 Lighthouse CI 负责。
- 只报新增行；历史债不会因为一次全站运行被批量报出。
- 规则是启发式，存在误报；前两周只开 warn，按实际结果调整。
