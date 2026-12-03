'use client';

import { useEffect, useState } from 'react';
import { marked } from 'marked';
import { ArrowButton } from '@/components/common';

interface MarkdownRendererProps {
  /** markdown 文件的 URL */
  src: string;
  /** 是否显示loading */
  showLoading?: boolean;
  /** 是否显示Download按钮 */
  showDownload?: boolean;
  onDownload?: () => void;
}

export default function MarkdownRenderer({ src, showLoading = false, showDownload = false, onDownload }: Readonly<MarkdownRendererProps>) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState(false);

  marked.use({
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

  useEffect(() => {
    let isMounted = true;

    async function loadMarkdown() {
      try {
        const res = await fetch(src);

        if (!res.ok) throw new Error('not found');

        const text = await res.text();

        const parsed = await marked(text);

        if (isMounted) {
          setHtml(parsed);
        }
      } catch (err) {
        console.log(err);

        if (isMounted) setError(true);
      }
    }

    loadMarkdown();

    return () => {
      isMounted = false;
    };
  }, [src]);

  useEffect(() => {
    if (!html) return;

    const hash = window.location.hash;

    if (!hash) return;
    console.log('hash', hash);

    const id = hash.replace('#', '');

    requestAnimationFrame(() => {
      const el = document.getElementById(id);

      if (el) {
        el.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    });
  }, [html]);

  if (error) {
    return <div className="prose mx-auto p-8 text-red-600">File not found.</div>;
  }

  if (html === null) {
    return showLoading ? <div className="prose mx-auto p-8 text-gray-500">Loading...</div> : <div />;
  }

  return (
    <div className="relative w-full max-w-5xl mx-auto px-[20px] py-15">
      {!!showDownload && !!onDownload && (
        <div className="absolute top-[10px] left-[20px] md:top-[59px] md:left-auto md:right-[45px] z-10">
          <ArrowButton text="Download" onClick={onDownload} />
        </div>
      )}
      <article className="prose max-w-full prose-lg mx-auto" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
