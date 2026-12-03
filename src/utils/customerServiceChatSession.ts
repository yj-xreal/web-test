// CustomerServiceChat 会话工具：sessionId + 历史消息持久化（localStorage）。
// 独立模块：不依赖 AIChat 的任何实现。

import { SESSION_DURATION, WELCOME_MESSAGE } from '@/constants/customerServiceChatData';
import type { ChatMessageItem } from '@/types/customerServiceChatType';

const STORAGE_KEY = 'xreal_support_chat_session';

interface PersistedSession {
  sessionId: string;
  createdAt: number; // 会话创建时间（毫秒时间戳）
  expiresAt: number; // 会话过期截止时间（每条有效消息顺延 10 分钟）
  messages: ChatMessageItem[];
}

// SSR / 隐私模式安全读取
function readPersisted(): PersistedSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedSession;
    if (!parsed.sessionId || typeof parsed.expiresAt !== 'number' || typeof parsed.createdAt !== 'number' || !Array.isArray(parsed.messages)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writePersisted(session: PersistedSession) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // localStorage 不可用时静默降级（仅内存会话）
  }
}

// 获取未过期的会话；过期返回 null
export function getValidSession(): PersistedSession | null {
  const persisted = readPersisted();
  if (!persisted) return null;
  return persisted.expiresAt > Date.now() ? persisted : null;
}

// 获取或创建会话（首次发送时调用）
export function getOrCreateSession(): PersistedSession {
  const valid = getValidSession();
  if (valid) return valid;
  const now = Date.now();
  const session = { sessionId: crypto.randomUUID(), createdAt: now, expiresAt: now + SESSION_DURATION, messages: [WELCOME_MESSAGE] };
  writePersisted(session);
  return session;
}

// 有效消息发送后续期 10 分钟（创建时间不变，仅顺延截止时间；消息由调用方持久化）
export function renewSession(sessionId: string, messages: ChatMessageItem[]) {
  const persisted = readPersisted();
  const expiresAt = Date.now() + SESSION_DURATION;
  writePersisted({ sessionId, createdAt: persisted?.createdAt ?? Date.now(), expiresAt, messages });
  return expiresAt;
}

// 持久化消息（流式回复过程中同步历史）
export function persistMessages(sessionId: string, messages: ChatMessageItem[]) {
  const persisted = readPersisted();
  writePersisted({ sessionId, createdAt: persisted?.createdAt ?? Date.now(), expiresAt: persisted?.expiresAt ?? 0, messages });
}

// 新建会话：清旧建新（新 session_id + 空历史，不保留草稿）
export function resetSession(): PersistedSession {
  const now = Date.now();
  const session = { sessionId: crypto.randomUUID(), createdAt: now, expiresAt: now + SESSION_DURATION, messages: [WELCOME_MESSAGE] };
  writePersisted(session);
  return session;
}

// 清除持久化会话（会话过期后调用，避免下次误恢复）
export function clearSession() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略
  }
}

// 匿名用户标识占位：脚手架不接入任何分析 SDK，恒为空串，调用方按空值降级。
export function getDeviceId(): string {
  return '';
}
