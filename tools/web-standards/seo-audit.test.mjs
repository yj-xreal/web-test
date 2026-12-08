import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync, execFileSync } from 'node:child_process';

const SCRIPT = new URL('./seo-audit.mjs', import.meta.url).pathname;
const LANGS = ['en', 'zh', 'ja', 'ko', 'th', 'de', 'fr', 'it'];

function writeFiles(root, files) {
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, content);
  }
}

function repo(files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'seo-audit-'));
  writeFileSync(join(root, 'next-sitemap.config.js'), 'module.exports = { exclude: [] };\n');
  writeFileSync(join(root, 'package.json'), '{ "name": "fixture" }\n');
  mkdirSync(join(root, 'messages'), { recursive: true });
  for (const lang of LANGS) writeFileSync(join(root, 'messages', `${lang}.json`), '{}\n');
  writeFiles(root, files);
  return root;
}

function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function gitRepo(files = {}) {
  const root = repo(files);
  git(root, ['init', '-b', 'main']);
  git(root, ['config', 'user.email', 'test@example.com']);
  git(root, ['config', 'user.name', 'Test']);
  git(root, ['add', '.']);
  git(root, ['commit', '-m', 'base']);
  return root;
}

function run(root, args = []) {
  return spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], { encoding: 'utf8' });
}

function report(root, args = []) {
  const result = run(root, ['--format', 'json', ...args]);
  assert.equal(result.status === 2, false, result.stderr);
  return JSON.parse(result.stdout);
}

function rulesOf(reportResult, rule) {
  return reportResult.findings.filter(finding => finding.rule === rule);
}

test('JSON 输出包含 rule/source/severity 和 summary', () => {
  const root = repo({
    'src/app/[locale]/missing/page.tsx': 'export default function Page() { return null; }\n'
  });
  const result = report(root);
  assert.equal(result.summary.error, 1);
  const metadata = rulesOf(result, 'seo-audit:metadata');
  assert.equal(metadata.length, 1);
  assert.equal(metadata[0].source, 'seo-standards.md#metadata');
  assert.equal(metadata[0].severity, 'error');
});

test('--fail-on none 时 error 也退出 0', () => {
  const root = repo({
    'src/app/[locale]/missing/page.tsx': 'export default function Page() { return null; }\n'
  });
  assert.equal(run(root, ['--fail-on', 'none']).status, 0);
});

test('--fail-on warn 时有 warn 退出 1', () => {
  const root = repo({
    'src/components/other.tsx': '<div className="backdrop-blur-sm" />\n'
  });
  assert.equal(run(root, ['--files', 'src/components/other.tsx', '--fail-on', 'warn']).status, 1);
});

test('有自有 metadata 的页面不报 metadata error', () => {
  const root = repo({
    'src/app/[locale]/ok/page.tsx': "export const metadata = { title: 'x' };\nexport default function Page() { return null; }\n"
  });
  assert.equal(rulesOf(report(root), 'seo-audit:metadata').length, 0);
});

test('metadata 来自同目录 layout 时不误报', () => {
  const root = repo({
    'src/app/[locale]/child/layout.tsx': "export const metadata = { title: 'x' };\nexport default function Layout({ children }) { return children; }\n",
    'src/app/[locale]/child/page.tsx': 'export default function Page() { return null; }\n'
  });
  assert.equal(rulesOf(report(root), 'seo-audit:metadata').length, 0);
});

test('跳转存根页报 sitemap 建议', () => {
  const root = repo({
    'src/app/[locale]/stub/page.tsx': "import { redirect } from 'next/navigation';\nexport default function Page() { redirect('/x'); }\n"
  });
  assert.equal(rulesOf(report(root), 'seo-audit:stub-page').length, 1);
});

test("'use client' 页面无 metadata 报 error", () => {
  const root = repo({
    'src/app/[locale]/client/page.tsx': "'use client';\nexport default function Page() { return null; }\n"
  });
  assert.equal(rulesOf(report(root), 'seo-audit:use-client').length, 1);
});

test('手写 alternates 和 noindex 报 error', () => {
  const root = repo({
    'src/app/[locale]/alt/page.tsx':
      "export const metadata = { alternates: { canonical: '/x' }, robots: { index: false } };\nexport default function Page() { return null; }\n"
  });
  const result = report(root);
  assert.equal(rulesOf(result, 'seo-audit:alternates').length, 1);
  assert.equal(rulesOf(result, 'seo-audit:noindex').length, 1);
});

test('next/link 和 video 缺 poster 报 warn', () => {
  const root = repo({
    'src/components/a.tsx': 'import Link from \'next/link\';\nexport const A = () => <video src="/a.mp4" />;\n'
  });
  const result = report(root);
  assert.equal(rulesOf(result, 'seo-audit:next-link').length, 1);
  assert.equal(rulesOf(result, 'seo-audit:video-poster').length, 1);
});

