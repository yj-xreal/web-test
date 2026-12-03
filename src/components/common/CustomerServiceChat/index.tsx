'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import EntryPanel from './EntryPanel';
import ChatPanel from './ChatPanel';
import TicketModal from './TicketModal';
import TicketResultModal from './TicketResultModal';
import type { ChatErrorType, ChatMessageItem, EntryMode, FeedbackValue, TicketFormState } from '@/types/customerServiceChatType';
import { SESSION_DURATION, MAX_CHAT_ROUNDS, WELCOME_MESSAGE } from '@/constants/customerServiceChatData';
import { postCustomerServiceChatStream, postTicketCreate, postTicketSummarize, type TicketSummaryData } from '@/services';
import { getDeviceId, getValidSession, resetSession, renewSession, persistMessages, clearSession } from '@/utils/customerServiceChatSession';
import { executeRecaptcha, getRecaptchaScriptSrc } from '@/utils/recaptcha';

// 消息唯一 id（crypto.randomUUID 浏览器与 Node≥20 均可用，无需 fallback）
const genId = (): string => crypto.randomUUID();

// SSE 流式请求超时（与 AIChat 一致 30s）
const STREAM_TIMEOUT = 30 * 1000;

// 解析单个 SSE 事件块（按空行分隔的一段）为 { eventName, dataLine }。
// 兼容两种格式：1) 原生 SSE（event:xxx + data:{...}）；2) 经代理双层包裹（data:event: chunk / data:data: {...}）
function parseSseBlock(block: string): { eventName: string; dataLine: string } {
  let eventName = '';
  let dataLine = '';
  for (const line of block.split('\n')) {
    const isSseData = line.startsWith('data:');
    const content = isSseData ? line.slice(5) : line;
    if (content.startsWith('event:')) {
      eventName = content.slice(6).trim();
    } else if (content.startsWith('data:')) {
      // 双层包裹：剥掉内层 "data:" 前缀
      dataLine += content.slice(5);
    } else if (isSseData) {
      // 原生 SSE：content 即 JSON 数据
      dataLine += content;
    }
  }
  return { eventName, dataLine };
}

// 回复结束后消息的最终态：非空回复去掉 loading；空回复（无文本无错误）直接移除，避免残留空气泡
function finalizeAssistantMessage(messages: ChatMessageItem[], assistantId: string): ChatMessageItem[] {
  const target = messages.find(m => m.id === assistantId);
  if (!target) return messages;
  if (target.text || target.errorType) return messages.map(m => (m.id === assistantId ? { ...m, isLoading: false } : m));
  return messages.filter(m => m.id !== assistantId);
}

// SSE 单个事件的 data 载荷（服务端下发的 message/questionId/code 等字段）
interface StreamPayload {
  message?: string;
  questionId?: string;
  code?: number;
}

// 解析 SSE 事件的 data JSON；非 JSON 数据块（如 keep-alive）返回 null
function parseJsonPayload(dataLine: string): StreamPayload | null {
  try {
    return JSON.parse(dataLine) as StreamPayload;
  } catch {
    return null;
  }
}

// 消费 SSE 响应体：按空行切块，逐块解析出 eventName + payload 后交给 onPayload 回调
async function readSseStream(body: ReadableStream<Uint8Array>, onPayload: (eventName: string, payload: StreamPayload) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    // SSE 格式：每个事件块由多行组成（event:xxx + data:{...}），按空行分块解析（兼容 \r\n 换行）
    const blocks = buffer.replaceAll('\r\n', '\n').split('\n\n');
    buffer = blocks.pop() ?? '';
    for (const block of blocks) {
      const { eventName, dataLine } = parseSseBlock(block);
      if (!dataLine) continue;
      const payload = parseJsonPayload(dataLine);
      if (payload) onPayload(eventName, payload);
    }
  }
}

// 工单提交失败时的埋点 code：优先取错误响应体 body.code（400/403/429/500），其次 HTTP 状态码，兜底网络异常
function resolveTicketErrorCode(error: unknown): number | string {
  const response = (error as { response?: { status?: number; data?: { code?: number } } })?.response;
  return response?.data?.code ?? response?.status ?? 'Network error';
}

