import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

import { buildFeishuCard, postFeishu, renderMarkdown } from './static-audit-report.mjs';

const CLI = new URL('./static-audit-report.mjs', import.meta.url).pathname;

const sampleReport = {
  version: 1,
  skill: { name: 'xreal-web-standards', source: 'website-agent-skills' },
  mode: 'diff',
  base: 'main...HEAD',
  summary: { error: 1, warn: 2 },
  findings: [
    { rule: 'P4', severity: 'warn', file: 'src/components/A.tsx', line: 2, message: '新增 backdrop-blur', hint: '确认没有嵌套' },
    { rule: 'seo-audit:metadata', severity: 'error', file: 'src/app/[locale]/x/page.tsx', line: 1, message: '页面无 metadata', hint: '补 generateMetadata' }
  ]
};

test('renderMarkdown 带 marker、summary 和转义表格', () => {
  const markdown = renderMarkdown(sampleReport, { prUrl: 'https://example.com/pr/1' });
  assert.match(markdown, /<!-- perf-seo-static-audit -->/);
  assert.match(markdown, /1 error \/ 2 warn/);
  assert.match(markdown, /P4/);
  assert.match(markdown, /src\/components\/A\.tsx:2/);
  assert.equal(markdown.includes('| 级别 | 规则 |'), true);
});

test('buildFeishuCard 生成 interactive 卡片并包含 findings', () => {
  const card = buildFeishuCard(sampleReport, { prUrl: 'https://example.com/pr/1', runUrl: 'https://example.com/run' });
  assert.equal(card.msg_type, 'interactive');
  assert.equal(card.card.header.template, 'red');
  const text = JSON.stringify(card);
  assert.match(text, /P4/);
  assert.match(text, /1 error \/ 2 warn/);
});

test('postFeishu 发送 payload 并在 code=0 时成功', async () => {
  let payload;
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      payload = JSON.parse(body);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ code: 0 }));
    });
  });
  await new Promise(resolve => server.listen(0, resolve));
  const url = `http://127.0.0.1:${server.address().port}/hook`;
  const result = await postFeishu(url, buildFeishuCard(sampleReport, {}));
  server.close();
  assert.equal(result.ok, true);
  assert.equal(payload.msg_type, 'interactive');
});

test('postFeishu 在 500 时返回 ok=false 但不抛错', async () => {
  const server = http.createServer((req, res) => {
    res.statusCode = 500;
    res.end('boom');
  });
  await new Promise(resolve => server.listen(0, resolve));
  const url = `http://127.0.0.1:${server.address().port}/hook`;
  const result = await postFeishu(url, buildFeishuCard(sampleReport, {}));
  server.close();
  assert.equal(result.ok, false);
  assert.equal(result.status, 500);
});

test('未配置 webhook 时 CLI 退出 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-report-'));
  const input = join(dir, 'report.json');
  writeFileSync(input, JSON.stringify(sampleReport));
  const result = spawnSync(process.execPath, [CLI, '--input', input, '--feishu'], {
    encoding: 'utf8',
    env: { ...process.env, FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK: '' }
  });
  assert.equal(result.status, 0);
  assert.match(result.stderr, /未配置/);
});

test('--markdown-out 和 --github-output 写出文件', () => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-report-'));
  const input = join(dir, 'report.json');
  const markdownOut = join(dir, 'report.md');
  const githubOutput = join(dir, 'github-output.txt');
  writeFileSync(input, JSON.stringify(sampleReport));
  const result = spawnSync(process.execPath, [CLI, '--input', input, '--markdown-out', markdownOut, '--github-output'], {
    encoding: 'utf8',
    env: { ...process.env, GITHUB_OUTPUT: githubOutput }
  });
  assert.equal(result.status, 0);
  assert.match(readFileSync(markdownOut, 'utf8'), /<!-- perf-seo-static-audit -->/);
  const output = readFileSync(githubOutput, 'utf8');
  assert.match(output, /error_count=1/);
  assert.match(output, /warn_count=2/);
});
