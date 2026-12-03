'use client';

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import BadIcon from '@/assets/svg/bad-icon.svg';
import BadIcon2 from '@/assets/svg/bad-icon2.svg';
import ChatCloseIcon from '@/assets/svg/chat-close-icon.svg';
import CloseIconChat from '@/assets/svg/close-icon.svg';
import ExpandIcon from '@/assets/svg/expand-icon.svg';
import GoodIcon from '@/assets/svg/good-icon.svg';
import GoodIcon2 from '@/assets/svg/good-icon2.svg';
import NewIconChat from '@/assets/svg/new-chat.svg';
import SendIcon from '@/assets/svg/send-icon.svg';
import ServiceIcon from '@/assets/svg/service-icon.svg';
import ServiceIcon2 from '@/assets/svg/service-icon2.svg';
import askAiIcon from '@/assets/images/ask-ai.png';
import type { ChatMessageItem, ChatPanelProps } from '@/types/customerServiceChatType';
import { ACTION_ICONS, ERROR_KEY_MAP } from '@/constants/customerServiceChatData';
import { useComposer } from './useComposer';
import { CharCount, EmptyHint } from './ComposerUI';
import MarkdownContent from './MarkdownContent';
import './chatScrollbar.css';
import './chatMarkdown.css';

// 工具栏图标按钮：24×24 裸图标热区（对照设计稿 .frame1312316901，无边框无底色）
const TOOLBAR_BTN_CLASS =
  'flex h-6 w-6 flex-none cursor-pointer items-center justify-center rounded-full text-[#111] transition-opacity duration-[180ms] hover:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111]';

// 工具栏图标通用尺寸（外部 SVG 组件按设计稿 24×24 原尺寸渲染，颜色已内置黑色）
const TOOLBAR_ICON_CLASS = 'h-6 w-6';

// 面板尺寸/位置过渡（打开态）：宽、高、位置（bottom/right）同一时基同步执行，无延迟 ——
// 保证小聊天框 ↔ 大聊天框来回切换时，宽度与高度的动画同时开始同时结束
const PANEL_TRANSITION_OPEN =
  '[transition:height_300ms_cubic-bezier(0.22,1,0.36,1),min-height_300ms_cubic-bezier(0.22,1,0.36,1),border-radius_300ms_cubic-bezier(0.22,1,0.36,1),bottom_300ms_cubic-bezier(0.22,1,0.36,1),right_300ms_cubic-bezier(0.22,1,0.36,1),width_300ms_cubic-bezier(0.22,1,0.36,1),opacity_400ms,visibility_400ms] motion-reduce:transition-none';

// 面板尺寸/位置过渡（收起态）：纵向（高度）先动，横向（宽 500→121、右缘 44→60）延迟 100ms 起步，
// 避免两个方向同时收回显得突兀；bottom 与底部区内边距成对延迟，二者之和（50/60）全程不变，保证 composer 始终「不动」
// min-height 一并参与过渡：否则 h-[64px] → 打开态高度时 min-h-[420px] 会瞬间生效，纵向生长直接跳到 420px
// opacity 只在收尾淡出：几何收起全程保持不透明，最后 120ms（280→400ms）随面板缩到胶囊大小时降为 0 ——
// 此时入口胶囊已就位（与面板末态几何完全重合，见下方关闭态几何），淡出过程中胶囊先透出，
// 透明度归零的瞬间由胶囊无缝接管，既不会被看到「面板忽然消失」，也不会全程发虚
// visibility 仍是 0ms + 400ms 延迟：等淡出走完再彻底隐藏
const PANEL_TRANSITION_CLOSED =
  '[transition:height_300ms_cubic-bezier(0.22,1,0.36,1),min-height_300ms_cubic-bezier(0.22,1,0.36,1),border-radius_300ms_cubic-bezier(0.22,1,0.36,1),opacity_120ms_cubic-bezier(0.22,1,0.36,1)_280ms,visibility_0ms_400ms,bottom_300ms_cubic-bezier(0.22,1,0.36,1)_100ms,right_300ms_cubic-bezier(0.22,1,0.36,1)_100ms,width_300ms_cubic-bezier(0.22,1,0.36,1)_100ms] motion-reduce:transition-none';

