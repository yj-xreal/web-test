/**
 * 日本活动时间表统一使用 JST（Asia/Tokyo）分钟级比较，避免部署地域时区差异。
 * 见 openspec/changes/add-jp-aura-tour-page design.md D3。
 */

const JST_DATETIME_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
});

/** 将 Date 转成 JST 分钟级字符串 `YYYY-MM-DDTHH:mm`，同样可直接做字典序比较 */
export function jstDateTimeKey(date: Date = new Date()): string {
  const parts = JST_DATETIME_FORMATTER.formatToParts(date);
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}
