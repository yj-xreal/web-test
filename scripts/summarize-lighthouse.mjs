import fs from "node:fs";
import path from "node:path";

const reportsDir = process.argv[2] ?? "lighthouse-reports";
const config = JSON.parse(fs.readFileSync("lighthouserc.json", "utf8"));
const event = process.env.GITHUB_EVENT_PATH
  ? JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"))
  : {};
const manifestPath = path.join(reportsDir, "manifest.json");

if (!fs.existsSync(manifestPath)) {
  console.log("No Lighthouse manifest found; skipping summary.");
  process.exit(0);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const assertions = config.ci?.assert?.assertions ?? {};
const repository = process.env.GITHUB_REPOSITORY ?? "";
const runId = process.env.GITHUB_RUN_ID ?? "";
const pullRequest = event.pull_request;

function number(value, digits = 0) {
  return Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
}

function formatMilliseconds(value) {
  return Number.isFinite(value) ? `${(value / 1000).toFixed(2)}s` : "—";
}

function safeRoute(rawUrl) {
  try {
    const pathname = new URL(rawUrl).pathname || "/";
    return pathname.replace(/[\r\n`<>]/g, "").slice(0, 180);
  } catch {
    return "/(URL unavailable)";
  }
}

function evaluateAssertion(report, id, rule) {
  if (rule === "off") return null;
  const [level, options = {}] = Array.isArray(rule) ? rule : [rule, {}];
  if (level === "off") return null;

  const categoryId = id.startsWith("categories:") ? id.slice("categories:".length) : null;
  const result = categoryId ? report.categories?.[categoryId] : report.audits?.[id];
  if (!result) return null;

  const value = categoryId ? result.score : result.numericValue;
  const checks = [];
  if (Number.isFinite(options.minScore) && Number.isFinite(result.score)) {
    checks.push({actual: result.score, operator: "<", limit: options.minScore, failed: result.score < options.minScore, kind: "score"});
  }
  if (Number.isFinite(options.maxNumericValue) && Number.isFinite(result.numericValue)) {
    checks.push({actual: result.numericValue, operator: ">", limit: options.maxNumericValue, failed: result.numericValue > options.maxNumericValue, kind: "numeric"});
  }
  if (Number.isFinite(options.maxLength) && Number.isFinite(result.details?.items?.length)) {
    checks.push({actual: result.details.items.length, operator: ">", limit: options.maxLength, failed: result.details.items.length > options.maxLength, kind: "count"});
  }

  return checks.filter((check) => check.failed).map((check) => ({
    id,
    level,
    actual: number(check.actual, check.kind === "score" ? 2 : 1),
    operator: check.operator,
    limit: number(check.limit, check.kind === "score" ? 2 : 1),
    kind: check.kind,
    title: result.title ?? id,
  }));
}

function metric(report, id) {
  return number(report.audits?.[id]?.numericValue, 2);
}

const pages = manifest
  .filter((item) => item.isRepresentativeRun !== false)
  .map((item) => {
    const reportPath = path.join(reportsDir, path.basename(item.jsonPath ?? ""));
    if (!fs.existsSync(reportPath)) return null;
    const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
    const url = report.finalDisplayedUrl ?? report.finalUrl ?? report.requestedUrl ?? item.url;
    const failures = Object.entries(assertions).flatMap(([id, rule]) => evaluateAssertion(report, id, rule) ?? []);
    const opportunities = Object.values(report.audits ?? {})
      .filter((audit) => audit.score === 0 && Number.isFinite(audit.details?.overallSavingsMs) && audit.details.overallSavingsMs > 0)
      .sort((a, b) => b.details.overallSavingsMs - a.details.overallSavingsMs)
      .slice(0, 3)
      .map((audit) => ({
        id: audit.id,
        title: String(audit.title ?? audit.id).replace(/[\r\n`<>]/g, "").slice(0, 160),
        savingsMs: number(audit.details.overallSavingsMs, 0),
      }));

    return {
      route: safeRoute(url),
      metrics: {
        performance: number(report.categories?.performance?.score, 2),
        lcpMs: metric(report, "largest-contentful-paint"),
        fcpMs: metric(report, "first-contentful-paint"),
        tbtMs: metric(report, "total-blocking-time"),
        cls: metric(report, "cumulative-layout-shift"),
        speedIndexMs: metric(report, "speed-index"),
        seo: number(report.categories?.seo?.score, 2),
      },
      failures,
      opportunities,
    };
  })
  .filter(Boolean);

const summary = {
  repository,
  runId,
  pullRequestNumber: pullRequest?.number ?? null,
  pullRequestUrl: pullRequest?.html_url ?? null,
  headSha: pullRequest?.head?.sha ?? null,
  hasBudgetFailures: pages.some((page) => page.failures.length > 0),
  pages,
};

fs.writeFileSync(path.join(reportsDir, "lighthouse-summary.json"), `${JSON.stringify(summary, null, 2)}\n`);

const metricText = (value, suffix = "") => value === null ? "—" : `${value}${suffix}`;
const rows = pages.map((page) => {
  const m = page.metrics;
  const status = page.failures.length ? "❌" : "✅";
  return `- ${status} \`${page.route}\` — Performance ${metricText(m.performance === null ? null : Math.round(m.performance * 100), "/100")}; LCP ${formatMilliseconds(m.lcpMs)}; FCP ${formatMilliseconds(m.fcpMs)}; TBT ${metricText(m.tbtMs, "ms")}; CLS ${metricText(m.cls)}; Speed Index ${formatMilliseconds(m.speedIndexMs)}; SEO ${metricText(m.seo === null ? null : Math.round(m.seo * 100), "/100")}`;
});

const failedChecks = pages.flatMap((page) => page.failures.map((failure) => {
  const actual = failure.kind === "score" ? `${Math.round(failure.actual * 100)}/100` : failure.kind === "numeric" ? formatMilliseconds(failure.actual) : failure.actual;
  const limit = failure.kind === "score" ? `${Math.round(failure.limit * 100)}/100` : failure.kind === "numeric" ? formatMilliseconds(failure.limit) : failure.limit;
  return `  - \`${page.route}\`: ${failure.title} — ${actual} ${failure.operator} ${limit}`;
}));

const opportunities = pages.flatMap((page) => page.opportunities.map((item) => `  - \`${page.route}\`: ${item.title} (estimated saving ${formatMilliseconds(item.savingsMs)})`));
const markdown = [
  "### Lighthouse 页面与指标汇总",
  ...rows,
  "",
  "**超预算项**",
  ...(failedChecks.length ? failedChecks : ["  - 无"]),
  "",
  "**Lighthouse 高收益诊断项**",
  ...(opportunities.length ? opportunities : ["  - Lighthouse 未提供带有预计节省时间的诊断项"]),
].join("\n");

fs.writeFileSync(path.join(reportsDir, "lighthouse-summary.md"), `${markdown}\n`);
if (process.env.GITHUB_OUTPUT) {
  const delimiter = `lighthouse_summary_${Date.now()}`;
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `markdown<<${delimiter}\n${markdown}\n${delimiter}\n`);
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `has_failures=${summary.hasBudgetFailures}\n`);
}

console.log(markdown);
