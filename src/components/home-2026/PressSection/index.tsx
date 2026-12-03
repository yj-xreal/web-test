'use client';
/* Original media sizing is preserved until individual assets move to next/image. */
/* eslint-disable @next/next/no-img-element */
import '../home.css';
import styles from './index.module.scss';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useTranslations } from 'next-intl';
import { home2026_PressAwardLogos, home2026_PressMediaLogos } from '@/constants/images/home-2026';

type Review = {
  id: string;
  href: string;
  logoSrc: string;
  logoAlt: string;
  quote: string;
};

type Award = {
  id: string;
  href: string;
  logoClass: string;
  logoSrc: string;
  logoAlt: string;
  kicker: string;
  title: string;
  product: string;
  meta: string;
};

/** 媒体评测文案走 i18n，故在组件内按当前语言构造（id/链接/图源与上游一致）。 */
function buildMediaReviews(t: (key: string) => string): Review[] {
  return [
    {
      id: 'toms-guide',
      href: 'https://www.tomsguide.com/computing/smart-glasses/xreal-android-xr-project-aura-smart-glasses-hands-on-review',
      logoSrc: home2026_PressMediaLogos['toms-guide'],
      logoAlt: 'Tom’s Guide',
      quote: t('review_01_quote')
    },
    {
      id: 'techradar',
      href: 'https://www.techradar.com/computing/virtual-reality-augmented-reality/the-xreal-1s-glasses-put-a-big-virtual-screen-in-front-of-your-face-and-im-loving-the-simplicity-and-pure-entertainment-value',
      logoSrc: home2026_PressMediaLogos['techradar'],
      logoAlt: 'TechRadar',
      quote: t('review_02_quote')
    },
    {
      id: 'engadget',
      href: 'https://www.engadget.com/2217308/xreal-xbx-a01-review/',
      logoSrc: home2026_PressMediaLogos['engadget'],
      logoAlt: 'Engadget',
      quote: t('review_03_quote')
    },
    {
      id: 'digital-trends',
      href: 'https://www.digitaltrends.com/computing/xreal-one-review/',
      logoSrc: home2026_PressMediaLogos['digital-trends'],
      logoAlt: 'Digital Trends',
      quote: t('review_04_quote')
    },
    {
      id: 'forbes',
      href: 'https://www.forbes.com/sites/forbes-personal-shopper/article/xreal-one-ar-glasses-review/',
      logoSrc: home2026_PressMediaLogos['forbes'],
      logoAlt: 'Forbes',
      quote: t('review_05_quote')
    },
    {
      id: 'wired',
      href: 'https://www.wired.com/review/xreal-air-2-pro/',
      logoSrc: home2026_PressMediaLogos['wired'],
      logoAlt: 'WIRED',
      quote: t('review_06_quote')
    },
    {
      id: 'android-central',
      href: 'https://www.androidcentral.com/wearables/x-by-xreal-smart-glasses-review',
      logoSrc: home2026_PressMediaLogos['android-central'],
      logoAlt: 'Android Central',
      quote: t('review_07_quote')
    },
    {
      id: 'laptop-mag',
      href: 'https://www.laptopmag.com/reviews/xreal-air-2-ar-glasses',
      logoSrc: home2026_PressMediaLogos['laptop-mag'],
      logoAlt: 'Laptop Mag',
      quote: t('review_08_quote')
    }
  ];
}

