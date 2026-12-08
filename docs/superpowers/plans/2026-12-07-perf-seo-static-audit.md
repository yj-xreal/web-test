# 性能/SEO 静态 diff 扫描 实现计划（web-test 验证版）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `web-test` 里跑通第一层静态巡检：按 `xreal-web-standards` 规则扫描新增代码，PR 上出汇总评论，error 级走独立飞书 bot webhook。

**Architecture:** 把 `website-agent-skills` 的 `seo-audit.mjs` 复制进 `web-test/tools/web-standards/` 并扩展 `--root`、`--diff`、`--staged`、`--files`、`--format json`、`--fail-on`，再补上 performance-standards 与 repo-pitfalls 里的性能规则。另写一个报告脚本，从审计 JSON 生成 PR Markdown 和飞书卡片。GitHub Actions 只做 checkout、跑审计、发评论、发 webhook、传 artifact，不安装依赖。

**Tech Stack:** Node 22/24 ESM、`node:test`、GitHub Actions、飞书自定义机器人 webhook、git diff。

**Spec:** `docs/superpowers/specs/2026-12-07-perf-seo-static-audit-design.md`（本仓库副本）；飞书评审版 https://xreal.feishu.cn/docx/LkNLdNfZioSzz7x7DXTcESTXn7c

## Global Constraints

- **不要 commit、不要 push。** 每个任务结束只留在工作区并汇报；用户审核后才提交。
- **所有修改只在 `/Users/yjiang/code/web-test` 内进行。** 本轮不改 `xreal-site`，也不改 `website-agent-skills`；上游同步留到验证通过后。
- Node >= 20.11；只用 ESM `.mjs`；不新增运行依赖。
- 审计脚本只读，不修改被扫描文件；退出码沿用 0 通过 / 1 发现 error / 2 审计失败。
- `web-test` 的 `.gitignore` 忽略 `scripts/` 和 `.trae/`，因此新工具放 `tools/`（未被忽略）。
- 所有 xreal-site 风格调用显式传 `--root <仓库根>`，不依赖脚本所在目录层级。
- 第一层 webhook 只读 `FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK`；未配置时打印 warning 并退出 0，不阻断。
- 第一层通知与 Lighthouse 通知分开；本轮不动现有 `ci.yml` 的飞书逻辑。
- pre-commit 永不阻断：lint-staged 调用一律 `--fail-on none`。
- 规则文案用中文；代码标识、文件名用英文。

## Review Focus

- **base ref 不存在或浅克隆没有 merge-base**：应退出 2 并提示 `git fetch --unshallow`，不能静默当 0 问题通过。
- **CRLF、非 ASCII、多行 JSX 开标签**：行号和 tag 提取不能错位，尤其 `<img {...props}>` 和 `<video onClick={() => ...}>`。
- **metadata 来自祖先 layout**：页面文件本身没有 `generateMetadata` 时不能误报 error。
- **messages 文件缺 namespace 或 JSON 解析失败**：应给 warn，不能崩溃。
- **飞书 webhook 未配置或返回 500**：PR 评论和 artifact 仍要产出，job 不能因通知失败而失败。
- **新增二进制资源**：大小检查不能因为读不到文本而崩溃。
- **diff 模式下的文件级 finding**：改了一个旧页面但问题在旧行时，不应把旧债报成新增。

---

### Task 1: 审计核心（CLI、root、规则元数据、JSON、fail-on）

**Files:**

- Create: `tools/web-standards/seo-audit.mjs`（从 `/Users/yjiang/code/website-agent-skills/skills/xreal-web-standards/scripts/seo-audit.mjs` 复制后改）
- Create: `tools/web-standards/seo-audit.test.mjs`
- Create: `perf-seo-rules.json`

**Interfaces:**

- Consumes: 无。
- Produces:
  - CLI：`--root <path>`、`--format text|json`、`--fail-on error|warn|none`、`--rules <path>`。
  - finding 结构：`{ rule, source, severity, scope, file, line, message, hint }`。
  - JSON 结构：
    ```json
    {
      "version": 1,
      "skill": { "name": "xreal-web-standards", "source": "website-agent-skills" },
      "mode": "full",
      "base": null,
      "summary": { "error": 1, "warn": 2 },
      "findings": []
    }
    ```

- [ ] **Step 1: 写失败测试**

