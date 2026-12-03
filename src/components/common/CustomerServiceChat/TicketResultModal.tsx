'use client';

import { useTranslations } from 'next-intl';

import type { TicketResultModalProps } from '@/types/customerServiceChatType';

// 纯展示结果弹窗：2s 后由父组件自动关闭，无按钮与交互
export default function TicketResultModal({ open, success }: TicketResultModalProps) {
  const t = useTranslations('SupportChat');

  if (!open) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[150] flex items-center justify-center max-[680px]:items-end max-[680px]:p-0">
      <div
        role="status"
        aria-live="polite"
        aria-label={success ? t('result.success') : t('result.fail')}
        className="flex w-[min(430px,94vw)] items-center gap-3 rounded-[22px] bg-white px-7 py-7.5 shadow-[0_28px_70px_rgba(0,0,0,0.32)] max-[680px]:mb-3 max-[680px]:w-[calc(100%-24px)] max-[680px]:rounded-[20px]"
      >
        {/* 对照原型 .status-icon：浅色底 + 彩色图标字 */}
        <div
          aria-hidden="true"
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl font-extrabold ${
            success ? 'bg-[#ecfdf3] text-[#039855]' : 'bg-[#fff1f3] text-[#d92d20]'
          }`}
        >
          {success ? '✓' : '!'}
        </div>
        <p className="text-left text-[17px] font-[750] leading-[1.5] text-[#151922]">{success ? t('result.success') : t('result.fail')}</p>
      </div>
    </div>
  );
}
