'use client';

import { useEffect, type RefObject } from 'react';

/**
 * 让整条横向轨道一起入场（含初始在视口外的卡片）。
 * 由上游 useRailEntrance 迁移：轨道进入视口给每张卡加 `is-inview`，
 * 卡片按索引取 `--product-delay` 交错；弱动效或没有 IntersectionObserver
 * 时直接全部显示，不加 `is-motion-ready`。
 */
export function useRailEntrance(root: RefObject<HTMLElement | null>, railSelector: string, cardSelector: string, delayProperty: string) {
  useEffect(() => {
    const rail = root.current?.querySelector<HTMLElement>(railSelector);
    if (!rail) return;
    const cards = Array.from(rail.querySelectorAll<HTMLElement>(cardSelector));
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let observer: IntersectionObserver | undefined;
    const show = () => cards.forEach(card => card.classList.add('is-inview'));
    const setup = () => {
      observer?.disconnect();
      if (motion.matches || !('IntersectionObserver' in window)) {
        rail.classList.remove('is-motion-ready');
        show();
        return;
      }
      cards.forEach((card, index) => card.style.setProperty(delayProperty, `${Math.min(index, 5) * 85}ms`));
      rail.classList.add('is-motion-ready');
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return;
          show();
          observer?.disconnect();
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
      );
      observer.observe(rail);
    };
    setup();
    motion.addEventListener('change', setup);
    return () => {
      observer?.disconnect();
      motion.removeEventListener('change', setup);
      rail.classList.remove('is-motion-ready');
      cards.forEach(card => {
        card.style.removeProperty(delayProperty);
        card.classList.remove('is-inview');
      });
    };
  }, [root, railSelector, cardSelector, delayProperty]);
}
