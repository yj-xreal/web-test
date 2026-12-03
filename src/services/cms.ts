import { cmsClient } from './cmsClient';
import { getRegionByLocale, CountryCode, getCMSLocaleFromCountry } from '@/constants/regions';
import countries from '@/constants/countries';
import { draftMode } from 'next/headers';
import type {
  CMSButton,
  CMSCatalogConfig,
  CMSCatalogProduct,
  CMSHeroProductContent,
  CMSHeroSlide,
  CMSLineupPanelMedia,
  CMSProductLineupPanel,
  CountryData,
  OnlineGuide
} from '@/types';

import { isCmsMockEnabled, getMock404Sticker, getMockHomeHero, getMockProductLineup, getMockHomeProductCatalog } from '@/mocks/cms.mock';

function fixMediaUrl(url: string) {
  const CMS_BASE_URL = process.env.STRAPI_URL;
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  return `${CMS_BASE_URL}${url}`;
}

// 活动位
export async function getPromoBanner(locale: string) {
  if (!locale) return null;
  const region = getRegionByLocale(locale);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const promoBanner = cmsClient.single(`/api/${region}-promo-banner`);
    const res = await promoBanner.find({
      status: isDraftMode ? 'draft' : 'published',
      populate: {
        banner: {
          populate: '*'
        }
      }
    });
    const item = res.data?.banner;
    if (!item) return null;
    return {
      id: item.id,
      backgroundSrc: fixMediaUrl(item.background?.url),
      backgroundMobileSrc: fixMediaUrl(item.backgroundMobile?.url),
      videoSrc: fixMediaUrl(item.video?.url),
      videoMobileSrc: fixMediaUrl(item.videoMobile?.url),
      link: item.link
    };
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] Promo banner for "${region}" not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getPromoBanner(${region})`, error);
    return null;
  }
}

// 首屏轮播位（新版）
export async function getHomeBanner(locale: string) {
  if (!locale) return null;
  const lang = getCMSLocaleFromCountry(locale as CountryCode);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const homeBannerSlides = cmsClient.collection(`/api/home-banner-slides`);
    const res = await homeBannerSlides.find({
      status: isDraftMode ? 'draft' : 'published',
      locale: lang,
      populate: {
        banner: {
          populate: ['background', 'backgroundMobile', 'buttons']
        }
      },
      sort: ['order:asc']
    });
    const data = res.data as unknown as {
      banner: {
        id: number;
        background?: { url?: string };
        backgroundMobile?: { url?: string };
        title?: string;
        subtitle?: string;
        desc?: string;
        buttons: {
          id: number;
          text: string;
          link: string;
          buttonIcon?: string;
          buttonType?: string;
          ifOpenEventTrack?: boolean;
          moduleId?: number | string;
          moduleName?: string;
          toPageId?: number | string;
        }[];
      };
      order: number;
    }[];
    if (!data || !Array.isArray(data)) return null;
    return data
      .map(item => {
        if (!item.banner) return null;
        const buttons = (item.banner.buttons ?? []).map(button => {
          const icon = button.buttonIcon;
          const type = button.buttonType;
          const mappedIcon: 'without' | 'amazon' | 'xrealshop' | undefined = icon === 'amazon' || icon === 'xrealshop' || icon === 'without' ? icon : undefined;
          const mappedType: 'solid' | 'outline' | undefined = type === 'solid' || type === 'outline' ? type : undefined;
          return {
            text: button.text,
            link: button.link,
            buttonIcon: mappedIcon,
            buttonType: mappedType,
            ifOpenEventTrack: button.ifOpenEventTrack === true,
            moduleId: Number(button.moduleId ?? 0),
            moduleName: button.moduleName ?? '',
            toPageId: Number(button.toPageId ?? 0)
          };
        });
        return {
          backgroundSrc: fixMediaUrl(item.banner.background?.url ?? ''),
          backgroundMobileSrc: fixMediaUrl(item.banner.backgroundMobile?.url ?? ''),
          videoSrc: '',
          videoMobileSrc: '',
          title: item.banner.title ?? '',
          subtitle: item.banner.subtitle,
          desc: item.banner.desc,
          buttons
        };
      })
      .filter(<T>(x: T | null | undefined): x is T => x != null);
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] home banner slides not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getHomeBanner()`, error);
    return null;
  }
}

