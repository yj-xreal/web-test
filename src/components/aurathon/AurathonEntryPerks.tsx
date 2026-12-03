'use client';

import { useTranslations } from 'next-intl';
import { AURATHON_SHOP_URL } from '@/constants/aurathon';
import { AURATHON_IMG } from '@/constants/images/aurathon';
import styles from './sections.module.scss';

type EntryPerksCopy = { headline: string; note: string; ctaLabel: string };

export default function AurathonEntryPerks() {
  const t = useTranslations('AurathonPage');
  const copy = t.raw('entryPerks') as EntryPerksCopy;

  return (
    <section className={styles.pageSection} id="perks">
      <div className={styles.container}>
        <h2 className={styles.heading}>{copy.headline}</h2>
        <div className={styles.perksInner}>
          <picture className={styles.perksCoupon}>
            <source media="(max-width: 959px)" srcSet={AURATHON_IMG.couponMobile} />
            <img src={AURATHON_IMG.couponDesktop} alt="XREAL AURATHON 1,000円分クーポン" width={550} height={210} loading="lazy" />
          </picture>
          <p className={styles.perksNote}>{copy.note}</p>
          <a className={`${styles.pill} ${styles.pillGhost} ${styles.perksCta}`} href={AURATHON_SHOP_URL} target="_blank" rel="noopener noreferrer">
            {copy.ctaLabel}
          </a>
        </div>
      </div>
    </section>
  );
}
