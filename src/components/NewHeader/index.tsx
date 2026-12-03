'use client';

import Image from 'next/image';
import { Fragment, useEffect, useRef, useState, type MouseEvent } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GooeyNav } from './GooeyNav';
import styles from './index.module.scss';
import { useNewHeader } from './NewHeaderContext';
import { useRegion } from '@/hooks/useRegion';
import { useUtm } from '@/hooks/useUtm';
import { buy_link } from '@/constants/constant.js';
import { getHeaderMenuData } from '@/constants/headerData';
import { regionsData, countryLocales, REGION_KEY, globalRegionCode, type CountryCode } from '@/constants/regions';
import type { CategoriesListItem, ProductsItem } from '@/types/header';

function StorefrontIcon() {
  return (
    <svg className="immersive-action-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="m21.9 8.89-1.05-4.37c-.22-.9-1-1.52-1.91-1.52H5.05c-.9 0-1.69.63-1.9 1.52L2.1 8.89c-.24 1.02-.02 2.06.62 2.88.08.11.19.19.28.29V19c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-6.94c.09-.09.2-.18.28-.28.64-.82.87-1.87.62-2.89zm-2.99-3.9 1.05 4.37c.1.42.01.84-.25 1.17-.14.18-.44.47-.94.47-.61 0-1.14-.49-1.21-1.14L16.98 5l1.93-.01zM13 5h1.96l.54 4.52c.05.39-.07.78-.33 1.07-.22.26-.54.41-.95.41-.67 0-1.22-.59-1.22-1.31V5zM8.49 9.52 9.04 5H11v4.69c0 .72-.55 1.31-1.29 1.31-.34 0-.65-.15-.89-.41a1.42 1.42 0 0 1-.33-1.07zm-4.45-.16L5.05 5h1.97l-.58 4.86c-.08.65-.6 1.14-1.21 1.14-.49 0-.8-.29-.93-.47-.27-.32-.36-.75-.26-1.17zM5 19v-6.03c.08.01.15.03.23.03.87 0 1.66-.36 2.24-.95.6.6 1.4.95 2.31.95.87 0 1.65-.36 2.23-.93.59.57 1.39.93 2.29.93.84 0 1.64-.35 2.24-.95.58.59 1.37.95 2.24.95.08 0 .15-.02.23-.03V19H5z" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg className="immersive-action-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95a15.65 15.65 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.92 8zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56A7.987 7.987 0 0 1 5.08 16zm2.95-8H5.08a7.987 7.987 0 0 1 4.33-3.56A15.65 15.65 0 0 0 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z" />
    </svg>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg className="immersive-action-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {open ? (
        <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
      ) : (
        <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />
      )}
    </svg>
  );
}

// The desktop mega menus and the mobile menu render the same categories,
// products and regions; only their layout differs.
function ProductCategoryButtons({ items, activeId, onSelect }: { items: CategoriesListItem[]; activeId: number; onSelect: (key: string, id: number) => void }) {
  return items.map(item => (
    <button
      type="button"
      key={item.id}
      data-active={activeId === item.id}
      aria-pressed={activeId === item.id}
      onMouseEnter={() => onSelect(item.key, item.id)}
      onFocus={() => onSelect(item.key, item.id)}
      onClick={() => onSelect(item.key, item.id)}
    >
      {item.title}
    </button>
  ));
}

function ProductLinks({ items, sizes }: { items: ProductsItem[]; sizes: string }) {
  const t = useTranslations('Header');
  return items.map(item => {
    const content = (
      <>
        <Image src={item.img} alt="" width={200} height={200} unoptimized sizes={sizes} />
        <strong>{item.title}</strong>
        {t(item.desc) ? <span>{t.rich(item.desc, { br: () => <br /> })}</span> : null}
      </>
    );
    // XREAL Hub 等外链卡片用原生 a，站内路径走带 locale 前缀的 Link
    return item.link.startsWith('http') ? (
      <a className="immersive-product-link" href={item.link} key={item.id}>
        {content}
      </a>
    ) : (
      <Link className="immersive-product-link" href={item.link} key={item.id}>
        {content}
      </Link>
    );
  });
}

