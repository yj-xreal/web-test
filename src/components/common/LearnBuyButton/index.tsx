'use client';

import { useRef, useState, useEffect } from 'react';
import style from './index.module.scss';
import gsap from 'gsap';
import ArrowRight from '@/assets/svg/arrow-right.svg';
import { Link } from '@/i18n/navigation';
import { isExternalLink } from '@/utils/url';

interface LearnBuyBtn2Props {
  btnText: string;
  link: string;
  btnType?: 'learn' | 'buy';
  as?: 'link' | 'span';
}
const LearnBuyBtn2 = ({ btnText, link, btnType = 'learn', as = 'link' }: LearnBuyBtn2Props) => {
  const arrowRightRef = useRef<HTMLDivElement>(null);
  const btnTextRef = useRef<HTMLDivElement>(null);
  const glowAnchorRef = useRef<HTMLAnchorElement>(null);
  const glowSpanRef = useRef<HTMLSpanElement>(null);

  const btnClass = {
    learn: {
      sty: style.btnMore
    },

    buy: {
      sty: style.btnBuy
    }
  };

  const handleMouseEnter = () => {
    const glowTarget = glowAnchorRef.current ?? glowSpanRef.current;

    // icon和文字
    gsap.set(arrowRightRef.current, { display: 'flex' }); // 先设置显示
    gsap.fromTo(arrowRightRef.current, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: 'power1.in' });
    gsap.to(btnTextRef.current, {
      x: -7,
      duration: 0.4,
      ease: 'power2.out'
    });

    gsap.to(glowTarget, {
      borderColor: 'rgba(0, 0, 0)',
      duration: 0.6,
      ease: 'power1.in'
    });
  };

  const handleMouseLeave = () => {
    const glowTarget = glowAnchorRef.current ?? glowSpanRef.current;

    // icon和文字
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

    gsap.to(glowTarget, {
      borderColor: 'rgba(0, 0, 0, 0.2)',
      duration: 0.6,
      ease: 'circ.out'
    });
  };

  const href = link || '';
  const isSpecial = href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('sms:');
  const [isExternal, setIsExternal] = useState(false);

  useEffect(() => {
    setIsExternal(isExternalLink(href));
  }, [href]);

  const commonProps = {
    className: `${style.glowWrapper} ${btnClass[btnType].sty}`,
    onMouseEnter: () => handleMouseEnter(),
    onMouseLeave: () => handleMouseLeave()
  };

  const content = (
    <div className={`${style.btnContent}`}>
      <div ref={btnTextRef} className={style.btnText}>
        {btnText}
      </div>
      <div ref={arrowRightRef} className={style.arrowSvg}>
        <ArrowRight style={{ width: '12px', height: '12px' }} />
      </div>
    </div>
  );

  if (as === 'span') {
    return (
      <span ref={glowSpanRef} {...commonProps}>
        {content}
      </span>
    );
  }

  if (isSpecial) {
    return (
      <a ref={glowAnchorRef} {...commonProps} href={href}>
        {content}
      </a>
    );
  }

  if (isExternal) {
    return (
      <a ref={glowAnchorRef} {...commonProps} href={href} target="_blank" rel="noreferrer">
        {content}
      </a>
    );
  }

  return (
    <Link ref={glowAnchorRef} {...commonProps} href={href}>
      {content}
    </Link>
  );
};

export default LearnBuyBtn2;
