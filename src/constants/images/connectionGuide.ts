import { countryLocales, type CountryCode } from '@/constants/regions';

const connectionGuideAsset = (fileName: string) => `${process.env.NEXT_PUBLIC_RESOURCE_URL}images/connection-guide/${fileName}`;

/**
 * 连接指南图片统一托管在 CDN 的 images/connection-guide/ 目录。
 * 中文使用 -zh 图，其余语言暂用 -en 图。
 */
export function getConnectionGuideMedia(locale: string) {
  const language = countryLocales[locale as CountryCode] ?? 'en';
  const suffix = language === 'zh' ? 'zh' : 'en';

  return {
    one: connectionGuideAsset('one.webp'),
    xbx: connectionGuideAsset('xbx.webp'),
    direct: connectionGuideAsset(`direct-${suffix}.webp`),
    hub: connectionGuideAsset(`hub-${suffix}.webp`),
    hdmi: connectionGuideAsset(`hdmi-${suffix}.webp`)
  };
}
