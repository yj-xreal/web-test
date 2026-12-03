'use client';

import { useRef } from 'react';
import style from './index.module.scss';
import Image from 'next/image';
import gsap from 'gsap';
import { tmall, jd } from '@/constants/images/common';

type ButtonProps = {
  btnType: 'tmall' | 'jd';
  shopUrl: string;
};

export default function CnStores({ btnType, shopUrl }: Readonly<ButtonProps>) {
  const glowWrapperRef = useRef<HTMLButtonElement | null>(null);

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

  const data = {
    tmall: {
      iconSrc: tmall,
      btnText: '天猫旗舰店'
    },
    jd: {
      iconSrc: jd,
      btnText: '京东旗舰店'
    }
  };
  return (
    <div className={style.cnStoresBox}>
      <button
        ref={glowWrapperRef}
        className={style.btnShine}
        onClick={() => window.open(shopUrl, '_blank')}
        onMouseEnter={() => handleMouseEnter(glowWrapperRef.current)}
        onMouseLeave={() => handleMouseLeave(glowWrapperRef.current)}
      >
        <Image src={data[btnType].iconSrc} alt={data[btnType].btnText} width={20} height={20} unoptimized />
        <div className="text-[14px]">{data[btnType].btnText}</div>
      </button>
    </div>
  );
}
