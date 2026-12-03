'use client';
import StepNavigator from '../StepNavigator';
import { home2026_Industry3msLatency } from '@/constants/images/home-2026';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import Swiper from 'swiper';
import { useTranslations } from 'next-intl';
import styles from './IndustryCards.module.scss';
import IndustryChipVideo from './IndustryChipVideo';
import IndustryWarpField from './IndustryWarpField';
import Native3DoFVideo from './Native3DoFVideo';
import Real3DVideo from './Real3DVideo';

const CARD_COUNT = 4;
// State class on <html> while the first-visit scroll gate holds the page. The
// gate holds by taking the scroll input away, never by locking the root's
// overflow (home.css used to do that); the class itself carries no styles and is
// read by the optics release to know the page is being held.
const GATE_CLASS = 'industry-card-gate';
// Gate rhythm. A trackpad keeps firing wheel events through its momentum long
// after the swipe, so desktop waits longer before the next card; a finger
// swipe is one clean gesture, so phones can step again sooner.
const WHEEL_COOLDOWN = 800;
const TOUCH_COOLDOWN = 550;
// Wheel delta (px) and finger travel (px) that count as one step.
const WHEEL_STEP = 20;
const TOUCH_STEP = 36;
// Wheel events further apart than this start a new gesture.
const WHEEL_GAP = 180;

