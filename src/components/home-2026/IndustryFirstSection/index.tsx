'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { gsap } from 'gsap';
import styles from './index.module.scss';
import IndustryCards from './IndustryCards';
export default function IndustryFirstSection() {
  const t = useTranslations('Home2026.industry');
  const [revealed, setRevealed] = useState(false);
  const [chipPlayed, setChipPlayed] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const reveal = useCallback(() => setRevealed(true), []);
  const markChipPlayed = useCallback(() => setChipPlayed(true), []);
  useEffect(() => {
    if (!revealed || !headerRef.current) return;
    const context = gsap.context(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const title = headerRef.current!.querySelector('h2');
      gsap.fromTo(
        title,
        { '--title-reveal-progress': 30 },
        {
          '--title-reveal-progress': 100,
          duration: 1.2,
          ease: 'power1.inOut'
        }
      );
      gsap.fromTo(headerRef.current!.querySelector('p'), { opacity: 0 }, { opacity: 1, duration: 1.05, ease: 'power1.out' });
    }, headerRef);
    return () => context.revert();
  }, [revealed]);
  return (
    <section
      className={`section industry-section home-2026 ${styles.root}`}
      data-content-revealed={revealed}
      data-chip-played={chipPlayed}
      id="industry"
      aria-label="Industry-first display technologies"
    >
      <div className="screen-validation-industry" data-screen-title-industry="">
        <header ref={headerRef} className="screen-validation-industry-copy" style={{ visibility: revealed ? 'visible' : 'hidden' }}>
          <h2 data-title-reveal="" data-title-reveal-manual="" data-page-title="" className="is-title-reveal-ready">
            {t('title')}
          </h2>
          <p data-supporting-copy="">{t('body')}</p>
        </header>
      </div>
      <IndustryCards onComplete={reveal} onChipPlay={markChipPlayed} />
    </section>
  );
}
