'use client';

import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import styles from './index.module.scss';

type Position = 'top' | 'bottom' | 'left' | 'right';
type Curve = 'linear' | 'bezier' | 'ease-in' | 'ease-out' | 'ease-in-out';
type Target = 'parent' | 'page';

export type GradualBlurPreset =
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'subtle'
  | 'intense'
  | 'smooth'
  | 'sharp'
  | 'header'
  | 'footer'
  | 'sidebar'
  | 'page-header'
  | 'page-footer';

export type GradualBlurProps = {
  position?: Position;
  strength?: number;
  height?: string;
  width?: string;
  divCount?: number;
  exponential?: boolean;
  curve?: Curve;
  opacity?: number;
  animated?: boolean | 'scroll';
  duration?: string;
  easing?: string;
  hoverIntensity?: number;
  target?: Target;
  preset?: GradualBlurPreset;
  responsive?: boolean;
  zIndex?: number;
  onAnimationComplete?: () => void;
  className?: string;
  style?: CSSProperties;
  mobileHeight?: string;
  tabletHeight?: string;
  desktopHeight?: string;
  mobileWidth?: string;
  tabletWidth?: string;
  desktopWidth?: string;
};

type GradualBlurConfig = {
  position: Position;
  strength: number;
  height: string;
  width?: string;
  divCount: number;
  exponential: boolean;
  zIndex: number;
  animated: boolean | 'scroll';
  duration: string;
  easing: string;
  opacity: number;
  curve: Curve;
  responsive: boolean;
  target: Target;
  className: string;
  style: CSSProperties;
  preset?: GradualBlurPreset;
  hoverIntensity?: number;
  onAnimationComplete?: () => void;
  mobileHeight?: string;
  tabletHeight?: string;
  desktopHeight?: string;
  mobileWidth?: string;
  tabletWidth?: string;
  desktopWidth?: string;
};

type BlurLayer = {
  /** Blur radius in rem, on the same scale as the upstream blur() values. */
  blur: number;
  /** Gradient mask that feathers this layer across its slice of the overlay. */
  mask: string;
};

const DEFAULT_CONFIG: GradualBlurConfig = {
  position: 'bottom',
  strength: 2,
  height: '6rem',
  divCount: 5,
  exponential: false,
  zIndex: 1000,
  animated: false,
  duration: '0.3s',
  easing: 'ease-out',
  opacity: 1,
  curve: 'linear',
  responsive: false,
  target: 'parent',
  className: '',
  style: {}
};

const PRESETS: Record<GradualBlurPreset, Partial<GradualBlurConfig>> = {
  top: { position: 'top', height: '6rem' },
  bottom: { position: 'bottom', height: '6rem' },
  left: { position: 'left', height: '6rem' },
  right: { position: 'right', height: '6rem' },
  subtle: { height: '4rem', strength: 1, opacity: 0.8, divCount: 3 },
  intense: {
    height: '10rem',
    strength: 4,
    divCount: 8,
    exponential: true
  },
  smooth: { height: '8rem', curve: 'bezier', divCount: 10 },
  sharp: { height: '5rem', curve: 'linear', divCount: 4 },
  header: { position: 'top', height: '8rem', curve: 'ease-out' },
  footer: { position: 'bottom', height: '8rem', curve: 'ease-out' },
  sidebar: { position: 'left', height: '6rem', strength: 2.5 },
  'page-header': {
    position: 'top',
    height: '10rem',
    target: 'page',
    strength: 3
  },
  'page-footer': {
    position: 'bottom',
    height: '10rem',
    target: 'page',
    strength: 3
  }
};

const CURVE_FUNCTIONS: Record<Curve, (progress: number) => number> = {
  linear: progress => progress,
  bezier: progress => progress * progress * (3 - 2 * progress),
  'ease-in': progress => progress * progress,
  'ease-out': progress => 1 - (1 - progress) ** 2,
  'ease-in-out': progress => (progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2)
};

const GRADIENT_DIRECTIONS: Record<Position, string> = {
  top: 'to top',
  bottom: 'to bottom',
  left: 'to left',
  right: 'to right'
};

const debounce = <Args extends unknown[]>(fn: (...args: Args) => void, wait: number) => {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
};

function useResponsiveDimension(responsive: boolean, config: GradualBlurConfig, key: 'height' | 'width') {
  const [value, setValue] = useState<string | undefined>(config[key]);

  useEffect(() => {
    if (!responsive) return;
    const suffix = key[0].toUpperCase() + key.slice(1);
    const mobileKey = `mobile${suffix}` as 'mobileHeight' | 'mobileWidth';
    const tabletKey = `tablet${suffix}` as 'tabletHeight' | 'tabletWidth';
    const desktopKey = `desktop${suffix}` as 'desktopHeight' | 'desktopWidth';

    const calculate = () => {
      const viewportWidth = window.innerWidth;
      let nextValue = config[key];

      if (viewportWidth <= 480 && config[mobileKey]) {
        nextValue = config[mobileKey];
      } else if (viewportWidth <= 768 && config[tabletKey]) {
        nextValue = config[tabletKey];
      } else if (viewportWidth <= 1024 && config[desktopKey]) {
        nextValue = config[desktopKey];
      }

      setValue(nextValue);
    };

    const debounced = debounce(calculate, 100);
    calculate();
    window.addEventListener('resize', debounced);

    return () => window.removeEventListener('resize', debounced);
  }, [config, key, responsive]);

  return responsive ? value : config[key];
}

