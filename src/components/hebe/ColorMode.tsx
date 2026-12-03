'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Hebe_ColorMode_Standard_Desktop,
  Hebe_ColorMode_Standard_Mobile,
  Hebe_ColorMode_Movie_Desktop,
  Hebe_ColorMode_Movie_Mobile,
  Hebe_ColorMode_Reading_Desktop,
  Hebe_ColorMode_Reading_Mobile
} from '@/constants/images/hebe';

type ModeId = 'standard' | 'movie' | 'reading';

/**
 * 第 8 屏：色彩模式（Standard / Movie / Reading）
 * 共享标题 + 胶囊 tab 条（白色滑动指示器）+ 单张 1080×540 图交叉淡入，无自动轮播。
 */
export default function ColorMode() {
  const t = useTranslations('HebePage');
  const [activeIndex, setActiveIndex] = useState(0);
  const tabBarRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const modes: { id: ModeId; desktop: string; mobile: string; tab: string; desc: string }[] = [
    {
      id: 'standard',
      desktop: Hebe_ColorMode_Standard_Desktop,
      mobile: Hebe_ColorMode_Standard_Mobile,
      tab: t('hebe_colormode_tab_standard'),
      desc: t('hebe_colormode_desc_standard')
    },
    {
      id: 'movie',
      desktop: Hebe_ColorMode_Movie_Desktop,
      mobile: Hebe_ColorMode_Movie_Mobile,
      tab: t('hebe_colormode_tab_movie'),
      desc: t('hebe_colormode_desc_movie')
    },
    {
      id: 'reading',
      desktop: Hebe_ColorMode_Reading_Desktop,
      mobile: Hebe_ColorMode_Reading_Mobile,
      tab: t('hebe_colormode_tab_reading'),
      desc: t('hebe_colormode_desc_reading')
    }
  ];

  // 滑动指示器：跟随激活 tab 的 offsetLeft/offsetWidth，窗口尺寸变化时重算
  const syncIndicator = useCallback(() => {
    const tab = tabRefs.current[activeIndex];
    const tabBar = tabBarRef.current;
    if (!tab || !tabBar) return;
    tabBar.style.setProperty('--colormode-tab-x', `${tab.offsetLeft}px`);
    tabBar.style.setProperty('--colormode-tab-width', `${tab.offsetWidth}px`);
  }, [activeIndex]);

  useEffect(() => {
    syncIndicator();
    window.addEventListener('resize', syncIndicator);
    return () => window.removeEventListener('resize', syncIndicator);
  }, [syncIndicator]);

  return (
    <section id="hebe-color-mode" className="relative w-full bg-black pt-[32px] pb-[66px] md:pt-[80px] md:pb-[120px]">
      {/* 内容宽度：<768 100%+padding25；768–1280 100%+padding20；1280–1536 max-1280；>1536 max-1440 */}
      <div className="mx-auto w-full max-w-[1280px] 2xl:max-w-[1440px] flex flex-col items-center px-[25px] md:px-[20px] xl:px-0">
        {/* 共享标题（不随 tab 变化）；移动端 36/medium，桌面 70/bold */}
        <div className="flex flex-col items-center">
          <h2
            className="text-white text-[36px] md:text-[70px] font-medium md:font-bold tracking-[-0.03em] md:tracking-[-0.04em] leading-[43px] md:leading-[84px] text-center"
            dangerouslySetInnerHTML={{ __html: t('hebe_colormode_title') }}
          />
          <p className="text-white/60 md:text-white/70 text-[14px] md:text-[20px] font-medium tracking-[-0.02em] leading-[17px] md:leading-[26px] text-center max-w-[303px] md:max-w-[830px] mt-[10px]">
            {t.rich('hebe_colormode_desc', { br: () => <br /> })}
          </p>
        </div>

        {/* 移动端：图在上、tab 在下（flex-col-reverse）；桌面：tab 在上、图在下 */}
        <div className="mt-[45px] md:mt-[60px] flex w-full flex-col-reverse md:flex-col items-center gap-[25px] md:gap-[30px]">
          {/* tab 条：移动端独立胶囊（106×42/圆角 20/间距 11），桌面连续胶囊底 + 白色滑动指示器 */}
          <div
            ref={tabBarRef}
            role="tablist"
            aria-label={t('hebe_colormode_tabs_aria_label')}
            className="relative flex items-stretch gap-[11px] md:gap-0 md:rounded-[999px] md:bg-[#252525] md:p-[6px]"
          >
            <span
              aria-hidden="true"
              className="hidden md:block absolute top-[6px] left-0 h-[calc(100%-12px)] w-[var(--colormode-tab-width,177px)] rounded-[999px] bg-[#f5f5f5] transition-transform duration-300 ease-out will-change-transform"
              style={{ transform: 'translateX(var(--colormode-tab-x, 6px))' }}
            />
            {modes.map((mode, index) => (
              <button
                key={mode.id}
                ref={el => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                aria-selected={index === activeIndex}
                onClick={() => setActiveIndex(index)}
                className={`relative z-10 flex items-center justify-center h-[42px] w-[106px] md:w-[177px] md:h-auto md:py-[14px] px-[10px] rounded-[20px] md:rounded-none text-center cursor-pointer transition-colors duration-300 font-medium tracking-[-0.02em] text-[16px] md:text-[16px] leading-[19px] md:leading-[21px] ${
                  index === activeIndex
                    ? 'bg-white md:bg-transparent text-[#111111]'
                    : 'bg-[#2c2c2c] md:bg-transparent text-white md:text-[#999999] hover:text-[#d9d9d9]'
                }`}
              >
                {mode.tab}
              </button>
            ))}
          </div>

          {/* 图片区：移动端 340×240（17:12）/圆角 12/底色 #2c2c2c，桌面 1080×540（2:1）/圆角 24/底色 #f5f5f5；描述段落位于图片下方 30px */}
          <div className="flex w-full flex-col items-center">
            <div className="relative w-full aspect-[17/12] md:aspect-[2/1] rounded-[12px] md:rounded-[24px] bg-[#2c2c2c] md:bg-[#f5f5f5]">
              {modes.map((mode, index) => (
                <div
                  key={mode.id}
                  role="tabpanel"
                  aria-hidden={index !== activeIndex}
                  className={`absolute inset-0 rounded-[12px] md:rounded-[24px] overflow-hidden transition-opacity duration-500 ${index === activeIndex ? 'opacity-100' : 'opacity-0'}`}
                >
                  <picture className="absolute inset-0">
                    <source media="(min-width: 768px)" srcSet={mode.desktop} />
                    <img className="w-full h-full object-cover" src={mode.mobile} alt={mode.tab} loading="lazy" />
                  </picture>
                </div>
              ))}
            </div>

            {/* 描述段落：距图片下方 30px，随激活 tab 切换 */}
            <p className="md:mt-[30px] mt-[15px] text-white/60 text-[14px] md:text-[20px] font-medium tracking-[-0.02em] leading-[1.3] text-center">
              {modes[activeIndex].desc}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