/** 奖项文案走 i18n，故同样在组件内构造（id/链接/图源/配色类与上游一致）。 */
function buildAwards(t: (key: string) => string): Award[] {
  return [
    {
      id: 'ces-aura-2026',
      href: 'https://www.ces.tech/ces-innovation-awards/2026/xreal-project-aura/',
      logoClass: 'award-logo-ces',
      logoSrc: home2026_PressAwardLogos['ces'],
      logoAlt: 'CES',
      kicker: t('award_01_kicker'),
      title: t('award_01_title'),
      product: t('award_01_product'),
      meta: t('award_01_meta')
    },
    {
      id: 'awe-one-series-2025',
      href: 'https://www.awexr.com/blog/AWE-USA-2025-Auggies-Winners',
      logoClass: 'award-logo-awe',
      logoSrc: home2026_PressAwardLogos['awe'],
      logoAlt: 'AWE Auggie Awards',
      kicker: t('award_02_kicker'),
      title: t('award_02_title'),
      product: t('award_02_product'),
      meta: t('award_02_meta')
    },
    {
      id: 'fast-company-2025',
      href: 'https://www.fastcompany.com/91269074/augmented-virtual-reality-most-innovative-companies-2025',
      logoClass: 'award-logo-fast-company',
      logoSrc: home2026_PressAwardLogos['fast-company'],
      logoAlt: 'Fast Company',
      kicker: t('award_03_kicker'),
      title: t('award_03_title'),
      product: t('award_03_product'),
      meta: t('award_03_meta')
    },
    {
      id: 'time-air-2-ultra-2024',
      href: 'https://time.com/7095056/xreal-air-2-ultra/',
      logoClass: 'award-logo-time',
      logoSrc: home2026_PressAwardLogos['time'],
      logoAlt: 'TIME',
      kicker: t('award_04_kicker'),
      title: t('award_04_title'),
      product: t('award_04_product'),
      meta: t('award_04_meta')
    },
    {
      id: 'red-dot-one-series-2025',
      href: 'https://www.red-dot.org/project/xreal-one-series-81683',
      logoClass: 'award-logo-red-dot',
      logoSrc: home2026_PressAwardLogos['red-dot'],
      logoAlt: 'Red Dot Award',
      kicker: t('award_05_kicker'),
      title: t('award_05_title'),
      product: t('award_05_product'),
      meta: t('award_05_meta')
    },
    {
      id: 'red-dot-r1-2026',
      href: 'https://www.red-dot.org/ko/project/rog-xreal-r1-89997',
      logoClass: 'award-logo-red-dot',
      logoSrc: home2026_PressAwardLogos['red-dot'],
      logoAlt: 'Red Dot Award',
      kicker: t('award_06_kicker'),
      title: t('award_06_title'),
      product: t('award_06_product'),
      meta: t('award_06_meta')
    },
    {
      id: 'red-dot-beam-pro-2024',
      href: 'https://www.red-dot.org/project/beam-pro-71736',
      logoClass: 'award-logo-red-dot',
      logoSrc: home2026_PressAwardLogos['red-dot'],
      logoAlt: 'Red Dot Award',
      kicker: t('award_07_kicker'),
      title: t('award_07_title'),
      product: t('award_07_product'),
      meta: t('award_07_meta')
    },
    {
      id: 'red-dot-spatial-puzzle-2024',
      href: 'https://www.red-dot.org/project/spatial-puzzle-71737',
      logoClass: 'award-logo-red-dot',
      logoSrc: home2026_PressAwardLogos['red-dot'],
      logoAlt: 'Red Dot Award',
      kicker: t('award_08_kicker'),
      title: t('award_08_title'),
      product: t('award_08_product'),
      meta: t('award_08_meta')
    }
  ];
}

const reviewsPerPage = 4;

const marqueeCopies = [
  { id: 'leading', duplicate: true },
  { id: 'primary', duplicate: false },
  { id: 'trailing', duplicate: true }
] as const;

