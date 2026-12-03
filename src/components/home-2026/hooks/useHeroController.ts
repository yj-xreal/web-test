'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import type { CMSButton } from '@/types';
import { useHeroAssembly } from './useHeroAssembly';

/** 手机断点与 hero 的移动端布局、样式保持一致 */
const PHONE_MEDIA_QUERY = '(max-width: 700px)';

/** 一张 slide 的媒体形态：视频或图片 */
export type HeroSlideMediaKind = 'video' | 'image';

/** 一张 slide 的媒体；PC 是主媒体，手机可另配变体（缺省沿用主媒体） */
export type HeroSlideMedia = {
  kind: HeroSlideMediaKind;
  src: string;
  mobileKind?: HeroSlideMediaKind;
  mobileSrc?: string;
};

/** One hero slide; the section renders any number of them, in order. */
export type HeroSlide = {
  /** Stable identity for list rendering. */
  id: string;
  /** Full headline; a `<br>` marks where it breaks into gradient lines. */
  title: string;
  description: string;
  /** CTA 按钮，可以有多个；空数组表示该 slide 不放按钮 */
  buttons: ReadonlyArray<CMSButton>;
  media: HeroSlideMedia;
  /** Accessible label for the slide's dot; structural, never translated. */
  dotLabel: string;
};

/** 手机变体只能在客户端解析——SSR 期间没有 matchMedia，渲染期一律用主媒体 */
export function isPhoneViewport() {
  return typeof window !== 'undefined' && window.matchMedia(PHONE_MEDIA_QUERY).matches;
}

/** 解析当前视口该用哪份媒体：手机有变体就用变体，否则回落主媒体 */
export function resolveSlideMedia(media: HeroSlideMedia, phone = isPhoneViewport()): { kind: HeroSlideMediaKind; src: string } {
  if (phone && media.mobileSrc) return { kind: media.mobileKind ?? media.kind, src: media.mobileSrc };
  return { kind: media.kind, src: media.src };
}

