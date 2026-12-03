'use client';

import { useEffect } from 'react';

/**
 * 挂载后按 location.hash 滚动到对应标题。
 * 行为与 MarkdownRenderer 内的同段逻辑一致；服务端渲染无法做这件事，故独立成极小客户端组件。
 */
export default function HashScroll() {
  useEffect(() => {
    const hash = window.location.hash;

    if (!hash) return;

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
  }, []);

  return null;
}