function useInfiniteMarquee(
  viewportRef: RefObject<HTMLDivElement | null>,
  {
    align = 'center',
    autoplayOnHover = false,
    itemCount,
    itemSelector,
    onActiveIndexChange,
    setSelector,
    speed
  }: {
    /** `start` treats the item at the viewport's left edge as active and scrolls items there. */
    align?: 'center' | 'start';
    autoplayOnHover?: boolean;
    itemCount: number;
    itemSelector: string;
    onActiveIndexChange?: (index: number) => void;
    setSelector: string;
    speed: number;
  }
) {
  const controlsRef = useRef<{ scrollToIndex: (index: number) => void } | null>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let previousTime = performance.now();
    let pausedUntil = 0;
    let pointerDown = false;
    let pointerHover = false;
    let mouseDragging = false;
    let suppressClick = false;
    let pointerStartX = 0;
    let scrollStart = 0;
    let activeIndex = -1;
    let speedScale = 0;
    // WebKit truncates scrollLeft to whole pixels, so sub-pixel autoplay steps
    // (0.5px per frame at 120Hz) would be lost. Accumulate the offset here and
    // only write it out; native scrolls re-sync it in onScroll.
    let position = 0;
    let inView = true;
    // iOS scrolls on a separate thread: writing scrollLeft while a finger or
    // momentum is moving the viewport makes the two disagree, and the strip
    // jumps to unpainted space. Touch fires pointercancel as soon as panning
    // starts, so track the finger with touch events and only loop-jump once
    // native scrolling has been quiet for a moment.
    let touching = false;
    let lastNativeScroll = 0;
    const settleDelay = 180;

    const cycleWidth = () => {
      const sets = viewport.querySelectorAll<HTMLElement>(setSelector);
      if (sets.length > 1) {
        return sets[1].getBoundingClientRect().left - sets[0].getBoundingClientRect().left;
      }
      return sets[0]?.getBoundingClientRect().width ?? 0;
    };

    const primarySet = () => viewport.querySelector<HTMLElement>(`${setSelector}[data-primary="true"]`);

    const normalize = () => {
      const width = cycleWidth();
      if (!width) return;
      // Keep the offset inside the middle copy so the next gesture has a full
      // cycle of headroom in either direction.
      let next = position;
      while (next >= width * 1.5) next -= width;
      while (next < width * 0.5) next += width;
      if (next !== position) {
        position = next;
        viewport.scrollLeft = position;
      }
    };

    const pause = (duration = 1400) => {
      pausedUntil = performance.now() + duration;
    };

    const updateActiveIndex = () => {
      const width = cycleWidth();
      const set = primarySet();
      if (!width || !set) return;
      const items = Array.from(set.querySelectorAll<HTMLElement>(itemSelector));
      if (!items.length) return;

      const logicalLeft = (((viewport.scrollLeft - width) % width) + width) % width;
      const logicalCenter = (logicalLeft + (align === 'start' ? 0 : viewport.clientWidth / 2)) % width;
      const setBounds = set.getBoundingClientRect();
      let closestIndex = 0;
      let closestDistance = Number.POSITIVE_INFINITY;

      items.forEach((item, index) => {
        const bounds = item.getBoundingClientRect();
        const itemCenter = bounds.left - setBounds.left + (align === 'start' ? 0 : bounds.width / 2);
        const directDistance = Math.abs(itemCenter - logicalCenter);
        const distance = Math.min(directDistance, width - directDistance);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = index;
        }
      });

      if (closestIndex !== activeIndex) {
        activeIndex = closestIndex;
        onActiveIndexChange?.(closestIndex);
      }
    };

    const scrollToIndex = (index: number) => {
      const set = primarySet();
      const items = set ? Array.from(set.querySelectorAll<HTMLElement>(itemSelector)) : [];
      const item = items[(index + itemCount) % itemCount];
      if (!set || !item) return;

      const setBounds = set.getBoundingClientRect();
      const itemBounds = item.getBoundingClientRect();
      const itemLeft = itemBounds.left - setBounds.left;
      const target = align === 'start' ? set.offsetLeft + itemLeft : set.offsetLeft + itemLeft + itemBounds.width / 2 - viewport.clientWidth / 2;
      pause(1800);
      viewport.scrollTo({ left: target, behavior: 'smooth' });
      activeIndex = (index + itemCount) % itemCount;
      onActiveIndexChange?.(activeIndex);
    };

    controlsRef.current = { scrollToIndex };

    const onPointerDown = (event: PointerEvent) => {
      pointerDown = true;
      mouseDragging = false;
      pointerStartX = event.clientX;
      scrollStart = viewport.scrollLeft;
      pause();
      if (event.pointerType === 'mouse') viewport.setPointerCapture(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!pointerDown || event.pointerType !== 'mouse') return;
      const distance = pointerStartX - event.clientX;
      if (Math.abs(distance) > 4) {
        mouseDragging = true;
        suppressClick = true;
      }
      if (!mouseDragging) return;
      event.preventDefault();
      position = scrollStart + distance;
      viewport.scrollLeft = position;
    };

    const onPointerEnd = (event: PointerEvent) => {
      pointerDown = false;
      pause();
      position = viewport.scrollLeft;
      normalize();
      if (event.pointerType === 'mouse' && viewport.hasPointerCapture(event.pointerId)) {
        viewport.releasePointerCapture(event.pointerId);
      }
      if (suppressClick) window.setTimeout(() => (suppressClick = false), 0);
    };

    const onPointerEnter = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') pointerHover = true;
    };

    const onPointerLeave = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') pointerHover = false;
    };

    const onClickCapture = (event: MouseEvent) => {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    };

    const onWheel = () => pause();

    // Touch swipes, momentum and smooth scrollToIndex move the viewport
    // natively. Adopt that offset and hold autoplay until it settles, instead of
    // writing over an in-flight momentum scroll.
    const onScroll = () => {
      if (Math.abs(viewport.scrollLeft - position) < 2) return;
      position = viewport.scrollLeft;
      lastNativeScroll = performance.now();
      if (lastNativeScroll >= pausedUntil) pause(600);
    };

    const onTouchStart = () => {
      touching = true;
      pause();
    };

    const onTouchEnd = () => {
      touching = false;
      pause();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      scrollToIndex(Math.max(activeIndex, 0) + direction);
    };

    const tick = (time: number) => {
      const elapsed = Math.min(time - previousTime, 40);
      previousTime = time;
      if (!inView) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const settled = !pointerDown && !touching && time - lastNativeScroll > settleDelay;
      if (settled) normalize();
      const isAutoplaying = !reducedMotion.matches && settled && time >= pausedUntil && (!autoplayOnHover || pointerHover);
      if (autoplayOnHover) {
        // Glide in and out of hover autoplay instead of snapping.
        const rampStep = elapsed / (isAutoplaying ? 420 : 260);
        speedScale = isAutoplaying ? Math.min(1, speedScale + rampStep) : Math.max(0, speedScale - rampStep);
      } else {
        speedScale = isAutoplaying ? 1 : 0;
      }
      if (speedScale > 0) {
        position += elapsed * speed * speedScale;
        viewport.scrollLeft = position;
      }
      updateActiveIndex();
      frame = requestAnimationFrame(tick);
    };

    const initialize = () => {
      const width = cycleWidth();
      if (width) viewport.scrollLeft = width;
      position = viewport.scrollLeft;
      previousTime = performance.now();
      frame = requestAnimationFrame(tick);
    };

    viewport.addEventListener('pointerdown', onPointerDown);
    viewport.addEventListener('pointermove', onPointerMove, { passive: false });
    viewport.addEventListener('pointerup', onPointerEnd);
    viewport.addEventListener('pointercancel', onPointerEnd);
    viewport.addEventListener('pointerenter', onPointerEnter);
    viewport.addEventListener('pointerleave', onPointerLeave);
    viewport.addEventListener('wheel', onWheel, { passive: true });
    viewport.addEventListener('scroll', onScroll, { passive: true });
    viewport.addEventListener('touchstart', onTouchStart, { passive: true });
    viewport.addEventListener('touchend', onTouchEnd, { passive: true });
    viewport.addEventListener('touchcancel', onTouchEnd, { passive: true });
    // Entries can arrive batched; only the latest reflects the current state.
    const visibility = new IntersectionObserver(entries => {
      inView = entries.at(-1)?.isIntersecting ?? false;
      position = viewport.scrollLeft;
      previousTime = performance.now();
    });
    visibility.observe(viewport);
    viewport.addEventListener('click', onClickCapture, true);
    viewport.addEventListener('keydown', onKeyDown);
    const initializeFrame = requestAnimationFrame(initialize);

    return () => {
      cancelAnimationFrame(initializeFrame);
      cancelAnimationFrame(frame);
      viewport.removeEventListener('pointerdown', onPointerDown);
      viewport.removeEventListener('pointermove', onPointerMove);
      viewport.removeEventListener('pointerup', onPointerEnd);
      viewport.removeEventListener('pointercancel', onPointerEnd);
      viewport.removeEventListener('pointerenter', onPointerEnter);
      viewport.removeEventListener('pointerleave', onPointerLeave);
      viewport.removeEventListener('wheel', onWheel);
      viewport.removeEventListener('scroll', onScroll);
      viewport.removeEventListener('touchstart', onTouchStart);
      viewport.removeEventListener('touchend', onTouchEnd);
      viewport.removeEventListener('touchcancel', onTouchEnd);
      visibility.disconnect();
      viewport.removeEventListener('click', onClickCapture, true);
      viewport.removeEventListener('keydown', onKeyDown);
      controlsRef.current = null;
    };
  }, [align, autoplayOnHover, itemCount, itemSelector, onActiveIndexChange, setSelector, speed, viewportRef]);

  return useCallback((index: number) => {
    controlsRef.current?.scrollToIndex(index);
  }, []);
}

