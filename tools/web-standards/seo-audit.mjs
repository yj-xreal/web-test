#!/usr/bin/env node
/**
 * xreal-web-standards 静态审计（web-test 验证版）
 *
 * 规则来源：website-agent-skills 的 xreal-web-standards（SEO/性能规范）
 * 和 feature-metrics-gate/references/repo-pitfalls.md。
 *
 * 支持：
 *   node seo-audit.mjs --root .                         # 全站
 *   node seo-audit.mjs --root . --diff origin/main...HEAD
 *   node seo-audit.mjs --root . --staged                # lint-staged
 *   node seo-audit.mjs --root . --files a.tsx b.tsx
 *   node seo-audit.mjs --root . --format json --fail-on none
 *
 * 退出码：0 通过；1 存在 error（受 --fail-on 控制）；2 审计自身失败。
 * 只读，不修改任何文件。
 */

import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ERROR = 'error';
const WARN = 'warn';

function parseArgs(argv) {
  const opts = {
    format: 'text',
    failOn: 'error',
    diff: null,
    staged: false,
    filesMode: false,
    root: null,
    rules: null,
    positionals: []
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) throw new Error(`${arg} 缺少参数`);
      return value;
    };
    if (arg === '--root') opts.root = next();
    else if (arg === '--format') opts.format = next();
    else if (arg === '--fail-on') opts.failOn = next();
    else if (arg === '--diff') opts.diff = next();
    else if (arg === '--staged') opts.staged = true;
    else if (arg === '--files') opts.filesMode = true;
    else if (arg === '--rules') opts.rules = next();
    else if (arg.startsWith('--')) throw new Error(`未知参数: ${arg}`);
    else opts.positionals.push(arg);
  }

  if (!['text', 'json'].includes(opts.format)) throw new Error(`--format 只能是 text 或 json`);
  if (!['error', 'warn', 'none'].includes(opts.failOn)) throw new Error(`--fail-on 只能是 error、warn 或 none`);
  return opts;
}

function findRepoRoot(start) {
  let dir = start;
  while (dir !== dirname(dir)) {
    if (existsSync(join(dir, 'package.json'))) return dir;
    dir = dirname(dir);
  }
  return start;
}

let opts;
try {
  opts = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`审计参数错误: ${error.message}`);
  process.exit(2);
}

const REPO_ROOT = opts.root ? resolve(process.cwd(), opts.root) : findRepoRoot(SCRIPT_DIR);
if (!existsSync(REPO_ROOT)) {
  console.error(`仓库根不存在: ${REPO_ROOT}`);
  process.exit(2);
}

const APP_DIR = join(REPO_ROOT, 'src', 'app');
const SRC_DIR = join(REPO_ROOT, 'src');
const MSG_DIR = join(REPO_ROOT, 'messages');

const findings = [];
const scanned = { pages: 0, files: 0 };

const RULES = { rules: {}, ignore: [] };
function loadRules() {
  const rulesPath = opts.rules ? resolve(process.cwd(), opts.rules) : join(REPO_ROOT, 'perf-seo-rules.json');
  if (!existsSync(rulesPath)) return;
  try {
    const data = JSON.parse(readFileSync(rulesPath, 'utf8'));
    if (data && typeof data === 'object') {
      RULES.rules = data.rules && typeof data.rules === 'object' ? data.rules : {};
      RULES.ignore = Array.isArray(data.ignore) ? data.ignore : [];
    }
  } catch (error) {
    console.error(`规则文件解析失败: ${rulesPath}: ${error.message}`);
    process.exit(2);
  }
}

function ruleLevel(id, fallback) {
  const value = RULES.rules?.[id];
  if (value === 'off' || value === 'warn' || value === 'error') return value;
  return fallback;
}

function isIgnored(finding) {
  const now = Date.now();
  return RULES.ignore.some(entry => {
    if (entry.rule !== finding.rule) return false;
    if (entry.file && !finding.file.endsWith(entry.file)) return false;
    if (entry.expires && Date.parse(entry.expires) < now) return false;
    return true;
  });
}

function add(level, file, line, msg, hint, meta) {
  const severity = ruleLevel(meta.rule, level);
  if (severity === 'off') return;
  findings.push({
    rule: meta.rule,
    source: meta.source,
    severity,
    scope: meta.scope ?? 'line',
    file: relative(REPO_ROOT, file).split('\\').join('/'),
    line: line && line > 0 ? line : 1,
    message: msg,
    hint: hint ?? ''
  });
}

