export function isExternalLink(url: string): boolean {
  try {
    const linkUrl = new URL(url, window.location.origin);
    return linkUrl.origin !== window.location.origin;
  } catch {
    return false;
  }
}

export function appendSearchParamsToHref(href: string, searchParamsString: string): string {
  if (!href || !searchParamsString) {
    return href;
  }

  const [hrefWithoutHash, hashFragment = ''] = href.split('#', 2);
  const [baseHref, existingQuery = ''] = hrefWithoutHash.split('?', 2);
  const mergedSearchParams = new URLSearchParams(existingQuery);
  const currentSearchParams = new URLSearchParams(searchParamsString);
  const currentKeys = new Set(currentSearchParams.keys());

  currentKeys.forEach(key => {
    if (mergedSearchParams.has(key)) {
      return;
    }

    currentSearchParams.getAll(key).forEach(value => {
      mergedSearchParams.append(key, value);
    });
  });

  const nextQuery = mergedSearchParams.toString();
  const nextHash = hashFragment ? `#${hashFragment}` : '';

  return baseHref + (nextQuery ? `?${nextQuery}` : '') + nextHash;
}
