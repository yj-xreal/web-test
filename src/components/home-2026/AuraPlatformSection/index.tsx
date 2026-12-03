import { getTranslations } from 'next-intl/server';
import '../home.css';
import StepNavigator from '../StepNavigator';
import styles from './index.module.scss';
import AuraPointsMotion from '../AuraPointsMotion';
import HomeVideo from '../HomeVideo';
import {
  home2026_AuraPlatformAndroidXr,
  home2026_AuraPlatformAndroidXrBase,
  home2026_AuraPlatformGemini,
  home2026_AuraPlatformGeminiBase,
  home2026_AuraPlatformGesture,
  home2026_AuraPlatformGesturePoster,
  home2026_AuraPlatformGooglePlay,
  home2026_AuraPlatformGooglePlayBase
} from '@/constants/images/home-2026';

/* eslint-disable @next/next/no-img-element -- Preserve existing image geometry while markup is migrated. */
export default async function AuraPlatformSection() {
  const t = await getTranslations('Home2026.aura_platform');
  return (
    <section className={`section aura-points-section home-2026 ${styles.root}`} aria-labelledby="aura-points-title" data-step-surface="">
      <div className="shell">
        <div className="aura-points-layout">
          <div className="aura-points-visual">
            <HomeVideo
              lazy
              fallbackPoster={home2026_AuraPlatformGesturePoster}
              data-aura-points-video-a=""
              // The clip's own first frame, so the stage shows it before the
              // video has loaded instead of a blank white field.
              poster={home2026_AuraPlatformGesturePoster}
              muted
              playsInline
              preload="auto"
              aria-label="AURA eyewear gesture introduction"
            >
              <source src={home2026_AuraPlatformGesture} type="video/mp4" />
            </HomeVideo>
          </div>
          <div className="aura-points-content">
            <div className="aura-points-head">
              <div className="aura-points-title-wrap">
                <h2 id="aura-points-title" data-title-reveal="" data-page-title="">
                  {t('title')}
                </h2>
                <p className="aura-points-description" data-supporting-copy="">
                  {t('body')}
                </p>
              </div>
            </div>
            <StepNavigator className="aura-points-grid" aria-label="AURA ecosystem topics" showArrows={false} swipe>
              <article className="aura-point">
                <span className="aura-point-index">{t('point_01_index')}</span>
                <strong>{t('point_01_title')}</strong>
                <p>{t('point_01_body')}</p>
              </article>
              <article className="aura-point">
                <span className="aura-point-index">{t('point_02_index')}</span>
                <strong>{t('point_02_title')}</strong>
                <p>{t('point_02_body')}</p>
              </article>
              <article className="aura-point">
                <span className="aura-point-index">{t('point_03_index')}</span>
                <strong>{t('point_03_title')}</strong>
                <p>{t('point_03_body')}</p>
              </article>
            </StepNavigator>
            <div className="aura-points-overlays" aria-hidden="true">
              <div className="aura-points-card" data-aura-points-overlay="">
                <img loading="lazy" decoding="async" className="aura-points-card-base" src={home2026_AuraPlatformGooglePlayBase} alt="" />
                <img loading="lazy" decoding="async" className="aura-points-card-normal" src={home2026_AuraPlatformGooglePlay} alt="" />
                <img loading="lazy" decoding="async" className="aura-points-card-screen" src={home2026_AuraPlatformGooglePlay} alt="" />
              </div>
              <div className="aura-points-card" data-aura-points-overlay="">
                <img loading="lazy" decoding="async" className="aura-points-card-base" src={home2026_AuraPlatformGeminiBase} alt="" />
                <img loading="lazy" decoding="async" className="aura-points-card-normal" src={home2026_AuraPlatformGemini} alt="" />
                <img loading="lazy" decoding="async" className="aura-points-card-screen" src={home2026_AuraPlatformGemini} alt="" />
              </div>
              <div className="aura-points-card" data-aura-points-overlay="">
                <img loading="lazy" decoding="async" className="aura-points-card-base" src={home2026_AuraPlatformAndroidXrBase} alt="" />
                <img loading="lazy" decoding="async" className="aura-points-card-normal" src={home2026_AuraPlatformAndroidXr} alt="" />
                <img loading="lazy" decoding="async" className="aura-points-card-screen" src={home2026_AuraPlatformAndroidXr} alt="" />
              </div>
            </div>
            <div className="aura-points-actions">
              <p>{t('actions_body')}</p>
              <div className="btn-row">
                <button className="button primary">{t('explore_cta')}</button>
                <button className="button">{t('reserve_cta')}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <AuraPointsMotion />
    </section>
  );
}