function walk(dir, acc = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return acc;
  }
  for (const name of entries) {
    const full = join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(full, acc);
    else if (/\.(tsx|ts|jsx|js|mjs)$/.test(name)) acc.push(full);
  }
  return acc;
}

function walkFiles(dir, acc = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return acc;
  }
  for (const name of entries) {
    const full = join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

function normalizeSegment(seg) {
  return seg.replace(/\[+([^\]]+)\]+/g, ':$1');
}

function findLocaleRoot() {
  const withLocale = join(APP_DIR, '[locale]');
  if (existsSync(withLocale)) return withLocale;
  return APP_DIR;
}

function routeOf(localeRoot, pageDir) {
  const rel = relative(localeRoot, pageDir);
  if (rel === '') return '/';
  return '/' + rel.split('/').map(normalizeSegment).join('/');
}

function loadExcludedRoutes() {
  try {
    const require = createRequire(import.meta.url);
    const cfg = require(join(REPO_ROOT, 'next-sitemap.config.js'));
    const patterns = cfg.exclude || [];
    return route => {
      const r = route.replace(/^\//, '');
      return patterns.some(p => {
        const pat = p.replace(/^\*\//, '');
        if (pat.endsWith('/*')) return route.startsWith('/' + pat.slice(0, -2));
        return pat === r || pat.endsWith('/' + r);
      });
    };
  } catch {
    return () => false;
  }
}

function hasMetadataExport(source) {
  return /export\s+(async\s+)?(function|const)\s+(generateMetadata|metadata)\b/.test(source);
}

function hasOwnMetadata(localeRoot, pageDir, pageSrc) {
  if (hasMetadataExport(pageSrc)) return true;
  let dir = pageDir;
  while (dir !== localeRoot) {
    const layout = join(dir, 'layout.tsx');
    if (existsSync(layout) && hasMetadataExport(readFileSync(layout, 'utf8'))) return true;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  if (relative(localeRoot, pageDir) === '') {
    const localeLayout = join(localeRoot, 'layout.tsx');
    return existsSync(localeLayout) && hasMetadataExport(readFileSync(localeLayout, 'utf8'));
  }
  return false;
}

function isRegionNarrowed(src) {
  return /redirect\(/.test(src) && /locale\s*!==\s*['"]/.test(src);
}

function stripNoise(src) {
  const blank = m => m.replace(/[^\n]/g, ' ');
  return src
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/(^|[^:])\/\/[^\n]*/gm, (m, lead) => lead + ' '.repeat(m.length - lead.length))
    .replace(/"(?:[^"\\\n]|\\.)*"/g, blank)
    .replace(/'(?:[^'\\\n]|\\.)*'/g, blank)
    .replace(/`(?:[^`\\]|\\.)*`/g, blank);
}

/** 只去注释，保留字符串，供 className / 属性值规则使用 */
function stripComments(src) {
  const blank = m => m.replace(/[^\n]/g, ' ');
  return src.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/(^|[^:])\/\/[^\n]*/gm, (m, lead) => lead + ' '.repeat(m.length - lead.length));
}

function extractTag(src, start) {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}') depth = Math.max(0, depth - 1);
    else if (c === '>' && depth === 0) return src.slice(start, i + 1);
  }
  return src.slice(start, start + 2000);
}

function lineAt(src, index) {
  return src.slice(0, index).split('\n').length;
}

function isStubPage(src) {
  const clean = stripNoise(src);
  if (!/\bredirect\(/.test(clean) && !/\bnotFound\(\)/.test(clean)) return false;
  return !/return\s*\(?\s*</.test(clean);
}

/* ------------------------------ git diff context ------------------------------ */

function git(args) {
  return execFileSync('git', ['-C', REPO_ROOT, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
}

function normalizeRel(file) {
  return file.split('\\').join('/').replace(/^\.\//, '');
}

function repoRel(file) {
  return normalizeRel(relative(REPO_ROOT, file));
}

function toRepoKey(file) {
  return isAbsolute(file) ? repoRel(file) : normalizeRel(file);
}

function parseAddedLines(diffText) {
  const map = new Map();
  let file = null;
  for (const line of diffText.split('\n')) {
    if (line.startsWith('+++ b/')) {
      let path = line.slice(6).trim();
      if (path.startsWith('"') && path.endsWith('"')) {
        try {
          path = JSON.parse(path);
        } catch {
          // keep quoted path
        }
      }
      file = normalizeRel(path);
      if (!map.has(file)) map.set(file, new Set());
    } else if (line.startsWith('+++ /dev/null')) {
      file = null;
    } else if (line.startsWith('@@') && file) {
      const match = /\+(\d+)(?:,(\d+))?/.exec(line);
      if (!match) continue;
      const start = Number(match[1]);
      const count = match[2] === undefined ? 1 : Number(match[2]);
      for (let i = 0; i < count; i++) map.get(file).add(start + i);
    }
  }
  return map;
}

function validateRef(ref) {
  try {
    git(['rev-parse', '--verify', ref]);
  } catch {
    let hint = '';
    try {
      if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') {
        hint = '；当前是浅克隆，请先运行 git fetch --unshallow';
      }
    } catch {
      // ignore
    }
    throw new Error(`无法解析 base ref: ${ref}${hint}`);
  }
}

function buildContext() {
  const ctx = { mode: 'full', base: null, changed: null, added: new Map(), filter: null };

  if (opts.staged) {
    ctx.mode = 'staged';
    const changed = git(['diff', '--cached', '--name-only', '--diff-filter=AMR']).split('\n').filter(Boolean).map(normalizeRel);
    ctx.changed = new Set(changed);
    ctx.added = parseAddedLines(git(['diff', '--cached', '--unified=0', '--diff-filter=AMR']));
    if (opts.positionals.length) ctx.filter = new Set(opts.positionals.map(toRepoKey));
    return ctx;
  }

  if (opts.diff) {
    ctx.mode = 'diff';
    ctx.base = opts.diff;
    const parts = opts.diff.split(/\.\.\.?/);
    for (const part of parts) {
      if (part) validateRef(part);
    }
    const changed = git(['diff', '--name-only', '--diff-filter=AMR', opts.diff]).split('\n').filter(Boolean).map(normalizeRel);
    ctx.changed = new Set(changed);
    ctx.added = parseAddedLines(git(['diff', '--unified=0', '--diff-filter=AMR', opts.diff]));
    if (opts.positionals.length) ctx.filter = new Set(opts.positionals.map(toRepoKey));
    return ctx;
  }

  if (opts.filesMode) {
    ctx.mode = 'files';
    const files = opts.positionals.map(toRepoKey);
    ctx.changed = new Set(files);
    for (const file of files) {
      const full = join(REPO_ROOT, file);
      if (!existsSync(full)) continue;
      try {
        const lineCount = readFileSync(full, 'utf8').split('\n').length;
        const lines = new Set();
        for (let i = 1; i <= lineCount; i++) lines.add(i);
        ctx.added.set(file, lines);
      } catch {
        // binary; no line-level findings
      }
    }
    return ctx;
  }

  return ctx;
}

let ctx;
try {
  ctx = buildContext();
} catch (error) {
  console.error(`审计失败: ${error.message}`);
  process.exit(2);
}

function shouldReport(finding) {
  if (ctx.mode === 'full') return true;
  if (ctx.filter && !ctx.filter.has(finding.file)) return false;
  if (!ctx.changed?.has(finding.file)) return false;
  if (finding.scope === 'file') return true;
  const lines = ctx.added.get(finding.file);
  return Boolean(lines?.has(finding.line));
}

function inScope(file) {
  if (ctx.mode !== 'full') return true;
  if (!opts.positionals.length) return true;
  const rel = repoRel(file);
  return opts.positionals.some(scope => {
    const normalized = toRepoKey(scope).replace(/\/$/, '');
    return rel === normalized || rel.startsWith(normalized + '/') || rel.startsWith(normalized);
  });
}

/* ------------------------------ SEO checks ------------------------------ */

function checkPage(page, isExcluded) {
  const pageSrc = readFileSync(page.pageFile, 'utf8');

  if (isStubPage(pageSrc)) {
    if (!isExcluded) {
      add(
        WARN,
        page.pageFile,
        1,
        `跳转/存根页（${page.route}）：仅 redirect()/notFound()，不渲染内容`,
        '在 next-sitemap.config.js exclude 该路由，避免被收录为空页或重复页',
        {
          rule: 'seo-audit:stub-page',
          source: 'seo-standards.md#sitemap',
          scope: 'file'
        }
      );
    }
    scanned.pages++;
    return;
  }

  const ownMeta = hasOwnMetadata(page.localeRoot, page.dir, pageSrc);

  if (!ownMeta) {
    add(
      isExcluded ? WARN : ERROR,
      page.pageFile,
      1,
      `页面无自有 metadata（${page.route}${isExcluded ? '，sitemap 已排除' : ''}）：仅继承全局兜底，SSR HTML 会输出首页 title`,
      '导出 generateMetadata 并委托 @/lib/seo/metadata 的 generatePageMetadata({ locale, path, namespace })',
      { rule: 'seo-audit:metadata', source: 'seo-standards.md#metadata', scope: 'file' }
    );
  }

  if (/^\s*['"]use client['"]/.test(pageSrc) && !ownMeta) {
    add(
      isExcluded ? WARN : ERROR,
      page.pageFile,
      1,
      `page.tsx 标记 'use client' 且无自有 metadata（${page.route}）：无法导出 generateMetadata`,
      '把客户端逻辑拆成子组件，路由文件保持 RSC',
      { rule: 'seo-audit:use-client', source: 'seo-standards.md#可索引性', scope: 'file' }
    );
  }

  if (/alternates\s*:/.test(pageSrc) && !/generatePageMetadata|aurathon\/seo/.test(pageSrc) && !isRegionNarrowed(pageSrc)) {
    add(
      ERROR,
      page.pageFile,
      lineAt(pageSrc, pageSrc.indexOf('alternates')),
      '手写 alternates（canonical/hreflang）绕过了统一 helper',
      '删除手写 alternates，由 generatePageMetadata 生成',
      { rule: 'seo-audit:alternates', source: 'seo-standards.md#metadata', scope: 'file' }
    );
  }

  const noindexMatch = /robots\s*:\s*\{[^}]*?(noindex|index\s*:\s*false)/.exec(pageSrc);
  if (noindexMatch) {
    add(ERROR, page.pageFile, lineAt(pageSrc, noindexMatch.index), '出现 robots noindex', '非产品明确要求禁止使用；如必须，同步 sitemap exclude 并在 PR 说明', {
      rule: 'seo-audit:noindex',
      source: 'seo-standards.md#metadata',
      scope: 'file'
    });
  }

  checkPageNamespace(page.pageFile, pageSrc);
  scanned.pages++;
}

const LANGS = ['en', 'zh', 'ja', 'ko', 'th', 'de', 'fr', 'it'];

/** 改动页面调用了 generatePageMetadata 时，检查对应 namespace 在 8 个 messages 里是否齐全 */
function checkPageNamespace(pageFile, pageSrc) {
  if (ctx.mode === 'full') return;
  const match = /namespace\s*:\s*['"]([^'"]+)['"]/.exec(pageSrc);
  if (!match) return;
  const namespace = match[1];
  const line = lineAt(pageSrc, match.index);
  for (const lang of LANGS) {
    const messagesFile = join(MSG_DIR, `${lang}.json`);
    if (!existsSync(messagesFile)) continue;
    try {
      const data = JSON.parse(readFileSync(messagesFile, 'utf8'));
      let node = data;
      for (const key of namespace.split('.')) node = node?.[key];
      if (node && typeof node === 'object' && (!('meta_title' in node) || !('meta_description' in node))) {
        add(WARN, pageFile, line, `namespace ${namespace} 在 ${lang}.json 缺 meta_title/meta_description`, '8 个语言文件都要补', {
          rule: 'seo-audit:messages-meta',
          source: 'seo-standards.md#metadata'
        });
      }
    } catch {
      // messages 解析失败由 checkMessages 统一报
    }
  }
}

function checkNav(files) {
  const NEXT_LINK_WHITELIST = ['src/components/xbxa01/HeaderCommon.tsx'];
  for (const file of files) {
    const rel = repoRel(file);
    if (NEXT_LINK_WHITELIST.includes(rel)) continue;
    const src = readFileSync(file, 'utf8');
    const nextLink = /from\s+['"]next\/link['"]/.exec(src);
    if (nextLink) {
      add(WARN, file, lineAt(src, nextLink.index), '导入了 next/link，站内链接会丢 locale 前缀', "改用 import { Link } from '@/i18n/navigation'", {
        rule: 'seo-audit:next-link',
        source: 'seo-standards.md#url-与导航'
      });
    }
    const localeHref = /href\s*=\s*\{?[`'"]\/\$\{locale\}/.exec(src);
    if (localeHref) {
      add(WARN, file, lineAt(src, localeHref.index), '手拼 `/${locale}/...` 链接，en（无前缀）会拼错', '使用 @/i18n/navigation 的 Link / getPathname', {
        rule: 'seo-audit:next-link',
        source: 'seo-standards.md#url-与导航'
      });
    }
  }
}

