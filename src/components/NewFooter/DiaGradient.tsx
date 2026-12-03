'use client';

import { useEffect, useId, useRef, useState } from 'react';
import styles from './DiaGradient.module.scss';

type Stop = { offset: number; color: string };

const VBW = 1271;
const VBH = 599;

/** Minimum source pixels reserved outside the viewport for the Gaussian blur. */
const MIN_FILTER_BLEED = 64;

// Atmosphere-from-orbit palette, read bottom to top: sky blue at the edge, a
// pale icy haze band, then cobalt deepening through navy into black space.
const DIA_STOPS: Stop[] = [
  { offset: 0, color: '#5FA8F5' },
  { offset: 0.1, color: '#9CCBFA' },
  { offset: 0.22, color: '#DDEEFD' },
  { offset: 0.34, color: '#8EC0F6' },
  { offset: 0.46, color: '#2F7FE8' },
  { offset: 0.58, color: '#0B4FCB' },
  { offset: 0.72, color: '#06258A' },
  { offset: 0.86, color: '#030E45' },
  { offset: 1, color: '#01041400' }
];

function bellHeights(n: number, peak: number, valley: number): number[] {
  const heights: number[] = [];
  const mid = (n - 1) / 2;

  for (let i = 0; i < n; i++) {
    const t = mid === 0 ? 0 : Math.abs(i - mid) / mid;
    const eased = 1 - Math.pow(t, 1.24);
    heights.push(peak * VBH * (valley + (1 - valley) * eased));
  }

  return heights;
}

type DiaGradientProps = {
  bars?: number;
  blur?: number;
  peak?: number;
  valley?: number;
  stops?: Stop[];
};

/** How long the band holds its stretch after the last scroll input -- long
 *  enough to bridge the gaps between wheel notches, short enough that letting
 *  go feels immediate. */
const IDLE_MS = 50;

/** Period of the critically damped spring that lets the band back down: it
 *  starts from rest, is halfway home in ~85ms, and has settled by ~470ms.
 *  The release is evaluated as a closed-form function of elapsed time rather
 *  than integrated frame by frame, so a stalled frame cannot drag the retract
 *  out -- the band lands on schedule even on a janky page. */
const RELEASE_PERIOD_MS = 320;

/** Below this the glow counts as retracted and hands all of its height back. */
const RETRACTED_BELOW_PX = 0.5;

/** The band may be pulled past its resting height, up to this multiple of the
 *  artwork height, so a long flick keeps stretching instead of topping out a
 *  few hundred pixels past the end of the page. */
const MAX_STRETCH_SCALE = 1.4;

/** Share of the artwork height that rises behind the footer copy instead of
 *  pushing it up, so the glow and the footer overlap a little. */
const OVERLAP_SCALE = 0.55;

/** Window the scroll input is averaged over to read the stretch velocity. */
const VELOCITY_WINDOW_MS = 140;

/** How long the scroll's momentum keeps carrying the band up after the input
 *  stops, before the spring takes over -- the same coast a flicked page has. */
const COAST_MS = 140;

/** The carry is capped at this fraction of the artwork height, so even a very
 *  fast flick cannot double the band. */
const MOMENTUM_CAP_SCALE = 0.15;

/** Trimmed off the room below the viewport so a couple of rounding pixels at
 *  the end of the document cannot hold the stretch back. */
const BOTTOM_SLACK_PX = 2;

/** Angular frequency of the release spring, in rad/s. */
const RELEASE_OMEGA = (2 * Math.PI) / (RELEASE_PERIOD_MS / 1000);

/** Keyboard scrolling carries no distance, so a key press uses this step. */
const LINE_STEP_PX = 40;

/**
 * Dia Browser's footer glow: blurred rainbow columns, tallest in the middle,
 * rising out of the bottom edge of the page while the page is scrolled past its
 * end.
 *
 * Scrolling past the end stretches the band one pixel per pixel the page could
 * not spend moving, and the page is held at its end at the same time -- the
 * stretch eats into the viewport instead of unfolding below the fold, so the
 * glow is visible from the first pixel, and lifts the footer copy with it. It
 * keeps growing well past its resting height, up to `MAX_STRETCH_SCALE` times
 * the artwork. Scrolling stops -> the band coasts on the scroll's momentum for
 * a moment, then a critically damped spring lets the stretch back down. Either
 * way the band hands every pixel of its height back, leaving the footer flush
 * with the legal row.
 *
 * The trigger is the scroll *input* -- wheel, touch drag, and the keyboard keys
 * that scroll a step -- rather than a change in `scrollY`. Once the page sits
 * at its very end it cannot move any further, so the extra input is the only
 * signal that the user kept going; it also keeps programmatic jumps (anchor
 * links, scroll restoration) from popping the band open.
 * Source concept: https://arlan.me/vault/dia-gradient (MIT).
 */
