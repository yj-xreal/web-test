import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { generatePageMetadata, SEO_CONSTANTS } from '@/lib/seo/metadata';

/** AURATHON 页面只发布 jp 版本，其余 locale 一律跳转。 */
export function requireJpLocale(locale: string, path: string) {
  if (locale !== 'jp') redirect(`/jp${path}`);
}

/** 复用统一 SEO helper，并把 hreflang 收窄为 ja + x-default（只有 jp 版本）。 */
export async function buildAurathonMetadata({ path, namespace, title }: { path: string; namespace: string; title?: string }): Promise<Metadata> {
  const metadata = await generatePageMetadata({
    locale: 'jp',
    path,
    namespace,
    overrides: title ? { title } : undefined
  });
  const canonical = `${SEO_CONSTANTS.siteUrl}/jp/${path}`;
  return {
    ...metadata,
    alternates: {
      canonical,
      languages: {
        ja: canonical,
        'x-default': canonical
      }
    }
  };
}