/** CMS 的 `homepage.hero-button` 组件 → 站点 CMSButton（枚举收窄，biginteger 转数字） */
type RawCMSButton = {
  text: string;
  link: string;
  buttonIcon?: CMSButton['buttonIcon'];
  buttonType?: CMSButton['buttonType'];
  ifOpenEventTrack?: boolean;
  moduleId?: number | string;
  moduleName?: string;
  toPageId?: number | string;
};

function toCMSButtons(buttons: ReadonlyArray<RawCMSButton> | undefined): CMSButton[] {
  return (buttons ?? []).map(button => ({
    text: button.text,
    link: button.link,
    buttonIcon: button.buttonIcon,
    buttonType: button.buttonType,
    ifOpenEventTrack: button.ifOpenEventTrack === true,
    moduleId: Number(button.moduleId ?? 0),
    moduleName: button.moduleName ?? '',
    toPageId: Number(button.toPageId ?? 0)
  }));
}

/** hero 媒体：按 mime 落到 BannerCarouseCMS 的四个槽位 key 之一（PC / mobile 各自 image / video） */
function mapHeroMedia(media: { url?: string; mime?: string } | null | undefined, slot: 'desktop' | 'mobile'): Partial<CMSHeroProductContent> {
  const src = fixMediaUrl(media?.url ?? '');
  if (!src) return {};
  const isVideo = Boolean(media?.mime?.startsWith('video/'));
  if (slot === 'desktop') return isVideo ? { videoSrc: src } : { backgroundSrc: src };
  return isVideo ? { videoMobileSrc: src } : { backgroundMobileSrc: src };
}

type RawHeroSlide = {
  documentId: string;
  content?: {
    background?: { url?: string; mime?: string };
    backgroundMobile?: { url?: string; mime?: string };
    title?: string;
    desc?: string;
    buttons?: RawCMSButton[];
  };
};

function toHeroSlide(item: RawHeroSlide): CMSHeroSlide | null {
  if (!item?.content) return null;
  const desktop = mapHeroMedia(item.content.background, 'desktop');
  // PC 端媒体是 hero 首屏与 3D 屏的唯一来源；缺了这张 slide 无法渲染，跳过并提示运营
  if (!desktop.backgroundSrc && !desktop.videoSrc) {
    console.warn(`[CMS] home hero slide "${item.documentId}" has no desktop media; skipped.`);
    return null;
  }
  return {
    documentId: item.documentId,
    ...desktop,
    ...mapHeroMedia(item.content.backgroundMobile, 'mobile'),
    title: item.content.title ?? '',
    desc: item.content.desc,
    buttons: toCMSButtons(item.content.buttons)
  };
}

function toHeroSlides(data: RawHeroSlide[] | null | undefined): CMSHeroSlide[] {
  if (!data || !Array.isArray(data)) return [];
  const slides: CMSHeroSlide[] = [];
  for (const item of data) {
    const slide = toHeroSlide(item);
    if (slide) slides.push(slide);
  }
  return slides;
}

