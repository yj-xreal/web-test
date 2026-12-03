import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';
import { countryLocales, hreflangCodes, type CountryCode } from '@/constants/regions';

/** SEO 全局常量 */
export const SEO_CONSTANTS = {
  siteName: 'XREAL',
  siteUrl: process.env.SITE_URL || 'https://www.xreal.com',
  twitterSite: '@XREAL_Global',
  defaultLocale: 'en',
  /** 默认 OG/Twitter 分享图（XREAL icon），未显式指定 image 的页面兜底使用 */
  defaultImage: '/og-home.png'
} as const;

/**
 * 页面级 metadata 覆盖参数。
 * 用于 blog/news 等 CMS 动态页面，将 CMS 数据传入覆盖 i18n 默认值。
 */
type SeoOverrides = {
  /** 页面标题，覆盖 i18n meta_title */
  title?: string;
  /** 页面描述，覆盖 i18n meta_description */
  description?: string;
  /** OG/Twitter 分享图 URL（相对路径自动补全 siteUrl） */
  image?: string;
  /** OG type，默认 'website'，文章页传 'article' */
  type?: 'website' | 'article';
  /** og:site_name，默认取 SEO_CONSTANTS.siteName */
  siteName?: string;
};

/** generatePageMetadata 入参 */
type SeoParams = {
  /** 当前语言代码（如 'en'、'jp'、'cn'） */
  locale: string;
  /** 页面路径（不含 locale 前缀），用于构建 canonical URL 和 hreflang */
  path?: string;
  /** i18n namespace，用于读取 meta_title / meta_description */
  namespace: string;
  /** CMS 动态数据覆盖 */
  overrides?: SeoOverrides;
};

/** 将项目内部 locale key 转为标准 hreflang 语言/语言-地区代码（us→en-US、cn→zh…） */
function toHreflangCode(locale: string): string {
  return hreflangCodes[locale as CountryCode] || locale;
}

/**
 * 解析 canonical 归属的 locale。
 * 英文区域变体（/us、/uk、/de-en… 共 11 个）内容与根目录主版本一致，
 * canonical 归一到默认语言主版本以合并权重；其他语言版本 canonical 自指。
 */
function resolveCanonicalLocale(locale: string): string {
  const lang = countryLocales[locale as CountryCode];
  const isEnglishRegionalVariant = locale !== SEO_CONSTANTS.defaultLocale && lang === SEO_CONSTANTS.defaultLocale;
  return isEnglishRegionalVariant ? SEO_CONSTANTS.defaultLocale : locale;
}

/**
 * 构建完整 URL。
 * 默认 locale（en）不带前缀：siteUrl/path
 * 其他 locale 带前缀：siteUrl/locale/path
 */
function buildUrl(locale: string, path?: string): string {
  const base = SEO_CONSTANTS.siteUrl;
  const isDefaultLocale = locale === SEO_CONSTANTS.defaultLocale;
  if (!path || path === '') {
    return isDefaultLocale ? base : `${base}/${locale}`;
  }
  return isDefaultLocale ? `${base}/${path}` : `${base}/${locale}/${path}`;
}

/** 补全图片 URL：相对路径 → 绝对路径；无图片 → undefined */
function resolveImageUrl(image: string | undefined): string | undefined {
  if (!image) {
    return undefined;
  }
  return image.startsWith('/') ? `${SEO_CONSTANTS.siteUrl}${image}` : image;
}

/**
 * 统一生成页面 SEO metadata。
 *
 * 自动输出：title、description、canonical URL、hreflang alternates、
 * Open Graph（og:*）、Twitter Card（twitter:*）。
 *
 * @example
 * // 静态页面
 * generatePageMetadata({ locale: 'en', path: '1s', namespace: '1SPage' })
 *
 * @example
 * // CMS 动态页面
 * generatePageMetadata({
 *   locale,
 *   path: `blog/${slug}`,
 *   namespace: 'HomePage',
 *   overrides: { title: item.title, description: item.desc, type: 'article' }
 * })
 */
export async function generatePageMetadata({ locale, path, namespace, overrides = {} }: SeoParams): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace });

  const translateTitle = t('meta_title');
  const translateDescription = t('meta_description');

  // overrides 优先，其次是 i18n 翻译，都没有则不输出
  const title = overrides.title || (translateTitle !== 'meta_title' ? translateTitle : undefined);
  const description = overrides.description || (translateDescription !== 'meta_description' ? translateDescription : undefined);
  // 英文区域变体 canonical 归一到主版本；其他语言自指（og:url 与 canonical 保持一致）
  const url = buildUrl(resolveCanonicalLocale(locale), path);
  const imageUrl = resolveImageUrl(overrides.image || SEO_CONSTANTS.defaultImage);
  const hasImage = !!imageUrl;

  // 构建 hreflang alternates：每个 locale 输出其语言/语言-地区代码，全站同一套保证互链对称
  const languages: Record<string, string> = {};
  for (const loc of Object.keys(countryLocales)) {
    languages[toHreflangCode(loc)] = buildUrl(loc, path);
  }
  // x-default 不带 locale 前缀，指向默认语言版本的路径
  languages['x-default'] = path ? `${SEO_CONSTANTS.siteUrl}/${path}` : SEO_CONSTANTS.siteUrl;

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages
    },
    openGraph: {
      title,
      description,
      url,
      siteName: overrides.siteName || SEO_CONSTANTS.siteName,
      type: overrides.type || 'website',
      // 有图片才输出 og:image
      ...(hasImage && { images: [{ url: imageUrl }] })
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      site: SEO_CONSTANTS.twitterSite,
      // 有图片才输出 twitter:image
      ...(hasImage && { images: [imageUrl] })
    }
  };
}
