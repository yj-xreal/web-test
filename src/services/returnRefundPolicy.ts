import { countryLocales, CountryCode } from '@/constants/regions';

const REVALIDATE_SECONDS = 60;
const REQUEST_TIMEOUT_MS = 10_000;

/** WEB 包：ai.nreal.web，PackageEnum code 0；可用环境变量覆盖 */
const DEFAULT_PACKAGE_NAME = 'ai.nreal.web';
const DEFAULT_PACKAGE_CODE = '0';

/**
 * 退换货政策按站点 locale 映射到 admin 协议接口的 country。
 * `en`（Global）默认按 US 处理。
 */
const COUNTRY_BY_LOCALE: Record<CountryCode, string> = {
  en: 'US',
  us: 'US',
  uk: 'GB',
  cn: 'CN',
  jp: 'JP',
  kr: 'KR',
  th: 'TH',
  de: 'DE',
  'de-en': 'DE',
  fr: 'FR',
  'fr-en': 'FR',
  it: 'IT',
  'it-en': 'IT',
  'cz-en': 'CZ',
  'nl-en': 'NL',
  'es-en': 'ES',
  au: 'AU',
  ca: 'CA'
};

type FetchInit = RequestInit & { next?: { revalidate: number } };

/**
 * 退换货政策正文：从 admin 协议接口（fileType=3）取 md 地址，再取正文。
 *
 * - 国家由站点 locale 映射；语言沿用 countryLocales；
 * - 包名来自服务端环境变量 RETURN_REFUND_PACKAGE_NAME（后台提供后配置）；
 * - 无跨国家/语言回退：未配置或无文档返回 null，由页面呈现 File not found。
 */
export async function getReturnRefundPolicy(locale: CountryCode): Promise<{ content: string } | null> {
  const packageName = process.env.RETURN_REFUND_PACKAGE_NAME?.trim() || DEFAULT_PACKAGE_NAME;
  const packageCode = process.env.RETURN_REFUND_PACKAGE_CODE?.trim() || DEFAULT_PACKAGE_CODE;

  const country = COUNTRY_BY_LOCALE[locale];
  const lang = countryLocales[locale];
  if (!country || !lang) return null;

  const isCN = country === 'CN';
  const baseURL = (isCN ? process.env.NEXT_PUBLIC_API_CN_BASE_URL : process.env.NEXT_PUBLIC_API_BASE_URL)?.replace(/\/$/, '');
  if (!baseURL) {
    console.error('[return-refund-policy] 协议接口 base URL 未配置');
    return null;
  }

  const headers: Record<string, string> = {
    // 后端 I18nApiController 按 code 判断返回 md 还是旧 H5，这里传 code（WEB 包 = 0）
    'X-NR-PackageName': packageCode,
    'X-NR-LANG': lang
  };
  if (isCN) headers['X-NR-AppVersionCode'] = '0';

  try {
    const query = new URLSearchParams({ country, fileType: '3' });
    const res = await fetch(`${baseURL}/nebula/v1/isc/i18n/policy?${query.toString()}`, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      next: { revalidate: REVALIDATE_SECONDS }
    } as FetchInit);

    if (!res.ok) {
      console.warn(`[return-refund-policy] 协议接口失败 ${locale}: ${res.status} ${res.statusText}`);
      return null;
    }

    const json = (await res.json()) as { code?: number; data?: { url?: string } | null };
    const mdURL = json.code === 200 ? json.data?.url : undefined;
    if (!mdURL) {
      console.warn(`[return-refund-policy] 未取到文档 ${locale}: ${packageName}(${packageCode}) ${country}/${lang}`);
      return null;
    }

    const mdRes = await fetch(mdURL, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      next: { revalidate: REVALIDATE_SECONDS }
    } as FetchInit);
    if (!mdRes.ok) {
      console.warn(`[return-refund-policy] md 文件请求失败 ${mdURL}: ${mdRes.status}`);
      return null;
    }

    const content = await mdRes.text();
    return content ? { content } : null;
  } catch (error) {
    console.error(`[return-refund-policy] 请求异常 ${locale}:`, error);
    return null;
  }
}