// 新版首页 Hero 首屏（home-hero-slide，取代旧 home-banner-slides 的位置）
export async function getHomeHero(locale: string): Promise<CMSHeroSlide[] | null> {
  if (!locale) return null;
  if (isCmsMockEnabled()) return getMockHomeHero(locale);
  const lang = getCMSLocaleFromCountry(locale as CountryCode);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const homeHeroSlides = cmsClient.collection(`/api/home-hero-slides`);
    const res = await homeHeroSlides.find({
      status: isDraftMode ? 'draft' : 'published',
      locale: lang,
      populate: {
        content: {
          populate: ['background', 'backgroundMobile', 'buttons']
        }
      },
      sort: ['order:asc']
    });
    return toHeroSlides(res.data);
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] home hero slides not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getHomeHero()`, error);
    return null;
  }
}

/** 面板媒体：PC 逐条定型，手机按 **索引** 配对；手机缺条目时该条沿用 PC */
function toLineupMedia(
  desktop: ReadonlyArray<{ url?: string; mime?: string }> | null | undefined,
  mobile: ReadonlyArray<{ url?: string; mime?: string }> | null | undefined
): CMSLineupPanelMedia[] {
  const typed = (item?: { url?: string; mime?: string } | null): { kind: 'image' | 'video'; src: string } | null => {
    const src = fixMediaUrl(item?.url ?? '');
    if (!src) return null;
    return { kind: item?.mime?.startsWith('video/') ? 'video' : 'image', src };
  };
  const media: CMSLineupPanelMedia[] = [];
  (desktop ?? []).forEach((item, index) => {
    const pc = typed(item);
    if (!pc) return;
    const phone = typed(mobile?.[index]);
    media.push(phone ? { ...pc, mobileKind: phone.kind, mobileSrc: phone.src } : pc);
  });
  return media;
}

type RawLineupPanel = {
  documentId: string;
  content?: {
    title?: string;
    heading?: string;
    product_logo?: { url?: string; mime?: string } | null;
    media?: { url?: string; mime?: string }[] | null;
    mediaMobile?: { url?: string; mime?: string }[] | null;
    poster?: { url?: string; mime?: string } | null;
    text_align?: string;
    buttons?: RawCMSButton[];
  };
};

function toLineupPanel(item: RawLineupPanel): CMSProductLineupPanel | null {
  const content = item?.content;
  const logoSrc = fixMediaUrl(content?.product_logo?.url ?? '');
  const media = toLineupMedia(content?.media, content?.mediaMobile);
  // logo 与 PC 媒体是面板的骨架；缺任一项这张面板渲染不出来，跳过并提示运营
  if (!content || !logoSrc || media.length === 0) {
    console.warn(`[CMS] home lineup panel "${item.documentId}" has no logo or desktop media; skipped.`);
    return null;
  }
  return {
    documentId: item.documentId,
    title: content.title ?? '',
    heading: content.heading ?? '',
    logoSrc,
    media,
    poster: fixMediaUrl(content.poster?.url ?? '') || undefined,
    textAlign: content.text_align === 'left' ? 'left' : 'center',
    buttons: toCMSButtons(content.buttons)
  };
}

function toLineupPanels(data: RawLineupPanel[] | null | undefined): CMSProductLineupPanel[] {
  if (!data || !Array.isArray(data)) return [];
  const panels: CMSProductLineupPanel[] = [];
  for (const item of data) {
    const panel = toLineupPanel(item);
    if (panel) panels.push(panel);
  }
  return panels;
}

// 新版首页 ProductLineup（home-lineup-panel，取代 wireframe 里 5 张硬编码卡片）
export async function getProductLineup(locale: string): Promise<CMSProductLineupPanel[] | null> {
  if (!locale) return null;
  if (isCmsMockEnabled()) return getMockProductLineup(locale);
  const lang = getCMSLocaleFromCountry(locale as CountryCode);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const homeLineupPanels = cmsClient.collection(`/api/home-lineup-panels`);
    const res = await homeLineupPanels.find({
      status: isDraftMode ? 'draft' : 'published',
      locale: lang,
      populate: {
        content: {
          populate: ['product_logo', 'media', 'mediaMobile', 'poster', 'buttons']
        }
      },
      sort: ['order:asc']
    });
    return toLineupPanels(res.data);
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] home lineup panels not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getProductLineup()`, error);
    return null;
  }
}

type RawCatalogProduct = {
  name?: string;
  description?: string;
  product_image?: { url?: string; alternativeText?: string | null } | null;
  product_logo?: { url?: string; alternativeText?: string | null } | null;
  detail_link?: string | null;
  buy_link?: string | null;
};

