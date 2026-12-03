'use client';

const SHOPIFY_SUFFIX = '.shop.xreal.com';
const STORAGE_KEY = 'xreal_entry_params';

/**
 * Parses all query parameters from the current URL and returns them as a record.
 * Returns null if no params are present or if running on the server.
 *
 * When params are found on the URL, they are persisted to sessionStorage so that
 * they survive internal page navigations (SPA or MPA). On subsequent pages where
 * the URL has no params, the stored entry params are returned instead.
 *
 * This captures ANY parameter from the entry URL, not just standard UTM params,
 * because external channels may use varying parameter names and values.
 */
export function captureParamsFromUrl(): Record<string, string> | null {
  if (typeof window === 'undefined') return null;

  const params = new URLSearchParams(window.location.search);
  const captured: Record<string, string> = {};

  for (const [key, value] of params.entries()) {
    captured[key] = value;
  }

  // URL has params → persist to sessionStorage for cross-page navigation
  if (Object.keys(captured).length > 0) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(captured));
    } catch {
      // sessionStorage may be unavailable (private browsing, storage quota)
    }
    return captured;
  }

  // No URL params → fall back to sessionStorage from previous page
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // ignore corrupt or missing data
  }

  return null;
}

/**
 * Checks whether a URL targets a Shopify store domain (`*.shop.xreal.com`).
 */
export function isShopifyUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.endsWith(SHOPIFY_SUFFIX);
  } catch {
    return false;
  }
}

/**
 * Builds a Shopify URL with all original entry parameters passed through.
 *
 * Merges the original URL parameters (captured on page entry) into the Shopify URL.
 * Original params override any same-named params already on the base URL.
 * If no original params exist, the base URL is returned unchanged.
 * Non-Shopify URLs are returned unchanged.
 *
 * @param baseUrl - The original Shopify URL (may already have tracking params).
 * @param originalParams - Params captured from the entry URL, or null/undefined.
 * @returns The final URL with merged parameters.
 */
export function buildShopifyUrl(baseUrl: string, originalParams: Record<string, string> | null | undefined): string {
  // Only process Shopify URLs
  if (!isShopifyUrl(baseUrl)) {
    return baseUrl;
  }

  // No original params — preserve the URL as-is
  if (!originalParams) {
    return baseUrl;
  }

  try {
    const urlObj = new URL(baseUrl);

    // Build merged params:
    // 1. Start with base URL params (preserve structural params like `variant`, `ref`)
    // 2. Override with original entry params (true source wins)
    const merged = new URLSearchParams();

    // Step 1: Add base URL params first
    urlObj.searchParams.forEach((value, key) => {
      merged.set(key, value);
    });

    // Step 2: Override with original entry params
    for (const [key, value] of Object.entries(originalParams)) {
      merged.set(key, value);
    }

    urlObj.search = merged.toString();
    return urlObj.toString();
  } catch {
    return baseUrl;
  }
}
