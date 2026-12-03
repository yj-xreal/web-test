'use client';

import { useEffect, useRef, type ComponentProps, type KeyboardEvent } from 'react';
import styles from './index.module.scss';

type Props = ComponentProps<'div'> & {
  showArrows?: boolean;
  hideTrack?: boolean;
  /** `edges` pins the arrows to the sides of the surrounding stage, shown on hover. */
  arrowPlacement?: 'inline' | 'edges';
  /** Step on horizontal touch swipes across the closest `[data-step-surface]`. */
  swipe?: boolean;
};

// A swipe must travel this far, and mostly sideways, so vertical page scrolls
// that drift a little never change the step.
const SWIPE_MIN_DISTANCE = 48;
const SWIPE_AXIS_RATIO = 1.5;

const stepsIn = (track: HTMLElement | null) => Array.from(track?.querySelectorAll<HTMLElement>(':scope > button, :scope > .aura-point') ?? []);

function step(track: HTMLElement | null, direction: number) {
  const tabs = stepsIn(track);
  if (!tabs.length) return;
  const current = Math.max(
    0,
    tabs.findIndex(tab => tab.classList.contains('is-active'))
  );
  tabs[(current + direction + tabs.length) % tabs.length]?.click();
}

function ArrowButton({ direction, label, onStep }: { direction: -1 | 1; label?: string; onStep: (direction: number) => void }) {
  const path = direction < 0 ? 'M15 6 9 12l6 6' : 'M9 6l6 6-6 6';
  return (
    <button
      type="button"
      data-step-arrow={direction < 0 ? 'previous' : 'next'}
      aria-label={`${direction < 0 ? 'Previous' : 'Next'}: ${label}`}
      aria-keyshortcuts="ArrowLeft ArrowRight"
      onClick={() => onStep(direction)}
      // With focus on either arrow, the arrow keys step both ways, so a
      // navigator that shows only arrows keeps the tabs' keyboard stepping.
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        onStep(event.key === 'ArrowRight' ? 1 : -1);
      }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d={path} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

/** Adapts the existing React and scroll-driven tabs to one navigation surface. */
export default function StepNavigator({
  children,
  className,
  'aria-label': label,
  showArrows = true,
  hideTrack = false,
  arrowPlacement = 'inline',
  swipe = false,
  ...props
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const move = (direction: number) => step(track.current, direction);
  useEffect(() => {
    const surface = swipe ? root.current?.closest<HTMLElement>('[data-step-surface]') : null;
    if (!surface) return;
    let start: { x: number; y: number } | null = null;
    const onStart = (event: TouchEvent) => {
      const touch = event.touches.length === 1 ? event.touches[0] : null;
      start = touch ? { x: touch.clientX, y: touch.clientY } : null;
    };
    const onEnd = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      const origin = start;
      start = null;
      if (!origin || !touch) return;
      const dx = touch.clientX - origin.x;
      const dy = touch.clientY - origin.y;
      if (Math.abs(dx) < SWIPE_MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * SWIPE_AXIS_RATIO) return;
      step(track.current, dx < 0 ? 1 : -1);
    };
    const onCancel = () => {
      start = null;
    };
    surface.addEventListener('touchstart', onStart, { passive: true });
    surface.addEventListener('touchend', onEnd, { passive: true });
    surface.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      surface.removeEventListener('touchstart', onStart);
      surface.removeEventListener('touchend', onEnd);
      surface.removeEventListener('touchcancel', onCancel);
    };
  }, [swipe]);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Existing controllers handle their own tabs; fill in keyboard support for the hero.
    if (event.defaultPrevented || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const tabs = stepsIn(track.current);
    const index = tabs.indexOf(event.target as HTMLElement);
    if (index < 0) return;
    event.preventDefault();
    let next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    else if (event.key !== 'Home') {
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      next = (index + direction + tabs.length) % tabs.length;
    }
    tabs[next]?.focus();
    tabs[next]?.click();
  };
  return (
    <div
      {...props}
      ref={root}
      className={`${className ?? ''} ${styles.root}`}
      data-step-navigator=""
      data-hide-track={hideTrack ? '' : undefined}
      data-arrow-placement={arrowPlacement}
      role="group"
      aria-label={label}
    >
      {showArrows ? <ArrowButton direction={-1} label={label} onStep={move} /> : null}
      <div ref={track} hidden={hideTrack} aria-hidden={hideTrack ? true : undefined} data-step-track="" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {children}
      </div>
      {showArrows ? <ArrowButton direction={1} label={label} onStep={move} /> : null}
    </div>
  );
}
