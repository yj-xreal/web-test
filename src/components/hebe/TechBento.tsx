'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import {
  Hebe_Tech_Bento_3dof_BG_Desktop,
  Hebe_Tech_Bento_3dof_BG_Mobile,
  Hebe_Tech_Bento_MicroOled_BG_Desktop,
  Hebe_Tech_Bento_MicroOled_BG_Mobile,
  Hebe_Tech_Bento_DeltaE_BG_Desktop,
  Hebe_Tech_Bento_DeltaE_BG_Mobile,
  Hebe_Tech_Bento_M2P_BG_Desktop,
  Hebe_Tech_Bento_M2P_BG_Mobile
} from '@/constants/images/hebe';
import {
  Hebe_Tech_Bento_Datapath_BG_video_Desktop,
  Hebe_Tech_Bento_Datapath_BG_video_Mobile,
  Hebe_Tech_Bento_Dfi_BG_video_Desktop,
  Hebe_Tech_Bento_Dfi_BG_video_Mobile,
  Hebe_Tech_Bento_Correction_BG_video_Desktop,
  Hebe_Tech_Bento_Correction_BG_video_Mobile
} from '@/constants/videos/hebe';
import { DeferredVideo } from '@/components/common';

interface BentoMediaCardProps {
  title: string;
  desc?: string;
  desktop: string;
  mobile: string;
  /** 移动端布局：full = 整行单卡；half = 半行双卡之一 */
  mobileLayout?: 'full' | 'half';
  /** 附加类名（如 PC/移动端显隐） */
  className?: string;
}

/** bento 媒体卡：背景图铺底，标题+描述贴左下。PC 高 320，移动端按布局 160/180 */
function BentoMediaCard({ title, desc, desktop, mobile, mobileLayout = 'full', className = '' }: BentoMediaCardProps) {
  return (
    <div
      className={`relative border border-[#595959] overflow-hidden ${
        mobileLayout === 'half'
          ? 'rounded-[12px] h-[180px] w-full p-[16px]'
          : 'rounded-[12px] md:rounded-[24px] h-[160px] md:h-[320px] w-full p-[16px] md:p-[40px]'
      } ${className}`}
    >
      <picture className="absolute inset-0">
        <source media="(min-width: 768px)" srcSet={desktop} />
        <img className="w-full h-full object-cover" src={mobile} alt={title.replace(/<[^<>]*>/g, '')} loading="lazy" />
      </picture>
      <div className="absolute inset-x-0 bottom-0 flex flex-col md:gap-[6px] p-[16px] md:p-[40px]">
        <h3
          className="text-[16px] leading-[19px] md:text-[24px] md:leading-[29px] font-medium tracking-[-0.03em] text-white"
          dangerouslySetInnerHTML={{ __html: title }}
        />
        {desc && <p className="text-[10px] leading-[13px] md:text-[16px] md:leading-[21px] font-medium tracking-[-0.02em] text-[#ffffff91]">{desc}</p>}
      </div>
    </div>
  );
}

