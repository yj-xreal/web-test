'use client';

import { useEffect, type RefObject } from 'react';

const NAV_BLUR_REVEAL_DELAY_MS = 500;
const FULLSCREEN_MEDIA_SELECTOR = ['#optics', '#industry', '#scenes', '#aura', '.aura-points-section'].join(', ');

function coversViewport(element: HTMLElement, viewportHeight: number) {
  const { top, bottom } = element.getBoundingClientRect();
  return top <= 1 && bottom >= viewportHeight - 1;
}

/** Keeps the progressive nav blur out of viewport-filling media sections. */
export function useNavBlurGuard(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const hero = root.current;
    if (!hero) return;

    const lineupStage = document.querySelector<HTMLElement>('[data-lineup]');
    const fullscreenMediaSections = Array.from(document.querySelectorAll<HTMLElement>(FULLSCREEN_MEDIA_SELECTOR));
    let isCompact = false;
    let isPastHero = false;
    let wasSuppressed = false;
    let revealTimer: number | undefined;
    let frame = 0;

    const sync = () => {
      frame = 0;
      const nextPastHero = hero.getBoundingClientRect().bottom <= 0;

      if (nextPastHero !== isPastHero) {
        isPastHero = nextPastHero;
        hero.classList.toggle('is-past-hero', isPastHero);
      }

      const nextCompact = lineupStage ? lineupStage.classList.contains('is-card-mode') : window.scrollY > 24;

      if (nextCompact !== isCompact) {
        isCompact = nextCompact;
        window.clearTimeout(revealTimer);
        revealTimer = undefined;

        if (isCompact) {
          revealTimer = window.setTimeout(() => {
            hero.dataset.blurVisible = 'true';
          }, NAV_BLUR_REVEAL_DELAY_MS);
        } else {
          delete hero.dataset.blurVisible;
        }
      }

      const viewportHeight = document.documentElement.clientHeight;
      const nextSuppressed = window.innerWidth > 1100 && fullscreenMediaSections.some(section => coversViewport(section, viewportHeight));

      if (nextSuppressed !== wasSuppressed) {
        wasSuppressed = nextSuppressed;
        if (nextSuppressed) hero.dataset.blurSuppressed = 'true';
        else delete hero.dataset.blurSuppressed;
      }
    };

    const scheduleSync = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(sync);
    };

    const observer = lineupStage ? new MutationObserver(scheduleSync) : undefined;
    if (observer && lineupStage)
      observer.observe(lineupStage, {
        attributes: true,
        attributeFilter: ['class']
      });

    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync);
    sync();

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(revealTimer);
      hero.classList.remove('is-past-hero');
      delete hero.dataset.blurVisible;
      delete hero.dataset.blurSuppressed;
    };
  }, [root]);
}
