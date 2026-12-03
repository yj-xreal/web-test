export type HeroButton = {
  id?: string;
  text: string;
  link: string;
  goShop?: boolean;
  shopType?: 'xreal' | 'amazon' | 'xrealshop';
  type?: 'solid' | 'outline';
};

export type HeroProductContent = {
  backgroundSrc?: string;
  backgroundMobileSrc?: string;
  videoSrc?: string;
  videoMobileSrc?: string;
  title: string;
  subtitle?: string;
  desc?: string;
  buttons?: ReadonlyArray<HeroButton>;
};

export type PromoBannerContent = {
  backgroundSrc?: string;
  backgroundMobileSrc?: string;
  videoSrc?: string;
  videoMobileSrc?: string;
  link?: string;
  coverDesktopSrc?: string;
  coverMobileSrc?: string;
};

// 调查问卷订阅号
export type SubscribeFormTypes = {
  email: string;
  showTypeForm: boolean;
  id?: string;
};

export type OnReceiveTypes = {
  onReceive: (inputValue: SubscribeFormTypes) => void;
};

export type ShadowTextProps = {
  h1List?: string[];
  h2List?: string[];
  h1FontSize?: string;
  h1MdFontSize?: string;
  h2FontSize?: string;
  h2MdFontSize?: string;
  ifMiddle?: boolean;
};

// 移动端可以的轮播图
export type SwiperMobileProps = {
  id?: number;
  backgroundSrc?: string;
  backgroundMobileSrc?: string;
  desc?: string;
  title?: string;
  subtitle?: string;
  buttons?: ReadonlyArray<HeroButton>;
};

/** CMS 按钮携带的点击载荷（页面跳转配置） */
export type PageClickTypes = {
  event_name: string;
  custom?: { page_id: number; elements: string };
};

// CMS组件专用
export type CMSButton = {
  text: string;
  link: string;
  buttonIcon?: 'without' | 'amazon' | 'xrealshop' | 'blackxrealshop' | 'blackhonsvr' | 'whitexrealshop' | 'whitehonsvr' | 'tmall' | 'jd';
  buttonType?: 'solid' | 'outline' | 'default' | 'white' | 'dark';
  ifOpenEventTrack?: boolean;
  moduleId?: number;
  moduleName?: string;
  toPageId?: number;
  content?: PageClickTypes;
};

export type CMSHeroProductContent = {
  backgroundSrc?: string;
  backgroundMobileSrc?: string;
  videoSrc?: string;
  videoMobileSrc?: string;
  title: string;
  subtitle?: string;
  desc?: string;
  buttons?: ReadonlyArray<CMSButton>;
};

/**
 * 首页新版 Hero 的一张 slide：与旧 banner 同形的媒体/按钮字段 + Strapi 唯一标识。
 * 按设计稿大标题只有 `title` 一条（`<br>` 或换行断行），没有 subtitle。
 */
export type CMSHeroSlide = Omit<CMSHeroProductContent, 'subtitle'> & {
  /** Strapi documentId，同一条内容跨语言一致，用作 React key */
  documentId: string;
};

/** 面板媒体：PC 一条；`mobileKind/mobileSrc` 为空时手机沿用 PC */
export type CMSLineupPanelMedia = {
  kind: 'image' | 'video';
  src: string;
  mobileKind?: 'image' | 'video';
  mobileSrc?: string;
};

/**
 * 首页 ProductLineup 的一张面板（CMS `home-lineup-panel`）。
 * `title` 是卡片名（圆点与 logo 的 aria-label），`heading` 是卡片上方的浮动标题。
 */
export type CMSProductLineupPanel = {
  /** Strapi documentId，同一条内容跨语言一致，用作 React key */
  documentId: string;
  title: string;
  heading: string;
  logoSrc: string;
  media: ReadonlyArray<CMSLineupPanelMedia>;
  poster?: string;
  textAlign: 'left' | 'center';
  buttons: ReadonlyArray<CMSButton>;
};

/**
 * 首页 ProductCatalog 的一张产品卡（CMS 组件 `homepage.catalog-product`）。
 * 名称与产品图是卡片骨架，缺任一项的条目在 service 层被跳过；
 * 描述与 logo 是预留字段，当前版式不渲染。
 */
export type CMSCatalogProduct = {
  name: string;
  description?: string;
  imageSrc: string;
  imageAlt?: string;
  logoSrc?: string;
  logoAlt?: string;
  detailLink?: string;
  buyLink?: string;
};

/** 首页 ProductCatalog（CMS 单例 `home-product-catalog`）：模块标题 + 产品列表 */
export type CMSCatalogConfig = {
  title: string;
  products: ReadonlyArray<CMSCatalogProduct>;
};

// Pagination
export type PaginationTypes = {
  currentPage: number;
  totalCount: number;
  pageSize: number;
};

//news & blog
export type ImageTypes = {
  src: string;
  altText?: string;
};

export type PostCardStyleTypes = {
  titlePCFontSize?: string;
  titleMobileFontSize?: string;
  descPCFontSize?: string;
  descMobileFontSize?: string;
  heightPC?: string;
  heightMobile?: string;
  paddingPC?: string;
};

export type PostCardTypes = {
  slug: string;
  pcImgSrc: ImageTypes;
  mobileImgSrc: ImageTypes;
  title: string;
  desc: string;
  createDate: string;
  buttons?: ReadonlyArray<HeroButton>;
  cusStyles?: PostCardStyleTypes;
};

//blog CMS swiper
export type CMSBlogImageTypes = {
  src: string;
  altText?: string;
  name?: string;
};
export type BlogSwiperTypes = {
  blogDetail?: string;
  createDate?: string;
  desc?: string;
  documentId?: string;
  id?: number;
  ifOutLink: boolean;
  mobileImgSrc: CMSBlogImageTypes;
  outLink?: string;
  pcImgSrc: CMSBlogImageTypes;
  title: string;
  slug: string;
  buttons?: ReadonlyArray<HeroButton>;
};
