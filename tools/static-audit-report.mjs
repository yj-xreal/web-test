#!/usr/bin/env node
/**
 * 把 seo-audit.mjs 的 JSON 结果渲染成 PR Markdown 和飞书卡片。
 *
 *   node tools/static-audit-report.mjs --input audit-report.json --markdown-out audit-report.md
 *   node tools/static-audit-report.mjs --input audit-report.json --feishu
 *
 * 飞书 webhook 未配置或调用失败时只打印 warning，退出码仍为 0：
 * 通知失败不应让 PR 的巡检 job 失败。
 */

import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const MARKER = '<!-- perf-seo-static-audit -->';

function cell(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .slice(0, 240);
}

function larkSafe(value) {
  return String(value ?? '')
    .replace(/`/g, '′')
    .replace(/</g, '＜')
    .replace(/>/g, '＞');
}

export function renderMarkdown(report, meta = {}) {
  const { summary = { error: 0, warn: 0 }, findings = [], mode = 'full', base = null } = report;
  const lines = [
    MARKER,
    '### 静态性能/SEO 扫描',
    '',
    `- 结果：**${summary.error} error / ${summary.warn} warn**`,
    `- 模式：${mode}${base ? `（${base}）` : ''}`,
    meta.skillVersion ? `- 规则版本：${meta.skillVersion}` : null,
    meta.prUrl ? `- PR：${meta.prUrl}` : null,
    ''
  ].filter(line => line !== null);

  if (!findings.length) {
    lines.push('未发现新增行上的性能或 SEO 问题。');
  } else {
    lines.push('| 级别 | 规则 | 位置 | 说明 |', '|-|-|-|-|');
    for (const finding of findings.slice(0, 10)) {
      lines.push(`| ${cell(finding.severity)} | ${cell(finding.rule)} | ${cell(`${finding.file}:${finding.line}`)} | ${cell(finding.message)} |`);
    }
    if (findings.length > 10) {
      lines.push('', `仅展示前 10 条，共 ${findings.length} 条；完整结果见 artifact。`);
    }
  }

  lines.push('', '完整 JSON 报告和本次运行的 artifact 见 Actions 运行详情。');
  return `${lines.join('\n')}\n`;
}

export function buildFeishuCard(report, meta = {}) {
  const { summary = { error: 0, warn: 0 }, findings = [], mode = 'full', base = null } = report;
  const title = summary.error > 0 ? '静态性能/SEO 扫描发现 error' : '静态性能/SEO 扫描发现 warn';
  const lines = [
    `**结果：** ${summary.error} error / ${summary.warn} warn`,
    `**模式：** ${larkSafe(mode)}${base ? `（${larkSafe(base)}）` : ''}`,
    meta.skillVersion ? `**规则版本：** ${larkSafe(meta.skillVersion)}` : null
  ].filter(Boolean);

  const details = findings.length
    ? findings
        .slice(0, 10)
        .map(
          finding => `- [${larkSafe(finding.severity)}] \`${larkSafe(finding.rule)}\` ${larkSafe(finding.file)}:${finding.line} ${larkSafe(finding.message)}`
        )
        .join('\n')
    : '未发现新增行上的性能或 SEO 问题。';

  const elements = [
    { tag: 'div', text: { tag: 'lark_md', content: lines.join('\n') } },
    { tag: 'div', text: { tag: 'lark_md', content: details } }
  ];

  if (findings.length > 10) {
    elements.push({ tag: 'div', text: { tag: 'lark_md', content: `仅展示前 10 条，共 ${findings.length} 条，完整结果见 artifact。` } });
  }

  const fields = [];
  if (meta.prUrl) fields.push({ is_short: true, text: { tag: 'lark_md', content: `**PR**\n[查看 Pull Request](${meta.prUrl})` } });
  if (meta.runUrl) fields.push({ is_short: true, text: { tag: 'lark_md', content: `**Workflow**\n[查看运行日志](${meta.runUrl})` } });
  if (meta.artifactUrl) fields.push({ is_short: true, text: { tag: 'lark_md', content: `**报告**\n[下载 artifact](${meta.artifactUrl})` } });

  if (fields.length) {
    elements.push({ tag: 'hr' }, { tag: 'div', fields });
  }

  return {
    msg_type: 'interactive',
    card: {
      config: { wide_screen_mode: true },
      header: {
        title: { tag: 'plain_text', content: title },
        template: summary.error > 0 ? 'red' : 'orange'
      },
      elements
    }
  };
}

export async function postFeishu(webhook, card) {
  if (!webhook) return { ok: false, status: 0, body: 'webhook 未配置' };
  try {
    const response = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(card)
    });
    const text = await response.text();
    try {
      const parsed = JSON.parse(text);
      const ok = response.ok && (parsed.code === 0 || parsed.StatusCode === 0);
      return { ok, status: response.status, body: parsed };
    } catch {
      return { ok: false, status: response.status, body: text };
    }
  } catch (error) {
    return { ok: false, status: 0, body: error.message };
  }
}

function parseArgs(argv) {
  const opts = {
    input: null,
    markdownOut: null,
    feishu: false,
    githubOutput: false,
    prUrl: null,
    runUrl: null,
    artifactUrl: null,
    skillVersion: null
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) throw new Error(`${arg} 缺少参数`);
      return value;
    };
    if (arg === '--input') opts.input = next();
    else if (arg === '--markdown-out') opts.markdownOut = next();
    else if (arg === '--feishu') opts.feishu = true;
    else if (arg === '--github-output') opts.githubOutput = true;
    else if (arg === '--pr-url') opts.prUrl = next();
    else if (arg === '--run-url') opts.runUrl = next();
    else if (arg === '--artifact-url') opts.artifactUrl = next();
    else if (arg === '--skill-version') opts.skillVersion = next();
    else throw new Error(`未知参数: ${arg}`);
  }
  if (!opts.input) throw new Error('缺少 --input');
  return opts;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`参数错误: ${error.message}`);
    process.exitCode = 2;
    return;
  }

  let report;
  try {
    report = JSON.parse(readFileSync(opts.input, 'utf8'));
  } catch (error) {
    console.error(`读取审计报告失败: ${error.message}`);
    process.exitCode = 2;
    return;
  }

  const meta = {
    prUrl: opts.prUrl,
    runUrl: opts.runUrl,
    artifactUrl: opts.artifactUrl,
    skillVersion: opts.skillVersion
  };

  const markdown = renderMarkdown(report, meta);
  if (opts.markdownOut) {
    writeFileSync(opts.markdownOut, markdown);
  } else {
    process.stdout.write(markdown);
  }

  if (opts.githubOutput) {
    const output = process.env.GITHUB_OUTPUT;
    if (output) {
      appendFileSync(output, `error_count=${report.summary?.error ?? 0}\n`);
      appendFileSync(output, `warn_count=${report.summary?.warn ?? 0}\n`);
    }
  }

  if (opts.feishu) {
    const webhook = process.env.FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK;
    if (!webhook) {
      console.error('飞书 webhook 未配置（FEISHU_PERF_SEO_STATIC_BOT_WEBHOOK），跳过通知。');
    } else {
      const result = await postFeishu(webhook, buildFeishuCard(report, meta));
      if (!result.ok) {
        console.error(`飞书通知失败（HTTP ${result.status}）：${JSON.stringify(result.body).slice(0, 300)}`);
      }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
