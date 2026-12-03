'use client';

import React, { useRef, useMemo } from 'react';
import gsap from 'gsap';
import style from './index.module.scss';
import { Link } from '@/i18n/navigation';
import { useRegion } from '@/hooks/useRegion';
import { useUtm } from '@/hooks/useUtm';
import { buy_link } from '@/constants/constant.js';
import type { HeroButton } from '@/types';
import { isExternalLink } from '@/utils/url';
import ArrowRightW from '@/assets/svg/arrow-right-w.svg';
import AmazonIcon from '@/assets/svg/amazon.svg';
import XrealShop from '@/assets/svg/XREAL-Shop.svg';
type ShinyButtonProps = HeroButton;

const ShinyButton: React.FC<ShinyButtonProps> = ({ text = 'button', link, type = 'solid', goShop = false, shopType = 'xreal' }) => {
  const arrowRightRef = useRef<HTMLDivElement | null>(null);
  const btnTextRef = useRef<HTMLDivElement | null>(null);
  const glowWrapperRef = useRef<HTMLAnchorElement | null>(null);
  const region = useRegion();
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
    }
  };

  const shopTypeMap = {
    amazon: <AmazonIcon />,
    xrealshop: <XrealShop />,
    xreal: text
  };

  const href = useMemo(() => {
    if (goShop) {
      type BuyLinkMap = Record<string, Record<string, { shop?: string; amazon?: string }>>;
      const buyLinkMap = buy_link as unknown as BuyLinkMap;
      if (shopType === 'amazon') {
        return buyLinkMap?.[region]?.[link]?.amazon ?? link;
      }
      // Shopify (xreal / xrealshop) — use UTM passthrough
      const shopUrl = buyLinkMap?.[region]?.[link]?.shop ?? link;
      return buildShopifyUrl(shopUrl);
    }
    return link;
  }, [goShop, link, region, shopType, buildShopifyUrl]);

  const isOutbound = goShop || isExternalLink(href);

  // 没有提供链接时不显示按钮
  if (!href || href.startsWith('?')) {
    return null;
  }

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
    gsap.set(glowWrapperRef.current, { background: btnClass[type].bgColor1 });
    gsap.to(glowWrapperRef.current, {
      background: btnClass[type].bgColor1,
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
      background: btnClass[type].bgColor2,
      duration: 0.5,
      ease: 'power2.inOut'
    });
  };

  const commonProps = {
    className: `${style.glowWrapper} ${btnClass[type].sty}`,
    onMouseEnter: handleMouseEnter,
    onMouseLeave: handleMouseLeave
  };

  const content = (
    <div className={style.btnContent}>
      <div ref={btnTextRef} className={style.btnText}>
        {shopTypeMap[shopType]}
      </div>
      <div ref={arrowRightRef} className={style.arrowSvg}>
        <ArrowRightW />
      </div>
    </div>
  );

  if (isOutbound) {
    return (
      <a ref={glowWrapperRef} {...commonProps} href={href} target="_blank" rel="noreferrer" aria-label="XREAL button">
        {content}
      </a>
    );
  }

  return (
    <Link ref={glowWrapperRef} {...commonProps} href={href} aria-label="XREAL button">
      {content}
    </Link>
  );
};

export default ShinyButton;