/** 第 10 屏（技术-3）：bento。PC：745/525 交错 + 420×3；移动端：340 单列 + 165 双列瀑布 */
export default function TechBento() {
  const t = useTranslations('HebePage');

  return (
    <section id="hebe-tech-bento" className="w-full bg-black mt-[67px] md:mt-[140px]">
      {/* 内容宽度：<1280 宽度100%+padding20；1280–1536 max-1280；>1536 max-1440，无内边距，内容整体 1440 */}
      <div className="md:pb-[180px] pb-[77px] mx-auto w-full max-w-[1280px] 2xl:max-w-[1440px] px-[20px] xl:px-0 flex flex-col items-center gap-[10px] md:gap-[60px]">
        <h2 className="px-[40px] md:px-0 text-center text-[28px] leading-[34px] md:text-[48px] md:leading-[58px] font-medium tracking-[-0.04em] text-white">
          {t('hebe_tech_bento_title')}
        </h2>

        <div className="flex w-full flex-col items-center gap-[10px]">
          {/* 第一行：PC 745+525；移动端 340 单卡 */}
          <div className="grid w-full grid-cols-1 md:grid-cols-[745fr_525fr] gap-[10px]">
            <BentoMediaCard
              title={t('hebe_tech_bento_3dof_title')}
              desc={t('hebe_tech_bento_3dof_desc')}
              desktop={Hebe_Tech_Bento_3dof_BG_Desktop}
              mobile={Hebe_Tech_Bento_3dof_BG_Mobile}
            />
            <BentoMediaCard
              title={t('hebe_tech_bento_microoled_title')}
              desc={t('hebe_tech_bento_microoled_desc')}
              desktop={Hebe_Tech_Bento_MicroOled_BG_Desktop}
              mobile={Hebe_Tech_Bento_MicroOled_BG_Mobile}
              className="hidden md:block"
            />
          </div>

          {/* 移动端半行双卡：Micro-OLED + ΔE（复用 PC 的图资源），宽度随视口自适应 */}
          <div className="grid w-full grid-cols-2 md:hidden gap-[10px]">
            <BentoMediaCard
              title={t('hebe_tech_bento_microoled_title')}
              desc={t('hebe_tech_bento_microoled_desc')}
              desktop={Hebe_Tech_Bento_MicroOled_BG_Desktop}
              mobile={Hebe_Tech_Bento_MicroOled_BG_Mobile}
              mobileLayout="half"
            />
            <BentoMediaCard
              title={t('hebe_tech_bento_deltae_title')}
              desc={t('hebe_tech_bento_deltae_desc')}
              desktop={Hebe_Tech_Bento_DeltaE_BG_Desktop}
              mobile={Hebe_Tech_Bento_DeltaE_BG_Mobile}
              mobileLayout="half"
            />
          </div>

          {/* 第二行：PC 525+745；移动端 340 单卡（M2P） */}
          <div className="grid w-full grid-cols-1 md:grid-cols-[525fr_745fr] gap-[10px]">
            <BentoMediaCard
              title={t('hebe_tech_bento_deltae_title')}
              desc={t('hebe_tech_bento_deltae_desc')}
              desktop={Hebe_Tech_Bento_DeltaE_BG_Desktop}
              mobile={Hebe_Tech_Bento_DeltaE_BG_Mobile}
              className="hidden md:block"
            />
            <BentoMediaCard
              title={t('hebe_tech_bento_m2p_title')}
              desc={t('hebe_tech_bento_m2p_desc')}
              desktop={Hebe_Tech_Bento_M2P_BG_Desktop}
              mobile={Hebe_Tech_Bento_M2P_BG_Mobile}
            />
          </div>

          {/* 底部：PC 420×3 视频背景卡；移动端 165×250 + 165×120×2 右侧堆叠 */}
          <div className="hidden w-full md:grid md:grid-cols-3 gap-[10px]">
            {[
              {
                title: t('hebe_tech_bento_datapath_title'),
                desc: t('hebe_tech_bento_datapath_desc'),
                desktop: Hebe_Tech_Bento_Datapath_BG_video_Desktop,
                mobile: Hebe_Tech_Bento_Datapath_BG_video_Mobile
              },
              {
                title: t('hebe_tech_bento_dfi_title'),
                desc: t('hebe_tech_bento_dfi_desc'),
                desktop: Hebe_Tech_Bento_Dfi_BG_video_Desktop,
                mobile: Hebe_Tech_Bento_Dfi_BG_video_Mobile
              },
              {
                title: t('hebe_tech_bento_correction_title'),
                desc: t('hebe_tech_bento_correction_desc'),
                desktop: Hebe_Tech_Bento_Correction_BG_video_Desktop,
                mobile: Hebe_Tech_Bento_Correction_BG_video_Mobile
              }
            ].map((card, index) => (
              <div
                key={card.title}
                className="relative flex flex-col justify-end border border-[#595959] rounded-[24px] overflow-hidden h-[320px] p-[40px] pb-[40px]"
              >
                <DeferredVideo
                  className={`hidden md:block absolute ${index === 0 ? 'top-5' : 'top-0'} inset-x-0 w-full h-auto object-contain px-[20px]`}
                  sources={[{ src: card.desktop }]}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                />
                <h3 className="relative z-10 text-[24px] font-medium tracking-[-0.03em] leading-[29px] text-white">{card.title}</h3>
                <p className="relative mt-[6px] z-10 text-[16px] font-medium tracking-[-0.03em] leading-[1.2] text-white/40">{card.desc}</p>
              </div>
            ))}
          </div>
          {/* 底部移动端：250 高卡 + 右侧 120×2 堆叠，宽度随视口自适应 */}
          <div className="grid w-full grid-cols-2 md:hidden gap-[10px]">
            <div className="relative flex flex-col justify-end border border-[#595959] rounded-[12px] overflow-hidden p-[16px] h-[290px]">
              <DeferredVideo
                className="absolute inset-x-0 top-0 w-full h-auto object-contain mt-[50px]"
                sources={[{ src: Hebe_Tech_Bento_Datapath_BG_video_Mobile }]}
                autoPlay
                loop
                muted
                playsInline
                preload="metadata"
              />
              <h3 className="relative z-10 text-[16px] font-medium tracking-[-0.03em] leading-[1.2] text-white">{t('hebe_tech_bento_datapath_title')}</h3>
              <p className="relative z-10 text-[10px] font-medium tracking-[-0.03em] leading-[1.2] text-white/40">{t('hebe_tech_bento_datapath_desc')}</p>
            </div>
            <div className="flex flex-col gap-[10px]">
              <div className="relative flex flex-col justify-end border border-[#595959] rounded-[12px] overflow-hidden p-[16px] pb-[16px] h-[140px]">
                <DeferredVideo
                  className="absolute inset-x-0 top-0 w-full h-auto object-contain"
                  sources={[{ src: Hebe_Tech_Bento_Dfi_BG_video_Mobile }]}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                />
                <h3 className="relative z-10 text-[10px] font-medium tracking-[-0.03em] leading-[1.2] text-white">{t('hebe_tech_bento_dfi_title')}</h3>
                <p className="relative z-10 text-[10px] font-medium tracking-[-0.03em] leading-[1.2] text-white/40">{t('hebe_tech_bento_dfi_desc')}</p>
              </div>
              <div className="relative flex flex-col justify-end border border-[#595959] rounded-[12px] overflow-hidden p-[16px] pb-[16px] h-[140px]">
                <DeferredVideo
                  className="absolute inset-x-0 top-0 w-full h-auto object-contain"
                  sources={[{ src: Hebe_Tech_Bento_Correction_BG_video_Mobile }]}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                />
                <h3 className="relative z-10 text-[10px] font-medium tracking-[-0.03em] leading-[1.2] text-white">{t('hebe_tech_bento_correction_title')}</h3>
                <p className="relative z-10 text-[10px] font-medium tracking-[-0.03em] leading-[1.2] text-white/40">{t('hebe_tech_bento_correction_desc')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
