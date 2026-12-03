// XREAL AURATHON 落地页（/jp/aurathon）——仅保留「非文案」数据：类型、链接、顺序/样式枚举。
// 所有日文文案已迁到 messages/ja.json 的 AurathonPage 命名空间，组件用 useTranslations().raw() 取用。
import { AURATHON_SHOP_URL } from '@/constants/images/aurathon';

export const AURATHON_APPLY_PATH = '/aurathon/apply';
export const AURATHON_AURA_PATH = '/aura';
export const AURATHON_APPLY_MAIL = 'aurathon@xreal.com';

export type GuideLink = { label: string; url: string };

export type GuideBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'links'; items: GuideLink[] };
export type GuideTab = { id: string; label: string; blocks: GuideBlock[] };

export type AwardItem = { title: string; badge: string; body: string };

export type ScheduleItem = { no: string; label: string; date: string; sub: string; body: string };

export type Judge = { name: string; org: string; role: string; bio?: string };

// 评委网格总格数（非文案，留在配置）。
export const JUDGES_TOTAL_SLOTS = 11;

export { AURATHON_SHOP_URL };