export default function ChatPanel({
  open,
  expandFromInput,
  messages,
  composerDisabled,
  sendDisabled,
  feedbackDisabled,
  onNewChat,
  onExit,
  onSend,
  onFeedback,
  onTicket,
  onRetry,
  onStartNewChat
}: ChatPanelProps) {
  const t = useTranslations('SupportChat');
  const { value, setValue, emptyHint, showEmptyHint, overLimit, showCount, textareaRef, autoResize, handleChange } = useComposer();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // 面板尺寸：false = 缩小态（默认，对照设计稿 2_1234：500×526）/ true = 放大态（2_1685：1200×720）
  const [expanded, setExpanded] = useState(false);

  // 仅最新一条 assistant 正常/错误消息展示反馈操作组（welcome / session-limit 不展示）
  const lastActionableAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.role === 'assistant' && m.id !== 'welcome' && !m.isSessionLimit) return m.id;
    }
    return null;
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // ===== AI 生成中：轮换 loading 文案（每条 2s，循环展示直到首个 chunk 到达）=====
  const phrases = useTranslations('SupportChat').raw('loadingPhrases') as unknown as string[];
  const [loadingPhraseIndex, setLoadingPhraseIndex] = useState(0);
  const hasLoadingMessage = messages.some(m => m.isLoading);

  useEffect(() => {
    if (!hasLoadingMessage) return;
    setLoadingPhraseIndex(0);
    // 每 2s 切换下一条，到末尾后回到开头循环
    const intervalId = setInterval(() => {
      setLoadingPhraseIndex(prev => (prev + 1) % phrases.length);
    }, 2000);
    return () => clearInterval(intervalId);
  }, [hasLoadingMessage, phrases.length]);

  const composerRef = textareaRef;

  // textarea 自适应高度：重置 height 后按 scrollHeight 撑开（min 1 行 / max 3 行）
  useEffect(() => {
    autoResize();
  }, [value, autoResize]);

  // 面板收起态宽度只有胶囊大小，textarea 的 placeholder 换行会把自适应高度撑到上限（77px），这个失真高度会残留到展开后；
  // 收起期间本就不可见，直接清掉内联高度（此时宽度不足，不做重算）。
  useEffect(() => {
    if (open || !composerRef.current) return;
    composerRef.current.style.height = 'auto';
  }, [open, composerRef]);

  // 展开：宽度要等过渡结束（300ms + 100ms 延迟）才是最终值，等 width 过渡结束再按真实宽度重算（兼容多行草稿）
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const onWidthSettled = (e: TransitionEvent) => {
      if (e.propertyName === 'width') autoResize();
    };
    panel?.addEventListener('transitionend', onWidthSettled);
    return () => panel?.removeEventListener('transitionend', onWidthSettled);
  }, [open, autoResize]);

  const handleSend = () => {
    const question = value.trim();
    // 空内容 / 纯空格：不可发送，提示后聚焦输入框
    if (!question) {
      if (!composerDisabled) showEmptyHint();
      return;
    }
    if (composerDisabled || sendDisabled) return;
    setValue('');
    onSend(question);
  };

  // ===== 消息渲染：按角色拆成小函数，控制单函数认知复杂度与嵌套（Sonar S3776 / S3358） =====

  // 用户消息：右对齐浅灰气泡（对照设计稿 .frame1312316899：#f5f5f5、圆角 20、14px 文字）
  const renderUserMessage = (message: ChatMessageItem) => {
    return (
      <div className="flex justify-end">
        <div className="flex min-w-0 max-w-[64%] flex-col items-end max-[680px]:max-w-[88%]">
          {/* [overflow-wrap:anywhere]：降低固有 min-content 宽度，使无空格长 ASCII 串可被外层 max-w 约束（break-words 不参与固有尺寸计算，会撑破气泡）；气泡为半透明白底 + 与输入框同款 1px 描边 */}
          <div className="min-w-0 max-w-full rounded-[20px] border border-black/[0.1] bg-[rgba(255,255,255,0.6)] px-4 py-3 text-[14px] leading-[17px] tracking-[-0.28px] text-black max-[680px]:px-3">
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{message.question}</p>
          </div>
          {message.hasRetry && (
            <button
              type="button"
              onClick={() => onRetry(message.id)}
              className="mt-2 inline-flex cursor-pointer items-center gap-[7px] rounded-[18px] border border-[#d8dbe2] bg-white px-3 py-[7px] text-xs font-bold text-[#333] transition-[border-color,background-color,color,translate] duration-[180ms] hover:-translate-y-[1px] hover:border-[#111] hover:bg-[#f7f7f7] hover:text-[#111]"
            >
              <span
                aria-hidden="true"
                className="text-[#333] [&_svg]:block [&_svg]:h-[15px] [&_svg]:w-[15px] [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-[1.8] [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round]"
                dangerouslySetInnerHTML={{ __html: ACTION_ICONS.retry }}
              />
              <span>{t('retry')}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  // 会话限制提示（居中，无 avatar）
  const renderSessionLimitNotice = (message: ChatMessageItem) => {
    const limitKey = message.sessionLimitType === 'round_limit' ? 'roundLimit' : 'sessionLimit';
    return (
      <div className="mt-[2px] mb-1.5 flex items-center justify-center px-4 py-[13px] text-center text-[13px] leading-[1.5] text-[#555]">
        <p>
          {t(`${limitKey}.prefix`)}{' '}
          <button
            type="button"
            onClick={onStartNewChat}
            className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-extrabold leading-[1.5] text-[#111] underline"
          >
            {t(`${limitKey}.newChat`)}
          </button>{' '}
          {t(`${limitKey}.suffix`)}
        </p>
      </div>
    );
  };

  // 欢迎消息（id 固定 'welcome'，无反馈组；对照设计稿 frame2 内纯文本排版：标题加粗 + 次级灰字）
  const renderWelcomeMessage = () => {
    return (
      <div className="min-w-0 max-w-full text-[14px] leading-[1.2] tracking-[-0.02em] text-black">
        <p className="font-medium">{t('welcome.title')}</p>
        <p className="mt-[10px] text-black/60">{t('welcome.description')}</p>
        <p className="text-black/60">{t('welcome.tip')}</p>
      </div>
    );
  };

  // AI 回复下方的反馈/工单裸图标组（对照设计稿 .frame1312316903：16px 图标、间距 16px、无底色）
  // 双态图标（外部引入）：默认 #CCCCCC 灰；触发态 GoodIcon2（红渐变实心）/ BadIcon2、ServiceIcon2（黑色实心）
  // 两态绝对定位叠放、display 硬切换（不透明不磨砂）：hover 或选中时切换；service 无选中态仅 hover 切换
  const renderFeedbackIcon = (key: 'good' | 'bad' | 'service', active: boolean) => {
    const pairs = {
      good: [GoodIcon, GoodIcon2] as const,
      bad: [BadIcon, BadIcon2] as const,
      service: [ServiceIcon, ServiceIcon2] as const
    };
    const [DefaultIcon, ActiveIcon] = pairs[key];
    return (
      <span aria-hidden="true" className="relative block h-4 w-4">
        <DefaultIcon className={`absolute inset-0 h-4 w-4 ${active ? 'hidden' : 'group-enabled:group-hover:hidden'}`} />
        <ActiveIcon className={`absolute inset-0 h-4 w-4 ${active ? '' : 'hidden group-enabled:group-hover:block'}`} />
      </span>
    );
  };

  const renderFeedbackButtons = (message: ChatMessageItem) => {
    const noQuestionId = !message.questionId;
    return (
      <div className="mt-3 flex gap-4">
        <button
          type="button"
          aria-pressed={message.feedbackValue === 'helpful'}
          aria-label={message.feedbackValue === 'helpful' ? t('feedback.helpfulSelected') : t('feedback.helpful')}
          data-tooltip={message.feedbackValue === 'helpful' ? t('feedback.helpfulSelected') : t('feedback.helpful')}
          disabled={feedbackDisabled || noQuestionId || message.feedbackValue === 'helpful'}
          onClick={() => onFeedback(message.id, 'helpful')}
          className="group relative flex h-6 w-6 flex-none cursor-pointer items-center justify-center rounded-full disabled:cursor-not-allowed"
        >
          {renderFeedbackIcon('good', message.feedbackValue === 'helpful')}
        </button>
        <button
          type="button"
          aria-pressed={message.feedbackValue === 'useless'}
          aria-label={message.feedbackValue === 'useless' ? t('feedback.notHelpfulSelected') : t('feedback.notHelpful')}
          data-tooltip={message.feedbackValue === 'useless' ? t('feedback.notHelpfulSelected') : t('feedback.notHelpful')}
          disabled={feedbackDisabled || noQuestionId || message.feedbackValue === 'useless'}
          onClick={() => onFeedback(message.id, 'useless')}
          className="group relative flex h-6 w-6 flex-none cursor-pointer items-center justify-center rounded-full disabled:cursor-not-allowed"
        >
          {renderFeedbackIcon('bad', message.feedbackValue === 'useless')}
        </button>
        <button
          type="button"
          aria-label={t('feedback.customerService')}
          data-tooltip={t('feedback.customerService')}
          disabled={feedbackDisabled || noQuestionId}
          onClick={() => onTicket(message.id)}
          className="group relative flex h-6 w-6 flex-none cursor-pointer items-center justify-center rounded-full disabled:cursor-not-allowed"
        >
          {renderFeedbackIcon('service', false)}
        </button>
      </div>
    );
  };

  // AI 回复 / 错误消息：纯文本流（对照设计稿 frame2：无气泡无头像，14px 文字直接排布）
  const renderAssistantMessage = (message: ChatMessageItem) => {
    const errorType = message.errorType;
    // 内容三选一：错误提示 / 流式文本 / loading 文案（if-else 展开，避免嵌套三元 Sonar S3358）
    let bubble: ReactNode = null;
    if (errorType) {
      bubble = <p>{t(`errors.${ERROR_KEY_MAP[errorType]}`)}</p>;
    } else if (message.text) {
      // 真实接口流式回复内容：markdown 渲染（react-markdown + gfm + 项目统一的 prose 排版体系）
      bubble = (
        <div className="chat-markdown prose prose-sm max-w-none">
          <MarkdownContent text={message.text} />
        </div>
      );
    } else if (message.isLoading) {
      // AI 生成中：轮换 loading 文案，首个 chunk 到达后被流式内容替换
      bubble = <p className="text-[#4b5563]">{phrases[loadingPhraseIndex] ?? phrases[0]}</p>;
    }
    // 接口返回 questionId 后（回答真正生成）才显示反馈/工单按钮
    const showFeedback = message.id === lastActionableAssistantId && !message.isLoading;
    return (
      <div className="min-w-0 max-w-full text-[14px] leading-[1.2] tracking-[-0.02em] text-black">
        {bubble}
        {showFeedback && renderFeedbackButtons(message)}
      </div>
    );
  };

  // 按角色分发渲染（每个角色分支拆到独立小函数中）
  const renderMessage = (message: ChatMessageItem) => {
    if (message.role === 'user') return renderUserMessage(message);
    if (message.isSessionLimit) return renderSessionLimitNotice(message);
    if (message.id === 'welcome') return renderWelcomeMessage();
    return renderAssistantMessage(message);
  };

  // 面板几何（尺寸/锚定）：打开-放大 / 打开-缩小 / 关闭-入口输入框已展开 / 关闭-胶囊 四态
  // if-else 展开，避免嵌套三元（Sonar S3358）
  const getGeometryClass = () => {
    if (open) {
      return [
        // 放大态：顶 128 / 底 20 / 左右 40 对称，宽 1360px 上限
        // 高度写成 calc(100vh-148px)（= 顶 128 + 底 20，与「top + bottom + h-auto」等效）而非 top/h-auto：
        // h-auto 与 auto 定位不可插值，会导致小↔大切换时高度瞬变、只有宽度在动，宽高动画无法同步
        // 缩小态（默认）：500×526（对照 2_1234）；右 44 / 底 34 = 入口展开 input（右 60 / 底 50）减去底部区内边距，使 composer 与入口 input 像素级重合
        expanded
          ? 'bottom-[20px] right-[40px] h-[calc(100vh-148px)] w-[min(1360px,calc(100vw-80px))]'
          : 'bottom-[34px] right-[44px] h-[min(526px,calc(100vh-34px))] min-h-[420px] w-[min(500px,calc(100vw-80px))]',
        // 打开态（移动端）：全屏（bottom-0/right-0/w-full 覆写桌面锚定）
        'max-[680px]:bottom-0 max-[680px]:right-0 max-[680px]:h-[100dvh] max-[680px]:min-h-0 max-[680px]:w-full max-[680px]:rounded-none'
      ].join(' ');
    }
    if (expandFromInput) {
      return [
        // 入口输入框已展开时：横向（右 44 / 宽 500）与底边（34）直接落在打开态位置，使 composer 与入口输入框像素重合；
        // 高度只取「输入框一行 + 底部内边距」，于是打开时仅高度向上生长，不会重新从胶囊做横向展开
        'bottom-[34px] right-[44px] h-[64px] min-h-0 w-[min(500px,calc(100vw-80px))]',
        // 移动端：横向铺满（面板打开态为全屏），高度 = 输入框 36 + 底部内边距
        'max-[680px]:bottom-0 max-[680px]:right-0 max-[680px]:h-[calc(36px+max(20px,env(safe-area-inset-bottom)))] max-[680px]:w-full'
      ].join(' ');
    }
    return [
      // 关闭态（桌面）：纵向高度 + 横向宽度同时收回为入口 "Ask AI" 胶囊几何（右 60 / 底 50 / 121×48；48 高 + 圆角 24 = 胶囊），与 EntryPanel 胶囊完全重合
      'bottom-[50px] right-[60px] h-[48px] min-h-0 w-[121px]',
      // 关闭态（移动端）：收回为移动端胶囊 83×36（右 20 / 底 safe-area；36 高 + 圆角 24 自动钳制为胶囊）
      'max-[680px]:bottom-[max(20px,env(safe-area-inset-bottom))] max-[680px]:right-[20px] max-[680px]:h-[36px] max-[680px]:w-[83px]'
    ].join(' ');
  };

  return (
    <div
      ref={panelRef}
      className={[
        // 对照设计稿 .component3：毛玻璃半透明白底（60% 不透明度）+ blur(50px) + 浅阴影 0 4px 20px
        // justify-end：底部输入区始终贴面板底边，展开/收起时 toolbar 与消息区在输入框上方缓动生长/收回，composer 位置全程不动
        'fixed z-[130] flex flex-col justify-end overflow-hidden rounded-[24px] bg-[#ffffff99] pt-[12px] text-[#111] shadow-[0_4px_20px_rgba(0,0,0,0.1)] backdrop-blur-[50px]',
        open ? 'pointer-events-auto visible opacity-100' : 'pointer-events-none invisible opacity-0',
        getGeometryClass(),
        // 打开态（含小↔大聊天框切换）无延迟、宽高同步；收起态横向延迟 100ms 起步（与底部区内边距成对）
        open ? PANEL_TRANSITION_OPEN : PANEL_TRANSITION_CLOSED
      ].join(' ')}
    >
      {/* ===== Toolbar（对照设计稿 .frame1312316902：37px 高 = 26px 内容 + 11px 下内边距，底边框 1px #0000000d 左右留 16px 间隔不通栏，图标 24×24 间距 16px） ===== */}
      <div className="mx-4 flex h-[37px] flex-none items-center justify-between gap-3 border-b border-[#0000000d] px-1 pb-[12px] max-[680px]:mx-3">
        <div className="flex min-w-0 items-center whitespace-nowrap text-[14px] font-medium leading-[17px] tracking-[-0.28px] text-black">
          <span>{t('chat.title')}</span>
        </div>
        <div className="flex flex-none items-center justify-end gap-4 max-[680px]:gap-3">
          {/* new chat */}
          <button type="button" aria-label={t('chat.newChat')} onClick={onNewChat} className={TOOLBAR_BTN_CLASS}>
            <NewIconChat className={TOOLBAR_ICON_CLASS} aria-hidden="true" />
          </button>
          {/* expand / collapse（放大缩小，移动端全屏无需切换，隐藏） */}
          <button
            type="button"
            aria-label={expanded ? 'Collapse chat' : 'Expand chat'}
            onClick={() => setExpanded(prev => !prev)}
            className={`${TOOLBAR_BTN_CLASS} max-[680px]:hidden`}
          >
            {expanded ? <CloseIconChat className={TOOLBAR_ICON_CLASS} aria-hidden="true" /> : <ExpandIcon className={TOOLBAR_ICON_CLASS} aria-hidden="true" />}
          </button>
          {/* exit */}
          <button type="button" aria-label={t('chat.exit')} onClick={onExit} className={TOOLBAR_BTN_CLASS}>
            <ChatCloseIcon className={TOOLBAR_ICON_CLASS} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ===== 消息区（对照设计稿 .frame2：左对齐纯文本流，列间距 16px） ===== */}
      <div className="chat-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pt-4 pb-[10px] scroll-smooth max-[680px]:gap-[14px] max-[680px]:px-[14px] max-[680px]:pt-3 max-[680px]:overscroll-contain">
        {messages.map(message => (
          <Fragment key={message.id}>{renderMessage(message)}</Fragment>
        ))}
        <div ref={messagesEndRef} aria-hidden="true" />
      </div>

      {/* ===== 底部区：flex-none 贴面板底边；展开/收起时高于 composer 的部分被面板 overflow-hidden 从上方裁切，composer 位置恒定 ===== */}
      <div
        className={[
          'flex-none overflow-hidden',
          // 打开态内边距 = composer 相对面板边缘的偏移，使 composer 与入口展开 input 像素级重合（桌面右 60/底 50；移动端左 12/右 20/底 max(20px,safe-area)）
          // 展开态起点（expandFromInput）沿用它：面板收起态几何已落在打开态横向位置，内边距必须同为打开态，composer 才能全程不动
          // 关闭态内边距归零 → composer 撑满面板收回后的胶囊几何；与面板 bottom/right 同为横向收回，延迟 100ms 起步保持同步
          open || expandFromInput
            ? 'px-4 pt-0 pb-4 max-[680px]:pt-0 max-[680px]:pr-[20px] max-[680px]:pb-[max(20px,env(safe-area-inset-bottom))] max-[680px]:pl-[12px]'
            : 'p-0',
          // 延迟与面板过渡成对：打开态无延迟（与面板 bottom/right 同步起步，二者之和恒为 50/60，composer 不动）；收起态延迟 100ms
          open
            ? 'transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
            : 'transition-[padding] duration-300 delay-100 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
        ].join(' ')}
      >
        {/* ===== ai-note（对照设计稿 .chatsMayBeRecordedAn3：10px #00000033 居中，无 ⓘ 图标；置于输入框上方） ===== */}
        <div className="px-2.5 pb-[6px] text-center text-[10px] leading-[1.2] tracking-[-0.02em] text-black/20 max-[680px]:px-2">
          {t('aiNote.text')}{' '}
          <Link href="/privacy-policy" className="underline underline-offset-2">
            {t('aiNote.privacyPolicy')}
          </Link>
        </div>

        {/* ===== Composer（对照设计稿 .inputField：48px 高、圆角 24、纯白不透明底避免透出面板毛玻璃、1px #0000001a 描边） ===== */}
        <div
          className={[
            'relative flex items-center rounded-[24px] border border-black/[0.1] bg-[rgba(255,255,255,0.6)]',
            // 单行 48px；多行时自动增高，最大 3 行后出滚动条
            // py 2px（而非入口 input 的 3px）= 抵消自身 1px 描边，使整体高度与入口展开 input 完全一致（48 / 移动端 36）
            'min-h-[48px] max-h-[112px] py-[2px]',
            composerDisabled ? 'opacity-60' : '',
            // 移动端：宽度上限 468px 且右对齐（ml-auto），与入口展开 input 的 min(468px,100vw-32px) 宽度一致（>500px 视口时入口为定宽 468 右对齐）
            'max-[680px]:ml-auto max-[680px]:max-w-[468px]',
            'max-[680px]:min-h-[36px] max-[680px]:max-h-[88px] max-[680px]:py-[2px]'
          ].join(' ')}
        >
          {/* 左侧 AI 图标（对照设计稿 .aI 内 20px 图标） */}
          {/* eslint-disable-next-line @next/next/no-img-element -- 装饰性小图标，与 ZhiChiChat 用法一致 */}
          <img src={askAiIcon.src} alt="" width="20" height="20" className="ml-[19px] h-5 w-5 flex-none" aria-hidden="true" />
          {/* textarea 列作为提示浮层定位基准：与输入框同宽同高，使 tip 居中于输入框（不受右侧发送按钮影响） */}
          <div className="relative flex min-h-[42px] min-w-0 flex-1 flex-col justify-center max-[680px]:min-h-[30px]">
            {/* 空内容 / 纯空格发送提示：黑色小 tip 居中于输入框（2 秒后自动消失） */}
            <EmptyHint visible={emptyHint && !composerDisabled} />
            <textarea
              ref={composerRef}
              rows={1}
              value={value}
              onChange={e => handleChange(e.target.value)}
              onKeyDown={e => {
                // Enter 发送，Shift+Enter 换行；输入法组合中的 Enter 是选词确认，不发送（Safari 选词时 keyCode 为 229）
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              disabled={composerDisabled}
              placeholder={composerDisabled ? t('chat.composerDisabledPlaceholder') : t('chat.composerPlaceholder')}
              aria-label={composerDisabled ? t('chat.composerDisabledPlaceholder') : t('chat.composerPlaceholder')}
              // py-[10px]/[6px]：多行时文字与边框间保持与单行（容器居中）相同的上下留白；单行高度仍被列 min-h 撑住（48/36px 不变）
              // 3 行上限 = 3×行高 + 2×padding（桌面 3×19+20=77 / 移动端 3×18+12=66），超出后出滚动条
              className="max-h-[77px] w-full resize-none overflow-y-auto border-0 bg-transparent py-[10px] pl-2.5 pr-3 text-[16px] font-medium leading-[19px] tracking-[-0.32px] text-[#111] outline-none placeholder:font-medium placeholder:text-black/20 disabled:cursor-not-allowed [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden max-[680px]:pl-2 max-[680px]:py-[6px] max-[680px]:text-[15px] max-[680px]:leading-[18px] max-[680px]:max-h-[66px]"
            />
            {/* 字数计数：≥450 时显示 剩余/上限 */}
            <CharCount visible={showCount && !composerDisabled} overLimit={overLimit} length={value.length} paddingClass="pl-2.5 pr-3 max-[680px]:pl-2" />
          </div>
          {/* 发送：对照设计稿右侧 20px 裸图标（点击发送，空内容时禁用视觉提示由 tip 承担） */}
          <button
            type="button"
            aria-label={t('entry.sendAriaLabel')}
            onClick={handleSend}
            disabled={composerDisabled || sendDisabled}
            className="mr-[19px] flex h-5 w-5 flex-none cursor-pointer items-center justify-center max-[680px]:mr-[15px]"
          >
            <SendIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
