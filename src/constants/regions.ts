export const globalRegionCode = 'en';
export const REGION_KEY = 'region_code';
// 切换国家语言 UI 用
export const regionsData = {
  Europe: [
    {
      region: 'uk',
      regionText: 'United Kingdom',
      lang: 'en',
      langText: 'English'
    },
    {
      region: 'de',
      regionText: 'Deutschland',
      lang: 'de',
      langText: 'Deutsch'
    },
    { region: 'de-en', regionText: 'Germany', lang: 'en', langText: 'English' },
    { region: 'fr', regionText: 'France', lang: 'fr', langText: 'Français' },
    { region: 'fr-en', regionText: 'France', lang: 'en', langText: 'English' },
    { region: 'it', regionText: 'Italia', lang: 'it', langText: 'Italiano' },
    { region: 'it-en', regionText: 'Italy', lang: 'en', langText: 'English' },
    { region: 'cz-en', regionText: 'Czechia', lang: 'cz', langText: 'English' },
    {
      region: 'nl-en',
      regionText: 'Netherlands',
      lang: 'nl',
      langText: 'English'
    },
    { region: 'es-en', regionText: 'Spain', lang: 'es', langText: 'English' }
  ],
  Asia: [
    { region: 'cn', regionText: '中国', lang: 'zh', langText: '简体中文' },
    { region: 'jp', regionText: '日本', lang: 'ja', langText: '日本語' },
    { region: 'kr', regionText: '대한민국', lang: 'ko', langText: '한국어' },
    { region: 'th', regionText: 'ประเทศไทย', lang: 'th', langText: 'ภาษาไทย' }
  ],
  'North America': [
    {
      region: 'us',
      regionText: 'United States',
      lang: 'en',
      langText: 'English'
    },
    {
      region: 'ca',
      regionText: 'Canada',
      lang: 'en',
      langText: 'English'
    }
  ],
  Oceania: [
    {
      region: 'au',
      regionText: 'Australia',
      lang: 'en',
      langText: 'English'
    }
  ],
  Global: [
    {
      region: globalRegionCode,
      regionText: 'Global',
      lang: 'en',
      langText: 'English'
    }
  ]
};

// 国际化逻辑用
export const countryLocales = {
  en: 'en',
  us: 'en',
  cn: 'zh',
  jp: 'ja',
  kr: 'ko',
  th: 'th',
  uk: 'en',
  de: 'de',
  'de-en': 'en',
  fr: 'fr',
  'fr-en': 'en',
  it: 'it',
  'it-en': 'en',
  'cz-en': 'en',
  'nl-en': 'en',
  'es-en': 'en',
  au: 'en',
  ca: 'en'
} as const;

export type CountryCode = keyof typeof countryLocales;
export type LocaleCode = (typeof countryLocales)[CountryCode];

// hreflang 输出用：英文区域变体声明为 en-XX（区域分发），其他语言输出纯语言码（uk 例外为 GB）
export const hreflangCodes: Record<CountryCode, string> = {
  en: 'en',
  us: 'en-US',
  uk: 'en-GB',
  au: 'en-AU',
  ca: 'en-CA',
  'de-en': 'en-DE',
  'fr-en': 'en-FR',
  'it-en': 'en-IT',
  'es-en': 'en-ES',
  'nl-en': 'en-NL',
  'cz-en': 'en-CZ',
  cn: 'zh',
  jp: 'ja',
  kr: 'ko',
  th: 'th',
  de: 'de',
  fr: 'fr',
  it: 'it'
};

export const isoToCountryKey: Record<string, CountryCode> = {
  US: 'us',
  GB: 'uk',
  CN: 'cn',
  JP: 'jp',
  KR: 'kr',
  TH: 'th',
  DE: 'de',
  FR: 'fr',
  IT: 'it',
  CZ: 'cz-en',
  NL: 'nl-en',
  ES: 'es-en',
  AU: 'au',
  CA: 'ca'
};

// 大区分类，CMS用
export type Region = 'jp' | 'cn' | 'us' | 'eu' | 'global';

export function getRegionByLocale(locale: string): Region {
  switch (locale) {
    case 'jp':
    case 'cn':
    case 'us':
      return locale;
    case 'au':
    case 'ca':
      return 'us';
    default: {
      const euLocales = ['de', 'fr', 'it', 'uk', 'de-en', 'fr-en', 'it-en', 'cz-en', 'nl-en', 'es-en'];
      return euLocales.includes(locale) ? 'eu' : 'global';
    }
  }
}

// CMS 国家语言对应关系
type CMSOutputLocale = 'de' | 'it' | 'fr' | 'zh' | 'ja' | 'ko' | 'th' | 'en' | 'en-US' | 'en-GB' | 'en-EU' | 'en-AU' | 'en-CA';
export function getCMSLocaleFromCountry(urlCountry: CountryCode = 'en'): CMSOutputLocale {
  const map: Record<CountryCode, CMSOutputLocale> = {
    en: 'en',
    us: 'en-US',
    uk: 'en-GB',
    cn: 'zh',
    de: 'de',
    it: 'it',
    fr: 'fr',
    jp: 'ja',
    th: 'th',
    kr: 'ko',
    'de-en': 'en-EU',
    'fr-en': 'en-EU',
    'it-en': 'en-EU',
    'cz-en': 'en-EU',
    'nl-en': 'en-EU',
    'es-en': 'en-EU',
    au: 'en-AU',
    ca: 'en-CA'
  };

  return map[urlCountry] ?? 'en';
}

//订阅
export const footerEmailList = {
  en: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=UacNcq&g=WMd2dW',
  cn: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=UacNcq&g=WMd2dW',
  us: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=UacNcq&g=WMd2dW',
  jp: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=VsLX99&g=WVD2QV',
  kr: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=UacNcq&g=WMd2dW',
  th: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=UacNcq&g=WMd2dW',
  de: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=SYB2PG&g=Yd6Sck',
  'de-en': 'https://manage.kmail-lists.com/subscriptions/subscribe?a=SYB2PG&g=Yd6Sck',
  uk: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=R5SSQd&g=UqXAk5',
  fr: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=SYB2PG&g=Yd6Sck',
  'fr-en': 'https://manage.kmail-lists.com/subscriptions/subscribe?a=SYB2PG&g=Yd6Sck',
  it: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=SYB2PG&g=Yd6Sck',
  'it-en': 'https://manage.kmail-lists.com/subscriptions/subscribe?a=SYB2PG&g=Yd6Sck',
  'nl-en': 'https://manage.kmail-lists.com/subscriptions/subscribe?a=SYB2PG&g=Yd6Sck',
  'cz-en': 'https://manage.kmail-lists.com/subscriptions/subscribe?a=SYB2PG&g=Yd6Sck',
  'es-en': 'https://manage.kmail-lists.com/subscriptions/subscribe?a=SYB2PG&g=Yd6Sck',
  au: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=UacNcq&g=WMd2dW',
  ca: 'https://manage.kmail-lists.com/subscriptions/subscribe?a=UacNcq&g=WMd2dW'
};