export default function IndustryCards({ onComplete, onChipPlay }: { onComplete?: () => void; onChipPlay?: () => void }) {
  const t = useTranslations('Home2026.industry');
  const containerRef = useRef<HTMLDivElement>(null);
  const instance = useRef<Swiper | null>(null);
  const dots = useRef<Array<HTMLButtonElement | null>>([]);
  const [active, setActive] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const media = matchMedia('(max-width: 700px)');
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const [settledActive, setSettledActive] = useState(0);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (isMobile) {
      setRevealed(true);
      onComplete?.();
      onChipPlay?.();
    }
  }, [isMobile, onComplete, onChipPlay]);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestedSlide = useRef<number | null>(null);
  const scheduleSettle = useRef<(() => void) | null>(null);
  const revealCards = useCallback(() => setRevealed(true), []);
  // Set by the rail effect: glide to a card.
  const goToRef = useRef<((index: number) => void) | null>(null);
  // Cards seen this visit; the chip is the first one shown.
  const seen = useRef(new Set<number>([0]));
  // The card shown (or being glided to). The scroll gate steps from this, not
  // from the rail's scroll position, which lags behind a glide still under way.
  const activeRef = useRef(0);
  useEffect(() => {
    activeRef.current = active;
    seen.current.add(active);
  }, [active]);
  useEffect(() => {
    const container = containerRef.current;
    const rail = container?.querySelector<HTMLElement>('[data-screen-validation-cards]');
    const first = rail?.querySelector<HTMLElement>('[data-validation-card]');
    if (!container || !rail || !first) return;
    rail.dataset.swiperReady = 'true';
    const swiper = new Swiper(container, {
      wrapperClass: 'screen-validation-cards',
      slideClass: 'screen-validation-card',
      cssMode: true,
      initialSlide: 0,
      slidesPerView: 'auto',
      // The authored rail already centers the card with CSS padding. Use the
      // card width as Swiper's logical viewport so its last snap stays centered.
      width: first.getBoundingClientRect().width,
      spaceBetween: matchMedia('(max-width: 700px)').matches ? 14 : 24,
      resizeObserver: false,
      updateOnWindowResize: false,
      on: { slideChange: current => setActive(current.activeIndex) }
    });
    instance.current = swiper;
    const finishSwitch = () => {
      const index = swiper.activeIndex;
      // cssMode uses native scrolling, so Swiper transition-end events do not
      // represent completion. Also reject intermediate slides on a long jump.
      if (requestedSlide.current !== null && requestedSlide.current !== index) return;
      const target = swiper.snapGrid[index];
      if (target === undefined || Math.abs(rail.scrollLeft - target) > 2) return;
      requestedSlide.current = null;
      setSettledActive(index);
    };
    const settle = () => {
      setSettledActive(-1);
      if (settleTimer.current) clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(finishSwitch, 120);
    };
    scheduleSettle.current = settle;
    const scrollEnd = () => {
      if (settleTimer.current) clearTimeout(settleTimer.current);
      finishSwitch();
    };
    // Free native scrolling let one flick fly past a card or stop short of it.
    // Swipes and trackpad gestures are taken over here instead: the rail
    // follows the finger, then settles on the next card, at most one per swipe.
    let snapRestore: ReturnType<typeof setTimeout> | undefined;
    let lastTarget = 0;
    // Swiper's activeIndex follows the scroll position, so mid-drag or
    // mid-glide it can already read the next card. Step from where the rail
    // is headed instead, or a swipe would skip a card.
    const currentIndex = () => (snapRestore !== undefined ? lastTarget : swiper.activeIndex);
    const releaseSnap = () => {
      clearTimeout(snapRestore);
      rail.style.scrollSnapType = 'none';
    };
    const restoreSnap = () => {
      clearTimeout(snapRestore);
      snapRestore = undefined;
      rail.style.removeProperty('scroll-snap-type');
    };
    const goTo = (index: number) => {
      const target = Math.max(0, Math.min(swiper.slides.length - 1, index));
      lastTarget = target;
      if (settleTimer.current) clearTimeout(settleTimer.current);
      requestedSlide.current = target;
      setSettledActive(-1);
      setActive(target);
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      // Snapping stays off until the glide lands, so it cannot pull the rail
      // to whichever card is nearest on the way.
      releaseSnap();
      swiper.slideTo(target, reduced ? 0 : 320);
      scheduleSettle.current?.();
      snapRestore = setTimeout(restoreSnap, reduced ? 0 : 700);
    };
    const SWIPE_SHARE = 0.12;
    const SWIPE_SPEED = 0.3;
    // Touch is read from touch events rather than pointer events with
    // touch-action: the touchmove listener can then hold off the browser's own
    // horizontal pan everywhere, iOS Safari included, while vertical swipes
    // still scroll the page.
    let drag: {
      id: number;
      index: number;
      x: number;
      y: number;
      left: number;
      lastX: number;
      lastT: number;
      speed: number;
      axis?: 'x' | 'y';
    } | null = null;
    const touchById = (list: TouchList, id: number) => Array.from(list).find(touch => touch.identifier === id);
    const startDrag = (event: TouchEvent) => {
      requestedSlide.current = null;
      if (drag || event.touches.length !== 1) return;
      const touch = event.changedTouches[0];
      drag = {
        id: touch.identifier,
        index: currentIndex(),
        x: touch.clientX,
        y: touch.clientY,
        left: rail.scrollLeft,
        lastX: touch.clientX,
        lastT: event.timeStamp,
        speed: 0
      };
    };
    // The first movement decides the gesture; until then the native pan is
    // held off so the rail cannot start scrolling before the swipe is read.
    const resolveDragAxis = (event: TouchEvent, dx: number, dy: number): 'x' | 'y' | undefined => {
      if (Math.abs(dx) >= Math.abs(dy) && event.cancelable) event.preventDefault();
      if (Math.hypot(dx, dy) < 6) return undefined;
      const axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (axis === 'x') releaseSnap();
      return axis;
    };
    // Resist past the first and last card.
    const resistRailEdge = (left: number, max: number) => {
      if (left < 0) return left / 3;
      if (left > max) return max + (left - max) / 3;
      return left;
    };
    const moveDrag = (event: TouchEvent) => {
      if (!drag) return;
      const touch = touchById(event.changedTouches, drag.id);
      if (!touch) return;
      const dx = touch.clientX - drag.x;
      const dy = touch.clientY - drag.y;
      if (!drag.axis) {
        drag.axis = resolveDragAxis(event, dx, dy);
        if (drag.axis !== 'x') return;
      }
      if (drag.axis !== 'x') return;
      if (event.cancelable) event.preventDefault();
      const max = rail.scrollWidth - rail.clientWidth;
      rail.scrollLeft = resistRailEdge(drag.left - dx, max);
      const dt = event.timeStamp - drag.lastT;
      if (dt > 0) drag.speed = drag.speed * 0.4 + ((touch.clientX - drag.lastX) / dt) * 0.6;
      drag.lastX = touch.clientX;
      drag.lastT = event.timeStamp;
    };
    const endDrag = (event: TouchEvent) => {
      if (!drag) return;
      const touch = touchById(event.changedTouches, drag.id);
      if (!touch) return;
      const current = drag;
      drag = null;
      if (current.axis !== 'x') return;
      const dx = touch.clientX - current.x;
      const width = first.getBoundingClientRect().width;
      const flung = event.type === 'touchend' && (Math.abs(dx) > width * SWIPE_SHARE || Math.abs(current.speed) > SWIPE_SPEED);
      let step = 0;
      if (flung) step = dx < 0 ? 1 : -1;
      goTo(current.index + step);
    };
    // Trackpads: one card per gesture. A gesture keeps sending wheel events
    // through its momentum, which only ever slows down; a fresh swipe shows up
    // as the deltas rising again, so it is let through even mid-momentum.
    let wheelTotal = 0;
    let wheelLocked = false;
    let wheelLast = 0;
    let wheelStepAt = 0;
    let wheelQuiet: ReturnType<typeof setTimeout> | undefined;
    const wheel = (event: WheelEvent) => {
      requestedSlide.current = null;
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      const size = Math.abs(event.deltaX);
      if (wheelLocked && event.timeStamp - wheelStepAt > 300 && size > wheelLast * 1.6 + 2) {
        wheelLocked = false;
        wheelTotal = 0;
      }
      wheelLast = size;
      clearTimeout(wheelQuiet);
      wheelQuiet = setTimeout(() => {
        wheelLocked = false;
        wheelTotal = 0;
        wheelLast = 0;
      }, 160);
      if (wheelLocked) return;
      wheelTotal += event.deltaX;
      if (Math.abs(wheelTotal) < 30) return;
      wheelLocked = true;
      wheelStepAt = event.timeStamp;
      goTo(currentIndex() + (wheelTotal > 0 ? 1 : -1));
    };
    goToRef.current = goTo;
    rail.addEventListener('scroll', settle, { passive: true });
    rail.addEventListener('scrollend', scrollEnd);
    rail.addEventListener('touchstart', startDrag, { passive: true });
    rail.addEventListener('touchmove', moveDrag, { passive: false });
    rail.addEventListener('touchend', endDrag);
    rail.addEventListener('touchcancel', endDrag);
    rail.addEventListener('wheel', wheel, { passive: false });
    const resize = () => {
      swiper.params.width = first.getBoundingClientRect().width;
      swiper.params.spaceBetween = matchMedia('(max-width: 700px)').matches ? 14 : 24;
      swiper.update();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    window.addEventListener('resize', resize, { passive: true });
    return () => {
      observer.disconnect();
      rail.removeEventListener('scroll', settle);
      rail.removeEventListener('scrollend', scrollEnd);
      rail.removeEventListener('touchstart', startDrag);
      rail.removeEventListener('touchmove', moveDrag);
      rail.removeEventListener('touchend', endDrag);
      rail.removeEventListener('touchcancel', endDrag);
      rail.removeEventListener('wheel', wheel);
      clearTimeout(snapRestore);
      clearTimeout(wheelQuiet);
      rail.style.removeProperty('scroll-snap-type');
      goToRef.current = null;
      if (settleTimer.current) clearTimeout(settleTimer.current);
      scheduleSettle.current = null;
      window.removeEventListener('resize', resize);
      swiper.destroy(true, true);
      instance.current = null;
      delete rail.dataset.swiperReady;
    };
  }, []);
  // First visit only: once the section reaches the top of the viewport the page
  // is held there and each scroll gesture shows the next card, so all four are
  // seen once. Swipes and the dots keep working meanwhile. It lets go when the
  // last card has been seen, or on scrolling up from the first card (and then
  // holds again on the way back down, until every card has been seen).
  useEffect(() => {
    if (!revealed || isMobile) return;
    const section = document.getElementById('industry');
    if (!section) return;
    const root = document.documentElement;
    let armed = true;
    let engaged = false;
    let cooldownUntil = 0;
    let prevTop = section.getBoundingClientRect().top;
    let prevScrollY = window.scrollY;
    const seenAll = () => seen.current.size >= CARD_COUNT;
    // The page is put back on the section's top with a plain scrollTo. It must not
    // run under a root overflow: hidden (which is why the gate no longer locks the
    // root that way): there the scrollTo moves only the page's own idea of the
    // position, Safari's scroller keeps the old one and takes the page back to it a
    // few frames later, a jump of a whole runway past the section (device log).
    const align = () => {
      const top = section.getBoundingClientRect().top;
      if (Math.abs(top) <= 1) return;
      window.scrollTo({ top: window.scrollY + top, behavior: 'instant' });
    };
    // The page is put back on the section once, after it has come to rest, and
    // never chased while something is still moving it. A finger or a fling on
    // iOS overrides scrollTo, and another script can hold the page too (the
    // optics intro locks it to its own position): correcting on every scroll
    // or frame fought those and shook the page. A small budget of corrections
    // means the gate gives way rather than fight — but a correction only
    // spends budget once the page is at rest: an iOS fling keeps firing
    // scrolls for seconds and eats the whole budget in a few ticks, releasing
    // the gate mid-momentum so the page ran on into the next section before
    // the cards were all shown. While it is still moving, wait; once it rests,
    // pull it back and count that.
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    let corrections = 0;
    let lastTop = 0;
    let lastTopAt = 0;
    const settle = () => {
      settleTimer = undefined;
      if (!engaged) return;
      // Wait for the finger; touchend settles again.
      if (touch) return;
      const top = section.getBoundingClientRect().top;
      if (Math.abs(top) <= 1) {
        corrections = 0;
        return;
      }
      // A fling cannot be stopped from script on iOS, so it carries the page on
      // past the section before the scroll events finally stop: a fast one
      // overshoots by most of a screen, and a hard one by more. Letting go there
      // is what left the next section showing with the cards unseen and the page
      // jumping back on the way up, so the overshoot is put back instead — the
      // hold is the whole point of the gate. Only a jump that lands well past the
      // section (an anchor link, End) is given up on; the chip intro uses the same
      // limit to tell a fling from a jump.
      if (Math.abs(top) > window.innerHeight * 2) {
        release(false);
        return;
      }
      // Momentum in flight (position still changing): do not correct yet and
      // do not spend budget. settleSoon refires as the scroll events land.
      const now = performance.now();
      if (Math.abs(top - lastTop) > 0.5) {
        lastTop = top;
        lastTopAt = now;
        settleSoon();
        return;
      }
      if (now - lastTopAt < 160) {
        settleSoon();
        return;
      }
      if (corrections >= 5) {
        release(false);
        return;
      }
      corrections++;
      align();
    };
    const settleSoon = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 120);
    };
    const engage = () => {
      engaged = true;
      corrections = 0;
      align();
      root.classList.add(GATE_CLASS);
      settleSoon();
      // The gesture that brought the page here is spent; only a new one steps.
      cooldownUntil = Math.max(cooldownUntil, performance.now() + 300);
    };
    const release = (done: boolean) => {
      engaged = false;
      root.classList.remove(GATE_CLASS);
      clearTimeout(settleTimer);
      settleTimer = undefined;
      if (done) armed = false;
    };
    const step = (dir: 1 | -1, now: number, cooldown: number) => {
      const current = activeRef.current;
      let next = current + dir;
      // Down from the last card, with one skipped via the dots: show that one.
      if (next >= CARD_COUNT) next = Array.from({ length: CARD_COUNT }, (_, i) => i).find(i => !seen.current.has(i)) ?? current;
      if (next < 0 || next === current) return;
      cooldownUntil = now + cooldown;
      seen.current.add(next);
      goToRef.current?.(next);
    };

    let lastWheelAt = -Infinity;
    let lastWheelSize = 0;
    let wheelFresh = false;
    let wheelOpen = false;
    let wheelTotal = 0;
    // Times are all performance.now(): event.timeStamp is not on the same clock
    // in every browser, and the release check below has no event to read.
    const wheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const now = performance.now();
      let modeScale = 1;
      if (event.deltaMode === 1) modeScale = 16;
      else if (event.deltaMode === 2) modeScale = window.innerHeight;
      const delta = event.deltaY * modeScale;
      const size = Math.abs(delta);
      // A pause, or deltas rising again mid-momentum, is a new swipe. Tracked
      // while released too, so the swipe that arrives here is not taken as new.
      const fresh = now - lastWheelAt > WHEEL_GAP || size > lastWheelSize * 1.6 + 2;
      lastWheelAt = now;
      lastWheelSize = size;
      if (!engaged) {
        wheelFresh = false;
        wheelOpen = false;
        return;
      }
      if (fresh) wheelFresh = true;
      if (wheelFresh && now >= cooldownUntil) {
        wheelFresh = false;
        wheelOpen = true;
        wheelTotal = 0;
      }
      if (wheelOpen && delta < 0 && activeRef.current === 0) {
        wheelOpen = false;
        release(false);
        return;
      }
      if (event.cancelable) event.preventDefault();
      if (!wheelOpen) return;
      wheelTotal += delta;
      if (Math.abs(wheelTotal) < WHEEL_STEP) return;
      wheelOpen = false;
      step(wheelTotal > 0 ? 1 : -1, now, WHEEL_COOLDOWN);
    };

    // late: the finger went down before the gate held the page (the swipe that
    // brought it here). It never steps; it is only held still.
    let touch: { id: number; x: number; y: number; open: boolean; late: boolean; axis?: 'x' | 'y' } | null = null;
    const touchStart = (event: TouchEvent) => {
      touch = null;
      if (event.touches.length !== 1) return;
      const point = event.changedTouches[0];
      touch = {
        id: point.identifier,
        x: point.clientX,
        y: point.clientY,
        open: engaged && performance.now() >= cooldownUntil,
        late: !engaged
      };
    };
    const abandonTouchDrag = () => {
      touch = null;
      release(false);
    };
    const resolveTouchAxis = (event: TouchEvent, dx: number, dy: number): 'x' | 'y' | undefined => {
      if (event.cancelable) event.preventDefault();
      if (Math.hypot(dx, dy) < 6) return undefined;
      return Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
    };
    const touchMove = (event: TouchEvent) => {
      if (!engaged || !touch) return;
      const id = touch.id;
      const point = Array.from(event.changedTouches).find(item => item.identifier === id);
      if (!point) return;
      // Usually no longer cancelable once the page is scrolling; the page is
      // put back once the gesture is over.
      if (touch.late) {
        if (event.cancelable) event.preventDefault();
        return;
      }
      const dx = point.clientX - touch.x;
      const dy = point.clientY - touch.y;
      if (!touch.axis) {
        // Pulling down on the first card leaves upward: let go before the
        // first move is held, so this same swipe scrolls the page.
        if (touch.open && dy > 0 && dy >= Math.abs(dx) && activeRef.current === 0) {
          abandonTouchDrag();
          return;
        }
        touch.axis = resolveTouchAxis(event, dx, dy);
      }
      // Sideways is the rail's own swipe.
      if (touch.axis !== 'y') return;
      if (event.cancelable) event.preventDefault();
      if (touch.open && dy > 0 && activeRef.current === 0) {
        abandonTouchDrag();
        return;
      }
      if (!touch.open || Math.abs(dy) < TOUCH_STEP) return;
      touch.open = false;
      step(dy < 0 ? 1 : -1, performance.now(), TOUCH_COOLDOWN);
    };
    const touchEnd = (event: TouchEvent) => {
      if (!touch || !Array.from(event.changedTouches).some(item => item.identifier === touch?.id)) return;
      touch = null;
      if (engaged) settleSoon();
    };

    const keydown = (event: globalThis.KeyboardEvent) => {
      if (!engaged) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      // Space activates a focused dot; leave it to the button.
      if (event.key === ' ' && target?.closest('button')) return;
      let dir: 0 | 1 | -1 = 0;
      if (['ArrowDown', 'PageDown'].includes(event.key) || (event.key === ' ' && !event.shiftKey)) dir = 1;
      else if (['ArrowUp', 'PageUp'].includes(event.key) || (event.key === ' ' && event.shiftKey)) dir = -1;
      if (!dir) {
        if (['Home', 'End'].includes(event.key)) event.preventDefault();
        return;
      }
      if (dir < 0 && activeRef.current === 0) {
        release(false);
        return;
      }
      event.preventDefault();
      const now = performance.now();
      if (event.repeat || now < cooldownUntil) return;
      step(dir, now, WHEEL_COOLDOWN);
    };

    const scroll = () => {
      const top = section.getBoundingClientRect().top;
      const scrolledDown = window.scrollY > prevScrollY + 0.5;
      prevScrollY = window.scrollY;
      // Moved while held (a fling, a layout shift above): settle once it rests.
      if (engaged) settleSoon();
      // Only the page's own downward scroll hands it to the gate. The section can
      // also cross the viewport top on its own while scrolling back up: that makes
      // every stage above it shorter (a phone's toolbar re-expanding resizes each
      // dvh-sized box), which lifts the section by roughly a screen. Engaging on
      // that took the scroll input away mid-gesture and pulled the reverse scroll
      // back onto the section.
      else if (armed && scrolledDown && prevTop > 1 && top <= 1) engage();
      prevTop = section.getBoundingClientRect().top;
    };
    // Let go once every card has been seen and the gesture that showed the
    // last one is over, so its momentum does not carry the page on.
    const watch = window.setInterval(() => {
      if (!engaged || !seenAll()) return;
      const now = performance.now();
      if (now >= cooldownUntil && !touch && now - lastWheelAt > WHEEL_GAP) release(true);
    }, 100);

    // Arriving with the chip intro, the section has been held at the top. Engage
    // even if it has drifted (engage aligns it), so the cards always take over
    // where the intro ended.
    if (Math.abs(prevTop) <= 2 || (section.dataset.chipPlayed === 'true' && Math.abs(prevTop) < window.innerHeight)) engage();
    window.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('touchstart', touchStart, { passive: true });
    window.addEventListener('touchmove', touchMove, { passive: false });
    window.addEventListener('touchend', touchEnd, { passive: true });
    window.addEventListener('touchcancel', touchEnd, { passive: true });
    window.addEventListener('keydown', keydown);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      window.clearInterval(watch);
      clearTimeout(settleTimer);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('touchstart', touchStart);
      window.removeEventListener('touchmove', touchMove);
      window.removeEventListener('touchend', touchEnd);
      window.removeEventListener('touchcancel', touchEnd);
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('scroll', scroll);
      root.classList.remove(GATE_CLASS);
    };
  }, [revealed]);
  const select = (index: number) => {
    if (index === settledActive) return;
    if (settleTimer.current) clearTimeout(settleTimer.current);
    requestedSlide.current = index;
    setSettledActive(-1);
    setActive(index);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    instance.current?.slideTo(index, reduced ? 0 : 300);
    // Also settle an instant switch or a rapid return to the current snap,
    // neither of which is guaranteed to emit a native scroll event.
    scheduleSettle.current?.();
  };
  const navigate = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let next = (index + 3) % 4;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = 3;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % 4;
    dots.current[next]?.focus();
    select(next);
  };
  return (
    <div className={styles.cards} data-revealed={revealed}>
      <div className="screen-validation-cards-wrap" ref={containerRef}>
        <div
          className={`screen-validation-cards ${styles.rail}`}
          data-screen-validation-cards=""
          role="region"
          tabIndex={0 /* NOSONAR: scrollable region needs keyboard focus */}
          aria-label="Display technology highlights"
        >
          <article
            className="screen-validation-card screen-validation-card-chip"
            id="validation-card-chip"
            data-validation-card="chip"
            role="tabpanel"
            aria-labelledby="validation-dot-chip"
            tabIndex={-1}
          >
            <div className="screen-validation-card-screen" aria-hidden="true">
              <IndustryChipVideo active={active === 0} onPlay={onChipPlay} onReveal={revealCards} onComplete={onComplete} />
            </div>
            <div className="screen-validation-card-copy"></div>
          </article>
          <article
            className="screen-validation-card screen-validation-card-latency"
            id="validation-card-3ms"
            data-validation-card="3ms"
            role="tabpanel"
            aria-labelledby="validation-dot-3ms"
            tabIndex={-1}
            style={{ '--industry-3ms-latency': `url(${home2026_Industry3msLatency})` } as CSSProperties}
          >
            <div className="screen-validation-card-screen" aria-hidden="true"></div>
            <div className="screen-validation-card-copy">
              <p data-supporting-copy="">{t('latency_body')}</p>
            </div>
          </article>
          <article
            className="screen-validation-card"
            id="validation-card-native-3dof"
            data-validation-card="native-3dof"
            role="tabpanel"
            aria-labelledby="validation-dot-native-3dof"
            tabIndex={-1}
          >
            <div className="screen-validation-card-screen" aria-hidden="true">
              <Native3DoFVideo active={settledActive === 2} />
              <div className="industry-card-media-title industry-card-media-title-dark" aria-hidden="true">
                {t('three_dof_media_title')}
              </div>
            </div>
            <div className="screen-validation-card-copy">
              <p data-supporting-copy="">{t('three_dof_body')}</p>
            </div>
          </article>
          <article
            className="screen-validation-card screen-validation-card-real3d"
            id="validation-card-real-3d"
            data-validation-card="real-3d"
            role="tabpanel"
            aria-labelledby="validation-dot-real-3d"
            tabIndex={-1}
          >
            <div className="screen-validation-card-screen">
              <Real3DVideo active={active === 3} />
              <div className="industry-card-media-title" aria-hidden="true">
                {t('real_3d_media_title')}
              </div>
            </div>
            <div className="screen-validation-card-copy">
              <p data-supporting-copy="">{t('real_3d_body')}</p>
            </div>
          </article>
        </div>
        <IndustryWarpField active={active === 1} />
        {isMobile && (
          <div className={styles.navigation}>
            <button className={`${styles.navButton} ${styles.prev}`} onClick={() => select(active - 1)} disabled={active === 0} aria-label="Previous card">
              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M15 18L9 12L15 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              className={`${styles.navButton} ${styles.next}`}
              onClick={() => select(active + 1)}
              disabled={active === CARD_COUNT - 1}
              aria-label="Next card"
            >
              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M9 18L15 12L9 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        )}
      </div>
      <StepNavigator className="screen-validation-card-dots" data-screen-validation-dots="" role="tablist" aria-label="Display technology cards">
        <button
          ref={element => {
            dots.current[0] = element;
          }}
          onClick={() => select(0)}
          onKeyDown={event => navigate(event, 0)}
          tabIndex={active === 0 ? 0 : -1}
          className={`screen-validation-card-dot${active === 0 ? ' is-active' : ''}`}
          id="validation-dot-chip"
          type="button"
          role="tab"
          aria-selected={active === 0}
          aria-controls="validation-card-chip"
          aria-label="Show X1 silicon"
        ></button>
        <button
          ref={element => {
            dots.current[1] = element;
          }}
          onClick={() => select(1)}
          onKeyDown={event => navigate(event, 1)}
          tabIndex={active === 1 ? 0 : -1}
          className={`screen-validation-card-dot${active === 1 ? ' is-active' : ''}`}
          id="validation-dot-3ms"
          type="button"
          role="tab"
          aria-selected={active === 1}
          aria-controls="validation-card-3ms"
          aria-label="Show 3ms"
        ></button>
        <button
          ref={element => {
            dots.current[2] = element;
          }}
          onClick={() => select(2)}
          onKeyDown={event => navigate(event, 2)}
          tabIndex={active === 2 ? 0 : -1}
          className={`screen-validation-card-dot${active === 2 ? ' is-active' : ''}`}
          id="validation-dot-native-3dof"
          type="button"
          role="tab"
          aria-selected={active === 2}
          aria-controls="validation-card-native-3dof"
          aria-label="Show Native 3DoF"
        ></button>
        <button
          ref={element => {
            dots.current[3] = element;
          }}
          onClick={() => select(3)}
          onKeyDown={event => navigate(event, 3)}
          tabIndex={active === 3 ? 0 : -1}
          className={`screen-validation-card-dot${active === 3 ? ' is-active' : ''}`}
          id="validation-dot-real-3d"
          type="button"
          role="tab"
          aria-selected={active === 3}
          aria-controls="validation-card-real-3d"
          aria-label="Show REAL 3D"
        ></button>
      </StepNavigator>
    </div>
  );
}
