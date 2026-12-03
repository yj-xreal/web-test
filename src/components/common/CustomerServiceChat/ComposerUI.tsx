'use client';

import { useTranslations } from 'next-intl';
import { ENTRY_MAX_CHARS } from '@/constants/customerServiceChatData';

/** 空内容提示气泡样式：绝对定位居中于输入框（父级需为 relative 且与输入框同宽） */
const EMPTY_HINT_CLASS =
  'pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 select-none whitespace-nowrap rounded-[10px] bg-[#111] px-3.5 py-2 text-xs font-[600] leading-none text-white shadow-[0_8px_20px_rgba(0,0,0,0.25)] max-[680px]:px-3 max-[680px]:py-1.5';

/** 空内容 / 纯空格发送提示：黑色小 tip 居中于输入框（2 秒后自动消失） */
export function EmptyHint({ visible }: { visible: boolean }) {
  const t = useTranslations('SupportChat');
  if (!visible) return null;
  return (
    <p role="alert" className={EMPTY_HINT_CLASS}>
      {t('entry.emptyHint')}
    </p>
  );
}

/** 字数计数：≥450 时显示 剩余/上限；超限时显示引导文案（padding 类由调用方传入） */
export function CharCount({ visible, overLimit, length, paddingClass = '' }: { visible: boolean; overLimit: boolean; length: number; paddingClass?: string }) {
  const t = useTranslations('SupportChat');
  if (!visible) return null;
  return (
    <p className={`mt-1 select-none text-right text-xs leading-none ${overLimit ? 'font-[600] text-[#d92d20]' : 'text-[#999]'} ${paddingClass}`}>
      {overLimit ? t('entry.charLimit') : `${length}/${ENTRY_MAX_CHARS}`}
    </p>
  );
}
