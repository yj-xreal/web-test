import { defineRouting } from 'next-intl/routing';
import { countryLocales } from '@/constants/regions';

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: Object.keys(countryLocales),
  defaultLocale: 'en',
  localePrefix: 'as-needed',
  localeDetection: false,
  // 响应头 hreflang 输出的是国家码（us/cn/de-en…），非 BCP 47 语言码，会被 Lighthouse/搜索引擎判无效；
  // 正确的语言码 alternate 由 generatePageMetadata（Next Metadata API）输出到 HTML head，这里直接关闭
  alternateLinks: false
});
