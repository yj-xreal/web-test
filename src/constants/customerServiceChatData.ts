// CustomerServiceChat 常量配置
// 独立组件：禁止 import 或复用现有聊天组件（constants/utils 层）的任何内容。

import type { ChatErrorType, ChatMessageItem, TicketFormErrors, TicketFormState } from '@/types/customerServiceChatType';

// 1. 会话时长（10 分钟）
export const SESSION_DURATION = 10 * 60 * 1000;

// 单会话最大聊天轮数（1 轮 = 1 条用户提问），达到上限后锁定会话（按钮置灰、需新建会话）
export const MAX_CHAT_ROUNDS = 50;

// 1.1 入口输入框：单次输入上限 500 字符；≥450 时显示字数计数
export const ENTRY_MAX_CHARS = 500;
export const ENTRY_COUNT_FROM = 450;

// 2. 入口与聊天面板的 z-index 层级（与原型一致：entry 70 / panel 80 / modal 100）
export const ENTRY_PANEL_Z_INDEX = 70;
export const CHAT_PANEL_Z_INDEX = 80;
export const MODAL_Z_INDEX = 100;

// 3. 聊天打开状态用的 body class（原型为 body.chat-open；React 中如需锁定滚动可复用）
export const CHAT_OPEN_CLASS = 'chat-open';

// 3.1 组件挂载（非中国区路由）时加到 body 的标记 class，
// 供 Footer 等全局布局在移动端为固定定位的入口输入框预留底部空间
export const CHAT_ENTRY_VISIBLE_CLASS = 'support-chat-visible';

// 4. 重试图标（24 viewBox 描边；点赞/点踩/客服图标为外部 SVG 双态组件，见 assets/svg）
export const ACTION_ICONS: Record<'retry' | 'submitted', string> = {
  retry: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6v5h-5"/><path d="M19 11a8 8 0 1 0 1 5"/></svg>',
  submitted: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>'
};

// 5. 工单产品多选列表（9 项，顺序与原型一致）
// 6.1 工单产品列表兜底（/isc/products 接口失败时使用；code 为提交接口所需 product_code，name 为展示用 product_name）
export interface TicketProductOption {
  code: string;
  name: string;
}

export const TICKET_PRODUCTS: TicketProductOption[] = [
  { code: 'one-pro', name: 'One Pro' },
  { code: 'one', name: 'One' },
  { code: '1s', name: '1S' },
  { code: 'xbx-a01', name: 'xbx a01' },
  { code: 'xbx-a01-plus', name: 'xbx a01+' },
  { code: 'rog-xreal-r1', name: 'ROG XREAL R1' }
];

// 7. 错误类型 → i18n key 映射（errorType 'send_failed'（下划线）→ i18n key 'sendFailed'（camelCase））
export const ERROR_KEY_MAP: Record<ChatErrorType, 'network' | 'server' | 'timeout' | 'busy' | 'sendFailed'> = {
  network: 'network',
  server: 'server',
  timeout: 'timeout',
  busy: 'busy',
  send_failed: 'sendFailed'
};

// 8. 欢迎消息（对照原型 initialChatTemplate；id 固定 'welcome'，ChatPanel 据此不渲染反馈组）
export const WELCOME_MESSAGE: ChatMessageItem = { id: 'welcome', role: 'assistant', question: '', text: '' };

// 9. 工单表单初始值（全部为空，不保留原型姓名/邮箱/国家预填）
export const EMPTY_TICKET_FORM: TicketFormState = {
  name: '',
  email: '',
  country: '',
  inquiryType: '',
  purchaseStatus: '',
  products: [],
  description: ''
};

// 10. 工单校验错误初始值（全部字段必填 + 邮箱格式）
export const EMPTY_TICKET_ERRORS: TicketFormErrors = {
  name: false,
  email: false,
  emailFormat: false,
  country: false,
  inquiryType: false,
  purchaseStatus: false,
  products: false,
  description: false
};

// 10.1 工单产品列表兜底（/isc/products 接口失败时使用）
export const TICKET_PRODUCTS_FALLBACK: TicketProductOption[] = TICKET_PRODUCTS;
