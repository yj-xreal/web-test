'use client';
import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { useTranslations } from 'next-intl';
import type { createFlowFieldRenderer, FlowTitleFont } from './flowFieldRenderer';
import { onNearViewport } from '../media/nearViewport';

type FlowFieldModule = typeof import('./flowFieldRenderer');
import styles from './index.module.scss';

const GLYPHS = 'ABCDEFGHJKLMNPRSTUVXYZ0123456789#$%&*+<>=/?';
const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** The title with its unsettled characters swapped for random glyphs. */
function scrambleTitle(intro: number, title: string) {
  if (intro >= 1) return title;
  // New glyphs about 16 times a second, not every frame.
  const tick = Math.floor(performance.now() / 60);
  let out = '';
  for (let i = 0; i < title.length; i++) {
    // Characters lock in left to right, with a little jitter, by 90% of the intro.
    const lock = 0.3 + 0.55 * (i / (title.length - 1)) + (hash(i) - 0.5) * 0.1;
    const char = title[i];
    out += char === ' ' || intro >= lock ? char : GLYPHS[Math.floor(hash(i * 13 + tick) * GLYPHS.length)];
  }
  return out;
}

/** Owns the canvas and its temporary move from the latency card to the section. */
export default function IndustryWarpField({ active = true }: { active?: boolean }) {
  const t = useTranslations('Home2026.industry');
  const setActiveRef = useRef<((value: boolean) => void) | null>(null);
  useEffect(() => {
    // 标题走 i18n；它同时是 DOM 平面标题与着色器里绘制的那一份。
    const warpTitle = t('warp_title');
    let active = false;
    let sectionRatio = 0;
    // Inactive, the card shows no trails; they thin out to none on leaving.
    const density = { count: 0, speed: 4 };
    let densityTween: gsap.core.Tween | undefined;
    const industry = document.getElementById('industry');
    const cardScreen = industry?.querySelector<HTMLElement>('#validation-card-3ms .screen-validation-card-screen');
    if (!industry || !cardScreen) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const host = document.createElement('div');
    host.className = 'industry-warp-field';
    host.setAttribute('aria-hidden', 'true');
    const scene = document.createElement('div');
    scene.className = 'threeui-background warp-field';
    const canvas = document.createElement('canvas');
    scene.append(canvas);
    host.append(scene);
    const flatTitle = document.createElement('div');
    flatTitle.className = 'industry-warp-flat-title';
    const flatTitleText = document.createElement('span');
    flatTitleText.textContent = warpTitle;
    flatTitle.append(flatTitleText);
    host.append(flatTitle);
    cardScreen.append(host);
    // The fullscreen jump lifts the canvas into a layer on <body>, above the
    // navbar and the sections around this one.
    const portalLayer = document.createElement('div');
    portalLayer.className = styles.warpPortal;
    portalLayer.setAttribute('aria-hidden', 'true');
    let titleTween: gsap.core.Tween | undefined;
    let revealTween: gsap.core.Tween | undefined;
    const hideFlatTitle = () => {
      titleTween?.kill();
      gsap.set(flatTitleText, { opacity: 0, scale: 0.7 });
    };
    const revealFlatTitle = () => {
      hideFlatTitle();
      titleTween = gsap.to(flatTitleText, {
        opacity: 1,
        scale: 1,
        duration: motion.matches ? 0 : 0.8,
        ease: 'power2.out'
      });
    };
    hideFlatTitle();

    let renderer: ReturnType<typeof createFlowFieldRenderer> | undefined;
    // The shader draws the title, so trails can pass in front of it; the DOM
    // title is only the reduced-motion fallback. Both use the same font.
    // intro 0-1: the title starts small, widely tracked and scrambled, then
    // grows, closes up and resolves into the DOM title's exact layout.
    const title = { alpha: 0, intro: 1 };
    let titleFont: FlowTitleFont | undefined;
    const syncTitleFont = () => {
      const style = getComputedStyle(flatTitleText);
      titleFont = {
        size: Number.parseFloat(style.fontSize),
        weight: style.fontWeight,
        family: style.fontFamily,
        letterSpacing: Number.parseFloat(style.letterSpacing) || 0
      };
      applyTitleFont();
    };
    const applyTitleFont = () => {
      if (!titleFont) return;
      const intro = title.intro;
      // Round so a settled title is not re-rasterised every frame. The
      // variable face goes down to 400, the lightest weight it carries.
      // Small enough at first that the trails barely bend around it.
      const size = Math.round(titleFont.size * (0.3 + 0.7 * intro) * 4) / 4;
      const tracking = titleFont.letterSpacing + Math.round(titleFont.size * 0.6 * (1 - intro) * 4) / 4;
      const finalWeight = Number.parseFloat(titleFont.weight) || 400;
      const weight = String(Math.round(400 + (finalWeight - 400) * intro));
      renderer?.setTitle(warpTitle, { ...titleFont, size, weight, letterSpacing: tracking }, scrambleTitle(intro, warpTitle));
      // The small title starts a little high and settles as it grows.
      renderer?.setTitleRise(1 - intro);
    };
    let timeline: gsap.core.Timeline | undefined;
    let updatePortalBounds: (() => void) | undefined;
    let entranceTimer: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    let visible = false;
    let entered = false;
    // While the portal runs, the canvas keeps one section-sized buffer and the
    // growing host only clips it, so nothing is reallocated per frame.
    let portalSized = false;
    let failed = false;
    let disposed = false;
    // The renderer pulls in three.js, so it loads only as the section nears.
    let flowField: FlowFieldModule | undefined;
    let flowFieldLoad: Promise<void> | undefined;
    const loadFlowField = () =>
      (flowFieldLoad ??= import('./flowFieldRenderer').then(
        module => {
          flowField = module;
        },
        () => {
          // Keep the original poster background when the module cannot load.
          failed = true;
          host.remove();
        }
      ));
    let pendingSize: [number, number, number] | undefined;
    let renderedWidth = 0;
    let renderedHeight = 0;
    let renderedRadius = -1;
    let lastRenderTime = 0;
    const expansion = { progress: 0 };
    const resize = () => {
      if (portalSized) return;
      syncTitleFont();
      const rect = host.getBoundingClientRect();
      const hostRadius = Number.parseFloat(getComputedStyle(host).borderTopLeftRadius);
      const cardRadius = Number.parseFloat(getComputedStyle(cardScreen).borderTopLeftRadius);
      let radius = 30;
      if (Number.isFinite(hostRadius)) radius = hostRadius;
      else if (Number.isFinite(cardRadius)) radius = cardRadius;
      if (rect.width && rect.height) pendingSize = [Math.round(rect.width), Math.round(rect.height), radius];
    };
    const draw = () => {
      if (!renderer) return;
      const now = performance.now();
      const dt = lastRenderTime ? Math.min((now - lastRenderTime) / 1000, 0.1) : 1 / 60;
      lastRenderTime = now;
      renderer.setStreakCount(density.count);
      renderer.setTitleAlpha(title.alpha);
      applyTitleFont();
      if (pendingSize && (renderedWidth !== pendingSize[0] || renderedHeight !== pendingSize[1] || renderedRadius !== pendingSize[2])) {
        renderedWidth = pendingSize[0];
        renderedHeight = pendingSize[1];
        renderedRadius = pendingSize[2];
        renderer.resize(renderedWidth, renderedHeight);
      }
      renderer.render(dt);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const tick = () => {
      frame = 0;
      // Render the active card, its portal transition, and the trails thinning
      // out after it is left; once they are gone the empty frame is held.
      const canRender = visible && (active || expansion.progress > 0 || density.count > 0) && !document.hidden;
      if (canRender) draw();
      if (canRender && !motion.matches) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (failed) return;
      if (!renderer) {
        if (!flowField) {
          void loadFlowField().then(() => {
            if (!disposed && visible) wake();
          });
          return;
        }
        try {
          renderer = flowField.createFlowFieldRenderer(canvas, () => ({ speed: density.speed }), { pixelRatio: 2 });
          resize();
          draw();
          host.classList.add('is-ready');
          cardScreen.classList.add('has-warp-field');
        } catch {
          // Keep the original poster background when WebGL cannot initialize.
          failed = true;
          host.remove();
          return;
        }
      }
      if (!frame) tick();
    };
    const returnToCard = (showTitle = false) => {
      expansion.progress = 0;
      portalSized = false;
      host.classList.remove('is-portal');
      cardScreen.append(host);
      portalLayer.remove();
      host.style.cssText = '';
      canvas.style.removeProperty('inset');
      canvas.style.removeProperty('left');
      canvas.style.removeProperty('top');
      canvas.style.removeProperty('width');
      canvas.style.removeProperty('height');
      canvas.style.removeProperty('transform');
      renderer?.setPortal(0);
      // The shader keeps the settled title at rest.
      revealTween?.kill();
      title.alpha = showTitle ? 1 : 0;
      title.intro = 1;
      resize();
      // Reparenting a WebGL canvas can invalidate its composited frame.
      // Paint immediately so the card never exposes an empty canvas.
      draw();
    };
    const entrance = () => {
      if (!active || entered || failed) return;
      timeline?.kill();
      entered = true;
      wake();
      if (failed) return;
      if (motion.matches) {
        revealFlatTitle();
        return;
      }
      const cardRadius = Number.parseFloat(getComputedStyle(cardScreen).borderRadius) || 0;
      // The portal fills the viewport, not the section: on phones the section
      // is shorter than the screen.
      const viewport = () => ({ width: document.documentElement.clientWidth, height: window.innerHeight });
      const startViewport = viewport();
      document.body.append(portalLayer);
      portalLayer.append(host);
      host.classList.add('is-portal');
      // Size the buffer once to the full viewport; the canvas stays centred on
      // the host, so the vanishing point follows the card as it grows.
      portalSized = true;
      const bufferWidth = Math.round(startViewport.width);
      const bufferHeight = Math.round(startViewport.height);
      Object.assign(canvas.style, {
        inset: 'auto',
        left: '50%',
        top: '50%',
        width: `${bufferWidth}px`,
        height: `${bufferHeight}px`,
        transform: 'translate(-50%, -50%)'
      });
      pendingSize = undefined;
      renderedWidth = bufferWidth;
      renderedHeight = bufferHeight;
      renderedRadius = 0;
      renderer?.resize(bufferWidth, bufferHeight, cardScreen.getBoundingClientRect().height);
      // The native Swiper rail can still be scrolling during either tween.
      // Re-measure its actual card bounds rather than caching the entry rect.
      // Reads come before writes so no frame forces a synchronous layout; the
      // rAF loop does the drawing.
      // The host box stays the viewport for the whole jump. Its centre is
      // transformed onto the interpolated rect's centre and clip-path keeps
      // only that rect, with the card's radius fading out. Both are paint-only,
      // so the card never appears in a layout shift.
      const round2 = (value: number) => Math.round(value * 100) / 100;
      const updateBounds = () => {
        const cardRect = cardScreen.getBoundingClientRect();
        const target = viewport();
        const p = expansion.progress;
        const left = cardRect.left * (1 - p);
        const top = cardRect.top * (1 - p);
        const width = cardRect.width + (target.width - cardRect.width) * p;
        const height = cardRect.height + (target.height - cardRect.height) * p;
        const radius = round2(cardRadius * (1 - p));
        // Clip is centred: the host is translated so its centre sits on the
        // interpolated rect's centre.
        const insetX = round2((target.width - width) / 2);
        const insetY = round2((target.height - height) / 2);
        const offsetX = round2(left + width / 2 - target.width / 2);
        const offsetY = round2(top + height / 2 - target.height / 2);
        host.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;
        host.style.clipPath = `inset(${insetY}px ${insetX}px ${insetY}px ${insetX}px round ${radius}px)`;
        renderer?.setPortal(p);
      };
      updatePortalBounds = updateBounds;
      // The word starts small and scrambled, then resolves.
      revealTween?.kill();
      title.intro = 0;
      // Reparenting and resizing both drop the canvas contents; paint in the
      // same task so the compositor never shows a blank or stale frame.
      updateBounds();
      draw();
      timeline = gsap.timeline({ onUpdate: updateBounds, onComplete: () => returnToCard(active && visible) });
      timeline.to(expansion, {
        progress: 1,
        duration: 0.9,
        ease: 'power2.inOut'
      });
      timeline.to({}, { duration: 0.9 });
      timeline.addLabel('shrink');
      timeline.to(expansion, { progress: 0, duration: 0.75, ease: 'power2.inOut' }, 'shrink');
      timeline.to(title, { alpha: 1, duration: 0.4, ease: 'none' }, 0);
      // The title closes up while the card shrinks back, landing together.
      timeline.to(title, { intro: 1, duration: 0.75, ease: 'power2.inOut' }, 'shrink');
    };
    const cancelEntrance = () => {
      clearTimeout(entranceTimer);
      entranceTimer = undefined;
    };
    const scheduleEntrance = () => {
      if (!active || entered || failed || entranceTimer !== undefined) return;
      entranceTimer = setTimeout(() => {
        entranceTimer = undefined;
        if (active && visible && sectionRatio >= 0.65 && !document.hidden) entrance();
      }, 300);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        sectionRatio = entry.intersectionRatio;
        visible = entry.isIntersecting;
        if (visible) wake();
        else stop();
        if (visible && entry.intersectionRatio >= 0.65) scheduleEntrance();
        else cancelEntrance();
        if (!visible && timeline?.isActive()) {
          timeline.kill();
          returnToCard(active);
        }
      },
      { threshold: [0, 0.08, 0.65] }
    );
    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (motion.matches && visible) draw();
    });
    const cardObserver = new IntersectionObserver(() => {
      if (visible && (active || expansion.progress > 0 || density.count > 0)) wake();
      else if (!active) stop();
    });
    const visibility = () => {
      if (visible && !document.hidden) {
        wake();
        if (sectionRatio >= 0.65) scheduleEntrance();
      } else {
        cancelEntrance();
        stop();
      }
    };
    const preference = () => {
      stop();
      if (motion.matches && timeline?.isActive()) {
        timeline.kill();
        returnToCard(active);
      }
      if (visible && (active || expansion.progress > 0)) wake();
      else stop();
    };
    const startDensityIntro = () => {
      density.count = 0;
      title.alpha = 0;
      title.intro = 0;
      // Fallback reveal in case the portal never runs; the entrance
      // timeline takes over when it does.
      revealTween?.kill();
      revealTween = gsap.to(title, { alpha: 1, intro: 1, duration: 2.55, delay: 0.3, ease: 'power2.inOut' });
    };
    const applyDensityTween = () => {
      let expandDuration = active ? 1.4 : 0.9;
      if (motion.matches) expandDuration = 0;
      densityTween = gsap.to(density, {
        count: active ? 1200 : 0,
        speed: active ? 20 : 4,
        duration: expandDuration,
        ease: active ? 'power2.inOut' : 'power2.out',
        // The loop stops once the count hits zero; make sure the frame it
        // leaves on screen is the empty one.
        onComplete: () => {
          if (!active && visible && !document.hidden) draw();
        }
      });
    };
    const retract = () => {
      hideFlatTitle();
      cancelEntrance();
      timeline?.kill();
      if (expansion.progress > 0 && !motion.matches && updatePortalBounds) {
        timeline = gsap.timeline({ onUpdate: updatePortalBounds, onComplete: () => returnToCard() });
        timeline.to(expansion, { progress: 0, duration: 0.55, ease: 'power2.inOut' });
      } else {
        returnToCard();
      }
      entered = false;
    };
    setActiveRef.current = value => {
      active = value;
      densityTween?.kill();
      // Lines grow in from nothing on activation, with the title waiting.
      if (active && !motion.matches) startDensityIntro();
      applyDensityTween();
      if (!active) retract();
      if (visible) wake();
      // Reduced motion drops the trails at once; paint the empty frame.
      if (!active && motion.matches && visible) draw();
      if (active && sectionRatio >= 0.65) scheduleEntrance();
    };
    // The vanishing point leans toward the pointer, measured against the
    // canvas host, which is the card at rest and the section mid-portal.
    // Touch is left out: a finger swiping the card rail would swing the
    // vanishing point side to side and snap it back on release.
    const pointerMove = (event: PointerEvent) => {
      if (motion.matches || !renderer || event.pointerType === 'touch') return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      renderer.setPointer(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
    };
    const pointerLeave = () => renderer?.setPointer(0, 0);
    industry.addEventListener('pointermove', pointerMove, { passive: true });
    industry.addEventListener('pointerleave', pointerLeave);
    observer.observe(industry);
    cardObserver.observe(cardScreen);
    const stopWaiting = onNearViewport(industry, () => void loadFlowField());
    resizeObserver.observe(host);
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', preference);
    return () => {
      disposed = true;
      stopWaiting();
      setActiveRef.current = null;
      cancelEntrance();
      densityTween?.kill();
      titleTween?.kill();
      revealTween?.kill();
      stop();
      timeline?.kill();
      observer.disconnect();
      cardObserver.disconnect();
      resizeObserver.disconnect();
      industry.removeEventListener('pointermove', pointerMove);
      industry.removeEventListener('pointerleave', pointerLeave);
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', preference);
      renderer?.dispose();
      cardScreen.classList.remove('has-warp-field');
      host.remove();
      portalLayer.remove();
    };
    // `t` 同上：按语言缓存，引用稳定，不会让 warp field 反复重建。
  }, [t]);
  useEffect(() => {
    setActiveRef.current?.(active);
  }, [active]);
  return null;
}
