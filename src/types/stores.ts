import type { CMSButton } from './ui';

// Where to Buy 门店地图与可体验产品 —— 数据层类型
export interface WhereToBuyProduct {
  documentId: string;
  name: string;
  sort_order?: number;
}

export interface Country {
  name: string;
  code: string;
}

export interface Store {
  /** Strapi 组件在 REST 响应里返回的数值 id（组件无 documentId），全库唯一，用作门店选中身份 */
  id: number;
  name: string;
  province?: string;
  city?: string;
  address?: string;
  email?: string;
  contact_number?: string;
  latitude: number;
  longitude: number;
  available_products?: WhereToBuyProduct[];
}

export interface CountryData {
  id: number;
  /** 国家实体引用（manyToOne relation），老数据未关联时由 cms.ts 以 legacy `country` 字符串兜底 */
  country_ref: Country;
  /** legacy 字段：country 曾是字符串（ISO-2 大写，如 "US"） */
  country?: string;
  stores: Store[];
}

export interface OnlineGuide {
  title: string;
  subtitle: string;
  buttons: CMSButton[];
}
