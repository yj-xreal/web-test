// src/services/policy.ts
import { request } from '@/utils/apiClient';

interface PolicyParams {
  country?: string;
  code?: string;
  fileType?: number;
  [key: string]: unknown; // 允许额外字段
}

type Headers = Record<string, string | undefined>;

type DataChatMessage = {
  sessionId: string;
  // 匿名用户标识占位；脚手架不接入分析 SDK，恒为空串
  deviceId?: string;
  message: string;
};

// 定义客服数据类型
interface CustomerServiceData {
  [key: string]: unknown; // 允许任意字段，但保持类型安全
}

// 提交客服工单返回类型（仅包含使用到的字段）
interface CustomerServiceResponse {
  success?: boolean;
  ticketNumber?: string;
}

/** 获取当前 IP */
export const getIp = () => {
  return request({
    baseURL: process.env.NEXT_PUBLIC_API_BASE_URL_2,
    url: '/v1/checkip',
    method: 'GET'
  });
};

/** 获取 policy 国家列表 */
export const getPolicyCountry = (params: PolicyParams, headers?: Headers) => {
  return request<{ code: number; data: { subset: { dictKey: string; dictValue: string; id: number }[] } }>({
    url: '/nebula/v1/isc/dict/code',
    method: 'GET',
    params,
    headers
  });
};

/** 获取 policy 语言列表 */
export const getPolicyLang = (params: PolicyParams, headers?: Headers) => {
  return request<{ code: number; data: { languages: { langKey: string; langName: string }[] } }>({
    url: '/nebula/v1/isc/policy/country/langs',
    method: 'GET',
    params,
    headers
  });
};

/** 获取隐私政策 / 服务条款内容 */
export const getPolicyMd = (params: PolicyParams, headers?: Headers) => {
  return request<{ code: number; data?: { url?: string } }>({
    url: '/nebula/v1/isc/i18n/policy',
    method: 'GET',
    params,
    headers
  });
};

/** 获取 [CN] 隐私政策 / 服务条款内容 */
export const getCNPolicyMd = (params: PolicyParams, headers?: Headers) => {
  return request<{ code: number; data?: { url?: string } }>({
    baseURL: process.env.NEXT_PUBLIC_API_CN_BASE_URL,
    url: '/nebula/v1/isc/i18n/policy',
    method: 'GET',
    params,
    headers
  });
};

//智能客服 -- 提交工单
export const postWorkOrder = (headers?: Headers) => {
  return request({
    baseURL: process.env.NEXT_PUBLIC_API_BASE_URL_CHATBOT,
    url: '/v1/data-web-domain?domain=www.xreal.com',
    method: 'POST',
    headers
  });
};

//智能客服 -- AI聊天
export const postCustomerService = (data: CustomerServiceData) => {
  return request<CustomerServiceResponse>({
    baseURL: process.env.NEXT_PUBLIC_API_BASE_URL_CHATBOT,
    url: '/helpdesk-ticket/v1/ticket/submit',
    method: 'POST',
    data,
    headers: {
      'Content-Type': 'application/json'
    }
  });
};

export const postChatBotMessageStream = (data: DataChatMessage, signal?: AbortSignal) => {
  return fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL_CHATBOT}/ai-chat-bot/v1/chat/stream`, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data),
    signal
  });
};

// 智能客服（CustomerServiceChat）聊天流式接口：新 /isc/chat/stream，独立于旧 AIChat 接口
export const postCustomerServiceChatStream = (data: DataChatMessage, signal?: AbortSignal) => {
  return fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL_CHATBOT}/ai-customer/v1/isc/chat/stream`, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data),
    signal
  });
};

// 智能客服工单产品列表
export interface TicketProductItem {
  id: number;
  product_code: string;
  product_name: string;
}

export const getTicketProducts = () => {
  return request<{ code: number; data?: TicketProductItem[] }>({
    baseURL: process.env.NEXT_PUBLIC_API_BASE_URL_CHATBOT,
    url: '/ai-customer/v1/isc/products',
    method: 'GET'
  });
};

// 智能客服工单创建
export interface TicketCreateData {
  /** 国家/地区 */
  country: string;
  /** 问题描述 */
  description: string;
  /** 用户邮箱 */
  email: string;
  /** 是否购买过产品：0-未购买/1-已购买 */
  hasPurchased: number;
  /** 问题类型：1-技术支持/2-普通咨询 */
  helpType: number;
  /** 用户姓名 */
  name: string;
  /** 产品型号（多选，product_code 数组） */
  productCodes?: string[];
  /** 会话 ID */
  sessionId: string;
  /** 该回答对应的 questionId（chat/stream session 事件返回） */
  questionId?: string;
}

// 智能客服工单创建（token 为 reCAPTCHA v3 一次性令牌，后端据此做 SiteVerify 校验）
export const postTicketCreate = (data: TicketCreateData, recaptchaToken: string) => {
  return request<{ code: number; message?: string; data?: { ticketId?: string } }>({
    baseURL: process.env.NEXT_PUBLIC_API_BASE_URL_CHATBOT,
    url: '/ai-customer/v1/isc/tickets/create',
    method: 'POST',
    data,
    headers: {
      'Content-Type': 'application/json',
      // 无感校验令牌：每次提交都需重新 execute，后端按一次性 token 校验
      'X-Recaptcha-Token': recaptchaToken
    }
  });
};

// 智能客服工单信息 AI 总结（点击 Customer Service 按钮时调用，回显工单字段）
export interface TicketSummaryData {
  /** 国家/地区 */
  country?: string;
  /** 问题描述（AI 结合对话总结，用户可在页面修改） */
  description?: string;
  /** 用户邮箱 */
  email?: string;
  /** 是否购买过产品：0-未购买/1-已购买 */
  hasPurchased?: number;
  /** 问题类型：1-技术支持/2-普通咨询 */
  helpType?: number;
  /** 用户姓名 */
  name?: string;
  /** 产品型号（product_code 数组） */
  productCodes?: string[];
}

export const postTicketSummarize = (sessionId: string) => {
  return request<{ code?: number; message?: string; data?: TicketSummaryData }>({
    baseURL: process.env.NEXT_PUBLIC_API_BASE_URL_CHATBOT,
    url: '/ai-customer/v1/isc/tickets/summarize',
    method: 'POST',
    data: { sessionId },
    headers: {
      'Content-Type': 'application/json'
    }
  });
};