export default function DiaGradient({ bars = 9, blur = 28, peak = 0.98, valley = 0.55, stops = DIA_STOPS }: DiaGradientProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const riserRef = useRef<HTMLDivElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const gradientId = `dia-gradient-${uid}`;
  const filterId = `dia-blur-${uid}`;

  // Read the query after mount so the server and the first client render match.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(query.matches);

    sync();
    query.addEventListener('change', sync);

    return () => query.removeEventListener('change', sync);
  }, []);

  // Stretch the glow while the page sits at its end and keeps being scrolled.
  useEffect(() => {
    const layer = rootRef.current;
    const riser = riserRef.current;
    if (!layer || !riser) return;

    let bandPx = Math.max(1, riser.offsetHeight);
    let maxStretch = bandPx * MAX_STRETCH_SCALE;
    let stretch = 0; // px the page has been asked to move past its end
    let pending = 0; // input collected since the last painted frame
    let lastScrollY = window.scrollY;
    let painted = -1;
    let lastInputAt = Number.NEGATIVE_INFINITY;
    let velocity = 0; // px/s the input was adding, averaged over the last flick
    const trail: { at: number; delta: number }[] = [];

    const paint = (px: number) => {
      if (px === painted) return;
      painted = px;

      // The layout box trails the visible band by OVERLAP_SCALE of the artwork,
      // so the top of the glow tucks in behind the footer copy while the rest
      // still stacks below it. A retracted band leaves no gap behind the footer.
      const height = Math.min(maxStretch, Math.max(0, px));
      const fraction = height / bandPx;
      const box = Math.max(0, height - bandPx * OVERLAP_SCALE * Math.min(1, fraction));
      layer.style.height = `${box}px`;
      riser.style.transform = `scaleY(${fraction.toFixed(4)})`;
    };

    if (reducedMotion) {
      paint(0);
      return;
    }

    let frame: number | undefined;
    let lastTouchY = 0;
    let releaseFrom = 0; // stretch the spring was let go from
    let releaseAt = 0; // frame time the spring started, 0 while it is idle
    let releaseCarry = 0; // px the scroll's momentum adds before the spring

    paint(0);

    const measure = () => {
      bandPx = Math.max(1, riser.offsetHeight);
      maxStretch = bandPx * MAX_STRETCH_SCALE;
      painted = -1;
      paint(stretch);
    };

    /** Px the document can still scroll below the viewport. */
    const roomBelow = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight - window.scrollY - BOTTOM_SLACK_PX);

    /** Let the band back down once the input has stopped: coast, then spring. */
    const applyRelease = (now: number) => {
      // Two stages, both closed-form in elapsed time so a stalled frame
      // cannot drag the release out.
      if (releaseAt === 0) {
        releaseFrom = stretch;
        releaseAt = now;
        // Coast first: the band keeps stretching for COAST_MS while the
        // scroll's momentum bleeds off, exactly the way the page itself
        // glides to a stop. The ramp starts at the scroll's speed and ends at
        // rest, so the spring can pick it up without a kink.
        releaseCarry = Math.min((velocity * COAST_MS) / 2000, bandPx * MOMENTUM_CAP_SCALE);
      }
      const elapsed = now - releaseAt;
      if (elapsed < COAST_MS) {
        const u = elapsed / COAST_MS;
        stretch = releaseFrom + releaseCarry * (2 * u - u * u);
      } else {
        // Then let go with a critically damped spring, so the band eases
        // back down instead of dropping: x(t) = x0 * (1 + wt) * e^(-wt).
        const seconds = (elapsed - COAST_MS) / 1000;
        const decay = (1 + RELEASE_OMEGA * seconds) * Math.exp(-RELEASE_OMEGA * seconds);
        stretch = (releaseFrom + releaseCarry) * decay;
      }
      stretch = Math.min(maxStretch, stretch);

      if (stretch < RETRACTED_BELOW_PX) {
        stretch = 0;
        releaseAt = 0;
        releaseCarry = 0;
      }
    };

    const tick = () => {
      frame = undefined;
      // Read the wall clock instead of the rAF timestamp: input arrives
      // stamped with `performance.now()`, and on a busy page the frame
      // timestamp can run well behind it, which would stretch the release.
      const now = performance.now();

      // Scrolling the document spends input, so only what is left over
      // stretches the band. Both halves are needed: the room below covers
      // input the frame has not seen applied yet, and the distance the page
      // moved covers input the browser already spent -- the page's own
      // scroll-driven sections keep handing back a few pixels of room at the
      // very end, and a single stale frame must not swallow a whole burst.
      const pageMoved = Math.max(0, window.scrollY - lastScrollY);
      const spent = Math.max(roomBelow(), pageMoved);
      const input = pending;
      pending = 0;

      const before = stretch;
      if (input !== 0) {
        // While the user is scrolling the band tracks the input one to one.
        releaseAt = 0;
        const overscroll = input > 0 ? Math.max(0, input - spent) : Math.min(0, input);
        stretch = Math.min(maxStretch, Math.max(0, stretch + overscroll));
      } else if (stretch > 0 && now - lastInputAt > IDLE_MS) {
        applyRelease(now);
      }

      paint(stretch);

      if (stretch > before) {
        // Hold the page at its end while the band grows, so the stretch eats
        // into the viewport and lifts the footer copy instead of unfolding
        // below the fold. Flush the taller layout first, then park on the new
        // bottom -- the page's own scroll-driven sections leave a few pixels
        // of slack behind, and the glow has to sit on the viewport edge from
        // its first pixel. `instant` beats the global `scroll-behavior`.
        layer.getBoundingClientRect();
        const bottom = document.documentElement.scrollHeight - window.innerHeight;
        // Sub-pixel growth is not worth a scroll event on every frame -- the
        // page's own scroll-driven sections listen for those.
        if (bottom - window.scrollY >= 0.5) {
          window.scrollTo({ top: bottom, behavior: 'instant' });
        }
      }

      // Ours is not input the user spent, so it must not read as page movement
      // on the next frame.
      lastScrollY = window.scrollY;

      if (stretch > 0) frame = window.requestAnimationFrame(tick);
    };

    const schedule = () => {
      frame ??= window.requestAnimationFrame(tick);
    };

    /** direction: 1 while the page content moves up, -1 while it moves down. */
    const push = (direction: 1 | -1, distance: number) => {
      if (distance <= 0) return;

      const now = performance.now();
      const delta = direction * distance;
      lastInputAt = now;
      pending += delta;

      // Track how fast the stretch is being asked to grow. Averaging the
      // events of the last instant gives the release spring a starting speed
      // that matches the scroll, so a flick carries instead of stopping dead.
      trail.push({ at: now, delta });
      const cutoff = now - VELOCITY_WINDOW_MS;
      while (trail.length > 0 && trail[0].at < cutoff) trail.shift();
      let moved = 0;
      for (const entry of trail) moved += entry.delta;
      velocity = Math.max(0, (moved / VELOCITY_WINDOW_MS) * 1000);

      schedule();
    };

    const handleWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;

      let modeScale = 1;
      if (event.deltaMode === 1) modeScale = 16;
      else if (event.deltaMode === 2) modeScale = window.innerHeight;
      push(event.deltaY > 0 ? 1 : -1, Math.abs(event.deltaY) * modeScale);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      let step = 0;
      if (event.key === 'ArrowDown') step = LINE_STEP_PX;
      else if (event.key === 'PageDown') step = window.innerHeight * 0.9;
      if (step === 0) return;

      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) {
        return;
      }

      push(1, step);
    };

    const handleTouchStart = (event: TouchEvent) => {
      lastTouchY = event.touches[0]?.clientY ?? lastTouchY;
    };

    const handleTouchMove = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY ?? lastTouchY;
      const delta = y - lastTouchY;
      lastTouchY = y;
      if (delta === 0) return;

      // Dragging the finger up pulls the content up, same as wheel deltaY > 0.
      push(delta < 0 ? 1 : -1, Math.abs(delta));
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('resize', measure);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('resize', measure);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  const heights = bellHeights(bars, peak, valley);
  const columnWidth = VBW / bars;
  const filterBleed = Math.max(MIN_FILTER_BLEED, blur * 4);
  return (
    <div ref={rootRef} className={styles.layer} aria-hidden="true">
      <div ref={riserRef} className={styles.riser}>
        <svg className={styles.svg} viewBox={`0 0 ${VBW} ${VBH}`} preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="1" x2="0" y2="0">
              {stops.map(stop => (
                <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
              ))}
            </linearGradient>
            <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation={blur} />
            </filter>
          </defs>
          {heights.map((height, index) => (
            <g key={index /* NOSONAR: fixed bar count, no stable business id */} filter={`url(#${filterId})`}>
              <rect
                x={index * columnWidth - filterBleed}
                y={VBH - height - filterBleed}
                width={columnWidth * 1.23 + filterBleed * 2}
                height={height + filterBleed * 2}
                fill={`url(#${gradientId})`}
              />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
