import { draftMode } from 'next/headers';
import { cmsClient } from './cmsClient';
import { getCMSLocaleFromCountry, type CountryCode } from '@/constants/regions';
import type { ConnectionGuideData, ConnectionGuideDevice, ConnectionGuideDeviceType, ConnectionGuideStatus } from '@/types';

const DEVICE_TYPES: ReadonlySet<string> = new Set(['phone', 'desktop', 'laptop', 'tablet', 'handheld']);
const CONNECTION_STATUSES: ReadonlySet<string> = new Set(['DIRECT', 'XREAL_HUB', 'HDMI_TO_USB_C', 'NONE']);

type RawDevice = {
  documentId?: string;
  deviceType?: string;
  brand?: string;
  model?: string;
  note?: string;
  connectionStatus?: string;
  hubBuyButton?: ConnectionGuideDevice['hubBuyButton'];
};

function normalizeDevice(item: RawDevice): ConnectionGuideDevice | null {
  if (
    typeof item.documentId !== 'string' ||
    typeof item.deviceType !== 'string' ||
    !DEVICE_TYPES.has(item.deviceType) ||
    typeof item.brand !== 'string' ||
    typeof item.model !== 'string' ||
    typeof item.connectionStatus !== 'string' ||
    !CONNECTION_STATUSES.has(item.connectionStatus)
  ) {
    return null;
  }

  return {
    documentId: item.documentId,
    deviceType: item.deviceType as ConnectionGuideDeviceType,
    brand: item.brand,
    model: item.model,
    note: typeof item.note === 'string' ? item.note : '',
    connectionStatus: item.connectionStatus as ConnectionGuideStatus,
    hubBuyButton: item.hubBuyButton ?? null
  };
}

function sortDevices(devices: ConnectionGuideDevice[]): ConnectionGuideDevice[] {
  return [...devices].sort((a, b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model));
}

const PAGE_SIZE = 100;

type DeviceListResponse = {
  data?: RawDevice[];
  meta?: {
    pagination?: {
      pageCount?: number;
    };
  };
};

async function fetchDevicePage(language: string, isDraftMode: boolean, page: number): Promise<DeviceListResponse> {
  return (await cmsClient.collection('/api/connection-guide-devices').find({
    locale: language,
    status: isDraftMode ? 'draft' : 'published',
    sort: ['brand:asc', 'model:asc'],
    pagination: { page, pageSize: PAGE_SIZE },
    populate: { hubBuyButton: true }
  })) as DeviceListResponse;
}

export async function getConnectionGuideDevices(locale: string): Promise<ConnectionGuideData> {
  const language = getCMSLocaleFromCountry(locale as CountryCode);
  const { isEnabled: isDraftMode } = await draftMode();

  try {
    const rawDevices: RawDevice[] = [];
    let page = 1;
    let pageCount = 1;

    // Strapi 单页上限 100，按 pageCount 拉全量，避免品牌字母序靠后的数据被截断。
    do {
      const res = await fetchDevicePage(language, isDraftMode, page);
      rawDevices.push(...(res.data ?? []));
      pageCount = res.meta?.pagination?.pageCount ?? 1;
      page += 1;
    } while (page <= pageCount);

    const devices = sortDevices(rawDevices.map(normalizeDevice).filter((item): item is ConnectionGuideDevice => item !== null));

    return { devices };
  } catch (error) {
    console.error('[CMS ERROR] getConnectionGuideDevices', error);
  }

  return { devices: [] };
}
