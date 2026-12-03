import { setRequestLocale, getTranslations } from 'next-intl/server';
import type { Locale } from 'next-intl';
import type { PageProps } from '@/types';
import { generatePageMetadata } from '@/lib/seo/metadata';
import { TemplateFeatureGrid, TemplateHero } from '@/components/design-template';

/**
 * 新页面起点模板。
 *
 * 用法：把 `src/app/[locale]/design-template/` 复制成 `src/app/[locale]/<slug>/`，
 * 把 `src/components/design-template/` 复制成 `src/components/<slug>/`，
 * 再全局替换 `design-template` → `<slug>`、`TemplatePage` → `<Slug>Page`。
 *
 * 迁移到 xreal-site 时本目录与组件目录都会留在脚手架，不会被带走。
 */
export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  return generatePageMetadata({ locale, path: 'design-template', namespace: 'TemplatePage' });
}

export const revalidate = 3600;

export default async function TemplatePage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations({ locale, namespace: 'TemplatePage' });

  return (
    <main className="bg-black">
      <TemplateHero title={t('hero.title')} subtitle={t('hero.subtitle')} cta={t('hero.cta')} />

      {/* 文案一律走 i18n；不要在组件里硬编码用户可见文字。 */}
      <TemplateFeatureGrid
        title={t('features.title')}
        items={[
          { id: 'i18n', title: t('features.items.i18n.title'), body: t('features.items.i18n.body') },
          { id: 'layout', title: t('features.items.layout.title'), body: t('features.items.layout.body') },
          { id: 'quality', title: t('features.items.quality.title'), body: t('features.items.quality.body') }
        ]}
      />
    </main>
  );
}
