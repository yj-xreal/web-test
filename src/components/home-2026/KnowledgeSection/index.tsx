'use client';

import '../home.css';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useNearViewport } from '../hooks/useNearViewport';
import styles from './index.module.scss';
import {
  home2026_KnowledgeArVr,
  home2026_KnowledgeArVrMask,
  home2026_KnowledgeArVrMobile,
  home2026_KnowledgeArVrMobilePoster,
  home2026_KnowledgeEyeComfort,
  home2026_KnowledgePrescriptionLens
} from '@/constants/images/home-2026';

/* 上游这三张静态图用 next/image；站点媒体走 CDN（dev MinIO / prod COS），
   不在 next.config 的 remotePatterns 里，且本目录其它段一律用原生 <img> +
   资源常量，故此处改为原生 <img> 并照抄 width/height，几何与上游一致。 */
/* eslint-disable @next/next/no-img-element */

// Phones get a lighter white-background cut of the AR/VR clip.
const KNOWLEDGE_MOBILE_QUERY = '(max-width: 700px)';

/** 卡片文案走 i18n，故在组件内按当前语言构造（`label`/媒体字段与上游一致，不上屏的只有 label）。 */
function buildKnowledgeCards(t: (key: string) => string) {
  return [
    {
      label: null,
      title: t('card_01_title'),
      body: t('card_01_body'),
      link: {
        href: '/prescription-lens',
        label: t('card_01_link')
      },
      video: null,
      mobileVideo: null,
      mobilePoster: null,
      image: home2026_KnowledgePrescriptionLens,
      imageAlt: 'XREAL prescription lens insert beside AR glasses',
      imageWidth: 1920,
      imageHeight: 1080
    },
    {
      label: null,
      title: t('card_02_title'),
      body: t('card_02_body'),
      link: null,
      video: home2026_KnowledgeArVrMask,
      mobileVideo: home2026_KnowledgeArVrMobile,
      mobilePoster: home2026_KnowledgeArVrMobilePoster,
      image: home2026_KnowledgeArVr,
      imageAlt: 'Comparison of flat, curved and enclosed virtual screens',
      imageWidth: 1920,
      imageHeight: 1080
    },
    {
      label: null,
      title: t('card_03_title'),
      body: t('card_03_body'),
      link: null,
      video: null,
      mobileVideo: null,
      mobilePoster: null,
      image: home2026_KnowledgeEyeComfort,
      imageAlt: 'TUV Rheinland certified mark',
      imageWidth: 1920,
      imageHeight: 1080
    }
  ];
}

export default function KnowledgeSection() {
  const t = useTranslations('Home2026.knowledge');
  const knowledgeCards = buildKnowledgeCards(t);
  // Desktop is an accordion (exactly one card open); phones let each card
  // toggle on its own so several answers can stay open at once.
  const [openCards, setOpenCards] = useState<number[]>([0]);
  const [isMobile, setIsMobile] = useState(false);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const sectionRef = useRef<HTMLElement>(null);
  // The clips sit near the page end; hold them back until the section is close.
  const near = useNearViewport(sectionRef);

  // <source media> picks the file while parsing; the poster attribute has no
  // media switch, so it follows the same query after mount.
  useEffect(() => {
    const query = window.matchMedia(KNOWLEDGE_MOBILE_QUERY);
    const sync = () => {
      setIsMobile(query.matches);
      // Leaving the phone layout falls back to the accordion's single open card.
      if (!query.matches) setOpenCards(current => [current[0] ?? 0]);
    };
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!near) return;
    videoRefs.current.forEach((video, index) => {
      if (!video) return;

      if (openCards.includes(index)) {
        // Cards that were already open keep playing instead of restarting.
        if (video.paused) video.play().catch(() => undefined);
      } else {
        video.pause();
        video.currentTime = 0;
      }
    });
  }, [openCards, near]);

  return (
    <section ref={sectionRef} className={['section knowledge-section home-2026', styles['knowledge-section']].join(' ')}>
      <div className="shell">
        <div className="section-head">
          <h2 data-title-reveal="" data-page-title="">
            {t('title')}
          </h2>
        </div>
        <div className={['knowledge-layout', styles['knowledge-layout']].join(' ')}>
          {knowledgeCards.map((card, index) => (
            <div
              key={card.title}
              className={['knowledge-item', styles['knowledge-item']].join(' ')}
              data-knowledge-item=""
              data-open={openCards.includes(index) ? 'true' : 'false'}
            >
              <button
                type="button"
                className={styles['knowledge-summary']}
                aria-expanded={openCards.includes(index)}
                onClick={() => {
                  setOpenCards(current => {
                    if (!isMobile) return [index];
                    const at = current.indexOf(index);
                    return at === -1 ? [...current, index] : [...current.slice(0, at), ...current.slice(at + 1)];
                  });
                }}
              >
                <h3>{card.title}</h3>
                <span className={styles['knowledge-indicator']} aria-hidden="true" />
              </button>
              <div className={styles['knowledge-media']}>
                {card.video ? (
                  <video
                    ref={video => {
                      videoRefs.current[index] = video;
                    }}
                    poster={isMobile && card.mobilePoster ? card.mobilePoster : card.image}
                    aria-label={card.imageAlt}
                    autoPlay={near}
                    muted
                    loop
                    playsInline
                    preload={near ? 'metadata' : 'none'}
                  >
                    {card.mobileVideo ? <source src={card.mobileVideo} media={KNOWLEDGE_MOBILE_QUERY} type="video/mp4" /> : null}
                    <source src={card.video} type="video/mp4" />
                  </video>
                ) : (
                  <img src={card.image} alt={card.imageAlt} width={card.imageWidth} height={card.imageHeight} />
                )}
              </div>
              <div className={styles['knowledge-panel']}>
                <div className={styles['knowledge-content']}>
                  <p data-supporting-copy="">{card.body}</p>
                  {card.link ? (
                    <Link className={styles['knowledge-link']} href={card.link.href}>
                      {card.link.label} {'↗'}
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
