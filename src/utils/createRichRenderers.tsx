// createRichRenderers.ts
import React from 'react';

/**
 * 用于生成 t.rich 的映射函数配置
 * @param styleMap - 样式映射，如 { chip: { color: '#000' }, latency: { color: '#dedede' } }
 * @returns 可直接传入 t.rich 的第二个参数
 */
export function createRichRenderers(styleMap: Record<string, React.CSSProperties>) {
  return Object.fromEntries(Object.entries(styleMap).map(([key, style]) => [key, (chunks: React.ReactNode) => <span style={style}>{chunks}</span>]));
}
