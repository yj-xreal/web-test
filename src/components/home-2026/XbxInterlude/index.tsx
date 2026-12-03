'use client';
/* eslint-disable @next/next/no-img-element */
import '../home.css';
import styles from './index.module.scss';
import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import HomeVideo from '../HomeVideo';
import { useXbxMotion } from '../hooks/useXbxMotion';
import { Link } from '@/i18n/navigation';
import { useNearViewport } from '../hooks/useNearViewport';
import { home2026_XbxUltralight, home2026_XbxA01PlusProduct, home2026_XbxA01PlusLogo } from '@/constants/images/home-2026';

export default function XbxInterlude() {
  const t = useTranslations('Home2026.xbx');
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useXbxMotion(sectionRef);
  const near = useNearViewport(sectionRef);
  // 上游这条 h2 的滚动入场由 HomeRuntime 的全局 useTitleReveals() 驱动；站点未移植
  // 该全局运行时（IndustryFirst / Why 都是自带驱动），故此处按它的缺省参数就地复刻：
  // trigger 自身、top 88%、play none none reverse、1.2s、power1.inOut、30 → 100，
  // 且类名只在 no-preference 分支加（弱动效时不加，保留纯墨色标题）。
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
  return (
    <section
      className={`xbx-interlude home-2026 ${styles['xbx-interlude']}`}
      aria-label="The world's lightest AR glasses: xbx a01+"
      data-xbx-ultralight=""
      ref={sectionRef}
    >
      <HomeVideo
        className={`xbx-ultralight-video ${styles['xbx-ultralight-video']}`}
        muted
        loop
        playsInline
        preload={near ? 'auto' : 'none'}
        tabIndex={-1}
        aria-hidden="true"
      >
        <source src={home2026_XbxUltralight} type="video/mp4" />
      </HomeVideo>
      <div className={`xbx-ultralight-sticky ${styles['xbx-ultralight-sticky']}`}>
        <div className={`xbx-ultralight-copy ${styles['xbx-ultralight-copy']}`}>
          <h2 data-title-reveal="" data-page-title="" ref={titleRef}>
            {t('title')}
          </h2>
          <p data-supporting-copy="">{t('body')}</p>
        </div>
        {/* 整卡可点：外层即链接，内部的按钮样式降级为纯展示元素，避免嵌套交互元素。 */}
        <Link href="/xbxa01" className={`xbx-product-card ${styles['xbx-product-card']}`} aria-label="Explore xbx a01+">
          <div className={`xbx-product-image ${styles['xbx-product-image']}`}>
            <img loading="lazy" decoding="async" src={home2026_XbxA01PlusProduct} alt="xbx a01+ glasses" />
          </div>
          <div className={`xbx-product-details ${styles['xbx-product-details']}`}>
            <h3>
              <img loading="lazy" decoding="async" className={styles['xbx-product-logo']} src={home2026_XbxA01PlusLogo} alt="xbx a01+" />
            </h3>
            <div className={`xbx-product-actions ${styles['xbx-product-actions']}`}>
              {/* Phones show the arrow only, beside the logo (as on the AURA card). */}
              <span className="button primary" aria-hidden="true">
                <span className={styles['xbx-product-action-label']}>{t('explore')}</span>
                <svg className={styles['xbx-product-action-icon']} width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
          </div>
        </Link>
      </div>
    </section>
  );
}
