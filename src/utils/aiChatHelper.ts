import type { ChatMessage } from '@/types/aiChatType';

export function getUserMessageCount(messages: ChatMessage[]) {
  return messages.filter(m => m.role === 'user').length;
}

export function getMessageText(content: string | ChatMessage['content'] | undefined): string {
  if (!content) return '';

  if (typeof content === 'string') return content;

  if (Array.isArray(content)) {
    return content[0]?.text ?? '';
  }

  return '';
}

let id = 0;
export function getId() {
  return `id-${id++}`;
}
