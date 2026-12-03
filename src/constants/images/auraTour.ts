/**
 * /jp/aura-tour 静态素材（COS 桶 xreal-resource-cn-1307891353，经 resource.xreal.com CDN 分发）。
 * 生产/预发走 NEXT_PUBLIC_RESOURCE_URL（= https://resource.xreal.com/www-xreal-com/）；
 * dev 环境该变量指向 minio-test（无本批素材），故回落到 CDN 直连，保证本地预览可见。
 * 文件名含逗号/日文/+，统一 encodeURIComponent。
 */
import type { CityId } from '@/constants/auraTour';

const tourBase = process.env.NODE_ENV === 'development' ? 'https://resource.xreal.com/www-xreal-com/' : process.env.NEXT_PUBLIC_RESOURCE_URL;

const tourAsset = (fileName: string) => `${tourBase}images/aura-tour/${encodeURIComponent(fileName)}`;

/** /jp/aura 技术卡素材（规格画廊复用）；与 aura 页共用 COS 目录，但不依赖其常量导出 */
const auraMediaAsset = (fileName: string) => `${tourBase}images/aura/${encodeURIComponent(fileName)}`;

/** 首屏数字人视频（4K/10.6s，尾段黑帧后文字入场）与第 2 屏城市演示视频 */
export const AURA_TOUR_VIDEOS = {
  hero: `${tourBase}images/aura-tour/aura-tour-human-jp.mp4`,
  /** 移动端竖屏版本（< =768px 时替换桌面 4K 成片） */
  heroMobile: `${tourBase}images/aura-tour/aura-tour-human-jp-mobile.mp4`,
  city: `${tourBase}images/aura-tour/aura-tour-city-jp.mp4`
};

export const AURA_TOUR_IMAGES: {
  city: Record<CityId, { desktop: string; mobile: string }>;
  steps: string[];
  /** 到场者限定特典套装 */
  bundle: string;
  /** SNS 奖品礼盒 */
  novelty: string;
  oneProPlus: string;
  /** 第 7 屏 X 贴文截图（407×853 长图，卡片内滚动查看） */
  tweetPost: string;
  openVenue: { desktop: string; mobile: string };
  popup: { desktop: string };
} = {
  city: {
    fukuoka: { desktop: tourAsset('City_Fukuoka_Desktop.webp'), mobile: tourAsset('City_Fukuoka_Mobile.webp') },
    tokyo: { desktop: tourAsset('City_Tokyo_Desktop.webp'), mobile: tourAsset('City_Tokyo_Mobile.webp') },
    osaka: { desktop: tourAsset('City_Osaka_Desktop.webp'), mobile: tourAsset('City_Osaka_Mobile.webp') }
  },
  steps: [tourAsset('step_1.webp'), tourAsset('step_2.webp'), tourAsset('step_3.webp'), tourAsset('step_4.webp')],
  /** 到场者限定特典：托特包+贴纸纪念品套装 */
  bundle: tourAsset('纪念品.webp'),
  /** SNS 奖品卡：礼盒图标 */
  novelty: tourAsset('20261022-115724.webp'),
  oneProPlus: tourAsset('1pro-plus.webp'),
  tweetPost: tourAsset('x-xreal-jp.webp'),
  openVenue: { desktop: tourAsset('会場_desktop.webp'), mobile: tourAsset('会場_mobile.webp') },
  popup: { desktop: tourAsset('popup_desktop.webp') }
};

/** 第 4 屏规格画廊素材：与 aura 页 TechnologySection 的 9 张 tech 卡一一对应 */
export const AURA_TOUR_SPEC_MEDIA = {
  snapdragonChip: auraMediaAsset('technology-snapdragon-reality-elite-chip.mp4'),
  x1sChip: auraMediaAsset('technology-xreal-x1s-spatial-coprocessor-chip.mp4'),
  androidXr: auraMediaAsset('technology-android-xr-platform.webp'),
  androidXrMobile: auraMediaAsset('technology-android-xr-platform-mobile.webp'),
  geminiAi: auraMediaAsset('technology-gemini-android-xr.webp'),
  splitCompute: auraMediaAsset('technology-split-compute-design.mp4'),
  opticalDisplay: auraMediaAsset('technology-70-degree-optical-see-through-display.mp4'),
  presenceSeeThrough: auraMediaAsset('technology-presence-see-through.webp'),
  electrochromicDimming: auraMediaAsset('technology-electrochromic-dimming.mp4'),
  sensorArray: auraMediaAsset('technology-sensor-array-awareness.mp4')
} as const;
