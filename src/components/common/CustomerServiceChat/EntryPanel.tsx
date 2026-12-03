'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { EntryPanelProps } from '@/types/customerServiceChatType';
import SendIcon from '@/assets/svg/send-icon.svg';
import askAiIcon from '@/assets/images/ask-ai.png';
import { useComposer } from './useComposer';
import { CharCount, EmptyHint } from './ComposerUI';

// 聊天面板淡入时长（与 ChatPanel 根容器 opacity 过渡一致）：面板打开后要等它走完，入口输入框才收回
const PANEL_FADE_DURATION = 400;

export default function EntryPanel({ mode, chatOpen, onExpandedChange, onOpen, onSend }: EntryPanelProps) {
  const t = useTranslations('SupportChat');
  const pathname = usePathname();
  const { value, setValue, emptyHint, showEmptyHint, overLimit, showCount, textareaRef, autoResize, handleChange } = useComposer();
  const isContinue = mode === 'continue';

  // 折叠态：默认仅显示 "Ask AI" 胶囊；点击后展开为底部输入框（不打开聊天面板）
  // continue 模式（已有进行中的会话）点击胶囊直接打开聊天面板续聊
  const [expanded, setExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // textarea 自适应高度（展开后切换时重算）
  useEffect(() => {
    autoResize();
  }, [value, expanded, autoResize]);

  // 展开后聚焦输入框，便于直接输入
  useEffect(() => {
    if (expanded) textareaRef.current?.focus();
  }, [expanded, textareaRef]);

  // 点击输入框外部：收回为 "Ask AI" 胶囊
  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node && containerRef.current?.contains(e.target))) setExpanded(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [expanded]);

  // 聊天面板打开时入口被面板覆盖；关闭面板后入口收回为 "Ask AI" 胶囊（未聊天时为默认态）
  // 关键：面板打开后要等面板淡入结束（400ms）再收回输入框 —— 否则输入框会在面板还半透明时横向缩成胶囊，
  // 看起来像「面板又重新从胶囊横向展开」；等面板不透明后输入框已被完全盖住，再收回就不可见
  useEffect(() => {
    if (!chatOpen) {
      setExpanded(false);
      return;
    }
    const timer = setTimeout(() => setExpanded(false), PANEL_FADE_DURATION);
    return () => clearTimeout(timer);
  }, [chatOpen]);

  // 上报展开态：聊天面板据此把收起态几何锚定在输入框上，使面板打开时直接在输入框基础上纵向生长
  useEffect(() => {
    onExpandedChange(expanded);
  }, [expanded, onExpandedChange]);

  // 路由跳转：已展开的输入框收回为默认 "Ask AI" 胶囊态
  useEffect(() => {
    setExpanded(false);
  }, [pathname]);

  const handleSend = () => {
    const question = value.trim();
    // 空内容 / 纯空格：不可发送，提示后聚焦输入框
    if (!question) {
      showEmptyHint();
      textareaRef.current?.focus();
      return;
    }
    setValue('');
    onSend(question);
  };

  // ===== 入口容器：右下角锚定；折叠 121px（移动端 83×36）/ 展开 min(468px, 100vw-32px)，width 过渡实现从右向左展开动画 =====
  return (
    <div
      ref={containerRef}
      className={[
        'fixed bottom-[50px] right-[60px] z-[70] max-[680px]:bottom-[max(20px,env(safe-area-inset-bottom))] max-[680px]:right-[20px]',
        // 视觉外壳（底色/毛玻璃/阴影/圆角）放在容器自身：自身 shadow 不被自身 overflow 裁剪，避免矩形切角
        'overflow-hidden bg-[#FFFFFFCC] shadow-[0_4px_20px_rgba(0,0,0,0.1)] backdrop-blur-[100px]',
        // 右侧锚定：宽度变化时向左伸展/收回；overflow-hidden + 内层固定宽右对齐 = 从右向左揭示动画（input 始终全尺寸渲染不被挤压）
        'transition-[width,border-radius] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
        expanded ? 'w-[min(468px,calc(100vw-32px))] rounded-[24px] max-[680px]:rounded-[22px]' : 'w-[121px] max-[680px]:w-[83px] rounded-full'
      ].join(' ')}
    >
      {expanded ? (
        // ===== 展开态：底部输入框（对照设计稿 2_1257 .inputField：468×48，与聊天面板内输入框同款同宽）=====
        <div
          onClick={() => textareaRef.current?.focus()}
          className={[
            // 固定展开宽度右对齐：ml-auto 保证动画期间 input 保持全尺寸，被外层 overflow-hidden 从右向左揭示
            'ml-auto w-[min(468px,calc(100vw-32px))]',
            // 48px 高、圆角 24、纯白不透明底（与面板内 composer 一致）；阴影由外层容器承担避免被裁切
            'flex cursor-text items-center rounded-[24px] bg-white px-[19px] py-[3px]',
            // tip 浮层定位基准
            'relative',
            // 单行 48px；多行时自动增高，最大 3 行后出滚动条（textarea 自带上下留白）
            'min-h-[48px] max-h-[112px]',
            'max-[680px]:min-h-[36px] max-[680px]:max-h-[88px] max-[680px]:rounded-[22px]'
          ].join(' ')}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 装饰性小图标，与 ZhiChiChat 用法一致 */}
          <img src={askAiIcon.src} alt="" width="20" height="20" className="h-5 w-5 flex-none" aria-hidden="true" />
          {/* textarea 列作为提示浮层定位基准：与输入框同宽同高，使 tip 居中于输入框（不受左右图标与按钮影响） */}
          <div className="relative flex min-h-[42px] min-w-0 flex-1 flex-col justify-center max-[680px]:min-h-[30px]">
            {/* 空内容 / 纯空格发送提示：黑色小 tip 居中于输入框（2 秒后自动消失） */}
            <EmptyHint visible={emptyHint} />
            <textarea
              ref={textareaRef}
              rows={1}
              value={value}
              placeholder={t('entry.placeholder')}
              aria-label={t('entry.placeholder')}
              onChange={e => handleChange(e.target.value)}
              onKeyDown={e => {
                // Enter 发送，Shift+Enter 换行；输入法组合中的 Enter 是选词确认，不发送（Safari 选词时 keyCode 为 229）
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              className={[
                // py-[10px]/[6px]：多行时文字与边框间保持与单行（容器居中）相同的上下留白；3 行上限 = 3×行高 + 2×padding（桌面 77 / 移动端 66），超出后滚动
                'max-h-[77px] w-full resize-none overflow-y-auto border-0 bg-transparent py-[10px] pl-2.5 pr-3 text-[16px] font-medium leading-[19px] tracking-[-0.32px] text-[#111] outline-none placeholder:font-medium placeholder:text-black/20 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden',
                'max-[680px]:pl-2 max-[680px]:py-[6px] max-[680px]:text-[15px] max-[680px]:leading-[18px] max-[680px]:max-h-[66px]'
              ].join(' ')}
            />
            {/* 字数计数：≥450 时显示 剩余/上限；超限时显示引导文案 */}
            <CharCount visible={showCount} overLimit={overLimit} length={value.length} paddingClass="pl-2.5 pr-3 max-[680px]:pl-2" />
          </div>
          {/* 发送：右侧 20px 裸图标（与面板内 composer 一致） */}
          <button
            type="button"
            aria-label={t('entry.sendAriaLabel')}
            onClick={e => {
              e.stopPropagation();
              handleSend();
            }}
            className="flex h-5 w-5 flex-none cursor-pointer items-center justify-center"
          >
            <SendIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        // ===== 折叠态："Ask AI" 胶囊入口（对照设计稿：半透明白底 + 毛玻璃 + 4px 20px 阴影；移动端 83×36）=====
        <button
          type="button"
          aria-label={t('entry.askAi')}
          onClick={() => {
            if (isContinue) {
              onOpen();
              return;
            }
            setExpanded(true);
          }}
          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-1.5 px-5 transition-transform duration-200 hover:-translate-y-[1px] max-[680px]:h-[36px] max-[680px]:px-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 装饰性小图标，与 ZhiChiChat 用法一致 */}
          <img src={askAiIcon.src} alt="" width="20" height="20" className="h-5 w-5 flex-none max-[680px]:h-[16px] max-[680px]:w-[16px]" aria-hidden="true" />
          <span className="text-base font-medium leading-[19px] tracking-[-0.32px] text-[#111] max-[680px]:text-[14px] max-[680px]:leading-[16px] max-[680px]:tracking-[-0.26px]">
            {t('entry.askAi')}
          </span>
        </button>
      )}
    </div>
  );
}
