/** How far below the viewport deferred media and controllers start loading. */
export const NEAR_VIEWPORT_AHEAD = '150%';

/**
 * Calls back once, when the element comes within `ahead` below the viewport
 * or anywhere above it. Returns a function that stops waiting.
 *
 * The observed area reaches far above the viewport so a jump straight past
 * the element (an anchor link, a restored scroll position) still counts:
 * an observer only reports crossings, and that jump never crosses a margin
 * that ends just above the viewport. Half a screen sideways covers card rails.
 */
export function onNearViewport(element: Element, callback: () => void, ahead = NEAR_VIEWPORT_AHEAD) {
  if (typeof IntersectionObserver === 'undefined') {
    callback();
    return () => {};
  }
  const observer = new IntersectionObserver(
    entries => {
      // A display:none element never intersects, so it keeps waiting.
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      callback();
    },
    { rootMargin: `1000000px 50% ${ahead} 50%` }
  );
  observer.observe(element);
  return () => observer.disconnect();
}
