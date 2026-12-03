'use client';

import { useRef, useLayoutEffect, useMemo, CSSProperties } from 'react';
import { gsap } from 'gsap';

interface StickerPeelProps {
  imageSrc: string;
  rotate?: number;
  peelBackHoverPct?: number;
  peelBackActivePct?: number;
  width?: number;
  shadowIntensity?: number;
  lightingIntensity?: number;
  peelDirection?: number;
  className?: string;
  play?: boolean;
  onDone: () => void;
}

interface CSSVars extends CSSProperties {
  '--sticker-rotate'?: string;
  '--sticker-p'?: string;
  '--sticker-peelback-hover'?: string;
  '--sticker-peelback-active'?: string;
  '--sticker-width'?: string;
  '--sticker-shadow-opacity'?: number;
  '--sticker-lighting-constant'?: number;
  '--peel-direction'?: string;
  '--sticker-start'?: string;
  '--sticker-end'?: string;
}

const StickerPeel: React.FC<StickerPeelProps> = ({
  imageSrc,
  rotate = 0,
  peelBackHoverPct = 30,
  peelBackActivePct = 40,
  width = 200,
  shadowIntensity = 0.6,
  lightingIntensity = 0.1,
  peelDirection = 201,
  className = '',
  play = false,
  onDone
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  // const pointLightRef = useRef<SVGFEPointLightElement>(null);
  // const pointLightFlippedRef = useRef<SVGFEPointLightElement>(null);

  const defaultPadding = 12;

  useLayoutEffect(() => {
    console.log('Playing peel animation', play);
    if (!play) return;

    const el = containerRef.current;
    if (!el) return;

    const main = el.querySelector('.sticker-main') as HTMLElement;
    const flaps = el.querySelectorAll('.sticker-flap');

    if (!main || !flaps.length) return;

    const tl = gsap.timeline({
      onComplete: () => {
        // 动画结束后标记 play 完成
        if (typeof onDone === 'function') onDone();
      }
    });

    tl.to(el, {
      scale: 0,
      duration: 0,
      ease: 'power3.out'
    })
      .to(el, {
        scale: 1,
        duration: 0.2,
        ease: 'power3.out'
      })
      // 👉 主贴下
      .to(
        el,
        {
          '--sticker-peelback-hover': '0%',
          duration: 0.3,
          ease: 'power3.out'
        },
        '-=0.1'
      )
      // 👉 强制闭合（防残留）
      .set(main, {
        clipPath: `polygon(
          var(--sticker-start) var(--sticker-start),
          var(--sticker-end) var(--sticker-start),
          var(--sticker-end) var(--sticker-end),
          var(--sticker-start) var(--sticker-end)
        )`
      })
      .set(flaps, {
        clipPath: `polygon(
          var(--sticker-start) var(--sticker-start),
          var(--sticker-end) var(--sticker-start),
          var(--sticker-end) var(--sticker-start),
          var(--sticker-start) var(--sticker-start)
        )`,
        top: `calc(-100% - var(--sticker-p) - var(--sticker-p))`
      });
    return () => {
      tl.kill();
    };
  }, [play, peelBackHoverPct, onDone]);

  const cssVars: CSSVars = useMemo(
    () => ({
      '--sticker-rotate': `${rotate}deg`,
      '--sticker-p': `${defaultPadding}px`,
      '--sticker-peelback-hover': play ? `${peelBackHoverPct}%` : '0%',
      '--sticker-peelback-active': `${peelBackActivePct}%`,
      '--sticker-width': `${width}px`,
      '--sticker-shadow-opacity': shadowIntensity,
      '--sticker-lighting-constant': lightingIntensity,
      '--peel-direction': `${peelDirection}deg`,
      '--sticker-start': `calc(-1 * ${defaultPadding}px)`,
      '--sticker-end': `calc(100% + ${defaultPadding}px)`
    }),
    [rotate, peelBackHoverPct, peelBackActivePct, width, shadowIntensity, lightingIntensity, peelDirection]
  );

  const stickerMainStyle: CSSProperties = {
    clipPath: `polygon(var(--sticker-start) var(--sticker-peelback-hover), var(--sticker-end) var(--sticker-peelback-hover), var(--sticker-end) var(--sticker-end), var(--sticker-start) var(--sticker-end))`,
    transition: 'clip-path 0.3s cubic-bezier(0.22, 1, 0.36, 1)', // 👈 丝滑关键
    filter: 'url(#dropShadow)'
  };

  const flapStyle: CSSProperties = {
    clipPath: `polygon(var(--sticker-start) var(--sticker-start), var(--sticker-end) var(--sticker-start), var(--sticker-end) var(--sticker-peelback-hover), var(--sticker-start) var(--sticker-peelback-hover))`,
    top: `calc(-100% + 2 * var(--sticker-peelback-hover) - 1px)`,
    transform: 'scaleY(-1)',
    transition: 'all 0.3s cubic-bezier(0.22, 1, 0.36, 1)' // 👈 丝滑关键
  };

  const imageStyle: CSSProperties = {
    transform: `rotate(${peelDirection}deg)`,
    width: `${width}px`
  };

  const shadowImageStyle: CSSProperties = {
    ...imageStyle,
    filter: 'url(#expandAndFill)'
  };

  return (
    <div className={`absolute transform-gpu ${className}`} style={cssVars}>
      <svg width="0" height="0">
        <defs>
          {/* <filter id="pointLight">
            <feGaussianBlur stdDeviation="1" />
            <feSpecularLighting specularExponent="100" specularConstant={lightingIntensity}>
              <fePointLight ref={pointLightRef} x="100" y="100" z="300" />
            </feSpecularLighting>
            <feComposite in2="SourceGraphic" />
          </filter> */}

          {/* <filter id="pointLightFlipped">
            <feGaussianBlur stdDeviation="10" />
            <feSpecularLighting specularExponent="100" specularConstant={lightingIntensity * 7}>
              <fePointLight ref={pointLightFlippedRef} x="100" y="100" z="300" />
            </feSpecularLighting>
            <feComposite in2="SourceGraphic" />
          </filter> */}

          {/* <filter id="dropShadow">
            <feDropShadow dx="2" dy="4" stdDeviation={3 * shadowIntensity} floodOpacity={shadowIntensity} />
          </filter> */}

          <filter id="expandAndFill">
            <feFlood floodColor="rgb(220,220,220)" />
            <feComposite operator="in" in2="SourceAlpha" />
          </filter>
        </defs>
      </svg>

      <div className="sticker-container relative" ref={containerRef} style={{ transform: `rotate(${peelDirection}deg)` }}>
        <div className="sticker-main" style={stickerMainStyle}>
          <div style={{ filter: 'url(#pointLight)' }}>
            <img src={imageSrc} alt="" style={imageStyle} draggable={false} />
          </div>
        </div>

        <div className="absolute top-4 left-2 w-full h-full opacity-0" style={{ filter: 'brightness(0) blur(8px)' }}>
          <div className="sticker-flap" style={flapStyle}>
            <img src={imageSrc} alt="" style={shadowImageStyle} draggable={false} />
          </div>
        </div>

        <div className="sticker-flap absolute w-full h-full left-0" style={flapStyle}>
          <div style={{ filter: 'url(#pointLightFlipped)' }}>
            <img src={imageSrc} alt="" style={shadowImageStyle} draggable={false} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default StickerPeel;
