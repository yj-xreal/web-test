import { getTranslations } from 'next-intl/server';
import '../home.css';
import styles from './index.module.scss';
import OpticsMotion from '../OpticsMotion';
import HomeVideo from '../HomeVideo';
import { home2026_OpticsAuraLaunch, home2026_OpticsAuraLaunchPoster } from '@/constants/images/home-2026';

export default async function OpticsStorySection() {
  const t = await getTranslations('Home2026.optics');
  return (
    <section className={`section optic-story home-2026 ${styles.root}`} id="optics" data-optic-panorama="">
      <div className="optic-layout">
        <div className="optic-panorama-copy" data-optic-copy="">
          <div className="optic-panorama-title" data-optic-title="">
            <h2 data-page-title="">{t('title')}</h2>
          </div>
        </div>
        <div className="optic-stage" data-optic-stage="">
          <div className="optic-panorama" aria-hidden="true">
            <canvas data-optic-canvas=""></canvas>
          </div>
          <div className="optic-frame" data-optic-frame="" aria-label="AURA optical engine field-of-view demonstration">
            <HomeVideo
              lazy
              fallbackPoster={home2026_OpticsAuraLaunchPoster}
              className="optic-frame-media"
              data-optic-frame-media=""
              crossOrigin="anonymous"
              muted
              loop
              playsInline
              preload="metadata"
              aria-label="AURA launch background video"
            >
              <source src={home2026_OpticsAuraLaunch} type="video/mp4" />
            </HomeVideo>
            <svg className="optic-frame-outline" viewBox="0 0 1056 587" preserveAspectRatio="none" aria-hidden="true">
              <path data-optic-outline="" pathLength={1} d="M0 0"></path>
            </svg>
            <div className="optic-panorama-label" aria-live="polite">
              <strong data-optic-see="">{t('see_through')}</strong>
              <strong data-optic-fov="">{t('world_leading_fov')}</strong>
            </div>
          </div>
        </div>
        <p className="optic-panorama-caption" data-optic-caption="" data-supporting-copy="">
          {t('body')}
        </p>
      </div>
      <OpticsMotion />
    </section>
  );
}
