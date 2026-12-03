'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { FOOTER_SERVICE_FIRMWARE_UPDATE, FOOTER_SERVICE_PRESCRIPTION_LENSES, FOOTER_SERVICE_WHERE_TO_BUY } from '@/constants/images/footer';
import styles from './ServiceLinks.module.scss';

const CARDS = [
  {
    id: 'firmware-update',
    href: '/support/update',
    image: FOOTER_SERVICE_FIRMWARE_UPDATE,
    titleKey: 'service_firmware_title',
    actionKey: 'service_firmware_action'
  },
  {
    id: 'prescription-lenses',
    href: '/prescription-lens',
    image: FOOTER_SERVICE_PRESCRIPTION_LENSES,
    titleKey: 'service_lens_title',
    actionKey: 'service_lens_action'
  },
  {
    id: 'where-to-buy',
    href: '/stores',
    image: FOOTER_SERVICE_WHERE_TO_BUY,
    titleKey: 'service_store_title',
    actionKey: 'service_store_action'
  }
] as const;

export default function ServiceLinks({ embedded = false }: { embedded?: boolean }) {
  const t = useTranslations('Footer');

  return (
    <section
      className={['service-links-section', styles['service-links-section'], embedded && styles['service-links-section-embedded']].filter(Boolean).join(' ')}
      aria-label="Product support and services"
    >
      <div className={['service-links-shell', styles['service-links-shell'], embedded && styles['service-links-shell-embedded']].filter(Boolean).join(' ')}>
        <div className={['service-links', styles['service-links']].join(' ')} role="group">
          {CARDS.map(card => (
            <Link key={card.id} id={card.id} href={card.href} className={['service-entry', styles['service-entry']].join(' ')}>
              <Image
                className={styles['card-image']}
                src={card.image}
                alt=""
                fill
                sizes="(max-width: 900px) 100vw, 33vw"
                /* wireframe 为 background: right center / auto 100%：等比缩放、
                   高度撑满、右侧对齐（cover 会按宽裁切，窄屏显示区域不一致） */
                style={{ objectFit: 'contain', objectPosition: 'right center' }}
                unoptimized
              />
              <span className={styles['card-veil']} aria-hidden="true" />
              <h3>{t(card.titleKey)}</h3>
              <span className={styles.action}>{t(card.actionKey)}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
