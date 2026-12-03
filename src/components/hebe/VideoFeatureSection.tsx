'use client';

import React from 'react';
import { DeferredVideo } from '@/components/common';

type ContentAlign = 'bottom' | 'center';

type VideoFeatureSectionProps = {
  /** 根节点 DOM id，用于 useSectionTracker 埋点定位 */
  id?: string;
  /** 桌面端视频地址（必填） */
  videoSrc: string;
  /** 移动端视频地址，缺省复用桌面源 */
  videoMobileSrc?: string;
  /** 移动端图片地址（可选），设置后移动端用图片做背景，PC 端仍用视频 */
  mobileImageSrc?: string;
  /** 小标签文案，如 "60Hz"（可选） */
  eyebrow?: string;
  /** 小标签文案颜色，默认 #f88a3b */
  eyebrowColor?: string;
  /** 主标题（必填），\n 表示换行 */
  title: string;
  /** 描述文案（可选） */
  desc?: string;
  /** 描述文案色调，默认灰色 */
  descTone?: 'grey' | 'white';
  /** 区块底色（视频加载前/失败的兜底色），默认深灰 */
  tone?: 'dark' | 'light';
  /** 文案对齐方式，默认底部对齐 */
  contentAlign?: ContentAlign;
  /** 移动端文案对齐方式：第2屏贴底（539_495）、第4屏垂直居中（539_512），默认居中 */
  mobileContentAlign?: ContentAlign;
  /** 移动端标题最大宽度，默认 278px（第2屏为 324px） */
  mobileTitleMaxWidth?: number;
  /** 移动端描述最大宽度，默认 278px（第2屏为 303px） */
  mobileDescMaxWidth?: number;
  /** 是否显示暗化遮罩（#00000033），默认显示 */
  showOverlay?: boolean;
};

export default function VideoFeatureSection({
  id,
  videoSrc,
  videoMobileSrc,
  mobileImageSrc,
  eyebrow,
  eyebrowColor = '#f88a3b',
  title,
  desc,
  descTone = 'grey',
  tone = 'dark',
  contentAlign = 'bottom',
  mobileContentAlign = 'center',
  mobileTitleMaxWidth = 278,
  mobileDescMaxWidth = 278,
  showOverlay = true
}: Readonly<VideoFeatureSectionProps>) {
  const mobileSrc = videoMobileSrc ?? videoSrc;

  // 文案对齐：桌面贴底/居中；移动端按屏差异化（第2屏贴底 / 第4屏居中）
  let alignClass: string;
  if (contentAlign === 'center') {
    alignClass = 'justify-center';
  } else if (mobileContentAlign === 'center') {
    alignClass = 'justify-center pb-[80px] md:justify-end md:pb-[120px]';
  } else {
    alignClass = 'justify-end pb-[80px] md:justify-end md:pb-[120px]';
  }

  return (
    <section id={id} className={`relative w-full h-screen overflow-hidden ${tone === 'dark' ? 'bg-[#111214]' : 'bg-[#e8e8ea]'}`}>
      {/* 按需加载：进入视口（含预载边距）前不下载视频，避免流量浪费 */}
      <DeferredVideo
        className="hidden md:block absolute inset-0 w-full h-full object-cover"
        sources={[{ src: videoSrc }]}
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
      />
      {mobileImageSrc ? (
        <img className="block md:hidden absolute inset-0 w-full h-full object-cover" src={mobileImageSrc} alt="" loading="lazy" />
      ) : (
        <DeferredVideo
          className="block md:hidden absolute inset-0 w-full h-full object-cover"
          sources={[{ src: mobileSrc }]}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
        />
      )}

      {/* 暗化遮罩 #00000033 */}
      {showOverlay && <div className="absolute inset-0 bg-black/20" />}

      {/* 文案层宽度（视频保持全出血）：<768 100%+padding25；768–1280 100%+padding20；1280–1536 max-1280；>1536 max-1440 */}
      {/* 移动端：按屏差异化对齐（第2屏贴底 539_495 / 第4屏居中 539_512）+ pb 80px；桌面：贴底 + pb 120px（539_186） */}
      <div
        className={`absolute inset-x-0 inset-y-0 mx-auto w-full max-w-[1280px] 2xl:max-w-[1440px] z-10 flex flex-col items-center px-[25px] md:px-[20px] xl:px-0 ${alignClass}`}
        style={{ '--mobile-title-w': `${mobileTitleMaxWidth}px`, '--mobile-desc-w': `${mobileDescMaxWidth}px` } as React.CSSProperties}
      >
        {eyebrow && (
          <p className="text-center text-[12px] md:text-[18px] leading-[1.2] md:text-[24px] font-medium tracking-[-0.03em]" style={{ color: eyebrowColor }}>
            {eyebrow}
          </p>
        )}

        <h2
          className="text-white text-[36px] leading-[1.2] md:text-[70px] font-medium md:font-bold tracking-[-0.03em] md:tracking-[-0.04em] text-center mt-[10px] whitespace-pre-line max-w-(--mobile-title-w) md:max-w-none"
          dangerouslySetInnerHTML={{ __html: title }}
        />

        {desc && (
          <p
            className={`${descTone === 'white' ? 'text-white/60' : 'text-white/60 md:text-[#FFFFFF99]'} text-[14px] leading-[17px] md:text-[20px] md:leading-[26px] font-medium tracking-[-0.02em] text-center mt-[10px]`}
            dangerouslySetInnerHTML={{ __html: desc }}
          />
        )}
      </div>
    </section>
  );
}
