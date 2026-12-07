/**
 * 静态巡检的测试页面：故意不导出 generateMetadata。
 * 这个页面只用于验证 perf-seo-static 的 error 告警链路，请勿合并。
 */
export default function AuditFixturePage() {
  return (
    <main>
      <h1>Static audit fixture</h1>
    </main>
  );
}
