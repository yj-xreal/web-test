'use client';
import { useTranslations } from 'next-intl';
import '../home.css';
import styles from './index.module.scss';
import AuraPortalMotion from '../AuraPortalMotion';
import HomeVideo from '../HomeVideo';
import { Link } from '@/i18n/navigation';
import { home2026_AuraIntroProduct, home2026_AuraLogo, home2026_OpticsAuraLaunch, home2026_OpticsAuraLaunchPoster } from '@/constants/images/home-2026';

/* The product image is an authored asset layered above the portal canvas. */
/* eslint-disable @next/next/no-img-element */
export default function AuraIntroSection() {
  const t = useTranslations('Home2026.aura_intro');
  return (
    <section className={`section aura-section home-2026 ${styles.root}`} id="aura" data-aura-intro="">
      <div className="image-box aura-frame">
        <div className="aura-portal-media" data-aura-media="" aria-hidden="true">
          <canvas data-aura-canvas=""></canvas>
          {/* crossOrigin 与 OpticsStorySection 同款：这支片是门户 canvas 的取源，
              站点媒体走 CDN 跨域，不声明 CORS 会把画布标为 tainted（像素读回
              抛 SecurityError），且部分浏览器直接不绘帧。 */}
          <HomeVideo lazy fallbackPoster={home2026_OpticsAuraLaunchPoster} crossOrigin="anonymous" data-aura-video="" muted loop playsInline preload="metadata">
            <source src={home2026_OpticsAuraLaunch} type="video/mp4" />
          </HomeVideo>
        </div>
        {/* 整卡可点：外层即链接，内部的按钮样式降级为纯展示元素，避免嵌套交互元素。 */}
        <Link href="/aura" className="aura-product-card" data-aura-product-card="" aria-label="Explore XREAL AURA">
          <div className="aura-product-image">
            <img loading="lazy" decoding="async" src={home2026_AuraIntroProduct} alt="XREAL AURA glasses and companion device" />
          </div>
          <div className="aura-product-details">
            <h3>
              <img loading="lazy" decoding="async" className="aura-product-logo" src={home2026_AuraLogo} alt="XREAL AURA" />
            </h3>
            <div className="aura-product-actions">
              <span className="button primary" aria-hidden="true">
                <span className="aura-product-action-label">{t('explore')}</span>
                <svg className="aura-product-action-icon" width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
          </div>
        </Link>
      </div>
      <AuraPortalMotion />
    </section>
  );
}