type RawCatalogData = {
  title?: string;
  products?: RawCatalogProduct[];
};

function toCatalogProduct(item: RawCatalogProduct): CMSCatalogProduct | null {
  const imageSrc = fixMediaUrl(item?.product_image?.url ?? '');
  const logoSrc = fixMediaUrl(item?.product_logo?.url ?? '');
  // 名称和产品图是卡片的骨架，缺了渲染不出来；描述与 logo 是预留字段，缺了照常出卡。
  if (!item?.name || !imageSrc) {
    console.warn(`[CMS] home catalog product "${item?.name ?? 'unnamed'}" has no name or image; skipped.`);
    return null;
  }
  return {
    name: item.name,
    description: item.description ?? '',
    imageSrc,
    imageAlt: item.product_image?.alternativeText ?? '',
    logoSrc: logoSrc || undefined,
    // 空字符串也算没填 alt：logo 就是产品名，回退到名称而不是留空。
    logoAlt: logoSrc ? item.product_logo?.alternativeText || item.name : undefined,
    detailLink: item.detail_link?.trim() || undefined,
    buyLink: item.buy_link?.trim() || undefined
  };
}

function toCatalogProducts(items: RawCatalogProduct[] | undefined): CMSCatalogProduct[] {
  const products: CMSCatalogProduct[] = [];
  for (const item of items ?? []) {
    const product = toCatalogProduct(item);
    if (product) products.push(product);
  }
  return products;
}

function toCatalogConfig(data: RawCatalogData | null | undefined): CMSCatalogConfig | null {
  if (!data?.title) return null;
  const products = toCatalogProducts(data.products);
  // 标题与产品列表是整段的骨架；列表为空时整段不渲染。
  if (!products.length) return null;
  return { title: data.title, products };
}

// 新版首页最下面商品列表 ProductCatalog（home-product-catalog 单例：模块标题 + 产品列表）
export async function getHomeProductCatalog(locale: string): Promise<CMSCatalogConfig | null> {
  if (!locale) return null;
  if (isCmsMockEnabled()) return getMockHomeProductCatalog(locale);
  const lang = getCMSLocaleFromCountry(locale as CountryCode);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const homeProductCatalog = cmsClient.single('/api/home-product-catalog');
    const res = await homeProductCatalog.find({
      status: isDraftMode ? 'draft' : 'published',
      locale: lang,
      populate: {
        products: {
          populate: ['product_image', 'product_logo']
        }
      }
    });
    return toCatalogConfig(res.data as RawCatalogData | null);
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] home product catalog not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getHomeProductCatalog()`, error);
    return null;
  }
}

// 线下店
export async function getWhereToBuy(): Promise<CountryData[]> {
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const whereToBuy = cmsClient.collection(`/api/where-to-buys`);
    const res = await whereToBuy.find({
      status: isDraftMode ? 'draft' : 'published',
      populate: {
        country_ref: { populate: '*' },
        stores: {
          populate: ['available_products']
        }
      }
    });
    const data = res.data as unknown as {
      id: number;
      // legacy 字段：country 曾是字符串（ISO-2 大写，如 "US"）
      country?: string;
      country_ref?: { name?: string; code?: string };
      stores?: {
        id: number;
        name: string;
        province?: string;
        city?: string;
        address?: string;
        email?: string;
        contact_number?: string;
        latitude: number;
        longitude: number;
        available_products?: {
          documentId: string;
          name: string;
          sort_order?: number;
        }[];
      }[];
    }[];
    return (
      data
        .map(item => {
          // 优先取 country_ref 关系；老数据未关联时，用 legacy 字符串 country（ISO-2）兜底 code，
          // name 从 constants/countries 映射。保证 country_ref 恒为 { name, code }。
          const ref = item.country_ref;
          const code = (ref?.code ?? item.country?.toUpperCase() ?? '').trim();
          const name = ref?.name ?? (code ? (countries.find(c => c.code === code)?.name ?? '') : '');
          return {
            id: item.id,
            country: item.country,
            country_ref: { name, code },
            stores:
              item.stores?.map(s => ({
                id: s.id,
                name: s.name,
                province: s.province,
                city: s.city,
                address: s.address,
                email: s.email,
                contact_number: s.contact_number,
                // 直传不兜底：遗留门店缺坐标时保留空值，前端按 Number.isFinite 容错（只列表不打点）
                latitude: s.latitude,
                longitude: s.longitude,
                available_products: (s.available_products ?? []).map(p => ({
                  documentId: p.documentId,
                  name: p.name,
                  sort_order: p.sort_order
                }))
              })) ?? []
          };
        })
        // 过滤掉无国家码的条目：country_ref 与 legacy country 都为空时 code 为 ''，
        // 多个空 code 会在 FilterSelect 的 <button key={code}> 上撞 key（duplicate key ''），
        // 且无国家的记录本就无法在按国家分组的界面里展示。
        .filter(item => item.country_ref.code)
    );
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] where to buy not found (404).`);
      return [];
    }
    console.error(`[CMS ERROR] getWhereToBuy()`, error);
    return [];
  }
}

