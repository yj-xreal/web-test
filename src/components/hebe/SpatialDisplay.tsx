'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import gsap from 'gsap';
import { Hebe_Spatial_3dof_BG_Desktop, Hebe_Spatial_6dof_BG_Desktop, Hebe_Spatial_Follow_BG_Desktop } from '@/constants/images/hebe';
import {
  Hebe_Spatial_Follow_BG_video_Desktop,
  Hebe_Spatial_Follow_BG_video_Mobile,
  Hebe_Spatial_3dof_BG_video_Desktop,
  Hebe_Spatial_3dof_BG_video_Mobile,
  Hebe_Spatial_6dof_BG_video_Desktop,
  Hebe_Spatial_6dof_BG_video_Mobile
} from '@/constants/videos/hebe';
import BannerLeft from '@/assets/svg/banner-left.svg';
import BannerRight from '@/assets/svg/banner-right.svg';
import DeferredVideo from '@/components/common/DeferredVideo';
/** 自动轮播间隔（同首页 BannerCarousel 惯例） */
const AUTOPLAY_DELAY = 7000;

type ModeId = 'follow' | '3dof' | '6dof';

export default function SpatialDisplay() {
  const t = useTranslations('HebePage');
  const [activeIndex, setActiveIndex] = useState(0);
  const pcContentRef = useRef<HTMLDivElement>(null);
  const mobileContentRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const modes: {
    id: ModeId;
    desktop: string;
    mobileVideo: string;
    mobilePoster: string;
    desc1: string;
    desc2: string;
    title: string;
    desc: string;
    tab: string;
  }[] = [
    {
      id: 'follow',
      desktop: Hebe_Spatial_Follow_BG_video_Desktop,
      mobileVideo: Hebe_Spatial_Follow_BG_video_Mobile,
      mobilePoster: Hebe_Spatial_Follow_BG_Desktop,
      title: t('hebe_spatial_follow_title'),
      desc: t('hebe_spatial_follow_desc'),
      desc1: t('hebe_spatial_follow_desc1'),
      desc2: t('hebe_spatial_follow_desc2'),
      tab: t('hebe_spatial_follow_tab')
    },
    {
      id: '3dof',
      desktop: Hebe_Spatial_3dof_BG_video_Desktop,
      mobileVideo: Hebe_Spatial_3dof_BG_video_Mobile,
      mobilePoster: Hebe_Spatial_3dof_BG_Desktop,
      title: t('hebe_spatial_3dof_title'),
      desc: t('hebe_spatial_3dof_desc'),
      desc1: t('hebe_spatial_3dof_desc1'),
      desc2: t('hebe_spatial_3dof_desc2'),
      tab: t('hebe_spatial_3dof_tab')
    },
    {
      id: '6dof',
      desktop: Hebe_Spatial_6dof_BG_video_Desktop,
      mobileVideo: Hebe_Spatial_6dof_BG_video_Mobile,
      mobilePoster: Hebe_Spatial_6dof_BG_Desktop,
      title: t('hebe_spatial_6dof_title'),
      desc: t('hebe_spatial_6dof_desc'),
      desc1: t('hebe_spatial_6dof_desc1'),
      desc2: t('hebe_spatial_6dof_desc2'),
      tab: t('hebe_spatial_6dof_tab')
    }
  ];

  const active = modes[activeIndex];

  // 切换动画：文案淡入（PC/移动各一份 ref）
  useEffect(() => {
    [pcContentRef.current, mobileContentRef.current].forEach(el => {
      if (!el) return;
      gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.out' });
    });
  }, [activeIndex]);

  const next = useCallback(() => {
    setActiveIndex(prev => (prev + 1) % modes.length);
  }, [modes.length]);

  const startAutoplay = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(next, AUTOPLAY_DELAY);
  }, [next]);

  useEffect(() => {
    startAutoplay();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [startAutoplay]);

  const handleTabClick = (index: number) => {
    if (index === activeIndex) return;
    setActiveIndex(index);
    startAutoplay();
  };

  const goToPrev = () => {
    setActiveIndex(prev => (prev - 1 + modes.length) % modes.length);
    startAutoplay();
  };

  const goToNext = () => {
    setActiveIndex(prev => (prev + 1) % modes.length);
    startAutoplay();
  };

  return (
    <section id="hebe-spatial-display" className="relative w-full bg-black md:h-screen md:overflow-hidden" aria-label={t('hebe_spatial_follow_tab')}>
      {/* 各模式背景视频全渲染（仅 PC），激活态淡入；移动端为纯黑背景 + 预览框 */}
      {modes.map((mode, index) => (
        <div
          key={mode.id}
          role="tabpanel"
          aria-hidden={index !== activeIndex}
          className={`hidden md:block absolute inset-0 transition-opacity duration-500 ${index === activeIndex ? 'opacity-100' : 'opacity-0'}`}
        >
          {/* 首个模式立即加载，其余进入视口后按需加载（preload=metadata，避免一次性拉取 3 个视频） */}
          <DeferredVideo
            className="w-full h-full object-cover"
            sources={[{ src: mode.desktop }]}
            autoPlay
            loop
            muted
            playsInline
            preload={index === 0 ? 'auto' : 'metadata'}
            rootMargin="600px 0px"
          />
        </div>
      ))}

      {/* 遮罩 #00000040（仅 PC） */}
      <div className="hidden md:block absolute inset-0 bg-black/25" />

      {/* 左右切换箭头（PC）：同 aura ExperienceSection 的毛玻璃圆形胶囊按钮 */}
      <button
        type="button"
        aria-label="previous"
        onClick={goToPrev}
        className="hidden md:flex absolute left-[40px] top-1/2 -translate-y-1/2 z-10 items-center justify-center p-[16px] rounded-full bg-white/22 hover:bg-white/32 backdrop-blur-[40px] transition-colors duration-200 cursor-pointer"
      >
        <BannerLeft />
      </button>
      <button
        type="button"
        aria-label="next"
        onClick={goToNext}
        className="hidden md:flex absolute right-[40px] top-1/2 -translate-y-1/2 z-10 items-center justify-center p-[16px] rounded-full bg-white/22 hover:bg-white/32 backdrop-blur-[40px] transition-colors duration-200 cursor-pointer"
      >
        <BannerRight />
      </button>

      {/* PC：文案垂直水平居中 + 底部缩略图 tab 条 */}
      <div className="hidden md:flex absolute inset-0 z-10 flex-col items-center justify-center px-[20px] pointer-events-none">
        <div ref={pcContentRef} className="flex flex-col items-center">
          <p className="hidden md:block text-[#ffffff] text-[24px] font-medium tracking-[-0.02em] leading-[26px] text-center max-w-[730px] mt-[10px]">
            {active.desc1}
          </p>
          <h2
            className="hidden md:block text-white text-[70px] font-bold tracking-[-0.04em] leading-[1.2] text-center max-w-[1200px]"
            dangerouslySetInnerHTML={{ __html: active.title }}
          />
          <p
            className="hidden md:block text-[#ffffff]/60 text-[20px] font-medium tracking-[-0.02em] leading-[26px] text-center max-w-[740px] mt-[10px]"
            dangerouslySetInnerHTML={{ __html: active.desc }}
          />
          <p className="hidden md:block text-[#ffffff]/60 text-[12px] font-medium tracking-[-0.02em] leading-[26px] text-center max-w-[620px] mt-[10px]">
            {active.desc2}
          </p>
        </div>
      </div>

      {/* PC 底部模式 tab 条：#ffffff40 胶囊（p6/g6）宽度由缩略块撑开居中；缩略图完整显示，激活项 2px 白描边无边无标签，未激活项居中 #ffffff99 标签；#cacaca/#000000d9 为图未加载时的兜底底色 */}
      <div className="md:flex hidden absolute inset-x-0 bottom-0 z-10 flex justify-center pb-[60px]">
        <div role="tablist" className="flex items-center justify-center gap-[6px] bg-[#ffffff40] p-[6px]">
          {modes.map((mode, index) => (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={index === activeIndex}
              onClick={() => handleTabClick(index)}
              className={`relative flex items-center justify-center w-[120px] h-[70px] shrink-0 cursor-pointer ${
                index === activeIndex ? 'bg-[#cacaca]' : 'bg-[#000000d9]'
              }`}
            >
              {/* 缩略图仅 PC tab 条使用：直接用 poster 图（desktop 字段是视频 URL，勿用） */}
              <picture className="absolute inset-0">
                <img className="w-full h-full object-cover" src={mode.mobilePoster} alt={mode.tab} loading="lazy" />
              </picture>
              {index === activeIndex ? (
                <span className="absolute inset-0 border-2 border-white" />
              ) : (
                <>
                  {/* 未激活项：缩略图上叠 #000000d9 蒙层，标签居中显示在蒙层之上 */}
                  <span className="absolute inset-0 bg-[#000000d9]" />
                  <span className="relative z-10 text-[#ffffff99] text-[16px] font-medium tracking-[-0.02em] leading-[19px] text-center">{mode.tab}</span>
                </>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 移动端：文档流布局（同第 8 屏 ColorMode）——标题 + 预览框（图在上、tab 在下） */}
      <div className="md:hidden w-full flex flex-col items-center px-[25px] pt-[139px] pb-[98px]">
        {/* 文案块：每个模式的整组文案（desc1/标题/desc/desc2）同格叠放，容器总高恒为最高模式（切换不跳动），整组垂直居中，组内行间距恒 10px */}
        <div ref={mobileContentRef} className="grid w-full place-items-center">
          {modes.map((mode, index) => (
            <div
              key={mode.id}
              aria-hidden={index !== activeIndex}
              className={`col-start-1 row-start-1 flex w-full flex-col items-center gap-[10px] text-center transition-opacity duration-300 ${
                index === activeIndex ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <p className="text-[#ffffff99] text-[14px] font-medium tracking-[-0.02em] leading-[17px] max-w-[303px]">{mode.desc1}</p>
              <h2 className="text-white text-[36px] font-medium tracking-[-0.03em] leading-[43px]" dangerouslySetInnerHTML={{ __html: mode.title }} />
              <p
                className="text-[#ffffff99] text-[14px] font-medium tracking-[-0.02em] leading-[17px] max-w-[303px]"
                dangerouslySetInnerHTML={{ __html: mode.desc }}
              />
              <p className="text-[#ffffff99] text-[10px] font-medium tracking-[-0.02em] leading-[1.2] max-w-[303px]">{mode.desc2}</p>
            </div>
          ))}
        </div>

        <div className="mt-[65px] flex w-full flex-col-reverse items-center gap-[25px]">
          {/* 胶囊 tab：固定 106×42/圆角 20/间距 11，激活白底黑字，未激活 #2c2c2c 白字 */}
          <div role="tablist" className="flex items-center justify-center gap-[11px]">
            {modes.map((mode, index) => (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={index === activeIndex}
                onClick={() => handleTabClick(index)}
                className={`flex h-[42px] w-[106px] items-center justify-center rounded-[20px] cursor-pointer transition-colors duration-300 ${
                  index === activeIndex ? 'bg-white text-[#111111]' : 'bg-[#2c2c2c] text-white'
                }`}
              >
                <span className="text-[16px] leading-[19px] font-medium tracking-[-0.02em] whitespace-nowrap">{mode.tab}</span>
              </button>
            ))}
          </div>

          {/* 媒体预览框：w-full 按比例自适应（390 视口下即设计稿 340×220），圆角 12，底色 #2c2c2c，视频交叉淡入 */}
          <div className="relative w-full aspect-[17/11] rounded-[12px] bg-[#2c2c2c]">
            {modes.map((mode, index) => (
              <div
                key={mode.id}
                role="tabpanel"
                aria-hidden={index !== activeIndex}
                className={`absolute inset-0 rounded-[12px] overflow-hidden transition-opacity duration-500 ${index === activeIndex ? 'opacity-100' : 'opacity-0'}`}
              >
                <DeferredVideo
                  className="w-full h-full object-cover"
                  sources={[{ src: mode.mobileVideo }]}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload={index === 0 ? 'auto' : 'metadata'}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
