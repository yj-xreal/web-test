// src/types/customerServiceChatType.ts
// CustomerServiceChat（AI 智能客服聊天组件）独立类型定义。
// 注意：本文件为独立组件类型，不依赖任何现有聊天组件类型。

/* ========== 角色 ========== */

export type ChatMessageRole = 'user' | 'assistant';

/* ========== 错误类型（对应原型 5 类错误） ========== */

export type ChatErrorType = 'network' | 'server' | 'timeout' | 'busy' | 'send_failed';

/* ========== 反馈值 ========== */

export type FeedbackValue = 'helpful' | 'useless';

/* ========== 入口条模式 ========== */

export type EntryMode = 'start' | 'continue';

/* ========== 聊天消息项（覆盖用户消息 / AI 回复 / 错误行 / session 限制提示） ========== */

export interface ChatMessageItem {
  id: string;
  role: ChatMessageRole;
  question: string; // 关联的用户问题原文（用于错误定位与工单预填）
  questionId?: string; // 该回答对应的 questionId（session 事件返回，用于埋点与创建工单）
  text: string; // 气泡内容
  errorType?: ChatErrorType; // 错误消息专用
  feedbackValue?: FeedbackValue | null; // 反馈选中值
  hasRetry?: boolean; // 是否显示 Retry 按钮
  isSessionLimit?: boolean; // 是否为会话限制提示
  sessionLimitType?: 'time_expired' | 'round_limit'; // 限制类型：会话过期 / 轮数上限
  isLoading?: boolean; // AI 回复请求进行中（展示轮换 loading 文案）
  time?: number; // 毫秒时间戳：user 消息创建时 / assistant 回复成功完成时写入，用于埋点派生 last_answer_time
}

/* ========== 会话状态 ========== */

export interface ChatSessionState {
  started: boolean;
  expired: boolean;
  expiresAt: number;
}

/* ========== 工单表单状态（初始值全部为空字符串/空数组） ========== */

export interface TicketFormState {
  name: string;
  email: string;
  country: string;
  inquiryType: string;
  purchaseStatus: string;
  products: string[];
  description: string;
}

/* ========== 工单校验错误（全部字段必填 + 邮箱格式） ========== */
export interface TicketFormErrors {
  name: boolean;
  email: boolean;
  emailFormat: boolean; // 邮箱格式错误（即时校验）
  country: boolean;
  inquiryType: boolean;
  purchaseStatus: boolean;
  products: boolean;
  description: boolean;
}

/* ========== 反馈按钮类型 ========== */

export type FeedbackAction = 'helpful' | 'useless' | 'service';

/* ========== 各组件 Props（从组件内归纳至此） ========== */

export interface EntryPanelProps {
  mode: EntryMode; // 'start' | 'continue'
  chatOpen: boolean; // 聊天面板是否打开（打开时入口被覆盖，关闭后入口收回为胶囊）
  onExpandedChange: (expanded: boolean) => void; // 入口输入框展开/收回上报（供聊天面板决定展开动画的起点几何）
  onOpen: () => void; // 空输入发送 / continue 点击 → 打开聊天
  onSend: (question: string) => void; // 有输入时发送（传 trimmed 文本）
}

export interface ChatPanelProps {
  open: boolean;
  expandFromInput: boolean; // 入口输入框是否处于展开态：为 true 时面板收起态几何落在打开态横向位置，打开时只在输入框基础上纵向生长
  messages: ChatMessageItem[];
  composerDisabled: boolean;
  sendDisabled: boolean; // AI 回复进行中：输入可编辑但发送按钮禁用
  feedbackDisabled: boolean; // 会话过期：点赞/点踩/转工单按钮禁用
  onNewChat: () => void;
  onExit: () => void;
  onSend: (question: string) => void;
  onFeedback: (messageId: string, value: FeedbackValue) => void;
  onTicket: (messageId: string) => void;
  onRetry: (messageId: string) => void;
  onStartNewChat: () => void;
}

export interface TicketModalProps {
  open: boolean;
  submitting: boolean; // 提交请求进行中（禁用按钮 / 展示 loading 文案）
  description: string; // 主组件按 lastUserQuestion 生成的预填描述
  summary: import('@/services').TicketSummaryData | null; // /isc/tickets/summarize 返回的字段回显数据（null 表示无/未返回）
  onSubmit: (form: TicketFormState) => void; // 校验通过后由主组件回调（携带完整表单数据，由主组件调用创建接口并控制结果弹窗）
  onClose: () => void; // 取消/关闭按钮/遮罩
}

export interface TicketResultModalProps {
  open: boolean;
  success: boolean; // true 成功 / false 失败
}
