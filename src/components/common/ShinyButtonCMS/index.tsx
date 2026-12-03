'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
import style from './index.module.scss';
import { useRouter } from '@/i18n/navigation';
import type { CMSButton } from '@/types';
import { isExternalLink } from '@/utils/url';
import { useUtm } from '@/hooks/useUtm';
import { isShopifyUrl } from '@/services/utmService';
import ArrowRightW from '@/assets/svg/arrow-right-w.svg';
import AmazonIcon from '@/assets/svg/amazon.svg';
import XrealShop from '@/assets/svg/XREAL-Shop.svg';
import BlackXrealShop from '@/assets/svg/Black-XREAL-Shop.svg';
import BlackHonsvr from '@/assets/svg/Black-HONSVR.svg';
import WhiteXrealShop from '@/assets/svg/White-XREAL-Shop.svg';
import WhiteHonsvr from '@/assets/svg/White-HONSVR.svg';
import ArrowRight from '@/assets/svg/arrow-right.svg';
import Tmall from '@/assets/svg/Tmall.svg';
import Jd from '@/assets/svg/Jd.svg';
type ShinyButtonProps = CMSButton;

const ShinyButtonCMS: React.FC<ShinyButtonProps> = ({
  content,
  ifOpenEventTrack,
  moduleId,
  moduleName,
  toPageId,
  link = '/',
  text = '',
  buttonType = 'solid',
  buttonIcon = 'without'
}) => {
  const arrowRightRef = useRef<HTMLDivElement | null>(null);
  const btnTextRef = useRef<HTMLDivElement | null>(null);
  const glowWrapperRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const { buildShopifyUrl } = useUtm();

  const btnClass = {
    solid: {
      sty: style.btnMore,
      bgColor1: 'linear-gradient(to right, rgba(255, 255, 255, 0.4), rgba(255, 255, 255, 0.3))',
      bgColor2: 'linear-gradient(to right, rgba(255, 255, 255, 0.4), rgba(255, 255, 255, 0.1))'
    },

    outline: {
      sty: style.btnBuy,
      bgColor1: 'linear-gradient(to top, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0))',
      bgColor2: 'linear-gradient(to top, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0))'
    },

    white: {
      sty: style.btnWhite,
      bgColor1: 'transparent',
      bgColor2: 'transparent'
    },

    // 浅色卡片上的主按钮：墨色实底 + 白字白箭头。hover 保持实底不变
    // （上下两个色值相同即不动），反馈只由箭头滑入与文字左移给出 ——
    // 与上游 AURA 卡片用 !important 冻住实底的做法一致。
    dark: {
      sty: style.btnDark,
      bgColor1: '#111111',
      bgColor2: '#111111'
    },

    default: {
      sty: style.btnDefault,
      bgColor1: 'transparent',
      bgColor2: 'transparent'
    }
  };

  const shopIconMap = {
    amazon: <AmazonIcon />,
    xrealshop: <XrealShop />,
    blackxrealshop: <BlackXrealShop />,
    blackhonsvr: <BlackHonsvr />,
    whitexrealshop: <WhiteXrealShop />,
    whitehonsvr: <WhiteHonsvr />,
    tmall: <Tmall />,
    jd: <Jd />
  };

  const ArrowRightIcon = {
    solid: <ArrowRightW />,
    outline: <ArrowRightW />,
    default: <ArrowRight />,
    white: <ArrowRightW />,
    dark: <ArrowRightW />
  };

  // CMS 的枚举字段可能是 null 或任意的旧值：默认参数只兜 undefined，
  // 这里统一落回 solid，避免 `btnClass[...]` 取到 undefined 后读属性崩溃。
  const btnStyle = btnClass[buttonType] ?? btnClass.solid;
  const arrowIcon = ArrowRightIcon[buttonType] ?? ArrowRightIcon.solid;
  const icon = shopIconMap[buttonIcon as keyof typeof shopIconMap] ?? text;

  const handleMouseEnter = () => {
    if (!arrowRightRef.current || !btnTextRef.current || !glowWrapperRef.current) return;

    // icon和文字
    gsap.set(arrowRightRef.current, { display: 'flex' });
    gsap.fromTo(arrowRightRef.current, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: 'power1.in' });
    gsap.to(btnTextRef.current, {
      x: -7,
      duration: 0.4,
      ease: 'power2.out'
    });

    // 背景色
    gsap.set(glowWrapperRef.current, { background: btnStyle.bgColor1 });
    gsap.to(glowWrapperRef.current, {
      background: btnStyle.bgColor1,
      duration: 0.5,
      ease: 'power2.inOut'
    });
  };

  const handleMouseLeave = () => {
    if (!arrowRightRef.current || !btnTextRef.current || !glowWrapperRef.current) return;

    gsap.to(arrowRightRef.current, {
      opacity: 0,
      duration: 0.6,
      ease: 'circ.out'
    });
    gsap.to(btnTextRef.current, {
      x: 0,
      duration: 0.4,
      ease: 'power2.inOut'
    });
    gsap.to(glowWrapperRef.current, {
      background: btnStyle.bgColor2,
      duration: 0.5,
      ease: 'power2.inOut'
    });
  };

  const goLink = () => {
    let targetUrl = link;
    if (isShopifyUrl(link)) {
      targetUrl = buildShopifyUrl(link);
    }
    if (isExternalLink(targetUrl)) {
      window.open(targetUrl, '_blank');
    } else {
      router.push(targetUrl);
    }
  };

  return (
    <div
      ref={glowWrapperRef}
      className={`${style.glowWrapper} ${btnStyle.sty}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={goLink}
      role="button"
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          goLink();
        }
      }}
    >
      <div className={style.btnContent}>
        <div ref={btnTextRef} className={style.btnText}>
          {icon}
        </div>
        <div ref={arrowRightRef} className={style.arrowSvg}>
          {arrowIcon}
        </div>
      </div>
    </div>
  );
};

export default ShinyButtonCMS;
