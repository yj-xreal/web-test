'use client';

import { useEffect, useState } from 'react';

const MOBILE_BREAKPOINT = 768;

const getIsMobile = () => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const ua = navigator.userAgent || '';
  const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const hasTouch =
    'ontouchstart' in window || navigator.maxTouchPoints > 0 || (navigator as Navigator & { msMaxTouchPoints?: number }).msMaxTouchPoints !== undefined;

  return window.innerWidth < MOBILE_BREAKPOINT || (isMobileUA && hasTouch);
};

export const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState<boolean | null>(null);

  useEffect(() => {
    const updateIsMobile = () => {
      setIsMobile(getIsMobile());
    };

    updateIsMobile();
    window.addEventListener('resize', updateIsMobile);

    return () => {
      window.removeEventListener('resize', updateIsMobile);
    };
  }, []);

  return isMobile;
};
