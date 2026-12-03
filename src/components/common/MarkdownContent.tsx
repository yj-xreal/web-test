import { mdToHtml } from '@/lib/markdown';
import HashScroll from './HashScroll';

interface MarkdownContentProps {
  /** 已发布的 markdown 正文 */
  markdown: string;
}

/**
 * 服务端渲染 markdown 字符串（对比 MarkdownRenderer：那个吃 URL、在浏览器里 fetch）。
 *
 * 注意：本组件是 async 服务端组件，**不要**加进 `components/common/index.tsx` 的 barrel ——
 * 该 barrel 被 29 个客户端组件导入，会把它拖进客户端模块图。
 */
export default async function MarkdownContent({ markdown }: Readonly<MarkdownContentProps>) {
  const html = await mdToHtml(markdown);

  return (
    <div className="relative w-full max-w-5xl mx-auto px-[20px] py-15">
      <article className="prose max-w-full prose-lg mx-auto" dangerouslySetInnerHTML={{ __html: html }} />
      <HashScroll />
    </div>
  );
}
