// 路径前缀 → ISO 国家码映射，与 constants/regions.ts 的 isoToCountryKey 对齐
// 供 region 相关逻辑共用，避免各自维护一份
const COUNTRY_MAP: Record<string, string> = {
  en: 'US',
  us: 'US',
  cn: 'CN',
  jp: 'JP',
  kr: 'KR',
  th: 'TH',
  uk: 'GB',
  au: 'AU',
  ca: 'CA',
  de: 'DE',
  'de-en': 'DE',
  fr: 'FR',
  'fr-en': 'FR',
  it: 'IT',
  'it-en': 'IT',
  'cz-en': 'CZ',
  'es-en': 'ES',
  'nl-en': 'NL'
};

// GDPR 地区（EU 成员国 + UK）的 ISO 国家码集合，用于 consent 默认上报策略判断
const EU_UK_COUNTRIES = new Set(['DE', 'FR', 'IT', 'CZ', 'ES', 'NL', 'GB']);

// 从 URL 提取地区前缀，不在 COUNTRY_MAP 中则默认 us
export function getPathPrefix(): string {
  const seg = window.location.pathname.split('/')[1] || '';
  return COUNTRY_MAP[seg] ? seg : 'us';
}

// 地区前缀 → ISO 国家码，兜底 US
export function getCountry(): string {
  return COUNTRY_MAP[getPathPrefix()] || 'US';
}

// 地区判断：EU/UK（GDPR 地区）返回 'eu'，其他返回 'other'
export function getRegion(): 'eu' | 'other' {
  return EU_UK_COUNTRIES.has(getCountry()) ? 'eu' : 'other';
}
