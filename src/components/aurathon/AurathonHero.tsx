'use client';

/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { AURATHON_APPLY_PATH, AURATHON_AURA_PATH } from '@/constants/aurathon';
import { AURATHON_IMG } from '@/constants/images/aurathon';
import XrealLogo from '@/assets/images/aurathon/xreal-logo.svg';
import styles from './index.module.scss';
import GradientASCII from './GradientASCII';

const FIELD = {
  colors: ['#b77e3e', '#f6f8ff', '#fbe8c9', '#dac197'],
  shape: 'horizon' as const,
  characters: ' {}[]()<>/|:;.,=+*-!?#&_01abcdefxynrtABCDEF',
  randomizeGlyphs: true,
  cellSize: 14,
  density: 0.51,
  glyphOpacity: 0.69,
  gradientOpacity: 0.98,
  glow: 0.4,
  depthOfField: 0.33,
  softness: 0.2,
  flow: 0.2
};

export default function AurathonHero() {
  const t = useTranslations('AurathonPage');
  const router = useRouter();
  const [introStarted, setIntroStarted] = useState(false);
  return (
    <section className={`relative isolate bg-black text-white ${styles.hero}`} data-ready={introStarted}>
      <div className={styles.background} aria-hidden="true">
        <GradientASCII {...FIELD} onIntroStart={() => setIntroStarted(true)} />
      </div>
      <div className={styles.composition}>
        <img className={styles.glasses} src={AURATHON_IMG.aura} alt={t('glasses_alt')} width="520" height="672" />
        <h1 className="font-bold" aria-label={t('meta_title')}>
          <XrealLogo className={styles.xrealLogo} aria-hidden="true" />
          <span className={styles.eventName}>{t('event_name')}</span>
        </h1>
        <p className={styles.subtitle} lang="ja">
          {t('subtitle')}
        </p>
        <footer>
          <p className={styles.tagline}>{t('tagline')}</p>
          <div className={styles.actions}>
            <button type="button" onClick={() => router.push(AURATHON_APPLY_PATH)}>
              {t('apply_now')}
            </button>
            <button type="button" onClick={() => router.push(AURATHON_AURA_PATH)}>
              {t('product')}
            </button>
          </div>
        </footer>
      </div>
    </section>
  );
}
