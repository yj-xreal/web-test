'use client';

import { getConsoleFunction, setConsoleFunction } from 'three';

const CLOCK_DEPRECATION = 'THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.';
const SHADOW_MAP_DEPRECATION = 'THREE.WebGLShadowMap: PCFSoftShadowMap has been deprecated. Using PCFShadowMap instead.';
const WEBGL_CONTEXT_LOST = 'THREE.WebGLRenderer: Context Lost.';
const FILTER_FLAG = '__xrealThreeWarningFilterInstalled__';

declare global {
  interface Window {
    [FILTER_FLAG]?: boolean;
  }
}

if (typeof window !== 'undefined' && !window[FILTER_FLAG]) {
  const previousConsoleFunction = getConsoleFunction();

  setConsoleFunction((level, message, ...params) => {
    if (level === 'warn' && message === CLOCK_DEPRECATION) return;
    if (level === 'warn' && message === SHADOW_MAP_DEPRECATION) return;
    if (level === 'error' && message === WEBGL_CONTEXT_LOST) return;

    if (previousConsoleFunction) {
      previousConsoleFunction(level, message, ...params);
      return;
    }

    const consoleMethod = console[level as 'log' | 'warn' | 'error'] ?? console.log;
    consoleMethod(message, ...params);
  });

  window[FILTER_FLAG] = true;
}