test('messages 缺 meta_title 报 warn', () => {
  const root = repo({
    'src/components/x.tsx': 'export const X = () => null;\n'
  });
  writeFileSync(join(root, 'messages/en.json'), JSON.stringify({ HomePage: { title: 'x' } }));
  assert.equal(rulesOf(report(root), 'seo-audit:messages-meta').length, 1);
});

test('div onClick 无 role 报 a11y warn', () => {
  const root = repo({
    'src/components/a.tsx': 'export const A = () => <div onClick={() => {}} />;\n'
  });
  assert.equal(rulesOf(report(root), 'seo-audit:a11y-onclick').length, 1);
});

test('--diff 只报新增页面，不报基线旧问题', () => {
  const root = gitRepo({
    'src/app/[locale]/old/page.tsx': 'export default function Page() { return null; }\n'
  });
  git(root, ['checkout', '-b', 'feature']);
  writeFiles(root, {
    'src/app/[locale]/new/page.tsx': 'export default function Page() { return null; }\n'
  });
  git(root, ['add', '.']);
  git(root, ['commit', '-m', 'new page']);
  const result = report(root, ['--diff', 'main...HEAD']);
  assert.equal(rulesOf(result, 'seo-audit:metadata').length, 1);
  assert.match(rulesOf(result, 'seo-audit:metadata')[0].file, /new\/page\.tsx$/);
});

test('--diff 只报新增行上的行级问题', () => {
  const file = 'src/components/Example.tsx';
  const root = gitRepo({
    [file]: '<div className="backdrop-blur-sm" />\n'
  });
  git(root, ['checkout', '-b', 'feature']);
  writeFileSync(join(root, file), '<div className="backdrop-blur-sm" />\n<div className="backdrop-blur-md" />\n');
  git(root, ['add', '.']);
  git(root, ['commit', '-m', 'add second']);
  const result = report(root, ['--diff', 'main...HEAD']);
  const p4 = rulesOf(result, 'P4');
  assert.equal(p4.length, 1);
  assert.equal(p4[0].line, 2);
});

test('无效 base 退出 2 并提示', () => {
  const root = gitRepo({});
  const result = run(root, ['--diff', 'does-not-exist...HEAD']);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /无法解析|git fetch/);
});

test('--staged 只报 staged 文件', () => {
  const root = gitRepo({});
  writeFiles(root, { 'src/components/Staged.tsx': '<div className="backdrop-blur-sm" />\n' });
  git(root, ['add', 'src/components/Staged.tsx']);
  const result = report(root, ['--staged']);
  assert.equal(rulesOf(result, 'P4').length, 1);
});

test('--files 只扫显式文件', () => {
  const root = repo({
    'src/components/A.tsx': '<div className="backdrop-blur-sm" />\n',
    'src/components/B.tsx': '<div className="backdrop-blur-md" />\n'
  });
  const result = report(root, ['--files', 'src/components/A.tsx']);
  assert.equal(result.findings.filter(finding => finding.file === 'src/components/A.tsx').length, 1);
  assert.equal(result.findings.filter(finding => finding.file === 'src/components/B.tsx').length, 0);
});

test('P1 hero 图缺 eager/fetchPriority', () => {
  const root = repo({
    'src/components/home-2026/HeroSection/index.tsx': '<img src="/a.png" width="1" height="1" />\n'
  });
  assert.equal(rulesOf(report(root, ['--files', 'src/components/home-2026/HeroSection/index.tsx']), 'P1').length, 1);
});

test('P2 非首屏图缺 lazy 和尺寸', () => {
  const root = repo({
    'src/components/Other.tsx': '<img src="/a.png" />\n'
  });
  assert.ok(rulesOf(report(root, ['--files', 'src/components/Other.tsx']), 'P2').length >= 1);
});

test('P3 静态导入重依赖', () => {
  const root = repo({
    'src/components/Other.tsx': "import * as THREE from 'three';\nexport const X = THREE;\n"
  });
  assert.equal(rulesOf(report(root, ['--files', 'src/components/Other.tsx']), 'P3').length, 1);
});

test('P4 backdrop-blur', () => {
  const root = repo({
    'src/components/Other.tsx': '<div className="backdrop-blur-sm" />\n'
  });
  assert.equal(rulesOf(report(root, ['--files', 'src/components/Other.tsx']), 'P4').length, 1);
});

test('P5 script 缺 strategy/async', () => {
  const root = repo({
    'src/components/Other.tsx': 'import Script from \'next/script\';\nexport const X = () => <><Script src="/x.js" /><script src="/y.js" /></>;\n'
  });
  assert.equal(rulesOf(report(root, ['--files', 'src/components/Other.tsx']), 'P5').length, 2);
});

test('P6 营销页缺 revalidate', () => {
  const root = repo({
    'src/app/[locale]/design-template/page.tsx': "export const metadata = { title: 'x' };\nexport default function Page() { return null; }\n"
  });
  assert.equal(rulesOf(report(root, ['--files', 'src/app/[locale]/design-template/page.tsx']), 'P6').length, 1);
});

