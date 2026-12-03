'use client';
import { useEffect, type RefObject } from 'react';

export function useXbxMotion(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const video = section.querySelector<HTMLVideoElement>('.xbx-ultralight-video');
    const productCard = section.querySelector<HTMLElement>('.xbx-product-card');
    if (!video || !productCard) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let cardVisible = false;
    let frame = 0;
    let playTimer: number | undefined;
    // The film loops while the section is on screen and pauses off screen,
    // resuming where it left off.
    const play = () => {
      if (motion.matches) return;
      video.play().catch(() => {});
    };
    const schedulePlay = () => {
      if (motion.matches) return;
      window.clearTimeout(playTimer);
      playTimer = window.setTimeout(play, 240);
    };
    const render = () => {
      frame = 0;
      const bounds = section.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (innerHeight - bounds.top) / (innerHeight + bounds.height)));
      const shouldShowCard = progress >= 0.44;
      if (shouldShowCard !== cardVisible) {
        cardVisible = shouldShowCard;
        productCard.classList.toggle('is-visible', cardVisible);
      }
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    const visibility = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) schedulePlay();
        else {
          window.clearTimeout(playTimer);
          video.pause();
        }
        request();
      },
      { threshold: 0.36 }
    );
    visibility.observe(section);
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request, { passive: true });
    if (motion.matches) video.currentTime = video.duration || 0;
    return () => {
      visibility.disconnect();
      window.clearTimeout(playTimer);
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      productCard.classList.remove('is-visible');
    };
  }, [root]);
}