function AwardCard({ award, duplicate }: { award: Award; duplicate: boolean }) {
  return (
    <a
      className="award"
      href={award.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-hidden={duplicate ? true : undefined}
      tabIndex={duplicate ? -1 : undefined}
    >
      <div className="award-visual">
        <div className="award-logo-wrap">
          <img className={`award-logo ${award.logoClass}`} src={award.logoSrc} alt={duplicate ? '' : award.logoAlt} draggable={false} />
        </div>
      </div>
      <div className="award-copy">
        <small className="award-kicker">{award.kicker}</small>
        <strong>{award.title}</strong>
        <span className="award-meta">
          <span>{award.product}</span>
          <span className="award-more">{award.meta}</span>
        </span>
      </div>
    </a>
  );
}

export default function PressSection() {
  const t = useTranslations('Home2026.press');
  const mediaReviews = buildMediaReviews(t);
  const mediaReviewPages = Array.from({ length: Math.ceil(mediaReviews.length / reviewsPerPage) }, (_, index) =>
    mediaReviews.slice(index * reviewsPerPage, (index + 1) * reviewsPerPage)
  );
  const awards = buildAwards(t);
  const sectionRef = useRef<HTMLElement>(null);
  const reviewViewportRef = useRef<HTMLDivElement>(null);
  const [activeReview, setActiveReview] = useState(0);
  const awardViewportRef = useRef<HTMLDivElement>(null);
  const showReview = useInfiniteMarquee(reviewViewportRef, {
    // One step per review, like the hero's one dot per product.
    align: 'start',
    autoplayOnHover: true,
    itemCount: mediaReviews.length,
    itemSelector: '.press-card',
    onActiveIndexChange: setActiveReview,
    setSelector: '.press-slider-set',
    speed: 0.06
  });
  useInfiniteMarquee(awardViewportRef, {
    itemCount: awards.length,
    itemSelector: '.award',
    setSelector: '.award-set',
    speed: 0.06
  });

  return (
    <section className={`section home-2026 ${styles.root}`} id="press" ref={sectionRef}>
      <div className="shell">
        <div className="section-head">
          <h2 data-title-reveal="" data-page-title="">
            {t('title')}
          </h2>
          <p data-supporting-copy="">{t('body')}</p>
        </div>
        <div className="press-slider">
          <div className="press-slider-frame">
            <div
              className="press-slider-viewport"
              aria-label="Media reviews"
              ref={reviewViewportRef}
              role="region"
              tabIndex={0 /* NOSONAR: scrollable region needs keyboard focus */}
            >
              <div className="press-slider-track">
                {marqueeCopies.map(({ id, duplicate }) => (
                  <div
                    aria-hidden={duplicate ? true : undefined}
                    className="press-slider-set"
                    data-primary={duplicate ? undefined : 'true'}
                    key={`reviews-${id}`}
                  >
                    {mediaReviewPages.map((page, pageIndex) => (
                      <div className="press-slider-page" key={`${id}-page-${pageIndex}`}>
                        {page.map((review, reviewIndex) => {
                          const absoluteIndex = pageIndex * reviewsPerPage + reviewIndex;
                          return (
                            <a
                              aria-label={duplicate ? undefined : `${review.logoAlt} review, ${absoluteIndex + 1} of ${mediaReviews.length}`}
                              className="press-card"
                              href={review.href}
                              key={`${id}-${review.id}`}
                              rel="noopener noreferrer"
                              tabIndex={duplicate ? -1 : undefined}
                              target="_blank"
                            >
                              <div className="press-logo-wrap">
                                <img
                                  alt={duplicate ? '' : review.logoAlt}
                                  className={`press-logo press-logo-${review.id}`}
                                  draggable={false}
                                  src={review.logoSrc}
                                />
                              </div>
                              <blockquote>{review.quote}</blockquote>
                            </a>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <nav className="press-slider-nav" aria-label="Select media review">
            {mediaReviews.map((review, index) => (
              <button
                aria-current={activeReview === index ? 'true' : undefined}
                aria-label={`Show ${review.logoAlt} review`}
                className={activeReview === index ? 'is-active' : undefined}
                key={`review-dot-${review.id}`}
                onClick={() => showReview(index)}
                type="button"
              />
            ))}
          </nav>
        </div>
        <div className="award-marquee" aria-label="Selected industry and product recognition">
          <div className="award-marquee-frame">
            <div className="award-viewport" ref={awardViewportRef} role="region" tabIndex={0 /* NOSONAR: scrollable region needs keyboard focus */}>
              <div className="award-strip">
                {marqueeCopies.map(({ id, duplicate }) => (
                  <div className="award-set" data-primary={duplicate ? undefined : 'true'} key={id} aria-hidden={duplicate ? true : undefined}>
                    {awards.map(award => (
                      <AwardCard award={award} duplicate={duplicate} key={`${id}-${award.id}`} />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
