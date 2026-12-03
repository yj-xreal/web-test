import { setRequestLocale } from 'next-intl/server';
import type { Locale } from 'next-intl';

import {
  AuraIntroSection,
  AuraPlatformSection,
  HeroSectionCMS,
  KnowledgeSection,
  IndustryFirstSection,
  OpticsStorySection,
  PressSection,
  ProductCatalog,
  ProductLineup,
  ScenesSection,
  WhyXrealSection,
  XbxInterlude
} from '@/components/home-2026';
import { AurathonHomeBanner } from '@/components/aurathon';
import { getHomeHero, getHomeProductCatalog, getProductLineup } from '@/services/cms';
import type { PageProps } from '@/types';

export const revalidate = 3600;

/**
 * Home page (migration E0-7): the ported home-2026 experience replaces the
 * legacy `src/components/home` composition. The old implementation is kept in
 * the repo — rolling back is reverting the cutover commit.
 *
 * Each section is CMS-driven in part: slides come from `home-hero-slide`, the
 * lineup from `home-lineup-panel` and the catalogue from the
 * `home-product-catalog` single type. A locale with nothing configured renders
 * the section-less page: the services query only the locale's own CMS dataset
 * (see `getCMSLocaleFromCountry`) and never fall back to another language.
 */
export default async function Home({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const [slides, panels, catalog] = await Promise.all([getHomeHero(locale), getProductLineup(locale), getHomeProductCatalog(locale)]);

  return (
    <main>
      <HeroSectionCMS slides={slides} />
      {locale === 'jp' && <AurathonHomeBanner />}
      <ProductLineup panels={panels} />
      <WhyXrealSection />
      <OpticsStorySection />
      <IndustryFirstSection />
      <ScenesSection />
      <XbxInterlude />
      <AuraIntroSection />
      <AuraPlatformSection />
      <PressSection />
      <KnowledgeSection />
      <ProductCatalog catalog={catalog} />
    </main>
  );
}
