import { Marked } from 'marked';

/**
 * markdown → HTML 转换（服务端可用）。
 *
 * 与 `components/common/MarkdownRenderer.tsx` 的渲染规则保持一致：标题注入 id 以支持锚点。
 * 这里用独立的 Marked 实例而非全局 `marked.use()`，避免与 MarkdownRenderer 相互影响。
 */
const marked = new Marked({
  renderer: {
    heading(token) {
      const text = token.text;
      const level = token.depth;

      const slug = text.toLowerCase().replaceAll(/[^\w]+/g, '-');
      // 所以标题加id，方便锚点
      return `
        <h${level} id="${slug}">
          ${text}
        </h${level}>
      `;
    }
  }
});

export async function mdToHtml(md: string): Promise<string> {
  return await marked.parse(md);
}
