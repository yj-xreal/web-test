import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import type { LayoutProps, MetadataProps } from '@/types';
import { setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { countryLocales, CountryCode } from '@/constants/regions';
import { IpRedirect, JsonLd } from '@/components/common';
import RouteAwareLocaleChrome from '@/components/common/RouteAwareLocaleChrome';
import ZhiChiChat from '@/components/common/ZhiChiChat';
import LazyCustomerServiceChat from '@/components/common/CustomerServiceChat/LazyCustomerServiceChat';
import { generatePageMetadata, SEO_CONSTANTS } from '@/lib/seo/metadata';

export function generateStaticParams() {
  return routing.locales.map(locale => ({ locale }));
}

export async function generateMetadata(props: MetadataProps) {
  const { locale } = await props.params;
  return generatePageMetadata({ locale, namespace: 'HomePage' });
}

export default async function LocaleLayout({ children, params }: LayoutProps) {
  const { locale } = await params;

  const language = countryLocales[locale as CountryCode];
  if (!language) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <NextIntlClientProvider>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: SEO_CONSTANTS.siteName,
          url: SEO_CONSTANTS.siteUrl,
          sameAs: ['https://www.youtube.com/@XREAL', 'https://x.com/XREAL_Global', 'https://www.reddit.com/r/Xreal/', 'https://discord.com/invite/XREAL']
        }}
      />
      <IpRedirect />
      <ZhiChiChat />
      <LazyCustomerServiceChat />
      <RouteAwareLocaleChrome>{children}</RouteAwareLocaleChrome>
    </NextIntlClientProvider>
  );
}
