'use client';

import React, { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DeferredVideo } from '@/components/common';
import { Hebe_Fov_Mask_video_Desktop, Hebe_Fov_Mask_video_Mobile, Hebe_Fov_BG_video_Desktop, Hebe_Fov_BG_video_Mobile } from '@/constants/videos/hebe';

gsap.registerPlugin(ScrollTrigger);

export default function FovSection() {
  const t = useTranslations('HebePage');

  // refs
  const triggerRef = useRef<HTMLElement>(null);
  const maskLayerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          // 不使用 pin：外层 h-[250vh] + 内层 sticky 的占位高度由 CSS 首帧渲染完成，
          // 避免 ScrollTrigger 运行时插入 pin-spacer 撑开文档流导致的整页 CLS（实测 ≈2.0）
          trigger: triggerRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true
        }
      });

      // 镂空文字逐渐放大并消失，窗口随之放大变黑，直到屏幕全部变黑（视频 A 不缩放）
      tl.to(textRef.current, {
        scale: 1.2,
        opacity: 0,
        ease: 'none',
        duration: 2
      });

      // 屏幕全黑后整个层2立马消失，露出层1
      tl.set(maskLayerRef.current, { display: 'none' });

      // 镂空层完全消失后，FOV 文案再从下方移入
      tl.fromTo(
        contentRef.current,
        {
          opacity: 0,
          y: 80
        },
        {
          opacity: 1,
          y: 0,
          ease: 'power2.out',
          duration: 2
        }
      );
    }, triggerRef);

    return () => ctx.revert();
  }, []);

  const metrics = [
    { value: '1200', unit: 'nits', label: t('hebe_fov_metric_brightness') },
    { value: '120', unit: 'HZ', label: t('hebe_fov_metric_refresh') }
  ];

  return (
    /* 外层 250vh 提供滚动行程（原 1 屏 + 150% pin 行程），内层 sticky 吸顶替代 GSAP pin */
    <section id="hebe-fov" ref={triggerRef} className="relative w-full h-[250vh] bg-black">
      <div className="sticky top-0 w-full h-screen overflow-hidden">
        {/* 层1（底）：FOV 屏背景视频 B + 文案（初始隐藏，随滚动从下方移入）；按需加载 */}
        <DeferredVideo
          className="hidden md:block absolute inset-0 w-full h-full object-cover"
          sources={[{ src: Hebe_Fov_BG_video_Desktop }]}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
        />
        <DeferredVideo
          className="block md:hidden absolute inset-0 w-full h-full object-cover"
          sources={[{ src: Hebe_Fov_BG_video_Mobile }]}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
        />

        <div
          ref={contentRef}
          className="absolute inset-0 z-10 flex flex-col justify-end items-center px-[42px] md:px-[80px] 2xl:px-[295px] pb-[60px] md:pb-[18vh] gap-0 md:gap-0 opacity-0"
        >
          {/* 桌面：desc 左下 / 指标右下 两端对齐；移动端：desc 在上、指标竖排在下（均贴底） */}
          <div className="md:max-w-[850px] flex flex-col md:flex-row w-full justify-between items-start md:items-start gap-[24px] md:gap-[190px]">
            {/* 描述段落 */}
            <div>
              <span
                className="md:mb-[10px] mb-[15px] max-w-[586px] text-[#ffffff]/60 text-[22px] md:text-[24px] font-medium tracking-[-0.02em] leading-[1.2] md:leading-[1.3] block"
                dangerouslySetInnerHTML={{ __html: t('hebe_fov_title') }}
              />
              <p
                className="max-w-[586px] text-[#ffffff99] text-[14px] md:text-[16px] font-medium tracking-[-0.02em] leading-[1.3]"
                dangerouslySetInnerHTML={{ __html: t('hebe_fov_desc') }}
              />
            </div>

            {/* 二指标：桌面右下竖排堆叠，移动端沿用竖排（数字 40px） */}
            <div className="flex flex-col gap-[24px] md:gap-[24px]">
              {metrics.map(metric => (
                <div key={metric.unit} className="flex flex-col items-start">
                  <p>
                    <span className="text-[#f88a3b] text-[40px] md:text-[56px] font-medium tracking-[-0.04em] leading-[48px] md:leading-[67px]">
                      {metric.value}
                    </span>
                    <span className="text-[#f88a3b]">&nbsp;</span>
                    <span className="text-[#f88a3b] text-[16px] md:text-[24px] font-medium tracking-[-0.03em] leading-[19px] md:leading-[29px]">
                      {metric.unit}
                    </span>
                  </p>
                  <p className="text-[#ffffff99] text-[14px] md:text-[16px] font-medium tracking-[-0.02em] leading-[1.2] md:leading-[1.3] mt-[-3px]">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 层2（顶）：镂空层 = 视频 A + 遮罩，文字区域透出视频 A；镂空文字随滚动逐渐放大并消失 */}
        <div ref={maskLayerRef} className="absolute inset-0 z-20 isolate">
          <DeferredVideo
            className="hidden md:block absolute inset-0 w-full h-full object-cover"
            sources={[{ src: Hebe_Fov_Mask_video_Desktop }]}
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            rootMargin="600px 0px"
          />
          <DeferredVideo
            className="block md:hidden absolute inset-0 w-full h-full object-cover"
            sources={[{ src: Hebe_Fov_Mask_video_Mobile }]}
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            rootMargin="600px 0px"
          />

          {/* 黑底白字 multiply：黑×视频=黑，白字即镂空窗口（PC/移动端一致）；黑底始终不透明 */}
          <div className="absolute inset-0 bg-black mix-blend-multiply flex flex-col items-center justify-center">
            {/* 镂空文字：随滚动逐渐放大并消失，窗口随之放大变黑；宽度保持全屏以维持两端对齐 */}
            <div ref={textRef} className="w-full will-change-transform">
              {/* 移动端：上下两行 57° / FOV，120px */}
              <p aria-hidden="true" className="md:hidden text-white text-[120px] font-medium tracking-[-0.04em] leading-[120px] text-center">
                {t('hebe_fov_mask_value')}
                <br />
                {t('hebe_fov_mask_unit')}
              </p>
              {/* PC：一行横排 240px，value 贴内容区左缘 / unit 贴内容区右缘（768–1280 内缩 20；≥1280 贴 max-1280/1440 容器边） */}
              <p
                aria-hidden="true"
                className="hidden md:flex items-center justify-center mx-auto w-full max-w-[1280px] 2xl:max-w-[1440px] justify-between px-[20px] xl:px-0 text-white text-[240px] font-medium tracking-[-0.04em] leading-none whitespace-nowrap"
              >
                {t('hebe_fov_mask_value')}
                {t('hebe_fov_mask_unit')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
