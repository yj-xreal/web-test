import { cmsClient } from './cmsClient';
import { getRegionByLocale } from '@/constants/regions';
import { draftMode } from 'next/headers';

function getCMSLocale(locale: string): string {
  const supportedLocales = ['de', 'it', 'fr'];
  return supportedLocales.includes(locale) ? locale : 'en';
}

export async function getProductSupportData(locale: string) {
  if (!locale) return null;
  const region = getRegionByLocale(locale);
  const lang = getCMSLocale(locale);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const xrealNews = cmsClient.collection(`/api/${region}-product-supports`);
    const res = await xrealNews.find({
      sort: 'order:asc',
      status: isDraftMode ? 'draft' : 'published',
      locale: lang,
      populate: '*'
    });

    return {
      data: (
        res.data as unknown as {
          id: number;
          slug: string;
          productName: string;
          order: number;
          createDate?: string;
          productImage: { url?: string; alternativeText?: string; name?: string };
          types: { name?: string }[];
        }[]
      ).map(item => ({
        id: item.id,
        slug: item.slug,
        productName: item.productName,
        order: item.order,
        createDate: item.createDate ?? '',
        productImageSrc: {
          src: item.productImage?.url ?? '',
          altText: item.productImage?.alternativeText,
          name: item.productImage?.name
        },
        types: item.types.map(type => type.name ?? '')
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
      console.warn(`[CMS] XREAL Product Support Data for "${region}" not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getProductSupportData(${region})`, error);
    return null;
  }
}
