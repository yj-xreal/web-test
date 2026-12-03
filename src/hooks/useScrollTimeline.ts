'use client';

import { useRef, useState, useCallback, useEffect, useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TIMELINE_DURATION, SCRUB_SMOOTH } from '@/constants/animation';

gsap.registerPlugin(ScrollTrigger);

type ScrollTimelineEndDistance = string | number | ((section: HTMLElement) => string | number);
type ScrollTimelineResizeRefresh = 'all' | 'width' | false;

interface UseScrollTimelineOptions {
  endDistance?: ScrollTimelineEndDistance;
  scrollTriggerExtras?: gsap.plugins.ScrollTriggerInstanceVars;
  resizeRefresh?: ScrollTimelineResizeRefresh;
  onTimelineCreated?: (tl: gsap.core.Timeline, section: HTMLElement) => void;
}

export function useScrollTimeline(options: UseScrollTimelineOptions = {}) {
  const { endDistance, scrollTriggerExtras, resizeRefresh = 'all', onTimelineCreated } = options;
  const sectionRef = useRef<HTMLDivElement>(null);
  const [timeline, setTimeline] = useState<gsap.core.Timeline | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const viewportWidthRef = useRef(0);

  const buildTimeline = useCallback(() => {
    const section = sectionRef.current;
    if (!section) return;

    viewportWidthRef.current = window.innerWidth;

    if (timelineRef.current) {
      timelineRef.current.scrollTrigger?.kill();
      timelineRef.current.kill();
      timelineRef.current = null;
    }

    const end = typeof endDistance === 'function' ? endDistance(section) : (endDistance ?? `+=${100 * TIMELINE_DURATION}vh`);

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end,
        scrub: SCRUB_SMOOTH,
        pin: true,
        pinSpacing: true,
        ...scrollTriggerExtras
      }
    });

    tl.to({}, { duration: TIMELINE_DURATION }, 0);
    onTimelineCreated?.(tl, section);

    timelineRef.current = tl;
    setTimeline(tl);
  }, [endDistance, scrollTriggerExtras, onTimelineCreated]);

  // ponytail: useLayoutEffect + gsap.context instead of @gsap/react's useGSAP
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      buildTimeline();
    }, sectionRef);

    return () => ctx.revert();
  }, [buildTimeline]);

  useEffect(() => {
    let resizeTimer: number | null = null;

    const handleResize = () => {
      if (resizeRefresh === false) return;

      // Ignore height-only resizes (mobile address-bar show/hide) even in 'all' mode,
      // since these cause ScrollTrigger position recalculation and module jumping.
      const nextWidth = window.innerWidth;
      if (Math.abs(nextWidth - viewportWidthRef.current) <= 1) return;

      if (resizeTimer) window.clearTimeout(resizeTimer);

      resizeTimer = window.setTimeout(() => {
        const section = sectionRef.current;
        if (!section) return;

        const activeTrigger = timelineRef.current?.scrollTrigger;
        const wasActive = activeTrigger?.isActive;
        const sectionTop = section.getBoundingClientRect().top + window.scrollY;

        buildTimeline();
        ScrollTrigger.refresh();

        if (wasActive) {
          window.scrollTo({ top: sectionTop, behavior: 'instant' as ScrollBehavior });
        }
      }, 250);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (resizeTimer) window.clearTimeout(resizeTimer);
    };
  }, [buildTimeline, resizeRefresh]);

  useEffect(() => {
    return () => {
      if (timelineRef.current) {
        timelineRef.current.scrollTrigger?.kill();
        timelineRef.current.kill();
      }
    };
  }, []);

  return { sectionRef, timeline };
}
