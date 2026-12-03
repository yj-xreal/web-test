import { setRequestLocale, getTranslations } from 'next-intl/server';
import { Locale } from 'next-intl';
import type { PageProps } from '@/types';
import { generatePageMetadata } from '@/lib/seo/metadata';
import {
  HeroSection,
  Real3D,
  SpatialDisplay,
  AiHdr,
  Scenes,
  FovSection,
  ColorMode,
  GestureControl,
  Features,
  DesignedAroundYou,
  TechChip,
  TechOptics,
  TechBento,
  ReviewsSection
} from '@/components/hebe';

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  return generatePageMetadata({ locale, path: '1-pro-plus', namespace: 'HebePage' });
}

export const revalidate = 3600;

export default async function HebePage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations({ locale, namespace: 'HebePage' });

  return (
    <main className="bg-black">
      <HeroSection />
      <Real3D />
      <SpatialDisplay />
      <AiHdr />
      <FovSection />
      <Scenes />
      <Features />
      <ColorMode />
      <GestureControl />
      <DesignedAroundYou />

      {/* 第 10 屏（技术）：标题 + 副文案，随后 3 个子屏。移动端 36px/14px（#979797），PC 70px/20px */}
      <section id="hebe-tech-title" className="w-full bg-black pt-[102px] md:pt-[180px] md:pb-[30px]">
        <div className="mx-auto w-full max-w-[760px] px-[44px] md:px-[20px] flex flex-col items-center gap-[10px]">
          <h2
            className="text-center text-[36px] leading-[43px] md:text-[70px] md:leading-[84px] font-medium md:font-bold tracking-[-0.03em] text-white"
            dangerouslySetInnerHTML={{ __html: t('hebe_tech_title') }}
          />
          <p
            className="text-center text-[14px] leading-[17px] text-[#979797] md:text-[20px] md:leading-[26px] md:text-[#ffffffb8] font-medium tracking-[-0.02em]"
            dangerouslySetInnerHTML={{ __html: t('hebe_tech_subtitle') }}
          />
        </div>
      </section>
      <TechChip />
      <TechOptics />
      <TechBento />
      {/* 第 11 屏（信任和背书）：双排引言卡片自动轮播 */}
      <ReviewsSection />
    </main>
  );
}