// 底部线上购买引导
export async function getWhereToBuyOnlineGuide(locale: string): Promise<OnlineGuide | null> {
  if (!locale) return null;
  const lang = getCMSLocaleFromCountry(locale as CountryCode);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const guide = cmsClient.single('/api/where-to-buy-online-guide');
    const res = await guide.find({
      status: isDraftMode ? 'draft' : 'published',
      locale: lang,
      populate: {
        buttons: {
          populate: '*'
        }
      }
    });
    const data = res.data as unknown as {
      title?: string;
      subtitle?: string;
      buttons?: {
        id: number;
        text: string;
        link: string;
        buttonIcon?: string;
        buttonType?: string;
        ifOpenEventTrack?: boolean;
        moduleId?: number | string;
        moduleName?: string;
        toPageId?: number | string;
      }[];
    };
    if (!data) return null;
    return {
      title: data.title ?? '',
      subtitle: data.subtitle ?? '',
      buttons: (data.buttons ?? []).map((b): CMSButton => {
        const buttonIcon = ['without', 'amazon', 'xrealshop', 'blackxrealshop', 'blackhonsvr', 'whitexrealshop', 'whitehonsvr', 'tmall', 'jd'].includes(
          b.buttonIcon ?? ''
        )
          ? (b.buttonIcon as CMSButton['buttonIcon'])
          : undefined;
        const buttonType = ['solid', 'outline', 'default', 'white'].includes(b.buttonType ?? '') ? (b.buttonType as CMSButton['buttonType']) : undefined;
        return {
          text: b.text,
          link: b.link,
          buttonIcon,
          buttonType,
          ifOpenEventTrack: b.ifOpenEventTrack === true,
          moduleId: Number(b.moduleId ?? 0),
          moduleName: b.moduleName ?? '',
          toPageId: Number(b.toPageId ?? 0)
        };
      })
    };
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn('[CMS] where to buy online guide not found (404).');
      return null;
    }
    console.error('[CMS ERROR] getWhereToBuyOnlineGuide()', error);
    return null;
  }
}

