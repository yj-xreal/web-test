'use client';

import { useContext } from 'react';
import { UtmContext, UtmContextValue } from '@/components/common/UtmProvider';

/**
 * Hook to access UTM/query-parameter passthrough functionality.
 *
 * Returns:
 * - `originalParams`: All query parameters from the entry URL, or null
 * - `buildShopifyUrl(baseUrl)`: Build a Shopify URL with merged original params
 * - `clearOriginalParams()`: Clear stored parameters
 */
export function useUtm(): UtmContextValue {
  return useContext(UtmContext);
}