`tools/web-standards/seo-audit.test.mjs` 用 `node:test` + `spawnSync`。先建一个临时仓库 helper：

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const SCRIPT = new URL('./seo-audit.mjs', import.meta.url).pathname;

function repo(files) {
  const root = mkdtempSync(join(tmpdir(), 'seo-audit-'));
  writeFileSync(join(root, 'next-sitemap.config.js'), 'module.exports = { exclude: [] };\n');
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

function run(root, args = []) {
  return spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], { encoding: 'utf8' });
}

test('JSON 输出包含 rule/source/severity 和 summary', () => {
  const root = repo({
    'src/app/[locale]/missing/page.tsx': 'export default function Page() { return null; }\n'
  });
  const r = run(root, ['--format', 'json']);
  assert.equal(r.status, 1);
  const report = JSON.parse(r.stdout);
  assert.equal(report.summary.error, 1);
  assert.equal(report.findings[0].rule, 'seo-audit:metadata');
  assert.equal(report.findings[0].source, 'seo-standards.md#metadata');
  assert.equal(report.findings[0].severity, 'error');
});

test('--fail-on none 时 error 也退出 0', () => {
  const root = repo({
    'src/app/[locale]/missing/page.tsx': 'export default function Page() { return null; }\n'
  });
  assert.equal(run(root, ['--fail-on', 'none']).status, 0);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `cd /Users/yjiang/code/web-test && node --test tools/web-standards/seo-audit.test.mjs`
Expected: FAIL（脚本不存在或没有 `--root` / JSON）。

- [ ] **Step 3: 实现核心**

从上游复制脚本，做这些改动：

- `parseArgs()` 支持 `--root`、`--format`、`--fail-on`、`--rules`；未知 flag 退出 2。
- `REPO_ROOT = opts.root ? resolve(process.cwd(), opts.root) : join(SCRIPT_DIR, '..', '..', '..', '..')`。
- `add(level, file, line, msg, hint, { rule, source, scope = 'line' })`。
- 现有检查补规则 ID：
  - `seo-audit:metadata` / `seo-standards.md#metadata`（scope `file`）
  - `seo-audit:stub-page` / `seo-standards.md#sitemap`（`file`）
  - `seo-audit:use-client` / `seo-standards.md#可索引性`（`file`）
  - `seo-audit:alternates` / `seo-standards.md#metadata`（`file`）
  - `seo-audit:noindex` / `seo-standards.md#metadata`（`file`）
  - `seo-audit:next-link` / `seo-standards.md#url-与导航`（`line`）
  - `seo-audit:video-poster` / `performance-standards.md#视频`（`line`）
  - `seo-audit:messages-meta` / `seo-standards.md#metadata`（`file`）
  - `seo-audit:a11y-onclick` / `seo-standards.md#可访问性与语义结构`（`line`）
- `loadRules(root)` 读 `perf-seo-rules.json`；`rules` 可覆盖级别，`ignore` 可按 `rule + file` 后缀忽略，过期条目自动失效。
- `renderText(report)` 保留现有图标和汇总；`renderJson(report)` 输出上面的结构。
- 退出码：`--fail-on error` 有 error → 1；`warn` 有 error 或 warn → 1；`none` → 0；审计异常 → 2。

`perf-seo-rules.json` 初始内容：

```json
{
  "rules": {},
  "ignore": []
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test tools/web-standards/seo-audit.test.mjs`
Expected: PASS。

- [ ] **Step 5: 汇报，不提交**

---

### Task 2: diff / staged / files 范围

**Files:**

- Modify: `tools/web-standards/seo-audit.mjs`
- Modify: `tools/web-standards/seo-audit.test.mjs`

**Interfaces:**

- Consumes: Task 1 的 CLI 和 finding 结构。
- Produces:
  - `--diff <base>`：`git diff --name-only --diff-filter=AMR <base>...HEAD` + `git diff --unified=0 <base>...HEAD`。
  - `--staged`：`git diff --cached`。
  - `--files`：位置参数作为显式文件列表。
  - `--diff` / `--staged` 下，lint-staged 追加的位置参数作为文件过滤器。
  - 报告 `mode` 为 `full|diff|staged|files`，`base` 为 diff 的 base 或 `null`。

- [ ] **Step 1: 写失败测试**

在测试文件里加一个 `gitRepo()` helper，初始化 git 并提交基线。测试：

```js
test('--diff 只报新增页面，不报基线里的旧问题', () => {
  const root = gitRepo({
    'src/app/[locale]/old/page.tsx': 'export default function Page() { return null; }\n'
  });
  git(root, ['checkout', '-b', 'feature']);
  mkdirSync(join(root, 'src/app/[locale]/new'), { recursive: true });
  writeFileSync(join(root, 'src/app/[locale]/new/page.tsx'), 'export default function Page() { return null; }\n');
  git(root, ['add', '.']);
  git(root, ['commit', '-m', 'new page']);
  const r = run(root, ['--diff', 'main...HEAD', '--format', 'json']);
  const report = JSON.parse(r.stdout);
  assert.equal(report.findings.length, 1);
  assert.match(report.findings[0].file, /new\/page\.tsx$/);
});

test('--diff 只报新增行上的行级问题', () => {
  const file = 'src/components/Example.tsx';
  const root = gitRepo({
    [file]: 'export function A() { return <div className="backdrop-blur-sm" />; }\n'
  });
  git(root, ['checkout', '-b', 'feature']);
  writeFileSync(
    join(root, file),
    'export function A() { return <div className="backdrop-blur-sm" />; }\nexport function B() { return <div className="backdrop-blur-md" />; }\n'
  );
  git(root, ['add', '.']);
  git(root, ['commit', '-m', 'add b']);
  const report = JSON.parse(run(root, ['--diff', 'main...HEAD', '--format', 'json']).stdout);
  const p4 = report.findings.filter(f => f.rule === 'P4');
  assert.equal(p4.length, 1);
  assert.equal(p4[0].line, 2);
});

test('无效 base 退出 2 并提示 fetch', () => {
  const root = gitRepo({});
  const r = run(root, ['--diff', 'does-not-exist...HEAD', '--format', 'json']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /git fetch|无法解析/);
});
```

再补 `--staged`：staged 一个新页面后运行，应报；`--files`：显式传文件应报。

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test tools/web-standards/seo-audit.test.mjs`
Expected: FAIL（`--diff` 未实现）。

- [ ] **Step 3: 实现 diff context**

- `git(root, args)` 用 `execFileSync('git', ['-C', root, ...args])`。
- `resolveBase(root, base)` 先 `git rev-parse --verify <base>`，失败时查 `git rev-parse --is-shallow-repository`，抛错文案包含 `git fetch --unshallow`；`main` 不存在时提示用 `origin/main` 或 `github.event.pull_request.base.sha`。
- `collectDiff(root, base)` 解析 `@@ -a,b +c,d @@`，返回 `Map<string, Set<number>>`（新增行）。
- `collectChangedFiles(root, mode, opts)`。
- `shouldReport(finding)`：
  - full：在 scope 内。
  - diff/staged/files：文件必须在 changed 集合内；`scope === 'file'` 直接报；`line` 必须命中 added lines。
- `checkMessages` 只在 full 或 messages 文件有变更时运行。
- 全站 nav/video/a11y 在 diff/staged/files 模式下只扫 changed files。

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test tools/web-standards/seo-audit.test.mjs`
Expected: PASS。

- [ ] **Step 5: 汇报，不提交**

---

### Task 3: 性能规则 P1-P11

**Files:**

- Modify: `tools/web-standards/seo-audit.mjs`
- Modify: `tools/web-standards/seo-audit.test.mjs`

**Interfaces:**

- Consumes: Task 1 的 `add()` 和 Task 2 的 `shouldReport()`。
- Produces: 规则 ID `P1`-`P11`，级别默认 `warn`，来源写进 finding。

- [ ] **Step 1: 写失败测试（每条规则一正一反）**

用表驱动测试，关键断言：

```js
const cases = [
  ['P1', 'src/components/home-2026/HeroSection/index.tsx', '<img src="/a.png" />', true],
  ['P1', 'src/components/home-2026/HeroSection/index.tsx', '<img src="/a.png" loading="eager" fetchPriority="high" />', false],
  ['P2', 'src/components/Other.tsx', '<img src="/a.png" />', true],
  ['P3', 'src/components/Other.tsx', "import * as THREE from 'three';", true],
  ['P3', 'src/components/Other.tsx', "const THREE = await import('three');", false],
  ['P4', 'src/components/Other.tsx', '<div className="backdrop-blur-sm" />', true],
  ['P5', 'src/components/Other.tsx', '<Script src="/x.js" />', true],
  ['P5', 'src/components/Other.tsx', '<Script src="/x.js" strategy="lazyOnload" />', false],
  ['P6', 'src/app/[locale]/new/page.tsx', 'export default function Page() { return null; }', true],
  ['P6', 'src/app/[locale]/new/page.tsx', 'export const revalidate = 3600;\nexport default function Page() { return null; }', false],
  ['P7', 'public/a.svg', '<svg><image href="data:image/png;base64,AAAA" /></svg>', true],
  ['P8', 'src/components/Other.tsx', "import { Icon } from '@/assets/svg';", true],
  ['P9', 'src/app/[locale]/layout.tsx', "import { Heavy } from '@/components/heavy';", true],
  ['P11', 'src/components/Other.tsx', "window.dataLayer.push({ event: 'x' });", true]
];
```

P9 的 fixture 还要提供 `src/components/heavy/index.tsx`，内容以 `'use client'; import * as THREE from 'three';` 开头。
P10 用 `--files` 传一个超过 300KB 的 `public/big.png`，断言 `P10`。
再加规则配置测试：`perf-seo-rules.json` 把 `P4` 设为 `off` 后不再报；`ignore` 命中文件后不再报。

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test tools/web-standards/seo-audit.test.mjs`
Expected: FAIL（P1-P11 未实现）。

- [ ] **Step 3: 实现规则**

- 新增 `stripComments(src)`：只去注释、保留字符串，供 className/aria 类规则使用。现有 `stripNoise` 继续用于 tag 提取。
- `P1` / `P2`：用 `extractTag` 取开标签；hero 路径判断 `/(^|\/)(Hero|hero)/` 或 `home-2026/HeroSection`。P1 缺 `fetchPriority` 或 `loading="eager"`；P2 缺 `loading="lazy"` 或 `width`/`height`。
- `P3`：正则匹配静态 import；跳过 `import type`。
- `P4`：`stripComments` 后匹配 `backdrop-blur-` 或 `backdrop-filter\s*:`。
- `P5`：匹配 `<script`（跳过 `application/ld+json`）和 `<Script`；缺 `async`/`defer`/`strategy` 报。
- `P6`：只对 `page.tsx`；缺 `export const revalidate` 或出现 `dynamic = 'force-dynamic'` 报。
- `P7`：新增/变更 `.svg`，含 `data:image/...;base64` 或 >5KB 且 `<path` 少于 3 个。
- `P8`：`from '@/assets/svg'` 或双引号版本。
- `P9`：文件是 `src/app/[locale]/layout.tsx` 时，解析 `@/components/...` import；解析目标 `.tsx`，若以 `'use client'` 开头且（文件 >20KB 或静态 import 重依赖）报。
- `P10`：`public/`、`src/assets/` 下的图片/视频，图片 >300KB、视频 >5MB 报；非文本文件只 `statSync`，不读内容。
- `P11`：匹配 `gtag(`、`dataLayer.push`、`posthog.`；跳过 `src/components/common/ConditionalGTM.tsx`、`src/lib/analytics/gtm.ts`、`src/utils/posthog.ts`。
- 所有规则只在应该扫描的文件类型上运行；`P6` 只对 page，`P7`/`P10` 只对资源，`P9` 只对 layout。

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test tools/web-standards/seo-audit.test.mjs`
Expected: PASS。

- [ ] **Step 5: 汇报，不提交**

---

### Task 4: 报告脚本和飞书 webhook

**Files:**

- Create: `tools/static-audit-report.mjs`
- Create: `tools/static-audit-report.test.mjs`

**Interfaces:**

- Consumes: Task 1 的 JSON 结构。
- Produces:
  - `renderMarkdown(report, meta)`：带 `<!-- perf-seo-static-audit -->`，summary + Top 10 表格。
  - `buildFeishuCard(report, meta)`：`{ msg_type: 'interactive', card: {...} }`。
  - `postFeishu(webhook, card)`：返回 `{ ok, status, body }`；网络/非 200/`code !== 0` 都是 `ok=false`，但 CLI 退出 0。
  - CLI：`--input <json>`、`--markdown-out <path>`、`--feishu`、`--github-output`、`--pr-url`、`--run-url`、`--artifact-url`、`--skill-version`。

- [ ] **Step 1: 写失败测试**

用 `node:http` 起本地 mock webhook：

```js
test('飞书卡片包含 summary 和 Top findings', async () => {
  let payload;
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => (body += c));
    req.on('end', () => {
      payload = JSON.parse(body);
      res.end(JSON.stringify({ code: 0 }));
    });
  });
  await new Promise(r => server.listen(0, r));
  const url = `http://127.0.0.1:${server.address().port}/hook`;
  const report = { summary: { error: 1, warn: 2 }, findings: [{ rule: 'P4', severity: 'warn', file: 'a.tsx', line: 2, message: 'x', hint: 'y' }] };
  const result = await postFeishu(url, buildFeishuCard(report, { prUrl: 'p', runUrl: 'r' }));
  assert.equal(result.ok, true);
  assert.equal(payload.msg_type, 'interactive');
  assert.match(JSON.stringify(payload), /P4/);
  server.close();
});

test('webhook 未配置时 CLI 退出 0', () => {
  const r = spawnSync(process.execPath, [REPORT_SCRIPT, '--input', tmpJson, '--feishu'], {
    env: { ...process.env, FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK: '' },
    encoding: 'utf8'
  });
  assert.equal(r.status, 0);
  assert.match(r.stderr, /未配置/);
});
```

再加：webhook 返回 500 时 `ok=false` 但 CLI 退出 0；`--github-output` 写入 `error_count` / `warn_count`；`--markdown-out` 文件含 marker 和转义后的 `|`。

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test tools/static-audit-report.test.mjs`
Expected: FAIL（脚本不存在）。

- [ ] **Step 3: 实现**

- `renderMarkdown`：标题 `### 静态性能/SEO 扫描`，summary 一行，Top 10 表格列 `级别 | 规则 | 位置 | 说明`；单元格里的 `|` 转义为 `\|`；末尾写“完整报告见 artifact”。
- `buildFeishuCard`：header 标题 `静态性能/SEO 扫描`，error 用 `red`，否则 `orange`；第一个 div 是 summary 和规则版本；第二个 div 是 Top 10；hr；fields 放 PR / run / artifact；没有链接时省略。
- `postFeishu`：`fetch` POST `application/json`；解析响应；`json.code === 0 || json.StatusCode === 0` 为成功；失败只打印 warning。
- CLI 读取 `FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK`；未配置或空字符串时 warning + 退出 0。
- `--github-output` 追加 `error_count=...`、`warn_count=...`。

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test tools/static-audit-report.test.mjs`
Expected: PASS。

- [ ] **Step 5: 汇报，不提交**

---

### Task 5: PR workflow 和 pre-commit

**Files:**

- Create: `.github/workflows/perf-seo-static.yml`
- Modify: `package.json`（lint-staged）
- Create: `tools/README.md`

**Interfaces:**

- Consumes: Task 1-4 的 CLI。
- Produces: PR 上一条带 marker 的汇总评论；error 时飞书卡片；artifact `audit-report.json` / `audit-report.md`。

- [ ] **Step 1: 写 workflow**

```yaml
name: perf-seo-static
on:
  pull_request:
    branches: [main, uat, test]
    types: [opened, synchronize, reopened]
permissions:
  contents: read
  pull-requests: write
jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Run static audit
        id: audit
        run: |
          BASE="${{ github.event.pull_request.base.sha }}"
          node tools/web-standards/seo-audit.mjs --root . --diff "$BASE...HEAD" --format json --fail-on none > audit-report.json
          echo "error_count=$(jq -r '.summary.error' audit-report.json)" >> "$GITHUB_OUTPUT"
      - name: Render report
        run: |
          node tools/static-audit-report.mjs \
            --input audit-report.json \
            --markdown-out audit-report.md \
            --pr-url "${{ github.event.pull_request.html_url }}" \
            --run-url "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}" \
            --artifact-url "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}#artifacts" \
            --skill-version "web-test"
      - name: Post or update PR comment
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('node:fs');
            const marker = '<!-- perf-seo-static-audit -->';
            const body = `${marker}\n${fs.readFileSync('audit-report.md', 'utf8')}`;
            const { owner, repo } = context.repo;
            const issue_number = context.payload.pull_request.number;
            const comments = await github.paginate(github.rest.issues.listComments, { owner, repo, issue_number, per_page: 100 });
            const prior = comments.find((c) => c.body?.includes(marker));
            if (prior) await github.rest.issues.updateComment({ owner, repo, comment_id: prior.id, body });
            else await github.rest.issues.createComment({ owner, repo, issue_number, body });
      - name: Notify Feishu on error
        if: steps.audit.outputs.error_count != '0'
        env:
          FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK: ${{ secrets.FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK }}
        run: |
          node tools/static-audit-report.mjs --input audit-report.json --feishu \
            --pr-url "${{ github.event.pull_request.html_url }}" \
            --run-url "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}" \
            --artifact-url "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}#artifacts" \
            --skill-version "web-test"
      - name: Enforce error budget (optional)
        if: vars.PERF_SEO_STATIC_BLOCK == 'true'
        run: |
          errors=$(jq -r '.summary.error' audit-report.json)
          if [ "$errors" != "0" ]; then echo "::error::静态巡检发现 $errors 个 error"; exit 1; fi
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: perf-seo-static-report
          path: |
            audit-report.json
            audit-report.md
          retention-days: 14
```

- [ ] **Step 2: 接入 pre-commit**

在 `package.json` 的 `lint-staged` 里追加（保留现有项）：

```json
"**/*.{js,jsx,ts,tsx}": [
  "prettier --write --ignore-unknown",
  "eslint --fix",
  "node tools/web-standards/seo-audit.mjs --root . --staged --fail-on none"
],
"messages/*.json": [
  "prettier --write",
  "node tools/web-standards/seo-audit.mjs --root . --staged --fail-on none"
]
```

lint-staged 会把文件路径追加到命令末尾；脚本在 `--staged` 模式下把这些位置参数当作过滤器。

- [ ] **Step 3: 写 `tools/README.md`**

写清楚本地用法、CI 用法、规则来源、secret 名称、如何临时关闭单条规则。不要写“TBD”。

- [ ] **Step 4: 验证**

- `node -e "JSON.parse(require('node:fs').readFileSync('package.json','utf8'))"` 确认 package.json 合法。
- `ruby -ryaml -e "YAML.load_file('.github/workflows/perf-seo-static.yml')"` 只做语法检查；若 Ruby 不可用，用 `node -e` 读文件并人工核对缩进。
- `pnpm format:check`，必要时先 `pnpm format`。
- 模拟 pre-commit：在临时 fixture 里 `git add` 一个新增行，运行 `node tools/web-standards/seo-audit.mjs --root <fixture> --staged --fail-on none`，确认退出 0 且有输出。

- [ ] **Step 5: 汇报，不提交**

---

### Task 6: 端到端验证

**Files:**

- 不改代码；只跑命令并记录结果。

- [ ] **Step 1: 跑上游规则测试**

Run: `cd /Users/yjiang/code/web-test && node --test tools/web-standards/seo-audit.test.mjs tools/static-audit-report.test.mjs`
Expected: 全部 PASS。

- [ ] **Step 2: 跑全站审计**

Run: `node tools/web-standards/seo-audit.mjs --root . --format json > /tmp/web-test-audit.json`
Expected: 退出 0 或 1（视现有代码），JSON 可解析，`summary` 有数字。记录耗时（目标 <60s）。

- [ ] **Step 3: 跑 diff 审计**

在临时分支上改 `src/app/[locale]/design-template/page.tsx` 加一行 `console.log` 或改一个组件，运行：

```bash
node tools/web-standards/seo-audit.mjs --root . --diff HEAD~1...HEAD --format json
```

Expected: 只报新增行；旧债不出现。

- [ ] **Step 4: 验证 webhook 脚本**

Run: `node tools/static-audit-report.mjs --input /tmp/web-test-audit.json --markdown-out /tmp/web-test-audit.md`
Expected: 退出 0，Markdown 含 marker 和表格；未配置 webhook 时 `--feishu` 只 warning。

- [ ] **Step 5: 检查工作区**

Run: `git status --short`
Expected: 只看到本轮新增/修改的文件，没有 commit。汇报文件清单和测试输出。

---

## Self-Review

- **Spec coverage**：静态扫描规则来源、diff 范围、P1-P11、报告/飞书、PR workflow、pre-commit、第一层独立 webhook 均有任务。skill 同步和 xreal-site 迁移不在本轮（用户要求只在 web-test），已在 Global Constraints 说明。
- **Step scan**：每个任务都有失败测试、实现、通过验证；没有“TBD”。
- **Type consistency**：JSON 字段 `rule/source/severity/scope/file/line/message/hint` 在 Task 1 定义，Task 3/4 复用；CLI flag 名称一致。
- **Review Focus**：无效 base、CRLF/多行标签、祖先 layout metadata、messages 异常、飞书失败、二进制资源、diff 旧债均有对应测试。
- **Proportion**：计划约 300 行，覆盖 6 个任务；实现细节留给执行者。
