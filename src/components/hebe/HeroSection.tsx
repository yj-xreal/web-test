'use client';

import React, { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Hebe_Hero_BG_Desktop, Hebe_Hero_BG_Mobile } from '@/constants/images/hebe';
import XrealOneProPlus from '@/assets/svg/xreal-1-pro-plus.svg';
import ShinyButton from '@/components/common/ShinyButton';
import CnStoresButton from '@/components/common/CnStoreButton';
import { useHeader } from '@/components/index';
import { buy_link } from '@/constants/constant.js';
import { useRegion } from '@/hooks/useRegion';
import { useUtm } from '@/hooks/useUtm';

export default function HeroSection() {
  const region = useRegion();
  const t = useTranslations('HebePage');
  const { buildShopifyUrl } = useUtm();
  const { setTheme } = useHeader();

  useEffect(() => {
    setTheme('transparent');
    return () => setTheme('light');
  }, [setTheme]);

  const btnList = [
    {
      id: 'hebe-shop',
      text: '',
      link: buildShopifyUrl(buy_link[region].xreal1pro.shop),
      goShop: true,
      shopType: 'xrealshop' as const,
      type: 'outline' as const
    }
  ];

  return (
    <section id="hebe-hero" className="relative w-full h-dvh min-h-[703px] flex flex-col justify-end items-center overflow-hidden bg-black">
      {/* picture 按端取图：浏览器只下载匹配断点的一张（首屏 LCP：eager + fetchPriority=high） */}
      <picture className="absolute inset-0">
        <source media="(min-width: 768px)" srcSet={Hebe_Hero_BG_Desktop} />
        <img className="w-full h-full object-cover" src={Hebe_Hero_BG_Mobile} alt="XREAL One Pro" loading="eager" fetchPriority="high" />
      </picture>

      <div className="relative z-10 flex flex-col items-center px-[20px] pb-[100px] md:pb-[80px]">
        <XrealOneProPlus className="w-[190px] md:w-[301px] mb-[20px]" />

        <h1 className="text-[18px] md:text-[24px] tracking-[-0.03em] text-white font-medium text-center">{t('hebe_headpage_subtitle')}</h1>

        {region !== 'cn' && (
          <div className="flex justify-center gap-[20px] mt-[30px]">
            {btnList.map(btnItem => (
              <ShinyButton key={btnItem.id} link={btnItem.link} text={btnItem.text} goShop={btnItem.goShop} shopType={btnItem.shopType} type={btnItem.type} />
            ))}
          </div>
        )}

        {region === 'cn' && (
          <div className="flex justify-center gap-[20px] mt-[30px]">
            <CnStoresButton btnType={'tmall'} shopUrl={buy_link.cn.xreal1pro.tmall} />
            <CnStoresButton btnType={'jd'} shopUrl={buy_link.cn.xreal1pro.jd} />
          </div>
        )}
      </div>
    </section>
  );
}
