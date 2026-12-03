'use client';

import React from 'react';
import Image from 'next/image';
import { HeroProductContent } from '@/types';
import { ShinyButton } from '@/components/common';

type ProductBoxProps = {
  content: HeroProductContent;
  position?: 'top' | 'bottom';
  rounded?: boolean;
};

export default function ProductBox({ content, position = 'bottom', rounded = true }: Readonly<ProductBoxProps>) {
  return (
    <div className={`relative w-full h-full overflow-hidden bg-black/30 ${rounded ? 'rounded-2xl' : ''}`}>
      {/* 背景（视频 / 图片）*/}
      {content.videoSrc ? (
        <video className="hidden md:block w-full h-full object-cover" src={content.videoSrc} autoPlay loop muted playsInline />
      ) : (
        content.backgroundSrc && (
          <Image
            src={content.backgroundSrc}
            alt="hero background"
            fill
            className="object-cover hidden md:block"
            priority
            sizes="(max-width: 768px) 0px, 100vw"
            unoptimized
          />
        )
      )}

      {content.videoMobileSrc ? (
        <video className="block md:hidden w-full h-full object-cover" src={content.videoMobileSrc} autoPlay loop muted playsInline />
      ) : (
        content.backgroundMobileSrc && (
          <Image
            src={content.backgroundMobileSrc}
            alt="hero background mobile"
            fill
            className="object-cover block md:hidden"
            priority
            sizes="(max-width: 768px) 100vw, 0px"
            unoptimized
          />
        )
      )}

      {/* 文字和按钮 */}
      <div
        className={`absolute left-1/2 transform -translate-x-1/2 text-center text-white w-full max-w-2xl p-[40px] md:p-[60px] ${position === 'bottom' ? 'bottom-0' : 'top-0'}`}
      >
        {content.desc && <p className="text-sm mb-[10px] opacity-60 tracking-[-0.02em]">{content.desc}</p>}
        <h2 className="text-[32px] font-medium mb-[10px] tracking-[-0.02em]">{content.title}</h2>
        {content.subtitle && <p className="text-lg tracking-[-0.02em]">{content.subtitle}</p>}
        {content.buttons?.length ? (
          <div className="flex justify-center gap-4 mt-[30px]">
            {content.buttons.map(btn => (
              <ShinyButton key={btn.text} link={btn.link} text={btn.text ? btn.text : ''} goShop={btn.goShop} shopType={btn.shopType} type={btn.type} />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