// AI 智能客服聊天组件（CustomerServiceChat）状态编排主组件。
// 独立组件：不 import / 复用现有聊天组件（constants/utils 层）的任何内容。
export default function CustomerServiceChat() {
  const pathname = usePathname() ?? '';

  // ===== 路径控制：全局页面均可显示，仅中国区（/cn）不显示智能客服 =====
  const isCN = pathname.startsWith('/cn');
  const isSupport = !isCN;

  // ===== 状态（chatOpen / entryMode / messages / sessionStarted / sessionExpired / sessionTimer / lastUserQuestion）=====
  const [chatOpen, setChatOpen] = useState(false);
  // ChatPanel 条件渲染（性能补强）：关闭态不再常驻隐藏 DOM / 不参与 hydration。
  // - panelMounted=true 时才挂载 ChatPanel：入口输入框展开（要从输入框生长）或面板已打开期间
  // - 面板关闭后等收起过渡（PANEL_TRANSITION_CLOSED 400ms）结束再卸载
  // - 首次从入口展开（expandFromInput）时 ChatPanel 以关闭态几何挂载：挂载与 open=true 分两帧提交，
  //   保证 CSS transition 以挂载帧的收起态几何为起点，纵向生长动画不丢
  const [panelMounted, setPanelMounted] = useState(false);
  const panelUnmountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 传给 ChatPanel 的 open（经双 rAF 放行，见下方 effect）：冷挂载时保证先提交一帧收起态几何
  const [panelOpen, setPanelOpen] = useState(false);
  // 入口输入框是否处于展开态：true 时聊天面板从输入框位置纵向生长（而不是重新从胶囊展开）
  const [entryExpanded, setEntryExpanded] = useState(false);
  const [entryMode, setEntryMode] = useState<EntryMode>('start');
  const [messages, setMessages] = useState<ChatMessageItem[]>([WELCOME_MESSAGE]);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const sessionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionIdRef = useRef<string>('');
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<ChatMessageItem[]>([WELCOME_MESSAGE]);
  // chat_close 埋点去重标记（每个 session 仅上报一次，新建会话时重置）
  const chatCloseTrackedRef = useRef(false);
  const lastUserQuestion = useRef<string>('');
  const [ticketOpen, setTicketOpen] = useState(false);
  // 工单关联的 questionId（来自对应 AI 回答消息，提交 /isc/tickets/create 时携带）
  const [ticketQuestionId, setTicketQuestionId] = useState<string | undefined>(undefined);
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketDescription, setTicketDescription] = useState('');
  // /isc/tickets/summarize 返回的工单字段回显数据
  const [ticketSummary, setTicketSummary] = useState<TicketSummaryData | null>(null);
  const [resultOpen, setResultOpen] = useState(false);
  const [resultSuccess, setResultSuccess] = useState(false);
  // 已达 50 轮聊天上限（达到后锁定会话：反馈按钮置灰、需新建会话）
  const roundLimitReached = messages.filter(m => m.role === 'user').length >= MAX_CHAT_ROUNDS;

  // 结果弹窗 2s 自动关闭
  useEffect(() => {
    if (!resultOpen) return;
    const timer = setTimeout(() => setResultOpen(false), 2000);
    return () => clearTimeout(timer);
  }, [resultOpen]);

  // messages 同步到 ref，供流式回调与持久化读取最新值
  useEffect(() => {
    messagesRef.current = messages;
    if (sessionIdRef.current) persistMessages(sessionIdRef.current, messages);
  }, [messages]);

  // 达到轮数上限 → 上报 chat_close（trackChatClose 内部去重，仅报一次）
  // 提示文案在 AI 回复完成后展示（见 requestAIReply 的 finally 块）
  useEffect(() => {
    if (messages.filter(m => m.role === 'user').length >= MAX_CHAT_ROUNDS && sessionIdRef.current) {
      trackChatClose('round_limit');
    }
  }, [messages]);

  // ===== 挂载时恢复未过期会话（关闭聊天框/刷新后 10 分钟内有效）=====
  useEffect(() => {
    const valid = getValidSession();
    if (valid && valid.messages.length > 1) {
      sessionIdRef.current = valid.sessionId;
      setMessages(valid.messages);
      setSessionStarted(true);
      setEntryMode('continue');
      // 按真实剩余时间重置过期计时（不信任页面休眠前的 setTimeout）
      sessionTimerRef.current = setTimeout(expireSession, Math.max(0, valid.expiresAt - Date.now()));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ===== ChatPanel 挂载门：需要时挂载，收起动画结束后卸载 =====
  // chatOpen（面板打开期间）与 entryExpanded（入口输入框展开，面板要以输入框几何为收起态锚点）都要求挂载
  useEffect(() => {
    if (chatOpen || entryExpanded) {
      // 面板即将打开：取消待执行的卸载，确保挂载
      if (panelUnmountTimerRef.current) {
        clearTimeout(panelUnmountTimerRef.current);
        panelUnmountTimerRef.current = null;
      }
      setPanelMounted(true);
      return;
    }
    // 面板已关闭且入口未展开：等收起过渡（约 430ms：300ms 过渡 + 100ms 延迟起步）结束后再卸载
    if (!panelMounted) return;
    if (panelUnmountTimerRef.current) clearTimeout(panelUnmountTimerRef.current);
    panelUnmountTimerRef.current = setTimeout(() => {
      panelUnmountTimerRef.current = null;
      // 卸载前再确认仍是关闭态（期间重新打开则保留）
      setPanelMounted(prev => (chatOpen || entryExpanded ? prev : false));
    }, 500);
    return () => {
      if (panelUnmountTimerRef.current) {
        clearTimeout(panelUnmountTimerRef.current);
        panelUnmountTimerRef.current = null;
      }
    };
  }, [chatOpen, entryExpanded, panelMounted]);

  // open 放行：冷挂载（挂载与打开同一次交互触发）时，ChatPanel 若以 open=true 直接插入 DOM，
  // CSS transition 没有收起态起点、生长动画会丢；双 rAF 让「收起态几何」先提交一帧，下一帧再 open=true。
  // 已挂载场景下的开关同样经过双 rAF（约 32ms，不可感知），行为不变
  useEffect(() => {
    if (!panelMounted) return;
    if (!chatOpen) {
      setPanelOpen(false);
      return;
    }
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setPanelOpen(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [panelMounted, chatOpen]);

  // ===== 消息追加 =====

  const appendUserMessage = (question: string) => {
    // 写入创建时间（毫秒时间戳），用于 chat_close 埋点派生 last_answer_time
    setMessages(prev => [...prev, { id: genId(), role: 'user', question, text: question, time: Date.now() }]);
  };

  // 更新指定 assistant 消息文本（SSE 流式增量）
  const updateAssistantText = (messageId: string, text: string) => {
    setMessages(prev => prev.map(m => (m.id === messageId ? { ...m, text } : m)));
  };

  // 错误消息：追加 assistant 错误消息，并给最近一条匹配 question 的用户消息补 hasRetry（若无）
  // 超时（timeout）不展示 Retry 按钮：超时后请求已中止，重试无意义
  const appendError = (type: ChatErrorType, question: string) => {
    setMessages(prev => {
      let targetIndex = -1;
      if (type !== 'timeout') {
        for (let i = prev.length - 1; i >= 0; i--) {
          if (prev[i].role === 'user' && prev[i].question === question && !prev[i].hasRetry) {
            targetIndex = i;
            break;
          }
        }
      }
      const next = targetIndex === -1 ? prev : prev.map((m, i) => (i === targetIndex ? { ...m, hasRetry: true } : m));
      return [...next, { id: genId(), role: 'assistant', question, text: '', errorType: type, feedbackValue: null }];
    });
  };

  // 新消息发送后清空所有已设置的 feedbackValue
  const removeAllFeedbackActions = () => {
    setMessages(prev => prev.map(m => (m.feedbackValue ? { ...m, feedbackValue: null } : m)));
  };

  // ===== 会话 =====

  // chat_close 埋点：同一 session 去重，仅上报一次（会话过期 / 达到轮数上限触发）
  const trackChatClose = (reason: 'time_expired' | 'round_limit') => {
    if (chatCloseTrackedRef.current || !sessionIdRef.current) return;
    // 消息源：优先读持久化会话，其次读内存 ref
    const source = getValidSession()?.messages ?? messagesRef.current;
    // 从后往前找最后一条带 time 的 assistant 消息，派生 last_answer_time（毫秒时间戳）
    let lastAnswerTime = 0;
    for (let i = source.length - 1; i >= 0; i--) {
      const item = source[i];
      if (item.role === 'assistant' && item.time) {
        lastAnswerTime = item.time;
        break;
      }
    }
    chatCloseTrackedRef.current = true;
  };

  // 追加会话限制提示（id 'session-limit'，已存在则跳过）
  // type: 'time_expired'（过期）| 'round_limit'（轮数上限）
  const showSessionLimit = (type: 'time_expired' | 'round_limit' = 'time_expired') => {
    setMessages(prev => {
      if (prev.some(m => m.isSessionLimit)) return prev;
      return [...prev, { id: 'session-limit', role: 'assistant', question: '', text: '', isSessionLimit: true, sessionLimitType: type }];
    });
  };

  // 会话到期 → 锁定输入、回到 start 入口、追加过期提示；清除持久化（后端不再复用原 session_id）
  // trackClose=false 时跳过 chat_close 埋点（如后端 401/403 已判定会话失效，避免重复上报）
  const expireSession = (trackClose = true) => {
    // 在清空 sessionIdRef 之前上报 chat_close（依赖 sessionIdRef 判定有效会话）
    if (trackClose) trackChatClose('time_expired');
    setSessionExpired(true);
    setEntryMode('start');
    setSessionStarted(false);
    showSessionLimit();
    clearSession();
    sessionIdRef.current = '';
  };

  // 有效消息发送后：清除旧计时器并按 SESSION_DURATION 重置倒计时 + 持久化顺延
  const refreshSession = () => {
    if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
    setSessionExpired(false);
    setSessionStarted(true);
    sessionTimerRef.current = setTimeout(expireSession, SESSION_DURATION);
  };

  // ===== 发送（真实 /chat/stream 接口，SSE 流式）=====

  // 同一 Session 同一时间仅允许一个进行中的请求
  const [replyPending, setReplyPending] = useState(false);

  // 应用单个 SSE payload：session 事件写入 questionId；其余事件只要带 message 就累积为回复文本
  const applySseEvent = (eventName: string, payload: StreamPayload, assistantId: string, stream: { text: string }) => {
    if (eventName === 'session' && payload.questionId) {
      // 每条回答的 questionId（session 事件），存入 assistant 消息，用于埋点与创建工单
      setMessages(prev => prev.map(m => (m.id === assistantId ? { ...m, questionId: payload.questionId } : m)));
    } else if (payload.message) {
      // chunk 流式增量；以及接口 200 但 code 非 0 的错误载荷（如 {"code":500,"message":"服务异常，请稍后重试"}）：
      // 不论 code 为多少，只要带 message 就作为回复文本正常展示
      stream.text += payload.message;
      if (assistantId) updateAssistantText(assistantId, stream.text);
    }
  };

  // 发起流式请求并消费 SSE 数据：成功 → 写入回复完成时间；各类失败均在内部 appendError。
  // 拆成独立函数以降低 requestAIReply 的认知复杂度与函数嵌套深度（Sonar S3776 / S2004）。
  const consumeAssistantReply = async (question: string, assistantId: string, controller: AbortController) => {
    // 已收到的回复内容（对象字段由 applySseEvent 累积，供 catch 判断中断前是否已收到任何响应）
    const stream = { text: '' };
    try {
      const response = await postCustomerServiceChatStream({ sessionId: sessionIdRef.current, deviceId: getDeviceId(), message: question }, controller.signal);

      // 后端会话过期判定（HTTP 状态或错误码，协议暂按 401/403 + SESSION_EXPIRED 处理）
      if (response.status === 401 || response.status === 403) {
        appendError('server', question);
        // 后端已判定会话失效，跳过 chat_close 埋点（time_expired 场景由前端计时器负责）
        expireSession(false);
        return;
      }
      if (!response.ok || !response.body) {
        // HTTP 500 等服务端错误统一提示网络繁忙，不透出原始 msg 与错误码
        appendError(response.status >= 500 ? 'busy' : 'send_failed', question);
        return;
      }

      // 逐块解析 SSE 并应用事件；部分代理会把整包再套一层 data:（如 data:event: / data:data: {...}），parseSseBlock 已兼容
      await readSseStream(response.body, (eventName, payload) => applySseEvent(eventName, payload, assistantId, stream));

      // 成功完成：写入回复完成时间（毫秒时间戳），用于 chat_close 埋点派生 last_answer_time
      if (stream.text) {
        setMessages(prev => prev.map(m => (m.id === assistantId ? { ...m, time: Date.now() } : m)));
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        // 接口未调用成功且无任何响应内容（text 为空）→ 提示网络繁忙；已收到部分内容再中断仍提示超时
        appendError(stream.text ? 'timeout' : 'busy', question);
      } else if (!navigator.onLine) {
        appendError('network', question);
      } else {
        appendError('send_failed', question);
      }
    }
  };

  const requestAIReply = (question: string) => {
    // 先生成 assistant 消息 id，再追加（避免从 ref 读取到尚未更新的旧消息）
    const assistantId = genId();
    setMessages(prev => [...prev, { id: assistantId, role: 'assistant', question, text: '', isLoading: true, feedbackValue: null }]);
    setReplyPending(true);

    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), STREAM_TIMEOUT);

    consumeAssistantReply(question, assistantId, controller).finally(() => {
      clearTimeout(timeoutId);
      if (abortRef.current === controller) abortRef.current = null;
      // 完成/中断/超时/失败后恢复发送；空回复消息由 finalizeAssistantMessage 直接移除避免残留空气泡
      setReplyPending(false);
      setMessages(prev => finalizeAssistantMessage(prev, assistantId));
      // 若本轮已触发轮数上限，在 AI 回复（成功/失败）完成后展示提示文案
      if (messagesRef.current.filter(m => m.role === 'user').length >= MAX_CHAT_ROUNDS) {
        showSessionLimit('round_limit');
      }
    });
  };

  const sendAIMessage = (question: string) => {
    // 发送前会话已过期：从外置 input 重新发送时开启全新聊天（不保留老会话内容与超时提示）
    const wasExpired = sessionExpired;
    // 获取或创建会话（10 分钟内复用原 session_id）；仅新建时上报 session_start，复用不上报
    if (!sessionIdRef.current) {
      const reused = getValidSession();
      if (reused) {
        sessionIdRef.current = reused.sessionId;
      } else {
        const session = resetSession();
        sessionIdRef.current = session.sessionId;
        // 新会话重置 chat_close 去重标记
        chatCloseTrackedRef.current = false;
      }
    }
    // 有效消息 → 续期 10 分钟并持久化
    refreshSession();
    if (wasExpired) {
      // 过期会话的新对话：清空老消息（含超时提示），重置为欢迎消息后再追加本轮提问
      // 手动同步 ref，确保下方 renewSession 持久化的是新会话消息而非老内容
      setMessages([WELCOME_MESSAGE]);
      messagesRef.current = [WELCOME_MESSAGE];
    }
    renewSession(sessionIdRef.current, messagesRef.current);
    removeAllFeedbackActions();
    appendUserMessage(question);
    if (!navigator.onLine) {
      appendError('network', question);
      return;
    }
    requestAIReply(question);
  };

  // EntryPanel onSend：记录最近问题并发送
  const handleEntrySend = (question: string) => {
    lastUserQuestion.current = question;
    setChatOpen(true);
    sendAIMessage(question);
  };

  // ChatPanel onSend
  const handleSend = (question: string) => {
    lastUserQuestion.current = question;
    sendAIMessage(question);
  };

  // ===== 重试（Retry 不触发会话续期）=====

  const handleRetry = (messageId: string) => {
    const userIndex = messages.findIndex(m => m.id === messageId);
    if (userIndex === -1) return;
    const userMessage = messages[userIndex];
    if (userMessage.role !== 'user' || !userMessage.question) return;
    const question = userMessage.question;

    // 1) 先清该用户消息 hasRetry（再 appendError 时会重新补上，先清避免冲突）
    setMessages(prev => prev.map(m => (m.id === messageId ? { ...m, hasRetry: false } : m)));
    // 2) 移除紧随其后的那条 assistant 错误消息（不重复追加用户消息）
    setMessages(prev => {
      const start = prev.findIndex(m => m.id === messageId);
      if (start === -1) return prev;
      let removeIndex = -1;
      for (let i = start + 1; i < prev.length; i++) {
        if (prev[i].role === 'assistant' && prev[i].errorType) {
          removeIndex = i;
          break;
        }
      }
      if (removeIndex === -1) return prev;
      return prev.filter((_, i) => i !== removeIndex);
    });
    // 注意：Retry 不调用 refreshSession（需求 9.2：Retry 不触发续期）

    if (!navigator.onLine) {
      appendError('network', question);
      return;
    }
    // 重试原请求：仅重新生成 AI 回复（复用同 session）
    requestAIReply(question);
  };

  // ===== 反馈（点赞/点踩不触发续期，仅本地状态）=====

  const handleFeedback = (messageId: string, value: FeedbackValue) => {
    setMessages(prev => prev.map(m => (m.id === messageId ? { ...m, feedbackValue: value } : m)));
  };

  // ===== 工单 =====

  // 点击 Customer Service 按钮：预填描述 + 调用 /isc/tickets/summarize 回显工单字段
  const handleOpenTicket = (messageId: string) => {
    // messageId 为 AI 回复消息 id，直接取该条消息（questionId 用于埋点与创建工单）
    const target = messages.find(m => m.id === messageId);
    setTicketQuestionId(target?.questionId);
    // 描述不做本地预填：仅由 /isc/tickets/summarize 返回的 description 回显，为空则留空由用户填写
    setTicketDescription('');
    setTicketSummary(null);
    setTicketOpen(true);
    const sid = sessionIdRef.current;
    if (!sid) return;
    postTicketSummarize(sid)
      .then(res => {
        if ((res as { code?: number })?.code === 200 || (res as { code?: number })?.code === 0) {
          setTicketSummary((res as { data?: TicketSummaryData }).data ?? null);
        }
      })
      .catch(() => {
        // 总结接口失败不阻断工单流程，字段留空由用户填写
      });
  };

  // 提交工单：先取 reCAPTCHA v3 一次性 token，再调 /isc/tickets/create；
  // 成功 → 关闭工单弹窗，失败 → 保留工单弹窗（用户可修改后重试，重试会重新 execute 取新 token）
  const handleTicketSubmit = async (form: TicketFormState) => {
    setTicketSubmitting(true);
    let success = false;
    // 工单提交结果 code（埋点用）：接口返回的 code / 网络异常兜底 'Network error'
    let ticketResponse: number | string;
    try {
      // 每次提交都重新 execute（token 一次性，不能缓存或复用）
      const recaptchaToken = await executeRecaptcha();
      const res = await postTicketCreate(
        {
          country: form.country.trim(),
          description: form.description,
          email: form.email.trim(),
          // 是否购买过产品：0-未购买 / 1-已购买
          hasPurchased: form.purchaseStatus === 'yes' ? 1 : 0,
          // 问题类型：1-技术支持 / 2-普通咨询
          helpType: form.inquiryType === 'technical' ? 1 : 2,
          name: form.name.trim(),
          // 产品型号（多选，product_code 数组）
          productCodes: form.products,
          sessionId: sessionIdRef.current,
          questionId: ticketQuestionId
        },
        recaptchaToken
      );
      const code = (res as { code?: number })?.code;
      success = code === 200 || code === 0;
      ticketResponse = code ?? '';
    } catch (error) {
      // 含两类失败：reCAPTCHA 脚本不可用 / execute 抛错（降级为通用失败提示），以及接口 HTTP 错误（400/403/429/502）
      success = false;
      ticketResponse = resolveTicketErrorCode(error);
    }
    setTicketSubmitting(false);
    if (success) setTicketOpen(false);
    setResultSuccess(success);
    setResultOpen(true);
  };

  // 关闭工单弹窗（用户主动取消）
  const handleTicketClose = () => {
    setTicketOpen(false);
  };

  // ===== 打开 / 退出 / 新建 =====

  const handleOpenChat = () => {
    setChatOpen(true);
  };

  // 关闭聊天，会话未过期则入口切到 continue（user_id + session_id 仍有效）
  const handleExit = () => {
    setChatOpen(false);
    if (sessionStarted && !sessionExpired) {
      setEntryMode('continue');
    } else {
      setEntryMode('start');
    }
  };

  // 新建聊天 / session-limit 按钮：生成新 session_id、清空消息与草稿（不保留草稿）
  const resetChat = () => {
    if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
    sessionTimerRef.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
    const session = resetSession();
    sessionIdRef.current = session.sessionId;
    chatCloseTrackedRef.current = false;
    setSessionStarted(false);
    setSessionExpired(false);
    setEntryMode('start');
    setMessages([WELCOME_MESSAGE]);
    lastUserQuestion.current = '';
    setTicketOpen(false);
    setResultOpen(false);
    setChatOpen(true);
  };
  const handleNewChat = resetChat;

  // ===== 清理：卸载时清除会话计时器与流式请求 =====
  useEffect(
    () => () => {
      if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
      abortRef.current?.abort();
    },
    []
  );

  // ===== 路径控制：中国区（/cn）路由不渲染任何内容 =====
  // body 的 support-chat-visible 标记已上移至 LazyCustomerServiceChat（hydration 后立即生效，不受空闲懒加载影响）

  // ===== 路由跳转：关闭打开的聊天面板，入口回到默认 "Ask AI" 胶囊态 =====
  // 会话与消息全部保留（sessionStarted / messages / sessionIdRef 不动），10 分钟有效期内
  // 点胶囊仍按 continue 模式直接打开面板续聊；过期提示由会话计时器负责
  useEffect(() => {
    if (!chatOpen) return;
    setChatOpen(false);
    setEntryMode(sessionStarted && !sessionExpired ? 'continue' : 'start');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // reCAPTCHA v3 脚本地址（备用域 www.recaptcha.net；未配置 SITE_KEY 时为 null，此时不加载脚本，提交侧直接降级提示）
  const recaptchaScriptSrc = getRecaptchaScriptSrc();

  if (!isSupport) return null;

  return (
    <>
      <EntryPanel mode={entryMode} chatOpen={chatOpen} onExpandedChange={setEntryExpanded} onOpen={handleOpenChat} onSend={handleEntrySend} />
      {/* 条件渲染：关闭态不常驻隐藏 DOM（含 backdrop-blur 面板与消息列表），收起动画结束后卸载 */}
      {panelMounted && (
        <ChatPanel
          open={panelOpen}
          expandFromInput={entryExpanded}
          messages={messages}
          composerDisabled={sessionExpired || roundLimitReached}
          sendDisabled={replyPending}
          feedbackDisabled={sessionExpired || roundLimitReached}
          onNewChat={handleNewChat}
          onExit={handleExit}
          onSend={handleSend}
          onFeedback={handleFeedback}
          onTicket={handleOpenTicket}
          onRetry={handleRetry}
          onStartNewChat={handleNewChat}
        />
      )}
      <TicketModal
        open={ticketOpen}
        submitting={ticketSubmitting}
        description={ticketDescription}
        summary={ticketSummary}
        onSubmit={handleTicketSubmit}
        onClose={handleTicketClose}
      />
      <TicketResultModal open={resultOpen} success={resultSuccess} />
      {/* reCAPTCHA v3（无感）：afterInteractive 注入，避免阻塞首屏；仅支持区页面加载 */}
      {recaptchaScriptSrc && <Script src={recaptchaScriptSrc} strategy="afterInteractive" />}
    </>
  );
}
