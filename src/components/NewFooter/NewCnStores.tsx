'use client';

import { useRef } from 'react';
import style from './index.module.scss';
import Image from 'next/image';
import gsap from 'gsap';
import { tmall, jd } from '@/constants/images/common';
import { shop_cn_link } from '@/constants/constant';
import useBigScreen from '@/hooks/bigScreen';

export default function NewCnStores() {
  const screen = useBigScreen(1000) ? 'pc' : 'mobile';
  const glowWrapperMallRef = useRef<HTMLButtonElement | null>(null);
  const glowWrapperJdRef = useRef<HTMLButtonElement | null>(null);

  const btnClass = {
    outline: {
      sty: style.btnShine,
      bgColor1: 'linear-gradient(to top, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0))',
      bgColor2: 'linear-gradient(to top, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0))'
    }
  };

  const handleMouseEnter = (target: HTMLButtonElement | null) => {
    if (!target) return;

    // 背景色
    gsap.set(target, {
      background: btnClass['outline'].bgColor1
    });
    gsap.to(target, {
      background: btnClass['outline'].bgColor1,
      duration: 0.5,
      ease: 'power2.inOut'
    });
  };

  const handleMouseLeave = (target: HTMLButtonElement | null) => {
    if (!target) return;

    gsap.to(target, {
      background: btnClass['outline'].bgColor2,
      duration: 0.5,
      ease: 'power2.inOut'
    });
  };
  return (
    <div className={style.cnStoresBox}>
      <button
        ref={glowWrapperMallRef}
        className={style.btnShine}
        onClick={() => window.open(shop_cn_link[screen].tmall, '_blank')}
        onMouseEnter={() => handleMouseEnter(glowWrapperMallRef.current)}
        onMouseLeave={() => handleMouseLeave(glowWrapperMallRef.current)}
      >
        <Image src={tmall} alt="天猫旗舰店" width={36} height={36} unoptimized />
        <span>天猫旗舰店</span>
      </button>
      <button
        ref={glowWrapperJdRef}
        className={style.btnShine}
        onClick={() => window.open(shop_cn_link[screen].jd, '_blank')}
        onMouseEnter={() => handleMouseEnter(glowWrapperJdRef.current)}
        onMouseLeave={() => handleMouseLeave(glowWrapperJdRef.current)}
      >
        <Image src={jd} alt="京东旗舰店" width={36} height={36} unoptimized />
        <span>京东旗舰店</span>
      </button>
    </div>
  );
}
