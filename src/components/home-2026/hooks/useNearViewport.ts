'use client';
import { useEffect, useState, type RefObject } from 'react';
import { onNearViewport } from '../media/nearViewport';

type Options = {
  /** When false, report near from the start (nothing is deferred). */
  enabled?: boolean;
  /**
   * Watch the closest ancestor matching this selector instead, e.g. the
   * section, so media in off-screen rail cards still loads with its section.
   */
  closest?: string;
  /** Overrides how far below the viewport counts as near, e.g. "300%". */
  ahead?: string;
};

/**
 * False until the element first comes near the viewport, then true for good.
 * Starts false on the server and on hydration, so markup can hold back heavy
 * media (preload="none", no autoplay) until it is about to be seen.
 */
export function useNearViewport(ref: RefObject<Element | null>, { enabled = true, closest, ahead }: Options = {}) {
  const [near, setNear] = useState(!enabled);
  useEffect(() => {
    const element = ref.current;
    if (!enabled || near || !element) return;
    return onNearViewport((closest && element.closest(closest)) || element, () => setNear(true), ahead);
  }, [ref, enabled, closest, ahead, near]);
  return near;
}
