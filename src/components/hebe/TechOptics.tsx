'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { DeferredVideo } from '@/components/common';
import { Hebe_Tech_Optics_BG_video_Desktop, Hebe_Tech_Optics_BG_video_Mobile } from '@/constants/videos/hebe';

/** 第 10 屏（技术-2）：X Prism 光机。PC：1280×900 圆角大卡、文案贴卡内底部；移动端：全宽 220px 视频卡 + 卡下方居中文案 */
export default function TechOptics() {
  const t = useTranslations('HebePage');

  return (
    <section id="hebe-tech-optics" className="w-full bg-black mt-[43px] md:mt-[180px]">
      {/* 内容宽度：<768 卡片全宽贴边；768–1280 100%+padding20；1280–1536 max-1280；>1536 max-1440 */}
      <div className="mx-auto w-full max-w-[1280px] 2xl:max-w-[1440px] px-0 md:px-[20px] xl:px-0">
        <div className="relative">
          {/* 视频完整展示：按自身比例 w-full h-auto，不裁剪不填充；按需加载 */}
          <div className="relative w-full overflow-hidden md:rounded-[24px]">
            <DeferredVideo
              className="hidden md:block w-full h-auto"
              sources={[{ src: Hebe_Tech_Optics_BG_video_Desktop }]}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
            />
            <DeferredVideo
              className="block md:hidden w-full h-auto"
              sources={[{ src: Hebe_Tech_Optics_BG_video_Mobile }]}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
            />
          </div>
          {/* 文案：视频下方正常流展示，视频不作为文字背景 */}
          <div className="mt-[20px] px-[47px] md:px-0 flex flex-col items-center gap-[10px]">
            <h2 className="text-center text-[20px] leading-[24px] md:text-[36px] md:leading-[43px] font-medium tracking-[-0.03em] text-white">
              {t('hebe_tech_optics_title')}
            </h2>
            <p
              className="w-full max-w-[720px] text-center text-[10px] leading-[12px] text-[#595959] md:text-[20px] md:leading-[26px] md:text-[#ffffffb8] font-medium tracking-[-0.02em]"
              dangerouslySetInnerHTML={{ __html: t('hebe_tech_optics_desc') }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