// 支持中心 support
export async function getSupportDetail(locale: string, slug: string) {
  if (!locale) return null;
  const language = getCMSLocaleFromCountry(locale as CountryCode);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const newsDetail = cmsClient.collection(`/api/support-pages`);
    const res = await newsDetail.find({
      filters: { slug: { $eq: slug } },
      status: isDraftMode ? 'draft' : 'published',
      locale: language,
      populate: {
        image: { populate: '*' },
        logo: { populate: '*' },
        videoTutorials: { populate: '*' },
        tutorials: { populate: '*' },
        faqs: { populate: '*' },
        blogs: { populate: '*' },
        manuals: { populate: '*' }
      }
    });
    return res.data.map(item => ({
      image: item.image?.url,
      logo: item.logo?.url,
      title: item.title,
      videoTutorials: item.videoTutorials ?? [],
      tutorials: item.tutorials ?? [],
      faqs: item.faqs ?? [],
      blogs: item.blogs ?? [],
      manuals: item.manuals ?? []
    }));
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] Support Detail not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getSupportDetail(${locale})`, error);
    return null;
  }
}

export async function get404Sticker() {
  if (isCmsMockEnabled()) return getMock404Sticker();
  try {
    const sticker = cmsClient.single(`/api/not-found-sticker`);
    const res = await sticker.find({
      populate: '*'
    });
    const list = res.data?.list;
    if (!list) return null;
    return list.map((item: { url?: string }) => {
      return (item?.url ?? '').replaceAll('`', '').trim();
    });
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] get404Sticker not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] get404Sticker`, error);
    return null;
  }
}

// about page
export async function getAboutData(locale: string) {
  if (!locale) return null;
  const language = getCMSLocaleFromCountry(locale as CountryCode);
  const { isEnabled: isDraftMode } = await draftMode();
  try {
    const aboutPage = cmsClient.single(`/api/about-page`);
    const res = await aboutPage.find({
      status: isDraftMode ? 'draft' : 'published',
      locale: language,
      populate: {
        blogs: {
          populate: {
            blog: {
              populate: {
                coverImageSrc: { populate: '*' },
                coverImageMobileSrc: { populate: '*' }
              }
            }
          }
        },
        milestones: { populate: '*' }
      }
    });
    console.log('getAboutData raw', JSON.stringify(res.data?.blogs, null, 2), JSON.stringify(res.data?.milestones, null, 2));

    // 处理 blogs 数据
    const processedBlogs = (res.data?.blogs ?? []).map(
      (item: {
        id: number;
        blog: {
          id: number;
          slug: string;
          title: string;
          desc?: string;
          createDate?: string;
          coverImageSrc?: { url?: string; alternativeText?: string; name?: string };
          coverImageMobileSrc?: { url?: string; alternativeText?: string; name?: string };
          ifOutLink?: boolean;
          outLink?: string;
          documentId?: string;
        };
      }) => ({
        id: item.id,
        blog: {
          id: item.blog?.id,
          slug: item.blog?.slug ?? '',
          title: item.blog?.title ?? '',
          desc: item.blog?.desc ?? '',
          createDate: item.blog?.createDate ?? '',
          ifOutLink: item.blog?.ifOutLink ?? false,
          outLink: item.blog?.outLink ?? '',
          pcImgSrc: {
            src: item.blog?.coverImageSrc?.url ?? '',
            altText: item.blog?.coverImageSrc?.alternativeText,
            name: item.blog?.coverImageSrc?.name
          },
          mobileImgSrc: {
            src: item.blog?.coverImageMobileSrc?.url ?? '',
            altText: item.blog?.coverImageMobileSrc?.alternativeText,
            name: item.blog?.coverImageMobileSrc?.name
          }
        }
      })
    );

    // 处理 milestones 数据
    const processedMilestones = (res.data?.milestones ?? []).map(
      (item: { year: string; subtitle?: string; events?: { title?: string; description?: string }[] }) => ({
        year: item.year ?? '',
        subtitle: item.subtitle ?? '',
        events: (item.events ?? []).map((event: { title?: string; description?: string }) => ({
          title: event.title ?? '',
          description: event.description ?? ''
        }))
      })
    );

    console.log('getAboutData', processedBlogs, processedMilestones);

    return {
      blogs: processedBlogs,
      milestones: processedMilestones
    };
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] About Data not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getAboutData(${locale})`, error);
    return null;
  }
}

// aura
export async function getAuraStock() {
  try {
    const aura = cmsClient.single(`/api/aura-pages`);
    const res = await aura.find({
      populate: '*'
    });

    const list = res.data ?? [];
    if (!list) return null;
    return list[0]?.stock ?? 0;
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err?.response?.status === 404) {
      console.warn(`[CMS] getAuraStock not found (404).`);
      return null;
    }
    console.error(`[CMS ERROR] getAuraStock`, error);
    return null;
  }
}