export function useHeroController(slides?: HeroSlide[]) {
  // Slides 只来自 CMS：没有配置就没有 hero，不再回落到本地默认文案。
  const products: HeroSlide[] = slides ?? [];
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  // slides 变少时（换语言、CMS 改配置）active 可能越界，对外一律用夹紧后的索引
  const activeIndex = products.length ? Math.min(active, products.length - 1) : 0;
  const activeRef = useRef(active);
  const previousActiveRef = useRef(active);
  const screenTransitionRef = useRef(false);
  const screenWarmRef = useRef(false);
  useHeroAssembly(root, activeRef);

  /** 只有当前槽位的那一类媒体带 is-active：视频槽不该让静态图一起显示 */
  const markActiveScreenSlot = (slot: 0 | 1, kind: HeroSlideMediaKind) => {
    const section = root.current;
    if (!section) return;
    for (const candidate of [0, 1] as const) {
      const isActiveSlot = candidate === slot;
      section.querySelector(`[data-assembly-screen-video="${candidate}"]`)?.classList.toggle('is-active', isActiveSlot && kind === 'video');
      section.querySelector(`[data-assembly-screen-image="${candidate}"]`)?.classList.toggle('is-active', isActiveSlot && kind === 'image');
    }
  };

  /** 降级路径（减弱动效 / WebGL 不可用）：直接把媒体换到槽位元素上，没有交叉淡入 */
  const showSlotMediaImmediately = (slot: 0 | 1, media: { kind: HeroSlideMediaKind; src: string }) => {
    const section = root.current;
    if (!section) return;
    const isImage = media.kind === 'image';
    const video = section.querySelector<HTMLVideoElement>(`[data-assembly-screen-video="${slot}"]`);
    const image = section.querySelector<HTMLImageElement>(`[data-assembly-screen-image="${slot}"]`);
    if (video && !isImage && video.getAttribute('src') !== media.src) {
      video.src = media.src;
      video.load();
    }
    if (image && isImage && image.getAttribute('src') !== media.src) {
      image.src = media.src;
    }
    markActiveScreenSlot(slot, media.kind);
  };

  /** 3D 屏的槽位媒体统一走渲染器；渲染器缺席时退回直接改 DOM */
  const applySlotMedia = (slot: 0 | 1, media: { kind: HeroSlideMediaKind; src: string }) => {
    const api = typeof window === 'undefined' ? undefined : window.assemblyThreeScreen;
    if (api?.setSlotMedia) return api.setSlotMedia(slot, media.kind, media.src);
    showSlotMediaImmediately(slot, media);
    return Promise.resolve(true);
  };

  const changeActive = (next: number) => {
    if (!products.length || screenTransitionRef.current) return;
    const current = activeRef.current;
    const normalized = (next + products.length) % products.length;
    if (normalized === current) return;

    const section = root.current;
    const screen = section?.querySelector<HTMLElement>('[data-assembly-screen]');
    const screenMotion = typeof window !== 'undefined' ? window.assemblyThreeScreen : undefined;
    const activeSlot = Number(screen?.dataset.assemblyScreenActiveSlot ?? '0') as 0 | 1;
    const incomingSlot: 0 | 1 = activeSlot === 0 ? 1 : 0;
    const incomingMedia = resolveSlideMedia(products[normalized].media);
    const isThreeScreenActive = typeof window !== 'undefined' && window.assemblyThreeScreenState?.active === true;
    const motion = typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!screen || !screenMotion?.setTransitionProgress || !screenMotion.setActiveSlot || !isThreeScreenActive || !motion) {
      showSlotMediaImmediately(activeSlot, incomingMedia);
      activeRef.current = normalized;
      setActive(normalized);
      return;
    }

    const delta = normalized - current;
    const direction = Math.abs(delta) <= products.length / 2 ? Math.sign(delta) : -Math.sign(delta);
    const transitionDuration = 700;
    const transition = { value: 0 };
    const updateTransition = () => screenMotion.setTransitionProgress(transition.value, incomingSlot, direction as -1 | 1);
    screenTransitionRef.current = true;
    let transitionStarted = false;
    let readyGuard = 0;
    const startTransition = () => {
      if (transitionStarted) return;
      transitionStarted = true;
      window.clearTimeout(readyGuard);
      gsap.to(transition, {
        value: 1,
        duration: transitionDuration / 1000,
        ease: 'power2.inOut',
        onUpdate: updateTransition,
        onComplete: () => {
          activeRef.current = normalized;
          setActive(normalized);
          screenMotion.setActiveSlot(incomingSlot);
          screen.dataset.assemblyScreenActiveSlot = String(incomingSlot);
          markActiveScreenSlot(incomingSlot, incomingMedia.kind);
          screenTransitionRef.current = false;
        }
      });
    };
    /* 媒体就绪后再开始位移；最多等 500ms，避免慢资源把切屏卡住 */
    readyGuard = window.setTimeout(startTransition, 500);
    applySlotMedia(incomingSlot, incomingMedia).then(startTransition, startTransition);
  };

  /*
   * 首屏是静帧时，3D 屏不会自己拿到贴图：视频靠加载事件，图片没有。等渲染器挂上
   * window 后把这张图交给两个槽位（两个槽位初始都停在第一张 slide 的媒体上），
   * 3D 屏就绪的信号也由图片加载完成补发。
   */
  const initialMediaRef = useRef(products[0]?.media);
  useEffect(() => {
    const initial = initialMediaRef.current;
    if (!initial) return;
    const resolved = resolveSlideMedia(initial);
    if (resolved.kind !== 'image') return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let attempts = 0;
    const apply = () => {
      const api = window.assemblyThreeScreen;
      if (!api?.setSlotMedia) {
        const screen = document.querySelector<HTMLElement>('[data-assembly-screen]');
        if (++attempts > 600 || screen?.dataset.screenRenderer === 'video-fallback') return;
        frame = requestAnimationFrame(apply);
        return;
      }
      api.setSlotMedia(0, resolved.kind, resolved.src);
      api.setSlotMedia(1, resolved.kind, resolved.src);
    };
    frame = requestAnimationFrame(apply);
    return () => cancelAnimationFrame(frame);
  }, []);

  // The effect below registers pointer handlers once per active slide; reading the
  // latest changeActive through a ref avoids re-running it on every render.
  const changeActiveRef = useRef(changeActive);
  useEffect(() => {
    changeActiveRef.current = changeActive;
  });

  useEffect(() => {
    const productChanged = previousActiveRef.current !== activeIndex;
    previousActiveRef.current = activeIndex;
    activeRef.current = activeIndex;
    const section = root.current;
    if (!section) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    // 静态图 slide 没有 video，所以按 slide 图层逐个取视频，不能让索引错位
    const slideVideos = [...section.querySelectorAll<HTMLElement>('.immersive-slide')].map(layer => layer.querySelector('video'));
    const screen = section.querySelector<HTMLVideoElement>('[data-assembly-screen-video].is-active');
    const play = (video: HTMLVideoElement | null | undefined) => {
      if (!video || motion.matches || document.hidden) return;
      video.muted = video.defaultMuted = video.playsInline = true;
      video.play().catch(() => {});
    };
    const prime = () => {
      play(slideVideos[activeIndex]);
      if (screenWarmRef.current) play(screen);
    };
    // The assembly screen opens on the same clip as the hero slide. A second
    // <video> only reads the clip back from the HTTP cache once the first
    // element's entry is fully written — an in-flight partial entry cannot be
    // shared, so warming on canplaythrough (a few seconds buffered) or on a
    // timer re-downloaded the file. Warm once the slide holds the entire clip,
    // or as soon as the visitor scrolls toward the assembly.
    const warmScreen = () => {
      if (screenWarmRef.current) return;
      screenWarmRef.current = true;
      if (screen) {
        screen.preload = 'auto';
        if (screen.paused && screen.readyState === HTMLMediaElement.HAVE_NOTHING) screen.load();
      }
      prime();
    };
    slideVideos.forEach((video, index) => {
      if (index !== activeIndex) video?.pause();
    });
    const abort = new AbortController();
    const options = { passive: true, signal: abort.signal };
    [slideVideos[activeIndex], screen].forEach(video => {
      if (!video) return;
      ['loadedmetadata', 'loadeddata', 'canplay'].forEach(event => video.addEventListener(event, prime, options));
    });
    document.addEventListener('visibilitychange', prime, options);
    if (!screenWarmRef.current) {
      const slideVideo = slideVideos[activeIndex];
      if (slideVideo) {
        // `progress` fires while the clip streams in; the last span reaching
        // the duration means the cache entry is complete and the screen video
        // can read it back without a second network fetch.
        const isSlideFullyBuffered = () => {
          const { buffered, duration } = slideVideo;
          return Number.isFinite(duration) && duration > 0 && buffered.length > 0 && buffered.end(buffered.length - 1) >= duration - 0.1;
        };
        const warmWhenBuffered = () => {
          if (isSlideFullyBuffered()) warmScreen();
        };
        slideVideo.addEventListener('loadedmetadata', warmWhenBuffered, options);
        slideVideo.addEventListener('progress', warmWhenBuffered, options);
        warmWhenBuffered();
      }
      window.addEventListener('scroll', warmScreen, { ...options, once: true });
    }
    ['touchstart', 'pointerdown'].forEach(event => document.addEventListener(event, prime, { ...options, once: true }));

    // Let touch users move between the featured products without reaching for
    // the small pagination controls. Vertical gestures remain page scrolls;
    // only a deliberate horizontal swipe changes the active product.
    let swipeStartX = 0;
    let swipeStartY = 0;
    let swipePointerId: number | null = null;
    const isInteractiveTarget = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest("a, button, input, select, textarea, [role='button']"));
    const onPointerDown = (event: PointerEvent) => {
      if (!event.isPrimary || (event.pointerType === 'mouse' && event.buttons !== 1)) return;
      if (isInteractiveTarget(event.target)) return;
      swipeStartX = event.clientX;
      swipeStartY = event.clientY;
      swipePointerId = event.pointerId;
      try {
        section.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic pointers used by assistive tools may not be capturable.
      }
    };
    const onPointerUp = (event: PointerEvent) => {
      if (swipePointerId !== event.pointerId) return;
      swipePointerId = null;
      if (section.hasPointerCapture(event.pointerId)) {
        section.releasePointerCapture(event.pointerId);
      }
      const deltaX = event.clientX - swipeStartX;
      const deltaY = event.clientY - swipeStartY;
      if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.15) return;
      changeActiveRef.current(activeRef.current + (deltaX < 0 ? 1 : -1));
    };
    const onPointerCancel = () => {
      swipePointerId = null;
    };
    section.addEventListener('pointerdown', onPointerDown, options);
    section.addEventListener('pointerup', onPointerUp, options);
    section.addEventListener('pointercancel', onPointerCancel, options);
    prime();
    const context = gsap.context(() => {
      const title = section.querySelector('h1');
      if (!title) return;
      const lines = title.querySelectorAll('[data-gradient-line]');
      gsap.set(lines, {
        '--color-final': getComputedStyle(title).color
      });
      if (motion.matches) {
        gsap.set(lines, { '--bg-progress': 100 });
      } else if (productChanged && getComputedStyle(title).visibility !== 'hidden' && !gsap.isTweening(lines)) {
        gsap.fromTo(
          lines,
          { '--bg-progress': 30 },
          {
            '--bg-progress': 100,
            stagger: 0.1,
            duration: 1.2,
            ease: 'power1.inOut'
          }
        );
      }
    }, section);
    return () => {
      abort.abort();
      context.revert();
      slideVideos.forEach(video => video?.pause());
      screen?.pause();
    };
  }, [activeIndex]);
  return { root, active: activeIndex, product: products[activeIndex], products, setActive: changeActive };
}