function LocaleGroups({ activeRegion, onSelect }: { activeRegion: string; onSelect: (region: CountryCode) => void }) {
  return (
    <div className="immersive-locale-groups">
      {Object.entries(regionsData).map(([continent, items]) => (
        <section className="immersive-locale-group" key={continent}>
          <h3>{continent}</h3>
          <div className="immersive-locale-options">
            {items.map(item => (
              <button
                type="button"
                className="immersive-locale-option"
                key={item.region}
                data-active={item.region === activeRegion}
                onClick={() => onSelect(item.region as CountryCode)}
              >
                <strong>{item.regionText}</strong>
                <span>{item.langText}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

type MobileSection = 'products' | 'locale' | null;

// 顶部背景为浅色的页面（如 /aura、/stores 白底）：新 header 默认白字不可见，需切换为深色。
// 匹配剥掉 region 前缀后的首段路由，未来新增浅色页在此追加即可。
const LIGHT_PAGE_ROUTES = new Set([
  '/aura',
  '/stores',
  '/contact-us',
  '/prescription-lens',
  '/eye',
  '/beampro',
  '/return-refund-policy',
  '/privacy-policy',
  '/terms-of-service',
  '/connection-guide'
]);

// 仅二级及以下页面为浅色的路由：其根路径由页面自身管理 header 主题（如 /support 用 SupportHeaderManager），
// 但 /support/1pro-plus、/support/xbxa01、/support/rog-xreal-r1 等二级页顶部为白底，需切深色。
const LIGHT_SUBPAGE_ROUTES = new Set(['/support']);

// GooeyNav 内部是原生 a，站内路径手动补 region 前缀（与 buildRegionPath 的首段逻辑一致）
function withRegionPrefix(region: string, href: string) {
  return region === globalRegionCode ? href : `/${region}${href}`;
}

// 选中态跟随当前路由，而非固定高亮首项；首页/产品页等无匹配时不高亮任何项。
// 用字符循环剥掉尾部斜杠：线性时间、无正则回溯，规避 S5852 ReDoS 风险点。
function normalizePath(path: string) {
  if (path.length <= 1) return path || '/';
  let end = path.length;
  while (end > 1 && path[end - 1] === '/') end--;
  return path.slice(0, end);
}

// 浅色页面：剥掉 region 前缀后首段命中 LIGHT_PAGE_ROUTES 即视为浅色页（如 /de/aura、/ca/stores）；
// 或首段命中 LIGHT_SUBPAGE_ROUTES 且确有下级段（如 /support/xbxa01 算，/support 本身不算）。
function isLightPage(pathname: string) {
  const pathSegments = pathname.split('/').filter(Boolean);
  if (pathSegments[0] in countryLocales) pathSegments.shift();
  const firstSegment = pathSegments[0] ? `/${pathSegments[0]}` : '/';
  if (LIGHT_PAGE_ROUTES.has(firstSegment)) return true;
  return pathSegments.length > 1 && LIGHT_SUBPAGE_ROUTES.has(firstSegment);
}

// 根据当前 region 反查按钮文案
function getButtonLabel(region: string) {
  for (const [, items] of Object.entries(regionsData)) {
    const item = items.find(i => i.region === region);
    if (item) {
      return `${item.regionText} / ${item.langText}`;
    }
  }
  return 'Global / English';
}

function buildRegionPath(pathname: string, nextRegion: CountryCode) {
  const segments = pathname.split('/').filter(Boolean);
  const hasRegionPrefix = segments.length > 0 && segments[0] in countryLocales;

  if (hasRegionPrefix) {
    if (nextRegion === globalRegionCode) {
      segments.shift();
    } else {
      segments[0] = nextRegion;
    }
  } else if (nextRegion !== globalRegionCode) {
    segments.unshift(nextRegion);
  }

  return segments.length > 0 ? `/${segments.join('/')}` : '/';
}

function headerClassName(
  state: { scrolled: boolean; concealed: boolean; mobileOpen: boolean; onLightPage: boolean; productsOpen: boolean; localeOpen: boolean },
  root: string
) {
  let name = 'immersive-header';
  if (state.scrolled) name += ' is-scrolled';
  if (state.concealed && !state.mobileOpen) name += ' is-concealed';
  if (state.onLightPage) name += ' is-on-light';
  if (state.productsOpen) name += ' is-products-open';
  if (state.localeOpen) name += ' is-locale-open';
  return `${name} ${root}`;
}

function headerShellStyle(hidden: boolean) {
  return {
    visibility: hidden ? 'hidden' : 'visible',
    // aura 页的吸顶隐藏由 aura.css 中 html:has(.aura-page-scope) 的页面级规则接管，其他页面不受影响
    transform: hidden ? 'translateY(-100%)' : 'none',
    // 显示方向 visibility 立即生效（参与上滑动画），隐藏方向等滑出后再隐藏
    transition: hidden ? 'transform 0.3s ease, visibility 0s linear 0.3s' : 'transform 0.3s ease'
  } as const;
}

export default function NewHeader() {
  const { hidden } = useNewHeader();
  const t = useTranslations('Header');
  const tPre = useTranslations('PrescriptionLens');
  const region = useRegion();
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const { buildShopifyUrl } = useUtm();
  const { guidesList, categoriesList, productsAll } = getHeaderMenuData({ t, tPre, region });
  const shopUrl = buildShopifyUrl(buy_link[region]['shop']);
  const visibleGuides = guidesList.filter(gItem => !gItem?.hidden);
  const productsIndex = visibleGuides.findIndex(gItem => gItem.key === 'products');
  const routeIndex = visibleGuides.findIndex(gItem => gItem.link && normalizePath(withRegionPrefix(region, gItem.link)) === normalizePath(pathname));
  const onLightPage = isLightPage(pathname);

  const [scrolled, setScrolled] = useState(false);
  const [concealed, setConcealed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<MobileSection>(null);
  const [productsOpen, setProductsOpen] = useState(false);
  const [localeOpen, setLocaleOpen] = useState(false);
  const [categoriesId, setCategoriesId] = useState(1);
  const [categoriesKey, setCategoriesKey] = useState('mostPopular');
  const productsRef = useRef<HTMLDivElement>(null);
  const productsTrigger = useRef<HTMLButtonElement>(null);
  const localeRef = useRef<HTMLDivElement>(null);
  const localeTrigger = useRef<HTMLButtonElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);

  const closeMobile = () => {
    setMobileOpen(false);
    setMobileSection(null);
  };
  const closeMobileOnLink = (event: MouseEvent<HTMLElement>) => {
    if (event.target instanceof Element && event.target.closest('a')) closeMobile();
  };
  // One section expands at a time, like the desktop mega menus.
  const toggleMobileSection = (section: Exclude<MobileSection, null>) => {
    if (section === 'products' && mobileSection !== 'products') {
      setCategoriesId(1);
      setCategoriesKey('mostPopular');
    }
    setMobileSection(current => (current === section ? null : section));
  };
  const selectCategory = (key: string, id: number) => {
    setCategoriesId(id);
    setCategoriesKey(key);
  };

  const handleSelectRegion = (nextRegion: CountryCode) => {
    setProductsOpen(false);
    setLocaleOpen(false);
    setMobileOpen(false);
    setMobileSection(null);
    localStorage.setItem(REGION_KEY, nextRegion);
    router.push(buildRegionPath(pathname, nextRegion));
  };

  useEffect(() => {
    const outside = (event: globalThis.MouseEvent) => {
      if (
        event.target instanceof Node &&
        !productsRef.current?.contains(event.target) &&
        !productsTrigger.current?.contains(event.target) &&
        !localeRef.current?.contains(event.target) &&
        !localeTrigger.current?.contains(event.target)
      ) {
        setProductsOpen(false);
        setLocaleOpen(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMobileOpen(false);
      setMobileSection(null);
      setProductsOpen(false);
      setLocaleOpen(false);
      if (productsOpen) productsTrigger.current?.focus();
      else if (localeOpen) localeTrigger.current?.focus();
      else if (mobileOpen) mobileTrigger.current?.focus();
    };
    document.addEventListener('click', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('click', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [localeOpen, mobileOpen, productsOpen]);
  useEffect(() => {
    if (!mobileOpen) return;
    // Hold the page still while the mobile menu is open, so a swipe that
    // reaches the end of the menu (or starts on the bar) never scrolls the
    // page and its scroll-driven sections behind it.
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, [mobileOpen]);
  // 导航三态联动（依赖 pathname：SPA 路由后 lineup 是新 DOM，mount-only 的
  // observer 会失联，需随路由重查重建）。
  // 首页（存在 [data-lineup] 滚动剧场且非单面板）：
  //   - scrolled 跟随 lineupStage 的 is-card-mode —— AURA 收缩成卡片后才浮现玻璃壳短导航；
  //   - concealed 在 lineup 第一面板全幅铺屏期间淡出导航（wireframe 同款几何判定）。
  // 其他页面 / 单面板：维持 scrollY > 24 的既有两态行为。
  useEffect(() => {
    const lineupStage = document.querySelector<HTMLElement>('[data-lineup]');
    const lineupSection = lineupStage?.closest<HTMLElement>('#lineup') ?? null;
    // 单面板无滚动剧场（is-card-mode 永不触发），跳过 concealed，走 fallback。
    const hasLineupStage = !!lineupStage && !!lineupSection && lineupSection.dataset.lineupSingle === undefined;

    const syncNavState = () => {
      if (hasLineupStage && lineupStage && lineupSection) {
        const cardMode = lineupStage.classList.contains('is-card-mode');
        setScrolled(cardMode);
        // 第一面板全幅铺屏时导航没有可依附的表面：面板滑入一半即淡出，
        // 直到面板收缩成卡片（cardMode）为止。
        const bounds = lineupSection.getBoundingClientRect();
        setConcealed(!cardMode && bounds.top <= window.innerHeight * 0.5 && bounds.bottom > window.innerHeight);
      } else {
        setScrolled(window.scrollY > 24);
        setConcealed(false);
      }
    };

    const observer = hasLineupStage && lineupStage ? new MutationObserver(syncNavState) : undefined;
    if (observer && lineupStage)
      observer.observe(lineupStage, {
        attributes: true,
        attributeFilter: ['class']
      });
    syncNavState();
    window.addEventListener('scroll', syncNavState, { passive: true });
    window.addEventListener('resize', syncNavState);
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', syncNavState);
      window.removeEventListener('resize', syncNavState);
    };
  }, [pathname]);

  return (
    <div aria-hidden={hidden} className={`header-shell ${styles.shell}`} style={headerShellStyle(hidden)}>
      <header
        className={headerClassName({ scrolled, concealed, mobileOpen, onLightPage, productsOpen, localeOpen }, styles.root)}
        onMouseLeave={() => {
          setProductsOpen(false);
          setLocaleOpen(false);
        }}
      >
        <Link
          className="immersive-logo"
          onClick={() => {
            setProductsOpen(false);
            setLocaleOpen(false);
          }}
          href="/"
          aria-label="XREAL homepage"
        >
          <svg width="320" height="71" viewBox="0 0 320 71" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M46.77 0L32.99 25.45H31.68L18 0H0L20.72 35L0 70.4H18L31.68 44.56H32.99L46.77 70.4H64.77L43.85 35L64.77 0H46.77Z" fill="#040000"></path>
            <path
              d="M130.04 22.53C130.04 10.26 123 0 107.51 0H75.3203V70.41H90.9103V44.76H102.28L114.55 70.41H131.95L117.97 43.25C126.92 39.73 130.04 30.78 130.04 22.53ZM104.79 32.59H90.9103V12.77H104.49C111.13 12.77 114.45 16.69 114.45 22.62C114.45 29.36 110.33 32.58 104.79 32.58V32.59Z"
              fill="#040000"
            ></path>
            <path d="M159.7 40.53H186.55V28.36H159.7V12.77H191.58V0H144.11V70.4H191.68V57.63H159.7V40.53Z" fill="#040000"></path>
            <path
              d="M223.65 0L199.51 70.41H216.61L221.84 52.91H245.28L250.51 70.41H267.61L243.57 0H223.65ZM225.57 40.73L233.21 15.18H234.02L241.66 40.73H225.57Z"
              fill="#040000"
            ></path>
            <path d="M293.04 0H277.45V70.4H319.09V57.63H293.04V0Z" fill="#040000"></path>
          </svg>
        </Link>
        <GooeyNav
          className="immersive-nav"
          value={productsOpen ? productsIndex : routeIndex}
          items={visibleGuides.map(gItem =>
            gItem.link
              ? { label: gItem.title, href: withRegionPrefix(region, gItem.link) }
              : {
                  label: (
                    <>
                      {gItem.title} <span aria-hidden="true">{productsOpen ? '−' : '+'}</span>
                    </>
                  ),
                  buttonRef: productsTrigger,
                  expanded: productsOpen,
                  controls: 'immersive-products-panel',
                  className: 'immersive-products-trigger'
                }
          )}
          onChange={index => {
            if (index === productsIndex) {
              setCategoriesId(1);
              setCategoriesKey('mostPopular');
              setProductsOpen(open => !open);
              setLocaleOpen(false);
            } else {
              setProductsOpen(false);
              setLocaleOpen(false);
            }
          }}
        />
        <div ref={productsRef} className={`immersive-mega-menu immersive-products-menu${productsOpen ? ' is-open' : ''}`} id="immersive-products-panel">
          <div className="immersive-mega-categories">
            <small>{t('header_categories_title')}</small>
            <ProductCategoryButtons items={categoriesList} activeId={categoriesId} onSelect={selectCategory} />
          </div>
          <div>
            <div className="immersive-mega-featured">
              <ProductLinks items={productsAll[categoriesKey]} sizes="180px" />
            </div>
          </div>
        </div>
        <div ref={localeRef} className={`immersive-mega-menu immersive-locale-menu${localeOpen ? ' is-open' : ''}`} id="immersive-locale-panel">
          <small>{t('header_locale_title')}</small>
          <LocaleGroups activeRegion={region} onSelect={handleSelectRegion} />
        </div>
        <div className="immersive-header-actions">
          <button
            className="immersive-locale-trigger"
            type="button"
            aria-controls="immersive-locale-panel"
            aria-expanded={localeOpen}
            ref={localeTrigger}
            onClick={() => {
              setLocaleOpen(open => !open);
              setProductsOpen(false);
            }}
          >
            <GlobeIcon />
            <span>{getButtonLabel(region)}</span>
          </button>
          {region !== 'cn' && (
            <a className="immersive-shop" href={shopUrl} target="_blank" rel="noreferrer">
              <StorefrontIcon />
              <span>{t('header_shop_btn')}</span>
            </a>
          )}
          <button
            className="immersive-menu-toggle"
            type="button"
            aria-controls="immersive-mobile-menu"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            ref={mobileTrigger}
            onClick={() => {
              setMobileOpen(open => !open);
              setMobileSection(null);
            }}
          >
            <MenuIcon open={mobileOpen} />
          </button>
        </div>
        <nav
          id="immersive-mobile-menu"
          aria-label="Mobile navigation"
          className={`immersive-mobile-menu${mobileOpen ? ' is-open' : ''}`}
          onClick={closeMobileOnLink}
        >
          {visibleGuides.map(gItem =>
            gItem.link ? (
              <Link key={gItem.id} href={gItem.link}>
                {gItem.title}
              </Link>
            ) : (
              <Fragment key={gItem.id}>
                <button
                  className="immersive-mobile-group-trigger"
                  type="button"
                  aria-expanded={mobileSection === 'products'}
                  aria-controls="immersive-mobile-products"
                  onClick={() => toggleMobileSection('products')}
                >
                  {gItem.title} <span aria-hidden="true">{mobileSection === 'products' ? '−' : '+'}</span>
                </button>
                <div id="immersive-mobile-products" className={`immersive-mobile-panel${mobileSection === 'products' ? ' is-open' : ''}`}>
                  <div className="immersive-mobile-panel-body">
                    <div className="immersive-mobile-categories" role="group" aria-label="Product categories">
                      <ProductCategoryButtons items={categoriesList} activeId={categoriesId} onSelect={selectCategory} />
                    </div>
                    <div className="immersive-mobile-products">
                      <ProductLinks items={productsAll[categoriesKey]} sizes="56px" />
                    </div>
                  </div>
                </div>
              </Fragment>
            )
          )}
          <button
            className="immersive-mobile-group-trigger"
            type="button"
            aria-expanded={mobileSection === 'locale'}
            aria-controls="immersive-mobile-locale"
            onClick={() => toggleMobileSection('locale')}
          >
            {getButtonLabel(region)} <span aria-hidden="true">{mobileSection === 'locale' ? '−' : '+'}</span>
          </button>
          <div id="immersive-mobile-locale" className={`immersive-mobile-panel${mobileSection === 'locale' ? ' is-open' : ''}`}>
            <div className="immersive-mobile-panel-body">
              <LocaleGroups activeRegion={region} onSelect={handleSelectRegion} />
            </div>
          </div>
          {region !== 'cn' && (
            <a href={shopUrl} target="_blank" rel="noreferrer">
              {t('header_shop_btn')}
            </a>
          )}
        </nav>
      </header>
    </div>
  );
}