test('P7 SVG 内嵌 base64', () => {
  const root = repo({
    'public/a.svg': '<svg><image href="data:image/png;base64,AAAA" /></svg>\n'
  });
  assert.equal(rulesOf(report(root, ['--files', 'public/a.svg']), 'P7').length, 1);
});

test('P8 assets/svg barrel 导入', () => {
  const root = repo({
    'src/components/Other.tsx': "import { Icon } from '@/assets/svg';\nexport const X = Icon;\n"
  });
  assert.equal(rulesOf(report(root, ['--files', 'src/components/Other.tsx']), 'P8').length, 1);
});

test('P9 layout 静态挂载重客户端组件', () => {
  const root = repo({
    'src/app/[locale]/layout.tsx':
      "import { Heavy } from '@/components/heavy';\nexport default function Layout({ children }) { return <main>{children}<Heavy /></main>; }\n",
    'src/components/heavy/index.tsx': "'use client';\nimport * as THREE from 'three';\nexport const Heavy = () => null;\n"
  });
  assert.equal(rulesOf(report(root, ['--files', 'src/app/[locale]/layout.tsx']), 'P9').length, 1);
});

test('P10 大图片', () => {
  const root = repo({});
  mkdirSync(join(root, 'public'), { recursive: true });
  writeFileSync(join(root, 'public/big.png'), Buffer.alloc(301 * 1024));
  assert.equal(rulesOf(report(root, ['--files', 'public/big.png']), 'P10').length, 1);
});

test('P11 直接使用分析脚本', () => {
  const root = repo({
    'src/components/Other.tsx': "window.dataLayer.push({ event: 'x' });\n"
  });
  assert.equal(rulesOf(report(root, ['--files', 'src/components/Other.tsx']), 'P11').length, 1);
});

test('规则配置可以关闭单条规则', () => {
  const root = repo({
    'src/components/Other.tsx': '<div className="backdrop-blur-sm" />\n'
  });
  writeFileSync(join(root, 'perf-seo-rules.json'), JSON.stringify({ rules: { P4: 'off' }, ignore: [] }));
  assert.equal(rulesOf(report(root, ['--files', 'src/components/Other.tsx']), 'P4').length, 0);
});

test('ignore 可以按规则和文件忽略', () => {
  const root = repo({
    'src/components/Other.tsx': '<div className="backdrop-blur-sm" />\n'
  });
  writeFileSync(join(root, 'perf-seo-rules.json'), JSON.stringify({ rules: {}, ignore: [{ rule: 'P4', file: 'src/components/Other.tsx', reason: 'test' }] }));
  assert.equal(rulesOf(report(root, ['--files', 'src/components/Other.tsx']), 'P4').length, 0);
});

test('多行 video 标签行号正确', () => {
  const root = repo({
    'src/components/Other.tsx': 'export const X = () => (\n  <video\n    onClick={() => {}}\n    src="/a.mp4"\n  />\n);\n'
  });
  const video = rulesOf(report(root, ['--files', 'src/components/Other.tsx']), 'seo-audit:video-poster');
  assert.equal(video.length, 1);
  assert.equal(video[0].line, 2);
});

test('generatePageMetadata 的 namespace 在 messages 缺 meta 时告警', () => {
  const root = repo({
    'src/app/[locale]/x/page.tsx':
      "import { generatePageMetadata } from '@/lib/seo/metadata';\nexport const generateMetadata = () => generatePageMetadata({ locale: 'en', namespace: 'NewPage' });\nexport default function Page() { return null; }\n"
  });
  writeFileSync(join(root, 'messages/en.json'), JSON.stringify({ NewPage: { title: 'x' } }));
  const result = report(root, ['--files', 'src/app/[locale]/x/page.tsx']);
  assert.ok(rulesOf(result, 'seo-audit:messages-meta').length >= 1);
});

test('--files 支持绝对路径', () => {
  const root = repo({
    'src/components/Absolute.tsx': '<div className="backdrop-blur-sm" />\n'
  });
  const result = report(root, ['--files', join(root, 'src/components/Absolute.tsx')]);
  assert.equal(rulesOf(result, 'P4').length, 1);
});

test('--staged 位置参数作为过滤器（lint-staged 场景）', () => {
  const root = gitRepo({});
  writeFiles(root, {
    'src/components/A.tsx': '<div className="backdrop-blur-sm" />\n',
    'src/components/B.tsx': '<div className="backdrop-blur-md" />\n'
  });
  git(root, ['add', 'src/components/A.tsx', 'src/components/B.tsx']);
  const result = report(root, ['--staged', 'src/components/A.tsx']);
  assert.equal(result.findings.filter(finding => finding.file === 'src/components/A.tsx').length, 1);
  assert.equal(result.findings.filter(finding => finding.file === 'src/components/B.tsx').length, 0);
});
