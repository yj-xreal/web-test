'use client';

import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination, Autoplay } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import Image from 'next/image';
import classNames from 'classnames';
import style from './index.module.scss';
import { ShinyButton } from '@/components/common';
import { SwiperMobileProps, HeroButton } from '@/types/ui';

type SwiperProps = {
  intro: SwiperMobileProps[];
};

const FreedomBox = ({ backgroundMobileSrc, desc, title, subtitle, buttons }: SwiperMobileProps) => {
  return (
    <div
      className={classNames(style.slidesContent)}
      style={{
        aspectRatio: '2 / 3',
        justifyContent: 'flex-end'
      }}
    >
      {backgroundMobileSrc && (
        <Image
          className="block md:hidden w-full h-full m:object-contain object-cover"
          src={backgroundMobileSrc}
          alt=""
          fill
          style={{
            zIndex: -1
          }}
          unoptimized
        />
      )}
      <div className={style.text}>
        <span className={style.tip1}>{desc}</span>
        <span className={style.devName}>{title}</span>
        <span className={style.desc}>{subtitle}</span>
      </div>

      <div className={style.freeCarBtn}>
        {buttons?.map((bIt: HeroButton) => (
          <ShinyButton key={`freedom-${bIt.text}`} text={bIt.text} type={bIt.type} link={bIt.link} goShop={bIt.goShop} />
        ))}
      </div>
    </div>
  );
};

const SwiperMobile: React.FC<SwiperProps> = ({ intro }) => {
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
      className={style.auraSwiperTool}
    >
      {intro.map((item: SwiperMobileProps) => {
        return (
          <SwiperSlide key={`swiper-slide-${item.title}`}>
            <FreedomBox {...item} />
          </SwiperSlide>
        );
      })}
    </Swiper>
  );
};

export default SwiperMobile;
