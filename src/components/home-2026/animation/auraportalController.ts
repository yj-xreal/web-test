import type { AnimationScope } from './AnimationScope';
export default function initializeAuraPortal(scope: AnimationScope) {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const auraPortal = (() => {
    const host = document.querySelector<HTMLElement>('[data-aura-media]');
    const section = document.querySelector<HTMLElement>('[data-aura-intro]');
    const surface = document.querySelector<HTMLCanvasElement>('[data-aura-canvas]');
    const film = document.querySelector<HTMLVideoElement>('[data-aura-video]');
    const productCard = document.querySelector<HTMLElement>('[data-aura-product-card]');
    if (!host || !section || !surface || !film) return null;
    const context = surface.getContext('2d');
    const buffer = document.createElement('canvas');
    const bufferContext = buffer.getContext('2d');
    const mask = document.createElement('canvas');
    const maskContext = mask.getContext('2d');
    const warpedMark = document.createElement('canvas');
    const warpedMarkContext = warpedMark.getContext('2d');
    if (!context || !bufferContext || !maskContext || !warpedMarkContext) return null;

    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    const smoothstep = (value: number) => {
      const progress = clamp(value);
      return progress * progress * (3 - 2 * progress);
    };
    const auraPath = new Path2D(
      'M22.2305 0C22.7902 0.000173067 23.2996 0.310132 23.5596 0.799805L44.46 40.1396H41.04L40.9297 39.9297L22.2305 4.73047L3.41992 40.1396H0L20.9004 0.799805C21.1604 0.309986 21.6706 0 22.2305 0ZM121.02 0C127.86 0 133.43 5.56039 133.43 12.4004C133.429 19.2402 127.859 24.8096 121.02 24.8096H108.57L135.35 40.1396H129.271L102.14 24.6201C101.55 24.2801 101.26 23.5798 101.43 22.9199C101.61 22.26 102.21 21.8 102.89 21.7998H121.02C126.199 21.7998 130.41 17.5901 130.41 12.4102C130.41 7.23016 126.2 3.01953 121.02 3.01953H102.49V0H121.02ZM165.57 0C166.13 0.000168847 166.639 0.310129 166.899 0.799805L187.8 40.1396H184.38L184.27 39.9297L165.57 4.73047L146.76 40.1396H143.34L164.24 0.799805C164.5 0.309984 165.01 0 165.57 0ZM57.0498 24.3398C57.0498 31.3498 62.7498 37.0498 69.7598 37.0498C76.7698 37.0498 82.4697 31.3498 82.4697 24.3398V0.129883H85.4902V24.3398C85.4902 33.0098 78.4298 40.0703 69.7598 40.0703C61.0898 40.0703 54.0303 33.0098 54.0303 24.3398V0.129883H57.0498V24.3398Z'
    );
    const auraAspect = 188 / 41;
    const pointerTarget = { x: 0, y: 0 };
    const pointer = { x: 0, y: 0 };
    let scrollProgress = reduceMotion ? 1 : 0;
    let smoothProgress = scrollProgress;
    let frame = 0;
    let visible = false;
    let maskBleed = 0;
    let cardVisible = false;
    let filmShown = false;

    const drawAuraMark = (target: CanvasRenderingContext2D, x: number, y: number, width: number) => {
      const height = width / auraAspect;
      target.save();
      target.translate(x - width / 2, y - height / 2);
      target.scale(width / 188, height / 41);
      target.fillStyle = '#fff';
      target.fill(auraPath);
      target.restore();
    };
    // The canvas fills the sticky frame, which spans the large viewport, so it
    // keeps its size while a mobile toolbar collapses.
    const stage = host.parentElement ?? host;
    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      const width = Math.round(host.clientWidth * ratio);
      const height = Math.round(host.clientHeight * ratio);
      if (surface.width === width && surface.height === height) return;
      maskBleed = Math.ceil(192 * ratio);
      surface.width = buffer.width = mask.width = width;
      surface.height = buffer.height = mask.height = height;
      warpedMark.width = width + maskBleed * 2;
      warpedMark.height = height + maskBleed * 2;
      surface.style.width = `${host.clientWidth}px`;
      surface.style.height = `${host.clientHeight}px`;
    };
    const updatePointer = (event: PointerEvent) => {
      if (reduceMotion) return;
      pointerTarget.x = (event.clientX / innerWidth) * 2 - 1;
      pointerTarget.y = (event.clientY / innerHeight) * 2 - 1;
    };
    const updateScroll = () => {
      if (reduceMotion) return;
      const bounds = section.getBoundingClientRect();
      // Keep the portal scrubbed by scroll, but hold its initial frame until
      // AURA fully covers the viewport. From that boundary onward, scrolling
      // through the section drives the complete fly-through interaction.
      const fullyEnteredTop = Math.max(0, stage.clientHeight - bounds.height);
      const stickyTravel = Math.max(1, bounds.height - stage.clientHeight);
      scrollProgress = clamp((fullyEnteredTop - bounds.top) / stickyTravel);
    };
    const drawVideoCover = (target: CanvasRenderingContext2D, width: number, height: number, zoom: number) => {
      if (film.readyState < 2 || !film.videoWidth || !film.videoHeight) return false;
      const scale = Math.max(width / film.videoWidth, height / film.videoHeight) * zoom;
      const drawWidth = film.videoWidth * scale;
      const drawHeight = film.videoHeight * scale;
      const offsetX = (width - drawWidth) / 2 + pointer.x * -14 * (1 - smoothProgress * 0.65);
      const offsetY = (height - drawHeight) / 2 + pointer.y * -10 * (1 - smoothProgress * 0.65);
      target.drawImage(film, offsetX, offsetY, drawWidth, drawHeight);
      return true;
    };
    const render = () => {
      frame = scope.raf(render);
      if (!visible && !reduceMotion) return;
      resize();
      updateScroll();
      smoothProgress += (scrollProgress - smoothProgress) * 0.085;
      pointer.x += (pointerTarget.x - pointer.x) * 0.055;
      pointer.y += (pointerTarget.y - pointer.y) * 0.055;
      const width = surface.width;
      const height = surface.height;
      const ratio = width / Math.max(1, host.clientWidth);
      const progress = smoothstep(clamp((smoothProgress - 0.04) / 0.64));
      const cameraDive = smoothstep(clamp((progress - 0.45) / 0.55));
      // Trigger the card once the video layer has opened far enough. The
      // card's own CSS transition then runs independently of scroll progress.
      if (productCard) {
        const shouldShowCard = smoothProgress >= 0.44;
        if (shouldShowCard !== cardVisible) {
          cardVisible = shouldShowCard;
          productCard.classList.toggle('is-visible', cardVisible);
          productCard.style.pointerEvents = cardVisible ? 'auto' : 'none';
        }
      }
      const markWidth = width * (0.34 + progress * 3.5 + Math.pow(cameraDive, 3) * 170);
      const restingCenterX = width * 0.5;
      const restingCenterY = height * 0.5;
      const focusCenterX = width * 0.5 + markWidth * 0.0533;
      const focusCenterY = height * 0.5 + (markWidth / auraAspect) * 0.198;
      const focusLock = smoothstep(clamp(cameraDive / 0.22));
      const centerX = restingCenterX + (focusCenterX - restingCenterX) * focusLock;
      const centerY = restingCenterY + (focusCenterY - restingCenterY) * focusLock;
      // Once the portal has fully opened the canvas only shows the film, so
      // hand over to the <video> itself. iOS WebKit does not re-sample a
      // backdrop-filter when a canvas beneath it repaints, which froze the
      // product card's glass; a real video layer refreshes it like xbx's.
      const showFilm = smoothProgress >= 0.5 && film.readyState >= 2;
      if (showFilm !== filmShown) {
        filmShown = showFilm;
        host.classList.toggle('is-film', filmShown);
      }
      if (filmShown) {
        const drift = 1 - smoothProgress * 0.65;
        film.style.transform = `translate3d(${(pointer.x * -14 * drift) / ratio}px, ${(pointer.y * -10 * drift) / ratio}px, 0) scale(${1 + progress * 0.16})`;
        return;
      }
      context.clearRect(0, 0, width, height);
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      bufferContext.clearRect(0, 0, width, height);
      if (!drawVideoCover(bufferContext, width, height, 1 + progress * 0.16)) return;
      maskContext.clearRect(0, 0, width, height);
      warpedMarkContext.clearRect(0, 0, warpedMark.width, warpedMark.height);
      drawAuraMark(warpedMarkContext, centerX + maskBleed, centerY + maskBleed, markWidth);
      const blurIn = smoothstep(clamp((cameraDive - 0.05) / 0.3));
      maskContext.filter = blurIn < 0.001 ? 'none' : `blur(${96 * ratio * blurIn}px)`;
      maskContext.drawImage(warpedMark, -maskBleed, -maskBleed);
      maskContext.filter = 'none';
      bufferContext.globalCompositeOperation = 'destination-in';
      bufferContext.drawImage(mask, 0, 0);
      bufferContext.globalCompositeOperation = 'source-over';
      context.drawImage(buffer, 0, 0);
    };
    const observer = scope.observer(
      new IntersectionObserver(
        ([entry]) => {
          visible = entry.isIntersecting;
          if (visible) film.play().catch(() => {});
          else film.pause();
        },
        { rootMargin: '100% 0px' }
      )
    );
    observer.observe(host);
    scope.listenDirect(window, 'resize', resize);
    scope.listenDirect(window, 'pointermove', updatePointer, { passive: true });
    scope.listenDirect(window, 'scroll', updateScroll, { passive: true });
    resize();
    updateScroll();
    frame = scope.raf(render);
    return {
      destroy() {
        observer.disconnect();
        cancelAnimationFrame(frame);
        removeEventListener('resize', resize);
        removeEventListener('pointermove', updatePointer);
        removeEventListener('scroll', updateScroll);
        film.pause();
      }
    };
  })();

  scope.cleanup(() => auraPortal?.destroy());
}
