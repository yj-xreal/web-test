'use client';

import React, { createContext, useEffect, useCallback, useMemo, useState } from 'react';
import { captureParamsFromUrl, buildShopifyUrl as buildShopifyUrlFn } from '@/services/utmService';

export interface UtmContextValue {
  /** The original query parameters captured on entry, or null if none were present */
  originalParams: Record<string, string> | null;
  /** Build a Shopify URL with merged original parameters */
  buildShopifyUrl: (baseUrl: string) => string;
  /** Clear the stored parameters */
  clearOriginalParams: () => void;
}

export const UtmContext = createContext<UtmContextValue>({
  originalParams: null,
  buildShopifyUrl: (baseUrl: string) => baseUrl,
  clearOriginalParams: () => {
    /* no-op default */
  }
});

export default function UtmProvider({ children }: { children: React.ReactNode }) {
  const [originalParams, setOriginalParams] = useState<Record<string, string> | null>(null);

  // Capture all query params from URL on mount — fires once per session.
  useEffect(() => {
    setOriginalParams(captureParamsFromUrl());
  }, []);

  const handleClearOriginalParams = useCallback(() => {
    setOriginalParams(null);
  }, []);

  const buildShopifyUrl = useCallback(
    (baseUrl: string) => {
      return buildShopifyUrlFn(baseUrl, originalParams);
    },
    [originalParams]
  );

  const value = useMemo<UtmContextValue>(
    () => ({
      originalParams,
      buildShopifyUrl,
      clearOriginalParams: handleClearOriginalParams
    }),
    [originalParams, buildShopifyUrl, handleClearOriginalParams]
  );

  return <UtmContext.Provider value={value}>{children}</UtmContext.Provider>;
}
