'use client';

/* eslint-disable @next/next/no-img-element */
import { useTranslations } from 'next-intl';
import type { AwardItem } from '@/constants/aurathon';
import { AurathonAwardImages } from '@/constants/images/aurathon';
import styles from './sections.module.scss';

type AwardsCopy = { headline: string; note: string; items: AwardItem[] };

export default function AurathonAwards() {
  const t = useTranslations('AurathonPage');
  const copy = t.raw('awards') as AwardsCopy;

  return (
    <section className={`${styles.pageSection} ${styles.padT} ${styles.padB}`} id="awards">
      <div className={styles.container}>
        <h2 className={styles.heading}>{copy.headline}</h2>
        <div className={styles.awardGrid}>
          {AurathonAwardImages.map((src, index) => (
            <img key={src} className={styles.awardCardImage} src={src} alt={copy.items[index]?.title ?? ''} loading="lazy" />
          ))}
        </div>
        <p className={styles.footnote}>{copy.note}</p>
      </div>
    </section>
  );
}
