import { cmsClient } from './cmsClient';
import { getRegionByLocale, countryLocales, CountryCode, getCMSLocaleFromCountry } from '@/constants/regions';
import { draftMode } from 'next/headers';

function getCMSLocale(locale: string): string {
  const supportedLocales = ['de', 'it', 'fr'];
  return supportedLocales.includes(locale) ? locale : 'en';
}

// News list
export async function getXrealNews(locale: string, page: number = 1, pageSize: number = 16) {
  if (!locale) return null;
  const region = getRegionByLocale(locale);
  const lang = getCMSLocale(locale);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const xrealNews = cmsClient.collection(`/api/${region}-xreal-newses`);
    const res = await xrealNews.find({
      sort: 'updatedAt:desc',
      status: isDraftMode ? 'draft' : 'published',
      locale: lang,
      populate: '*',
      pagination: {
        page,
        pageSize
      }
    });
    return {
      data: (
        res.data as unknown as {
          id: number;
          slug: string;
          title: string;
          desc?: string;
          createDate?: string;
          coverImageSrc?: { url?: string; alternativeText?: string; name?: string };
          coverImageMobileSrc?: { url?: string; alternativeText?: string; name?: string };
          newsDetail?: string;
          ifOutLink?: boolean;
          outLink?: string;
          documentId?: string;
        }[]
      ).map(item => ({
        id: item.id,
        slug: item.slug,
        title: item.title,
        desc: item.desc ?? '',
        createDate: item.createDate ?? '',
        pcImgSrc: {
          src: item.coverImageSrc?.url ?? '',
          altText: item.coverImageSrc?.alternativeText,
          name: item.coverImageSrc?.name
        },
        mobileImgSrc: {
          src: item.coverImageMobileSrc?.url ?? '',
          altText: item.coverImageMobileSrc?.alternativeText,
          name: item.coverImageMobileSrc?.name
        },
        newsDetail: item.newsDetail,
        ifOutLink: item.ifOutLink ?? false,
        outLink: item.outLink ?? '',
        documentId: item.documentId
      })),
      pagination: {
        currentPage: res.meta.pagination?.page ?? 1,
        totalCount: res.meta.pagination?.total ?? 0,
        pageSize: res.meta.pagination?.pageSize ?? 10
      }
    };
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] XREAL News for "${region}" not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getXrealNews(${region})`, error);
    return null;
  }
}

// News detail
export async function getXrealNewsDetail(locale: string, slug?: string) {
  if (!locale) return null;
  const region = getRegionByLocale(locale);
  const lang = getCMSLocale(locale);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const newsDetail = cmsClient.collection(`/api/${region}-xreal-newses`);
    const res = await newsDetail.find({
      filters: { slug: { $eq: slug } },
      status: isDraftMode ? 'draft' : 'published',
      locale: lang,
      populate: '*'
    });
    return res.data || [];
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] XREAL News Detail for "${region}" not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getXrealNewsDetail(${region})`, error);
    return null;
  }
}

// 获取筛选的news数据
export async function getAllNewsData(locale: string) {
  if (!locale) return null;
  const region = getRegionByLocale(locale);
  const lang = getCMSLocale(locale);
  try {
    const allNewsData = cmsClient.collection(`/api/${region}-xreal-newses`);
    const res = await allNewsData.find({
      sort: 'updatedAt:desc',
      locale: lang,
      pagination: {
        pageSize: 999999
      }
    });
    return res.data || [];
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] XREAL All News for "${region}" not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getAllNewsData(${region})`, error);
    return null;
  }
}

// 获取 blog list 页面数据
export async function getBlogPageData(locale: string, page: number = 1, pageSize: number = 16) {
  if (!locale) return null;
  const lang = getCMSLocaleFromCountry(locale as CountryCode);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const blogs = cmsClient.collection(`/api/blog-pages`);
    const res = await blogs.find({
      sort: 'updatedAt:desc',
      status: isDraftMode ? 'draft' : 'published',
      locale: lang,
      populate: {
        blog: {
          populate: '*'
        }
      },
      pagination: {
        page,
        pageSize
      }
    });
    return {
      data: (
        res.data as unknown as {
          blog: {
            id: number;
            slug: string;
            title: string;
            desc?: string;
            createDate?: string;
            coverImageSrc?: { url?: string; alternativeText?: string; name?: string };
            coverImageMobileSrc?: { url?: string; alternativeText?: string; name?: string };
            blogDetail?: string;
            ifOutLink?: boolean;
            outLink?: string;
            documentId?: string;
          };
        }[]
      ).map(item => ({
        id: item.blog?.id,
        slug: item.blog?.slug,
        title: item.blog?.title,
        desc: item.blog?.desc ?? '',
        createDate: item.blog?.createDate ?? '',
        pcImgSrc: {
          src: item.blog?.coverImageSrc?.url ?? '',
          altText: item.blog?.coverImageSrc?.alternativeText,
          name: item.blog?.coverImageSrc?.name
        },
        mobileImgSrc: {
          src: item.blog?.coverImageMobileSrc?.url ?? '',
          altText: item.blog?.coverImageMobileSrc?.alternativeText,
          name: item.blog?.coverImageMobileSrc?.name
        },
        blogDetail: item.blog?.blogDetail,
        ifOutLink: item.blog?.ifOutLink ?? false,
        outLink: item.blog?.outLink ?? '',
        documentId: item.blog?.documentId
      })),
      pagination: {
        currentPage: res.meta.pagination?.page ?? 1,
        totalCount: res.meta.pagination?.total ?? 0,
        pageSize: res.meta.pagination?.pageSize ?? 10
      }
    };
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] XREAL Blog for "${lang}" not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getBlog(${lang})`, error);
    return null;
  }
}

// 获取 blog 详情数据
export async function getBlogDetail(locale: string, slug?: string) {
  if (!locale) return null;
  const language = countryLocales[locale as CountryCode];
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const blogs = cmsClient.collection(`/api/blogs`);
    const res = await blogs.find({
      filters: { slug: { $eq: slug } },
      status: isDraftMode ? 'draft' : 'published',
      locale: language,
      populate: '*'
    });
    console.log('🌊[CMS] getBlogDetail', slug, language, res);
    return res.data || [];
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] XREAL Blog "${slug}" not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getBlogDetail(${slug})`, error);
    return null;
  }
}

//获取筛选的blog数据
export async function getAllBlogsData(locale: string) {
  if (!locale) return null;
  const lang = getCMSLocaleFromCountry(locale as CountryCode);
  try {
    const blogs = cmsClient.collection(`/api/blog-pages`);
    const res = await blogs.find({
      sort: 'updatedAt:desc',
      locale: lang,
      pagination: {
        pageSize: 999999
      }
    });
    return res.data || [];
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] XREAL Blog for "${lang}" not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getAllBlogsData(${lang})`, error);
    return null;
  }
}
