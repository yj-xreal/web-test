'use client';

import React from 'react';
import Image from 'next/image';
import { LearnBuyBtn } from '@/components/common';
import { PostCardTypes } from '@/types';
import { formatDateEN } from '@/utils/helperFn';
import useBigScreen from '@/hooks/bigScreen';

type PostCardProps = {
  content: PostCardTypes;
};
export default function PostCard({ content }: Readonly<PostCardProps>) {
  const ifPC = useBigScreen(768);
  const {
    titlePCFontSize = '18px',
    titleMobileFontSize = '18px',
    descPCFontSize = '14px',
    descMobileFontSize = '14px',
    heightPC = '415px',
    heightMobile = '381px',
    paddingPC = '20px'
  } = content.cusStyles || {};

  return (
    <div
      style={{
        height: ifPC ? heightPC : heightMobile
      }}
      className="flex flex-col rounded-[20px] border-[1px] border-black/10 overflow-hidden bg-white"
    >
      <div className="relative w-full aspect-[126/71] flex-1">
        {content.pcImgSrc && (
          <Image src={content.pcImgSrc.src} alt={content.pcImgSrc?.altText || 'one'} fill className="object-cover hidden md:block" unoptimized />
        )}
        {content.mobileImgSrc && (
          <Image src={content.mobileImgSrc.src} alt={content.mobileImgSrc?.altText || 'one'} fill className="object-cover block md:hidden" unoptimized />
        )}
      </div>

      <div
        style={{
          padding: ifPC ? paddingPC : '20px'
        }}
        className="flex flex-col justify-between h-full"
      >
        <div>
          <h1
            style={{
              fontSize: ifPC ? titlePCFontSize : titleMobileFontSize
            }}
            className="line-clamp-2 md:line-clamp-3 font-medium text-black tracking-[-0.02em]"
          >
            {content.title}
          </h1>
          <h2
            style={{
              fontSize: ifPC ? descPCFontSize : descMobileFontSize
            }}
            className="line-clamp-3 md:line-clamp-4 mt-[10px] text-black/40 tracking-[-0.02em]"
          >
            {content.desc}
          </h2>
        </div>

        <div className="flex justify-between items-center">
          <div style={{ fontFamily: 'var(--font-geist-mono)' }} className="text-black/40 text-[12px] md:text-[14px] tracking-0">
            {formatDateEN(content.createDate)}
          </div>

          <div>
            {content.buttons?.map(btnItem => (
              <LearnBuyBtn link={`${btnItem.link}${content.slug}`} btnText={btnItem.text} key={btnItem.id} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