function useIntersectionObserver(ref: RefObject<HTMLDivElement | null>, shouldObserve = false) {
  const [isVisible, setIsVisible] = useState(!shouldObserve);

  useEffect(() => {
    if (!shouldObserve || !ref.current) return;

    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting), { threshold: 0.1 });

    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, shouldObserve]);

  return isVisible;
}

/**
 * Progressive blur built from feathered backdrop-filter layers.
 *
 * Every layer spans the whole overlay with its own blur radius and a gradient
 * mask that fades it in and out across its slice, so neighbouring layers
 * overlap and the stack reads as one continuous ramp: `strength` rem at the
 * attached edge, nothing at the far edge. Same curve maths as the upstream
 * React Bits component, mask included.
 *
 * Those masks only reach the compositor when nothing above the overlay paints
 * through `clip-path`; an ancestor that does makes Chrome drop them, which
 * flattens the ramp into one uniform blur with a hard edge. Keep the overlay
 * outside any `clip-path` surface.
 */
function buildLayers(config: GradualBlurConfig, strength: number): BlurLayer[] {
  const count = Math.max(1, Math.round(config.divCount));
  const increment = 100 / count;
  const curve = CURVE_FUNCTIONS[config.curve] ?? CURVE_FUNCTIONS.linear;
  const direction = GRADIENT_DIRECTIONS[config.position];
  const round = (value: number) => Math.round(value * 10) / 10;

  return Array.from({ length: count }, (_, index) => {
    const step = index + 1;
    const progress = curve(step / count);
    const blur = config.exponential ? 2 ** (progress * 4) * 0.0625 * strength : 0.0625 * (progress * count + 1) * strength;

    const start = round(increment * step - increment);
    const solidStart = round(increment * step);
    const solidEnd = round(increment * step + increment);
    const end = round(increment * step + increment * 2);

    let gradient = `transparent ${start}%, black ${solidStart}%`;
    if (solidEnd <= 100) gradient += `, black ${solidEnd}%`;
    if (end <= 100) gradient += `, transparent ${end}%`;

    return { blur, mask: `linear-gradient(${direction}, ${gradient})` };
  });
}

function GradualBlur(props: GradualBlurProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  const config = useMemo<GradualBlurConfig>(() => {
    const presetConfig = props.preset ? PRESETS[props.preset] : {};
    return { ...DEFAULT_CONFIG, ...presetConfig, ...props };
  }, [props]);

  const responsiveHeight = useResponsiveDimension(config.responsive, config, 'height');
  const responsiveWidth = useResponsiveDimension(config.responsive, config, 'width');
  const isVisible = useIntersectionObserver(containerRef, config.animated === 'scroll');

  const layers = useMemo(() => {
    const strength = isHovered && config.hoverIntensity ? config.strength * config.hoverIntensity : config.strength;
    const { opacity, animated, duration, easing } = config;

    return buildLayers(config, strength).map(layer => (
      <div
        key={layer.mask}
        className={styles['gradual-blur-layer']}
        style={{
          backdropFilter: `blur(${layer.blur.toFixed(3)}rem)`,
          WebkitBackdropFilter: `blur(${layer.blur.toFixed(3)}rem)`,
          maskImage: layer.mask,
          WebkitMaskImage: layer.mask,
          opacity,
          transition: animated && animated !== 'scroll' ? `backdrop-filter ${duration} ${easing}` : undefined
        }}
      />
    ));
  }, [config, isHovered]);

  const containerStyle = useMemo<CSSProperties>(() => {
    const isVertical = config.position === 'top' || config.position === 'bottom';
    const isHorizontal = !isVertical;
    const isPageTarget = config.target === 'page';

    const baseStyle: CSSProperties = {
      position: isPageTarget ? 'fixed' : 'absolute',
      pointerEvents: config.hoverIntensity ? 'auto' : 'none',
      opacity: isVisible ? 1 : 0,
      transition: config.animated ? `opacity ${config.duration} ${config.easing}` : undefined,
      zIndex: isPageTarget ? config.zIndex + 100 : config.zIndex,
      ...config.style
    };

    if (isVertical) {
      baseStyle.height = responsiveHeight;
      baseStyle.width = responsiveWidth || '100%';
      baseStyle.left = 0;
      baseStyle.right = 0;
      baseStyle[config.position] = 0;
    } else if (isHorizontal) {
      baseStyle.width = responsiveWidth || responsiveHeight;
      baseStyle.height = '100%';
      baseStyle.top = 0;
      baseStyle.bottom = 0;
      baseStyle[config.position] = 0;
    }

    return baseStyle;
  }, [config, isVisible, responsiveHeight, responsiveWidth]);

  const { animated, duration, onAnimationComplete } = config;

  useEffect(() => {
    if (isVisible && animated === 'scroll' && onAnimationComplete) {
      const timeout = setTimeout(onAnimationComplete, Number.parseFloat(duration) * 1000);
      return () => clearTimeout(timeout);
    }
  }, [animated, duration, isVisible, onAnimationComplete]);

  return (
    <div
      ref={containerRef}
      className={`${styles['gradual-blur']} ${
        config.target === 'page' ? styles['gradual-blur-page'] : styles['gradual-blur-parent']
      } ${config.className}`.trim()}
      style={containerStyle}
      onMouseEnter={config.hoverIntensity ? () => setIsHovered(true) : undefined}
      onMouseLeave={config.hoverIntensity ? () => setIsHovered(false) : undefined}
      aria-hidden="true"
    >
      <div className={styles['gradual-blur-inner']}>{layers}</div>
    </div>
  );
}

const GradualBlurMemo = memo(GradualBlur);
GradualBlurMemo.displayName = 'GradualBlur';

export default GradualBlurMemo;
