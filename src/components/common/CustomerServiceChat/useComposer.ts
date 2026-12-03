'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ENTRY_COUNT_FROM, ENTRY_MAX_CHARS } from '@/constants/customerServiceChatData';

/**
 * 输入框共享逻辑（EntryPanel / ChatPanel 复用）：
 * - 输入值管理与 500 字符截断
 * - 空内容提示（emptyHint，2 秒后自动消失）
 * - textarea 自适应高度（重置 height 后按 scrollHeight 撑开）
 * - 字数统计派生值（overLimit / showCount）
 */
export function useComposer() {
  const [value, setValue] = useState('');
  const [emptyHint, setEmptyHint] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const overLimit = value.length > ENTRY_MAX_CHARS;
  const showCount = value.length >= ENTRY_COUNT_FROM;

  // 空内容 / 纯空格发送时显示提示（2 秒后自动消失）
  const showEmptyHint = useCallback(() => {
    setEmptyHint(true);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setEmptyHint(false), 2000);
  }, []);

  // 卸载时清理提示定时器
  useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    []
  );

  // textarea 自适应高度：重置 height 后按 scrollHeight 撑开（min 1 行 / max 3 行）
  const autoResize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  // 单次输入上限 500 字符，超出部分直接截断
  const handleChange = useCallback((next: string) => {
    if (next.length > ENTRY_MAX_CHARS) {
      next = next.slice(0, ENTRY_MAX_CHARS);
    }
    setValue(next);
  }, []);

  return { value, setValue, emptyHint, showEmptyHint, overLimit, showCount, textareaRef, autoResize, handleChange };
}
