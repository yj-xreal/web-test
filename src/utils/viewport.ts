/**
 * Convert a pixel value to vw units based on a design width.
 * Default design width: 1440px.
 */
export const pxToVw = (px: number, designWidth = 1440) => Number(((px / designWidth) * 100).toFixed(4));

const MOBILE_DYNAMIC_VIEWPORT_HEIGHT = '--mobile-dvh';
const MOBILE_SMALL_VIEWPORT_HEIGHT = '--mobile-svh';
const MOBILE_LARGE_VIEWPORT_HEIGHT = '--mobile-lvh';

const VIEWPORT_UNIT_PROBE_ID = 'mobile-viewport-unit-probe';

const getViewportHeight = () => {
  if (typeof window === 'undefined') return 0;

  return window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight;
};

const toCssPixel = (value: number) => `${Math.round(value * 100) / 100}px`;

const measureViewportUnit = (unit: 'svh' | 'lvh') => {
  if (typeof document === 'undefined' || typeof CSS === 'undefined' || !CSS.supports('height', `100${unit}`)) {
    return 0;
  }

  const probe = document.createElement('div');
  probe.id = VIEWPORT_UNIT_PROBE_ID;
  probe.style.cssText = [
    'position:fixed',
    'left:0',
    'top:0',
    'width:0',
    `height:100${unit}`,
    'visibility:hidden',
    'pointer-events:none',
    'contain:strict'
  ].join(';');

  document.body.appendChild(probe);
  const height = probe.getBoundingClientRect().height;
  probe.remove();
  return height;
};

export const syncMobileViewportVars = (target: HTMLElement) => {
  let rafId = 0;
  let smallViewportHeight = 0;
  let largeViewportHeight = 0;
  let viewportWidth = window.visualViewport?.width || window.innerWidth || document.documentElement.clientWidth;

  const resetStableViewportBounds = () => {
    const viewportHeight = getViewportHeight();
    if (!viewportHeight) return;

    smallViewportHeight = measureViewportUnit('svh') || viewportHeight;
    largeViewportHeight = measureViewportUnit('lvh') || viewportHeight;
    viewportWidth = window.visualViewport?.width || window.innerWidth || document.documentElement.clientWidth;
  };

  const writeViewportVars = () => {
    const viewportHeight = getViewportHeight();
    if (!viewportHeight) return;

    target.style.setProperty(MOBILE_DYNAMIC_VIEWPORT_HEIGHT, toCssPixel(viewportHeight));
    target.style.setProperty(MOBILE_SMALL_VIEWPORT_HEIGHT, toCssPixel(smallViewportHeight));
    target.style.setProperty(MOBILE_LARGE_VIEWPORT_HEIGHT, toCssPixel(largeViewportHeight));
  };

  const scheduleWrite = () => {
    window.cancelAnimationFrame(rafId);
    rafId = window.requestAnimationFrame(writeViewportVars);
  };

  const scheduleWriteForResize = () => {
    const nextViewportWidth = window.visualViewport?.width || window.innerWidth || document.documentElement.clientWidth;

    if (Math.abs(nextViewportWidth - viewportWidth) > 1) {
      resetStableViewportBounds();
    }

    scheduleWrite();
  };

  const resetAndScheduleWrite = () => {
    resetStableViewportBounds();
    scheduleWrite();
  };

  resetStableViewportBounds();
  writeViewportVars();

  window.visualViewport?.addEventListener('resize', scheduleWriteForResize);
  window.addEventListener('resize', scheduleWriteForResize);
  window.addEventListener('orientationchange', resetAndScheduleWrite);

  return () => {
    window.cancelAnimationFrame(rafId);
    window.visualViewport?.removeEventListener('resize', scheduleWriteForResize);
    window.removeEventListener('resize', scheduleWriteForResize);
    window.removeEventListener('orientationchange', resetAndScheduleWrite);
    target.style.removeProperty(MOBILE_DYNAMIC_VIEWPORT_HEIGHT);
    target.style.removeProperty(MOBILE_SMALL_VIEWPORT_HEIGHT);
    target.style.removeProperty(MOBILE_LARGE_VIEWPORT_HEIGHT);
  };
};
