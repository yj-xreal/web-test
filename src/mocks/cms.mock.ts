/**
 * 脚手架专用的 CMS 假数据。
 *
 * 只在 `CMS_MOCK !== 'false'` 时由 `src/services/cms.ts` 调用，线上不会命中。
 * 这样做的目的：`src/app/[locale]/page.tsx` 与首页组件保持与 xreal-site 逐字一致，
 * 设计侧不需要 CMS、不需要任何密钥也能看到完整首页。
 *
 * 迁移时本目录不会进入 xreal-site，页面里也不会残留任何 mock 痕迹。
 */
import type { CMSCatalogConfig, CMSHeroSlide, CMSProductLineupPanel } from '@/types';

const RESOURCE_BASE = (process.env.NEXT_PUBLIC_RESOURCE_URL ?? 'https://resource.xreal.com/www-xreal-com/').replace(/\/?$/, '/');
const asset = (file: string) => `${RESOURCE_BASE}images/home-2026/${file}`;

export function isCmsMockEnabled(): boolean {
  return process.env.CMS_MOCK !== 'false';
}

const HERO_SLIDES: CMSHeroSlide[] = [
  {
    documentId: 'mock-hero-1',
    title: 'XREAL One Pro',
    desc: 'A spatial display you can put in your pocket.',
    backgroundSrc: asset('hero-1s-poster.webp'),
    buttons: [{ text: 'Learn more', link: '/' }]
  }
];

const LINEUP_PANELS: CMSProductLineupPanel[] = [
  {
    documentId: 'mock-lineup-xbx',
    title: 'XREAL xbx A01 Plus',
    heading: 'Play beyond screens',
    logoSrc: asset('lineup-logo-xbx-a01-plus.svg'),
    media: [{ kind: 'image', src: asset('header-menu-xbx-a01-plus.png') }],
    textAlign: 'left',
    buttons: [{ text: 'Learn more', link: '/' }]
  },
  {
    documentId: 'mock-lineup-aura',
    title: 'XREAL AURA',
    heading: 'Spatial, by design',
    logoSrc: asset('lineup-logo-xreal-aura.svg'),
    media: [{ kind: 'image', src: asset('aura-intro-product.webp') }],
    textAlign: 'center',
    buttons: [{ text: 'Learn more', link: '/' }]
  }
];

const CATALOG: CMSCatalogConfig = {
  title: 'Explore the lineup',
  products: [
    {
      name: 'XREAL One Pro',
      imageSrc: asset('scenes-thumb-desk.webp'),
      detailLink: '/',
      buyLink: '/'
    },
    {
      name: 'XREAL AURA',
      imageSrc: asset('aura-intro-product.webp'),
      detailLink: '/',
      buyLink: '/'
    }
  ]
};

export async function getMockHomeHero(_locale: string): Promise<CMSHeroSlide[]> {
  return HERO_SLIDES;
}

export async function getMockProductLineup(_locale: string): Promise<CMSProductLineupPanel[]> {
  return LINEUP_PANELS;
}

export async function getMockHomeProductCatalog(_locale: string): Promise<CMSCatalogConfig> {
  return CATALOG;
}

/** 404 贴纸：脚手架不提供素材，返回空数组让页面走默认视觉。 */
export async function getMock404Sticker(): Promise<string[]> {
  return [];
}