function checkVideos(files) {
  const VIDEO_PROP_PASSTHROUGH = ['src/components/common/DeferredVideo.tsx'];
  for (const file of files) {
    if (VIDEO_PROP_PASSTHROUGH.includes(repoRel(file))) continue;
    const src = stripNoise(readFileSync(file, 'utf8'));
    const re = /<video\b/g;
    let match;
    while ((match = re.exec(src)) !== null) {
      const tag = extractTag(src, match.index);
      if (/\bposter\b/.test(tag) || /\{\s*\.\.\./.test(tag)) continue;
      add(WARN, file, lineAt(src, match.index), '<video> 缺 poster 属性，加载前黑块或抢占 LCP', '补 poster（参考 hero 视频约定）', {
        rule: 'seo-audit:video-poster',
        source: 'performance-standards.md#视频'
      });
      break;
    }
  }
}

function checkMessages() {
  const languages = ['en', 'zh', 'ja', 'ko', 'th', 'de', 'fr', 'it'];
  for (const lang of languages) {
    const file = join(MSG_DIR, `${lang}.json`);
    if (!existsSync(file)) {
      add(WARN, file, 1, 'messages 文件缺失', '页面 namespace 必须含 meta_title / meta_description', {
        rule: 'seo-audit:messages-meta',
        source: 'seo-standards.md#metadata',
        scope: 'file'
      });
      continue;
    }
    try {
      const data = JSON.parse(readFileSync(file, 'utf8'));
      for (const ns of Object.keys(data)) {
        const node = data[ns];
        if (node && typeof node === 'object' && !('meta_title' in node)) {
          if (ns.toLowerCase().includes('page') || 'meta_description' in node) {
            add(WARN, file, 1, `messages 检查：${lang}.json 的 ${ns} 缺 meta_title`, '页面 namespace 必须含 meta_title / meta_description', {
              rule: 'seo-audit:messages-meta',
              source: 'seo-standards.md#metadata',
              scope: 'file'
            });
          }
        }
      }
    } catch (error) {
      add(WARN, file, 1, `messages 解析失败: ${error.message}`, '', {
        rule: 'seo-audit:messages-meta',
        source: 'seo-standards.md#metadata',
        scope: 'file'
      });
    }
  }
}

function checkA11y(files) {
  for (const file of files) {
    const src = stripNoise(readFileSync(file, 'utf8'));
    const interactRe = /<(div|span)\b/g;
    let match;
    while ((match = interactRe.exec(src)) !== null) {
      const tag = extractTag(src, match.index);
      if (!/\bonClick\b/.test(tag) || /\brole\s*=/.test(tag)) continue;
      add(
        WARN,
        file,
        lineAt(src, match.index),
        `<${match[1]}> 绑定 onClick 但无 role（键盘 / 读屏不可达）`,
        '改用 <button>/<a>；或补 role + tabIndex + 键盘事件',
        {
          rule: 'seo-audit:a11y-onclick',
          source: 'seo-standards.md#可访问性与语义结构'
        }
      );
      break;
    }
  }
}

/* ------------------------------ performance checks ------------------------------ */

function isHeavyDep(name) {
  return /^(three|three-homepage|three-optics|gsap|swiper|ogl)(\/|$)/.test(name) || /^@react-three\//.test(name) || /^@mediapipe\//.test(name);
}

function hasHeavyImport(src) {
  const re = /from\s+['"]([^'"]+)['"]/g;
  let match;
  while ((match = re.exec(src)) !== null) {
    if (isHeavyDep(match[1])) return true;
  }
  return false;
}

function isHeroFile(rel) {
  return /(^|\/)(Hero|hero)/.test(rel) || rel.includes('home-2026/HeroSection');
}

function isMarketingPage(rel) {
  return ![
    '/h5/',
    '/booking/',
    '/support/',
    '/privacy-policy',
    '/terms-of-service',
    '/warranty-policy',
    '/california-privacy',
    '/health-data-notice',
    '/return-refund-policy',
    '/supply_of_products_agreement',
    '/aurathon/apply'
  ].some(part => ('/' + rel).includes(part));
}

function checkImages(file, src) {
  const rel = repoRel(file);
  const hero = isHeroFile(rel);
  const text = stripComments(src);
  const re = /<img\b/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    const tag = extractTag(text, match.index);
    const line = lineAt(text, match.index);
    const hasLazy = /\bloading\s*=\s*["']lazy["']/.test(tag);
    const hasEager = /\bloading\s*=\s*["']eager["']/.test(tag);
    const hasFetchPriority = /\bfetchPriority\s*=/.test(tag);
    const hasDimensions = /\bwidth\s*=/.test(tag) && /\bheight\s*=/.test(tag);
    if (hero) {
      if (!hasEager && !hasFetchPriority) {
        add(WARN, file, line, 'LCP 图缺少 loading="eager" 或 fetchPriority="high"', '首屏主视觉参考 home-2026/HeroSection 的写法', {
          rule: 'P1',
          source: 'performance-standards.md#图片'
        });
      }
    } else if (!hasLazy && !hasEager && !hasFetchPriority) {
      add(WARN, file, line, '非首屏图片缺少 loading="lazy"', '非首屏图片一律懒加载', {
        rule: 'P2',
        source: 'performance-standards.md#图片'
      });
    }
    if (!hasDimensions && !hasEager) {
      add(WARN, file, line, '原始图片缺少显式 width/height，可能造成 CLS', '补 width/height 或容器 aspect-ratio；已有固定尺寸 CSS 时忽略', {
        rule: 'P2',
        source: 'performance-standards.md#图片'
      });
    }
  }
}

function checkHeavyImports(file, src) {
  const lines = stripComments(src).split('\n');
  lines.forEach((line, index) => {
    if (!/^\s*import\s+(?!type\b)/.test(line)) return;
    const match = /from\s+['"]([^'"]+)['"]/.exec(line);
    if (match && isHeavyDep(match[1])) {
      add(WARN, file, index + 1, `静态导入重依赖 ${match[1]}，会进入首屏 bundle`, '改用 next/dynamic 或交互触发后的动态 import', {
        rule: 'P3',
        source: 'performance-standards.md#组件与打包'
      });
    }
  });
}

function checkBackdrop(file, src) {
  const lines = stripComments(src).split('\n');
  lines.forEach((line, index) => {
    if (/backdrop-blur|backdrop-filter\s*:/.test(line)) {
      add(WARN, file, index + 1, '新增 backdrop-blur / backdrop-filter', '确认没有嵌套；实色或近黑背景上直接去掉，避免滚动闪烁', {
        rule: 'P4',
        source: 'performance-standards.md#动画'
      });
    }
  });
}

function checkScripts(file, src) {
  const lines = stripComments(src).split('\n');
  lines.forEach((line, index) => {
    if (/<script\b/.test(line) && !/application\/ld\+json/.test(line)) {
      if (!/\b(?:async|defer)\b/.test(line)) {
        add(WARN, file, index + 1, 'script 标签缺少 async/defer，可能阻塞解析', '改用 next/script 并声明 strategy', {
          rule: 'P5',
          source: 'performance-standards.md#第三方脚本'
        });
      }
    }
    if (/<Script\b/.test(line) && !/\bstrategy\s*=/.test(line)) {
      add(WARN, file, index + 1, 'next/script 缺少 strategy', '按脚本类型声明 beforeInteractive / afterInteractive / lazyOnload', {
        rule: 'P5',
        source: 'performance-standards.md#第三方脚本'
      });
    }
  });
}

function checkIsr(file, src) {
  const rel = repoRel(file);
  if (!isMarketingPage(rel)) return;
  const clean = stripComments(src);
  if (/export\s+const\s+dynamic\s*=\s*['"]force-dynamic['"]/.test(clean)) {
    add(WARN, file, lineAt(src, src.indexOf('force-dynamic')), '出现 force-dynamic', '营销页默认 ISR；确需动态渲染时在 PR 说明理由', {
      rule: 'P6',
      source: 'performance-standards.md#渲染与缓存'
    });
    return;
  }
  if (!/export\s+const\s+revalidate\s*=/.test(clean) && !/revalidate\s*=/.test(clean)) {
    add(WARN, file, 1, '营销页缺少 revalidate', '默认 export const revalidate = 3600（CMS 内容）或更长', {
      rule: 'P6',
      source: 'performance-standards.md#渲染与缓存',
      scope: 'file'
    });
  }
}

function checkSvg(file) {
  if (ctx.mode === 'full') return;
  try {
    const src = readFileSync(file, 'utf8');
    const pathCount = (src.match(/<path\b/g) || []).length;
    if (/data:image\/[^;]+;base64/.test(src) || (src.length > 5 * 1024 && pathCount < 3)) {
      add(WARN, file, 1, 'SVG 可能内嵌了 base64 位图或体积异常', '把位图外置为 PNG/WebP，SVG 只保留真矢量', {
        rule: 'P7',
        source: 'repo-pitfalls.md#svg-base64',
        scope: 'file'
      });
    }
  } catch {
    // binary or unreadable; skip
  }
}

function checkBarrel(file, src) {
  const lines = stripComments(src).split('\n');
  lines.forEach((line, index) => {
    if (/from\s+['"]@\/assets\/svg['"]/.test(line)) {
      add(WARN, file, index + 1, "整桶导入 '@/assets/svg'，SVGR 组件无法摇树", '按文件路径动态 import 或直接引入单个图标', {
        rule: 'P8',
        source: 'repo-pitfalls.md#barrel'
      });
    }
  });
}

function resolveComponent(importPath) {
  const base = join(REPO_ROOT, 'src', importPath.replace(/^@\//, ''));
  const candidates = [`${base}.tsx`, `${base}.ts`, join(base, 'index.tsx'), join(base, 'index.ts')];
  return candidates.find(candidate => existsSync(candidate));
}

function checkLayout(file, src) {
  const lines = src.split('\n');
  lines.forEach((line, index) => {
    const match = /from\s+['"](@\/components\/[^'"]+)['"]/.exec(line);
    if (!match) return;
    const target = resolveComponent(match[1]);
    if (!target) return;
    let targetSrc;
    try {
      targetSrc = readFileSync(target, 'utf8');
    } catch {
      return;
    }
    const isClient = /^\s*['"]use client['"]/.test(targetSrc);
    const heavy = hasHeavyImport(targetSrc);
    const large = targetSrc.length > 20 * 1024;
    if (isClient && (heavy || large)) {
      add(
        WARN,
        file,
        index + 1,
        `全局 layout 静态挂载重客户端组件 ${match[1]}`,
        '改用 dynamic(() => import(...), { ssr: false }) + requestIdleCallback 空闲加载',
        {
          rule: 'P9',
          source: 'repo-pitfalls.md#layout-heavy-client'
        }
      );
    }
  });
}

const IMAGE_EXT = /\.(png|jpe?g|webp|avif|gif|svg)$/i;
const VIDEO_EXT = /\.(mp4|webm|mov)$/i;

function checkAssetSize(file) {
  if (ctx.mode === 'full') return;
  const rel = repoRel(file);
  if (!rel.startsWith('public/') && !rel.startsWith('src/assets/')) return;
  try {
    const size = statSync(file).size;
    if (IMAGE_EXT.test(rel) && size > 300 * 1024) {
      add(WARN, file, 1, `图片体积 ${Math.round(size / 1024)}KB，超过 300KB 预算`, '压缩或改用 WebP/AVIF；首屏 ≤300KB，非首屏 ≤200KB', {
        rule: 'P10',
        source: 'design-guidelines.md#体积预算',
        scope: 'file'
      });
    }
    if (VIDEO_EXT.test(rel) && size > 5 * 1024 * 1024) {
      add(WARN, file, 1, `视频体积 ${Math.round(size / 1024 / 1024)}MB，超过 5MB 预算`, '压缩到 1080p/30fps 或以封面图代替', {
        rule: 'P10',
        source: 'design-guidelines.md#体积预算',
        scope: 'file'
      });
    }
  } catch {
    // unreadable; skip
  }
}

const ANALYTICS_ALLOWLIST = ['src/components/common/ConditionalGTM.tsx', 'src/lib/analytics/gtm.ts', 'src/utils/posthog.ts'];

function checkAnalytics(file, src) {
  if (ANALYTICS_ALLOWLIST.includes(repoRel(file))) return;
  const lines = stripComments(src).split('\n');
  lines.forEach((line, index) => {
    if (/\bgtag\s*\(|\bdataLayer\.push\s*\(|\bposthog\./.test(line)) {
      add(WARN, file, index + 1, '直接使用分析脚本，绕过统一入口', '走 ConditionalGTM / trackGTMDataLayerEvent / src/utils/posthog.ts', {
        rule: 'P11',
        source: 'performance-standards.md#第三方脚本'
      });
    }
  });
}

function checkPerf(files) {
  for (const file of files) {
    const rel = repoRel(file);
    let src = '';
    const textLike = /\.(tsx|ts|jsx|js|mjs|css|scss|less)$/.test(file);
    if (textLike) {
      try {
        src = readFileSync(file, 'utf8');
      } catch {
        src = '';
      }
    }
    if (src) {
      checkImages(file, src);
      checkHeavyImports(file, src);
      checkBackdrop(file, src);
      checkScripts(file, src);
      checkBarrel(file, src);
      checkAnalytics(file, src);
    }
    if (/page\.(tsx|ts|jsx|js)$/.test(file)) checkIsr(file, src);
    if (rel === 'src/app/[locale]/layout.tsx') checkLayout(file, src);
    if (/\.svg$/i.test(file)) checkSvg(file);
    if (IMAGE_EXT.test(rel) || VIDEO_EXT.test(rel)) checkAssetSize(file);
  }
}

/* ------------------------------ main ------------------------------ */

function collectPageFiles() {
  if (ctx.mode !== 'full') {
    return [...(ctx.changed || [])]
      .filter(rel => /(^|\/)page\.(tsx|ts|jsx|js)$/.test(rel))
      .map(rel => join(REPO_ROOT, rel))
      .filter(file => existsSync(file));
  }
  const localeRoot = findLocaleRoot();
  const scopePaths = opts.positionals.length ? opts.positionals.map(scope => (scope.startsWith('/') ? scope : join(REPO_ROOT, scope))) : [localeRoot];
  return scopePaths.flatMap(scopePath => walk(scopePath)).filter(file => /(^|\/)page\.(tsx|ts|jsx|js)$/.test(file));
}

function collectSourceFiles() {
  if (ctx.mode !== 'full') {
    return [...(ctx.changed || [])]
      .filter(rel => rel.startsWith('src/') || rel.startsWith('public/'))
      .map(rel => join(REPO_ROOT, rel))
      .filter(file => existsSync(file));
  }
  return walk(SRC_DIR).concat(walkFiles(join(REPO_ROOT, 'public')).filter(file => /\.svg$/i.test(file)));
}

loadRules();

const localeRoot = findLocaleRoot();
const isExcluded = loadExcludedRoutes();
const pageFiles = collectPageFiles();
for (const file of pageFiles) {
  if (!inScope(file)) continue;
  checkPage({ route: routeOf(localeRoot, dirname(file)), dir: dirname(file), pageFile: file, localeRoot }, isExcluded(routeOf(localeRoot, dirname(file))));
}

const sourceFiles = collectSourceFiles().filter(inScope);
const codeFiles = sourceFiles.filter(file => /\.(tsx|ts|jsx|js|mjs|css|scss|less)$/.test(file));
scanned.files = sourceFiles.length;
checkNav(codeFiles);
checkVideos(codeFiles);
checkA11y(codeFiles);
checkPerf(sourceFiles);

if (ctx.mode === 'full' || [...(ctx.changed || [])].some(rel => rel.startsWith('messages/'))) {
  checkMessages();
}

const reported = [
  ...new Map(
    findings
      .filter(shouldReport)
      .filter(finding => !isIgnored(finding))
      .map(finding => [`${finding.rule}|${finding.file}|${finding.line}|${finding.message}`, finding])
  ).values()
];
const errors = reported.filter(finding => finding.severity === ERROR);
const warns = reported.filter(finding => finding.severity === WARN);
const order = { [ERROR]: 0, [WARN]: 1 };
reported.sort((a, b) => order[a.severity] - order[b.severity] || a.file.localeCompare(b.file) || a.line - b.line);

const report = {
  version: 1,
  skill: { name: 'xreal-web-standards', source: 'website-agent-skills' },
  mode: ctx.mode,
  base: ctx.base,
  summary: { error: errors.length, warn: warns.length },
  findings: reported
};

if (opts.format === 'json') {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log('\nxreal-web-standards static audit');
  console.log(`root: ${REPO_ROOT}`);
  console.log(`mode: ${ctx.mode}${ctx.base ? ` (${ctx.base})` : ''}`);
  console.log(`页面路由: ${scanned.pages} | 扫描文件: ${scanned.files || '—'}\n`);

  if (!reported.length) {
    console.log('未发现问题\n');
  } else {
    for (const finding of reported) {
      const icon = finding.severity === ERROR ? '❌' : '⚠️ ';
      console.log(`${icon} [${finding.severity}] ${finding.file}:${finding.line} (${finding.rule})`);
      console.log(`   ${finding.message}`);
      if (finding.hint) console.log(`   → ${finding.hint}`);
    }
    console.log(`\n汇总: ${errors.length} error / ${warns.length} warn`);
  }
}

let exitCode = 0;
if (opts.failOn === 'error' && errors.length > 0) exitCode = 1;
if (opts.failOn === 'warn' && errors.length + warns.length > 0) exitCode = 1;
process.exit(exitCode);
