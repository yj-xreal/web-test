'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { AURATHON_APPLY_PATH } from '@/constants/aurathon';
import styles from './sections.module.scss';

type CtaCardCopy = { headline: string; desc: string };

type Props = {
  id: string;
  copyKey: 'yourTurn' | 'lastCall';
  desktopSrc: string;
  mobileSrc: string;
  className?: string;
};

/** YOUR TURN / LAST CALL 整图 CTA 卡（文案与按钮烘焙在图内）。 */
export default function AurathonCtaCard({ id, copyKey, desktopSrc, mobileSrc, className }: Props) {
  const t = useTranslations('AurathonPage');
  const copy = t.raw(copyKey) as CtaCardCopy;

  return (
    <section className={className ? `${styles.pageSection} ${className}` : styles.pageSection} id={id}>
      <div className={styles.container}>
        <Link href={AURATHON_APPLY_PATH} className={styles.ctaImageCard} aria-label={`${copy.headline} ${t('apply_now')}`}>
          <picture>
            <source media="(max-width: 959px)" srcSet={mobileSrc} />
            <img src={desktopSrc} alt={`${copy.headline} ${copy.desc}`} width={960} height={480} loading="lazy" />
          </picture>
        </Link>
      </div>
    </section>
  );
}
