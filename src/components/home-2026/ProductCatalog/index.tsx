'use client';

import '../home.css';
import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ShinyButtonCMS } from '@/components/common';
import type { CMSCatalogConfig } from '@/types';
import { useRailEntrance } from '../hooks/useRailEntrance';
import styles from './index.module.scss';

/* 产品图沿用上游的原生 <img> 几何；资源在 CMS 媒体库，不走 CDN 常量。 */
/* eslint-disable @next/next/no-img-element */

// Site-wide click tracking for catalog CTAs; the CMS button's own `content` wins.
const CATALOG_BUTTON_TRACK = {
  event_name: 'PageClick',
  custom: { page_id: 10000, elements: 'button' }
};

// 上游卡片右侧的购物车图标按钮（购买入口）。
function ShoppingCartIcon() {
  return (
    <svg className={styles['cart-icon']} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="m21.9 8.89-1.05-4.37c-.22-.9-1-1.52-1.91-1.52H5.05c-.9 0-1.69.63-1.9 1.52L2.1 8.89c-.24 1.02-.02 2.06.62 2.88.08.11.19.19.28.29V19c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-6.94c.09-.09.2-.18.28-.28.64-.82.87-1.87.62-2.89zm-2.99-3.9 1.05 4.37c.1.42.01.84-.25 1.17-.14.18-.44.47-.94.47-.61 0-1.14-.49-1.21-1.14L16.98 5l1.93-.01zM13 5h1.96l.54 4.52c.05.39-.07.78-.33 1.07-.22.26-.54.41-.95.41-.67 0-1.22-.59-1.22-1.31V5zM8.49 9.52 9.04 5H11v4.69c0 .72-.55 1.31-1.29 1.31-.34 0-.65-.15-.89-.41a1.42 1.42 0 0 1-.33-1.07zm-4.45-.16L5.05 5h1.97l-.58 4.86c-.08.65-.6 1.14-1.21 1.14-.49 0-.8-.29-.93-.47-.27-.32-.36-.75-.26-1.17zM5 19v-6.03c.08.01.15.03.23.03.87 0 1.66-.36 2.24-.95.6.6 1.4.95 2.31.95.87 0 1.65-.36 2.23-.93.59.57 1.39.93 2.29.93.84 0 1.64-.35 2.24-.95.58.59 1.37.95 2.24.95.08 0 .15-.02.23-.03V19H5z" />
    </svg>
  );
}

/**
 * 首页 ProductCatalog（CMS 单例 `home-product-catalog`）：
 * 模块标题 + 产品卡列表。卡片按上游最终版式：满卡产品图 + 底部白渐变，
 * 名称文字压在底部，Explore 主按钮 + 购物车圆形购买按钮。
 * 描述与产品 logo 是 CMS 的预留字段，暂不渲染。
 */
export default function ProductCatalog({ catalog }: { catalog?: CMSCatalogConfig | null }) {
  const t = useTranslations('Home2026.catalog');
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useRailEntrance(sectionRef, '.catalog', ':scope > .product-card', '--product-delay');

  // 上游这条 h2 的入场由全局 useTitleReveals() 驱动；站点未移植该运行时，
  // 按其它段的做法就地复刻缺省参数：trigger 自身、top 88%、play none none reverse、
  // 1.2s、power1.inOut、30 → 100，弱动效时不加类名（保留纯墨色标题）。
  useEffect(() => {
    const title = titleRef.current;
    if (!title) return;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      title.classList.add('is-title-reveal-ready');
      gsap.fromTo(
        title,
        { '--title-reveal-progress': 30 },
        {
          '--title-reveal-progress': 100,
          duration: 1.2,
          ease: 'power1.inOut',
          scrollTrigger: {
            trigger: title,
            start: 'top 88%',
            toggleActions: 'play none none reverse',
            invalidateOnRefresh: true
          }
        }
      );
      return () => title.classList.remove('is-title-reveal-ready');
    });
    return () => media.revert();
  }, []);

  if (!catalog?.products.length) return null;

  return (
    <section ref={sectionRef} id="products" className={['section home-2026', styles.root].join(' ')} aria-labelledby="product-catalog-title">
      <div className="shell">
        <div className={['catalog-head', styles['catalog-head']].join(' ')}>
          <h2 ref={titleRef} id="product-catalog-title" data-title-reveal="" data-page-title="">
            {catalog.title}
          </h2>
        </div>
        <div className={['catalog', styles.catalog].join(' ')} data-catalog="">
          {catalog.products.map((product, index) => {
            // 上游结构：Explore 主按钮 + 购物车圆形购买按钮；链接缺失则不渲染对应按钮。
            return (
              <article key={`${product.name}-${index}`} className={['product-card', styles['product-card']].join(' ')}>
                <div className={['image-box', styles['image-box']].join(' ')}>
                  <img className={styles['product-image']} src={product.imageSrc} alt={product.imageAlt ?? ''} loading="lazy" />
                </div>
                <h3 className={styles['product-title']}>{product.name}</h3>
                {product.detailLink || product.buyLink ? (
                  <div className="btn-row">
                    {product.detailLink ? (
                      <div className={styles['explore-button']}>
                        <ShinyButtonCMS
                          content={CATALOG_BUTTON_TRACK}
                          text={t('explore')}
                          link={product.detailLink}
                          buttonType="dark"
                          ifOpenEventTrack
                          moduleName="home_2026_catalog_explore_button"
                        />
                      </div>
                    ) : null}
                    {product.buyLink ? (
                      <a
                        className={styles['secondary-button']}
                        href={product.buyLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Buy now ${product.name}`}
                      >
                        <ShoppingCartIcon />
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
