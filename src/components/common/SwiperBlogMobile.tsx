'use client';

import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination, Autoplay } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import Image from 'next/image';
import style from './index.module.scss';
import { BlogSwiperTypes } from '@/types/ui';
import { formatDateEN } from '@/utils/helperFn';
import { Link } from '@/i18n/navigation';

type SwiperProps = {
  intro: BlogSwiperTypes[];
};

const FreedomBox = (item: BlogSwiperTypes) => {
  const linkHref = item.ifOutLink && item.outLink ? item.outLink : `/blog/${item.slug}`;
  return (
    <Link href={linkHref} target="_blank">
      <div className="flex flex-col gap-[30px] bg-[#f7f7f7] rounded-[20px] overflow-hidden p-[20px] aspect-[350/408]">
        <div className="relative w-full aspect-[16/9] rounded-[10px] overflow-hidden">
          <Image src={item.pcImgSrc.src} alt={item.pcImgSrc?.altText || 'XREAL image'} fill className="object-cover hidden md:block" priority unoptimized />
          <Image
            src={item.mobileImgSrc.src}
            alt={item.mobileImgSrc?.altText || 'XREAL image'}
            fill
            className="object-cover block md:hidden"
            priority
            unoptimized
          />
        </div>

        <div className="px-[24px] mb-[58px] text-center">
          <div style={{ fontFamily: 'var(--font-geist-mono)' }} className="text-black/40 text-[14px] tracking-0">
            {formatDateEN(item.createDate)}
          </div>
          <div className="mt-[20px] text-[18px] font-medium text-[#111111] tracking-[-0.03em] line-clamp-3">{item.title}</div>
        </div>
      </div>
    </Link>
  );
};

const SwiperBlogMobile: React.FC<SwiperProps> = ({ intro }: SwiperProps) => {
  const enableLoop = intro.length > 1;
  return (
    <Swiper
      modules={[Pagination, Autoplay]}
      pagination={{ clickable: true }}
      spaceBetween={10}
      slidesPerView="auto"
      autoplay={{
        delay: 30000,
        disableOnInteraction: false
      }}
      loop={enableLoop}
      centeredSlides={true}
      className={style.blogSwiperTool}
    >
      {intro.map((item: BlogSwiperTypes) => {
        return (
          <SwiperSlide key={`swiper-slide-${item.title}`}>
            <FreedomBox {...item} />
          </SwiperSlide>
        );
      })}
    </Swiper>
  );
};

export default SwiperBlogMobile;
