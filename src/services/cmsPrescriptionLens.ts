import { cmsClient } from './cmsClient';
import { draftMode } from 'next/headers';
import type { PreLensCmsImage, PreLensCmsItem, PreLensItem } from '@/types/preLens';

const toImageUrl = (value: PreLensCmsImage | undefined) => {
  if (!value) return '';
  return typeof value === 'string' ? value : value.url || '';
};

export async function getPrescriptionLens(code?: string | null): Promise<PreLensItem[]> {
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const preLens = cmsClient.collection(`/api/prescription-lenses`);
    const res = await preLens.find({
      status: isDraftMode ? 'draft' : 'published',
      sort: 'updatedAt:desc',
      populate: {
        coverImageSrc: true,
        coverImageMobileSrc: true,
        contents: {
          populate: '*'
        }
      }
    });

    const normalizedCode = code?.trim().toUpperCase() || '';
    const data = res.data as unknown as PreLensCmsItem[];

    const normalizedItems = data.map(item => ({
      id: item.id,
      productName: item.productName,
      coverImageSrc: toImageUrl(item.coverImageSrc),
      coverImageMobileSrc: toImageUrl(item.coverImageMobileSrc),
      contents:
        item.contents?.map(content => ({
          id: content.id,
          countries: content.countries ?? [],
          ifShowButton: content.ifShowButton,
          buttons: content.buttons ?? [],
          description: content.description
        })) ?? []
    }));

    if (!normalizedCode) return normalizedItems;

    const matchedByCode = normalizedItems
      .map(item => ({
        ...item,
        contents: item.contents.filter(content => content.countries.some(country => country.code?.toUpperCase() === normalizedCode))
      }))
      .filter(item => item.contents.length > 0);

    if (matchedByCode.length > 0) return matchedByCode;

    const fallbackEmptyCountries = normalizedItems
      .map(item => ({
        ...item,
        contents: item.contents.filter(content => content.countries.length === 0)
      }))
      .filter(item => item.contents.length > 0);

    return fallbackEmptyCountries;
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] Prescription Lens not found (404).`);
      return [];
    }
    console.error(`[CMS ERROR] getPrescriptionLens()`, error);
    return [];
  }
}

export async function getPrescriptionLensRog(code?: string | null): Promise<PreLensItem[]> {
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const preLens = cmsClient.collection(`/api/prescription-lens-rogs`);

    const res = await preLens.find({
      status: isDraftMode ? 'draft' : 'published',
      sort: 'updatedAt:desc',
      populate: {
        coverImageSrc: true,
        coverImageMobileSrc: true,
        contents: {
          populate: '*'
        }
      }
    });

    const normalizedCode = code?.trim().toUpperCase() || '';
    const data = res.data as unknown as PreLensCmsItem[];

    const normalizedItems = data.map(item => ({
      id: item.id,
      productName: item.productName,
      coverImageSrc: toImageUrl(item.coverImageSrc),
      coverImageMobileSrc: toImageUrl(item.coverImageMobileSrc),
      contents:
        item.contents?.map(content => ({
          id: content.id,
          countries: content.countries ?? [],
          ifShowButton: content.ifShowButton,
          buttons: content.buttons ?? [],
          description: content.description
        })) ?? []
    }));

    if (!normalizedCode) return normalizedItems;

    const matchedByCode = normalizedItems
      .map(item => ({
        ...item,
        contents: item.contents.filter(content => content.countries.some(country => country.code?.toUpperCase() === normalizedCode))
      }))
      .filter(item => item.contents.length > 0);

    if (matchedByCode.length > 0) return matchedByCode;

    const fallbackEmptyCountries = normalizedItems
      .map(item => ({
        ...item,
        contents: item.contents.filter(content => content.countries.length === 0)
      }))
      .filter(item => item.contents.length > 0);

    return fallbackEmptyCountries;
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] Prescription Lens Rog not found (404).`);
      return [];
    }
    console.error(`[CMS ERROR] getPrescriptionLensRog()`, error);
    return [];
  }
}
