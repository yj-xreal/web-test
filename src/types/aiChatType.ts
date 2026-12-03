// src/components/AIChat/types.ts
import type { ComponentProps } from 'react';
import type { Chat } from '@douyinfe/semi-ui-19';
import type { RenderActionProps as SemiRenderActionProps } from '@douyinfe/semi-ui-19/lib/es/chat/interface';

/* ========== Semi Chat 基础类型 ========== */

export type ChatProps = ComponentProps<typeof Chat>;
export type ChatMessage = NonNullable<ChatProps['chats']>[number];

export type RenderInputAreaProps = NonNullable<ChatProps['renderInputArea']> extends (props: infer P) => unknown ? P : never;

/* ========== 扩展消息结构 ========== */

export type FeedbackType = 'resolved' | 'unresolved';

export interface ExtendedChatMessage extends ChatMessage {
  feedback?: FeedbackType;
}

/* ========== 自定义组件 Props ========== */

export type CustomRenderInputBoxProps = RenderInputAreaProps & {
  disabled: boolean;
  onUserActive?: () => void;
  onNewChat?: () => void;
  isAssistantTyping?: boolean;
  isChatLimitReached?: boolean;
};

export interface ChatBoxActionProps {
  message: ExtendedChatMessage;
  className?: string;
  defaultActions?: React.ReactNode;
  onFeedback: (id: string, type: FeedbackType) => void;
  sessionId?: string;
  canRetry: boolean;
  onRetry: (message: ChatMessage) => void;
  sessionEnded?: boolean;
  userQuestion?: string;
}

/* ========== Semi 内部 Props 透出 ========== */

export type { SemiRenderActionProps };
