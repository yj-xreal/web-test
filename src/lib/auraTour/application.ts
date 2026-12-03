/**
 * 报名表单的数据契约与校验（design.md D4/D5）。
 * 客户端（弹窗表单）与服务端（API route）共用同一套纯函数，
 * 服务端完全不信任客户端输入。
 * 返回值为错误码字符串（对应 `auraTour.err_*` 前缀），
 * 映射为展示文案由调用方负责。
 */
import { getCityStatus, getTimeSlots, getTourCity, TOUR_GUEST_COUNTS, type CityId, type TourCityConfig } from '@/constants/auraTour';
import { PREFECTURE_OPTIONS } from '@/constants/prefectureOptions';

export interface PreferenceRowData {
  /** 固定行 key，仅供前端渲染，不参与业务上报 */
  id: string;
  /** 仅东京有日期（YYYY-MM-DD），单日城市为空字符串 */
  date: string;
  /** 时间段 value（'morning'|'afternoon'|'evening'），未选择为空字符串 */
  time: string;
}

export interface ApplicationPayload {
  city: string;
  preferences: PreferenceRowData[];
  name: string;
  /** 假名读音（片假名）。设计稿 2026-10-21 版示例重新加回 */
  kana: string;
  email: string;
  emailConfirm: string;
  phone: string;
  prefecture: string;
  guests: string;
  /** 其他时间也可参加（报名者信息上方的复选框） */
  otherDates: boolean;
  /** 确认报名完成后不可变更或修改（必选，走查 10/27） */
  confirmNoEdit: boolean;
  /** 同意复选框（设计稿 1887:1540：勾选后方可提交） */
  agreeTerms: boolean;
  /** 蜜罐：真人必为空，有输入即为机器人 */
  website?: string;
}

export type ApplicationErrors = Partial<Record<keyof ApplicationPayload | 'city' | `preference_${number}`, string>>;

/** 姓名：姓与名之间必须空格 / 仅允许汉字、平假名、片假名、英文字母和空格 */
const NAME_TOKEN = String.raw`[一-鿿぀-ゟ゠-ヿA-Za-z]+`;
const NAME_PATTERN = new RegExp(String.raw`^${NAME_TOKEN}(?:\s+${NAME_TOKEN})+$`);
/** 假名读音：仅片假名（\u30a0-\u30ff）和空格 */
const KANA_PATTERN = /^[\u30a0-\u30ff\s]+$/;
/** 邮箱：域名按「标签.标签」结构校验；字符类排除 `.`，避免可重叠量词导致回溯爆炸（Sonar S5852） */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
/** 电话：仅半角数字，不可含连字符（9～11 位） */
const PHONE_PATTERN = /^\d{9,11}$/;

export function emptyApplicationPayload(city: CityId): ApplicationPayload {
  const config = getTourCity(city)!;
  return {
    city,
    preferences: Array.from({ length: config.preferenceCount }, (_, index) => ({
      id: `preference-${index + 1}`,
      date: '',
      time: ''
    })),
    name: '',
    kana: '',
    email: '',
    emailConfirm: '',
    phone: '',
    prefecture: '',
    guests: '',
    otherDates: false,
    confirmNoEdit: false,
    agreeTerms: false
  };
}

function validatePreferenceRows(city: TourCityConfig, rows: PreferenceRowData[], errors: ApplicationErrors) {
  rows.forEach((row, index) => {
    const required = index === 0;
    const hasTime = Boolean(row.time);
    const hasDate = Boolean(row.date);
    if (!required && !hasTime && !hasDate) return; // 未选择的可选项目允许为空

    // 时间段随城市（东京还随日期）变化：12/1 10:00-18:00、12/2 10:00-17:00、大阪/福冈 11:00-19:00
    const timeValid = getTimeSlots(city, row.date).includes(row.time);
    const dateValid = city.eventDates.length === 0 || city.eventDates.includes(row.date);
    if (!timeValid || !dateValid) {
      errors[`preference_${index}`] = required ? 'preference_required' : 'preference_incomplete';
    }
  });
}

function validateTextField(
  value: string,
  pattern: RegExp,
  field: keyof ApplicationErrors,
  requiredCode: string,
  formatCode: string,
  errors: ApplicationErrors
) {
  if (!value.trim()) {
    errors[field] = requiredCode;
    return;
  }
  if (!pattern.test(value.trim())) {
    errors[field] = formatCode;
  }
}

function validateOption(value: string, options: readonly string[], field: keyof ApplicationErrors, errors: ApplicationErrors) {
  if (!value) {
    errors[field] = 'required';
    return;
  }
  if (!options.includes(value)) {
    errors[field] = 'invalid_option';
  }
}

function validateApplicant(payload: ApplicationPayload, errors: ApplicationErrors) {
  validateTextField(payload.name, NAME_PATTERN, 'name', 'required', 'name_format', errors);
  validateTextField(payload.kana, KANA_PATTERN, 'kana', 'required', 'kana_format', errors);
  validateTextField(payload.email, EMAIL_PATTERN, 'email', 'required', 'email_format', errors);

  if (!payload.emailConfirm.trim()) {
    errors.emailConfirm = 'required';
  } else if (payload.emailConfirm.trim() !== payload.email.trim()) {
    errors.emailConfirm = 'email_mismatch';
  }

  validateTextField(payload.phone, PHONE_PATTERN, 'phone', 'required', 'phone_format', errors);
  validateOption(payload.prefecture, PREFECTURE_OPTIONS, 'prefecture', errors);
  validateOption(payload.guests, TOUR_GUEST_COUNTS, 'guests', errors);

  // 走查 10/27：取消同意复选框，点击「以此内容报名」即视为同意，不再校验 agreeTerms
  if (!payload.confirmNoEdit) {
    errors.confirmNoEdit = 'confirm_required';
  }
}

/**
 * 全量校验。`jstDate` 为 `jstDateTimeKey()` 产出的 YYYY-MM-DDTHH:mm。
 * 返回空对象即表示有效。第 1 志愿必填，第 2～N 志愿可选（一旦选择则必须完整填写）。
 */
export function validateApplication(payload: ApplicationPayload, jstDate: string): ApplicationErrors {
  const errors: ApplicationErrors = {};
  const city = getTourCity(payload.city);

  if (!city) {
    errors.city = 'invalid_city';
    return errors;
  }

  if (getCityStatus(city, jstDate) !== 'open') {
    errors.city = 'apply_window_closed';
  }

  validatePreferenceRows(city, payload.preferences ?? [], errors);
  validateApplicant(payload, errors);
  return errors;
}
