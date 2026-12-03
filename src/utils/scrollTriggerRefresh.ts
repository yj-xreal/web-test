'use client';

import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap } from 'gsap';

gsap.registerPlugin(ScrollTrigger);

type RefreshPriority = 'high' | 'normal';

interface PendingRefresh {
  priority: RefreshPriority;
}

let isScheduled = false;
let pendingQueue: PendingRefresh[] = [];
let flushTimer: number | null = null;
let scrollStopTimer: number | null = null;
let isObservingScroll = false;

// When the user is actively scrolling we must NOT call ScrollTrigger.refresh():
// it forces every pinned trigger to remeasure its start/end and can "snap" the
// currently-playing pin section to a new position, which is exactly the jumpy
// "module-covered-then-pops-back" behaviour reported on xbxa01.
const SCROLL_STOP_DELAY = 180;

const ensureScrollObserver = () => {
  if (isObservingScroll || typeof window === 'undefined') return;
  isObservingScroll = true;

  const handleScroll = () => {
    // While scrolling, push the flush out until scrolling stops.
    if (flushTimer !== null) {
      window.clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (scrollStopTimer !== null) window.clearTimeout(scrollStopTimer);
    scrollStopTimer = window.setTimeout(() => {
      scrollStopTimer = null;
      // Scrolling has been quiet for SCROLL_STOP_DELAY ms — safe to flush now.
      flushPending();
    }, SCROLL_STOP_DELAY);
  };

  window.addEventListener('scroll', handleScroll, { passive: true });
};

const flushPending = () => {
  if (pendingQueue.length === 0) {
    isScheduled = false;
    return;
  }

  // Sort first so triggers are processed in DOM order (required for correct
  // pin spacing math when multiple pinned sections share the document).
  ScrollTrigger.sort();
  ScrollTrigger.refresh();

  pendingQueue = [];
  isScheduled = false;
};

/**
 * Globally coordinated replacement for ad-hoc `ScrollTrigger.refresh()` calls.
 *
 * Why this exists:
 *  - xbxa01 has many pinned sections (PageOne, GetHighlight, BigScreen,
 *    SixTowG, PageSix, PageEight...). Each module independently calls
 *    `ScrollTrigger.refresh()` on mount / video load / ResizeObserver.
 *  - `ScrollTrigger.refresh()` is GLOBAL: it recomputes every trigger's
 *    start/end. If it fires while the user is mid-scroll inside a pinned
 *    section, the pin is re-evaluated against the new (now-shifted) scroll
 *    position and the section visually "snaps" — manifesting as the next
 *    module briefly covering the current one and then jumping back.
 *
 * This wrapper:
 *  1. Defers the refresh until the scroll position has been stable for
 *     ~180ms, so it never interrupts an in-flight pin animation.
 *  2. Batches multiple refresh requests in the same tick into a single
 *     `ScrollTrigger.refresh()` call.
 *  3. Calls `ScrollTrigger.sort()` first so triggers are processed in DOM
 *     order (required for correct pin spacing math).
 */
export const scheduleScrollTriggerRefresh = (priority: RefreshPriority = 'normal') => {
  if (typeof window === 'undefined') {
    // SSR fallback: refresh directly (no scroll state to worry about).
    ScrollTrigger.refresh();
    return;
  }

  ensureScrollObserver();

  pendingQueue.push({ priority });

  // If a scroll-stop timer is already running, it will flush for us — do not
  // schedule a separate immediate flush, because that could fire mid-scroll.
  if (scrollStopTimer !== null) {
    isScheduled = true;
    return;
  }

  // Not currently scrolling: flush on the next frame, but only if we don't
  // have a queued timer already.
  if (isScheduled) return;
  isScheduled = true;

  if (flushTimer !== null) window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    flushPending();
  }, 0);
};

/**
 * Synchronous refresh — only use when you KNOW the user is not scrolling
 * (e.g. inside a modal open handler that locks the page). Prefer
 * scheduleScrollTriggerRefresh() everywhere else.
 */
export const forceScrollTriggerRefresh = () => {
  pendingQueue = [];
  isScheduled = false;
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
};
