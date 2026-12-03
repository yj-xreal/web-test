'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ChipScene } from '../animation/chipScene';
import styles from './IndustryChipVideo.module.scss';
import { useNearViewport } from '../hooks/useNearViewport';

// waiting: scene loading or section not in view. playing: fullscreen intro running; the
// chip lands right on top of the card. revealing: the frame snaps to the card (the chip
// does not move) and the white backdrop fades so the page comes up round it. done: the
// canvas lives in the card.
type Phase = 'waiting' | 'playing' | 'revealing' | 'done';

const REVEAL_MS = 550;
// How long the page must go without scrolling before the intro puts it back (ms).
const SCROLL_QUIET_MS = 120;
// The section's background (IndustryFirstSection.module.scss); the scene and
// its fullscreen backdrop paint it so the chip has no card of its own.
const PAGE_BACKGROUND = 0xf5f5f7;

type SceneModule = typeof import('../animation/chipScene');

// Fullscreen: the canvas is pinned to the viewport in pixels, so it keeps that size
// while the frame around it closes onto the card.
function fitViewport(scene: ChipScene) {
  scene.canvas.style.width = `${innerWidth}px`;
  scene.canvas.style.height = `${innerHeight}px`;
  scene.resize(innerWidth, innerHeight, devicePixelRatio);
}

// Keep the canvas on whole device pixels. A canvas placed or sized off the pixel grid is
// resampled by the browser on the way to the screen and comes out softer than the same
// frame drawn fullscreen, which reads as the chip turning into a picture at the hand-over.
const snap = (value: number) => Math.round(value * devicePixelRatio) / devicePixelRatio;

// A size whose drawing buffer is a whole number of pixels at the scene's pixel ratio, so
// the buffer maps onto the screen without stretching.
function snapSize(scene: ChipScene, width: number, height: number) {
  const ratio = scene.stats().dpr;
  return { width: Math.max(1, Math.round(width * ratio)) / ratio, height: Math.max(1, Math.round(height * ratio)) / ratio };
}

// Size the canvas and draw the last frame at the card's own framing.
function drawHeld(scene: ChipScene, width: number, height: number, time: number) {
  scene.canvas.style.width = `${width}px`;
  scene.canvas.style.height = `${height}px`;
  scene.setLanding(null);
  scene.resize(width, height, devicePixelRatio);
  scene.render(time);
}

// Phones show the landed chip larger than the card's framing (set in the stylesheet).
function chipZoom(element: HTMLElement) {
  const zoom = Number.parseFloat(getComputedStyle(element).getPropertyValue('--chip-zoom'));
  return Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}

// The scroll position that puts the section's top at the top of the viewport (clamped at
// the end of the page). The alignment below scrolls there.
function alignedScrollY(section: HTMLElement) {
  return Math.max(0, Math.min(window.scrollY + section.getBoundingClientRect().top, document.documentElement.scrollHeight - window.innerHeight));
}

type CardBox = { x: number; y: number; width: number; height: number };

// How quickly the landing follows the card when it moves (seconds). Fast enough to settle
// well within the reveal, slow enough that a late layout shift is eased, not jumped.
const FOLLOW_SECONDS = 0.1;

export default function IndustryChipVideo({
  active,
  onPlay,
  onReveal,
  onComplete
}: {
  active: boolean;
  onPlay?: () => void;
  onReveal: () => void;
  onComplete?: () => void;
}) {
  const stillRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ChipScene | null>(null);
  const durationRef = useRef(0);
  const pressDurationRef = useRef(0);
  // Starts a press of the landed chip; set once the canvas is in the card.
  const pressRef = useRef<(() => void) | null>(null);
  const [mounted, setMounted] = useState(false);
  // Three screens of lead time: the intro holds the page as the section arrives,
  // so the scene has to be built by then.
  const near = useNearViewport(stillRef, { closest: 'section', ahead: '300%' });
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState<Phase>('waiting');
  const [covered, setCovered] = useState(false);
  // The page lock (and the portal that takes the touches) outlasts the intro until the
  // gesture under way when it ended is over.
  const [held, setHeld] = useState(false);
  // The fullscreen layer comes up without its fade (the intro stopped the page itself).
  const [instantCover, setInstantCover] = useState(false);
  const alignedRef = useRef(false);
  // The card's box on screen as the landing currently sees it (eased towards the real one).
  const boxRef = useRef<CardBox | null>(null);

  // Where the card will be with the section at the top of the viewport. The page can still
  // be on its way there (the alignment scroll, or a fling iOS will not stop), so the chip
  // lands on the card's final place, not on wherever the page happens to be.
  const measureCard = (): CardBox | null => {
    const card = stillRef.current;
    if (!card) return null;
    const rect = card.getBoundingClientRect();
    const section = document.getElementById('industry');
    const ahead = section ? alignedScrollY(section) - window.scrollY : 0;
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 - ahead, width: rect.width, height: rect.height };
  };

  // Fingers down, the last wheel event and the last scroll, as the lock sees them.
  const fingersRef = useRef(0);
  const lastWheelRef = useRef(0);
  const lastScrollRef = useRef(0);

  // Put the section back at the top of the viewport while it is covered, once the page is
  // at rest. On iOS a fling cannot be stopped from script: scrollTo during it is undone on
  // the next frame, and the root's overflow: hidden did not stop it either. Worse, a
  // scrollTo while the root's overflow is hidden only moves the page's own idea of the
  // position; Safari's scroller keeps the old one and takes the page back to it as soon
  // as it can, which is how the page ended up past the section after the intro. So the
  // page is never locked with overflow, and it is moved only when nothing else moves it.
  // The white layer hides it in the meantime.
  // Whether the page is still on this section rather than carried off it. A fling overshoot
  // is a screen or so; two screens on is where the page has gone somewhere else (an anchor
  // link, End), which is the same limit the section's own stop and the cards' gate use to
  // tell a fling from a jump.
  const onSection = () => {
    const section = document.getElementById('industry');
    if (!section) return true;
    return Math.abs(section.getBoundingClientRect().top) <= window.innerHeight * 2;
  };
  const holdAligned = () => {
    if (!alignedRef.current) return;
    if (fingersRef.current > 0 || performance.now() - lastScrollRef.current < SCROLL_QUIET_MS) return;
    // Carried off the section, the page is left where it is. Pulling it back from there is
    // what fought the user's own scrolling once the intro was over, and shook the page.
    if (!onSection()) return;
    const section = document.getElementById('industry');
    if (!section) return;
    const y = alignedScrollY(section);
    if (Math.abs(y - window.scrollY) >= 0.5) window.scrollTo({ top: y, behavior: 'instant' });
  };

  // Releases the page lock below; set while it is on.
  const unlockRef = useRef<(() => void) | null>(null);
  const lockPage = () => {
    if (unlockRef.current) return;
    // Caught on the way down, before the card rail, the cards' scroll gate or anything
    // else on the page can act on them. Touches that start now also land on the portal
    // (its stylesheet), never on the page under it.
    const block = (event: Event) => {
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      if (event.type === 'wheel') lastWheelRef.current = performance.now();
    };
    const countFingers = (event: TouchEvent) => (fingersRef.current = event.touches.length);
    const blockKeys = (event: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) block(event);
    };
    const capture = { capture: true, passive: false };
    window.addEventListener('touchmove', block, capture);
    window.addEventListener('wheel', block, capture);
    window.addEventListener('keydown', blockKeys, { capture: true });
    window.addEventListener('touchstart', countFingers, { capture: true, passive: true });
    window.addEventListener('touchend', countFingers, { capture: true, passive: true });
    window.addEventListener('touchcancel', countFingers, { capture: true, passive: true });
    // The page still moving (a fling, a ScrollTrigger refresh, the optics pin release)
    // defers holdAligned until it is at rest.
    const noteScroll = () => (lastScrollRef.current = performance.now());
    noteScroll();
    window.addEventListener('scroll', noteScroll, { passive: true });
    unlockRef.current = () => {
      unlockRef.current = null;
      window.removeEventListener('touchmove', block, capture);
      window.removeEventListener('wheel', block, capture);
      window.removeEventListener('keydown', blockKeys, { capture: true });
      window.removeEventListener('touchstart', countFingers, { capture: true });
      window.removeEventListener('touchend', countFingers, { capture: true });
      window.removeEventListener('touchcancel', countFingers, { capture: true });
      window.removeEventListener('scroll', noteScroll);
    };
  };

  // Ease the landing box towards the card. Returns the box to draw against.
  const followCard = (dt: number): CardBox | null => {
    const next = measureCard();
    const box = boxRef.current;
    if (!next) return box;
    if (!box) {
      boxRef.current = next;
      return next;
    }
    const k = 1 - Math.exp(-dt / FOLLOW_SECONDS);
    box.x += (next.x - box.x) * k;
    box.y += (next.y - box.y) * k;
    box.width += (next.width - box.width) * k;
    box.height += (next.height - box.height) * k;
    return box;
  };

  // The page and the cards come up as soon as the reveal starts, under the fading white.
  const shown = phase === 'revealing' || phase === 'done';
  useEffect(() => {
    if (shown) onReveal();
  }, [shown, onReveal]);

  useEffect(() => {
    if (shown) onComplete?.();
  }, [shown, onComplete]);

  useEffect(() => {
    setMounted(true);
    const section = document.getElementById('industry');
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting && entry.intersectionRatio >= 0.55);
      },
      { threshold: [0, 0.55] }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  // Build the scene once, ahead of the section, so the first frame never stalls on a compile.
  useEffect(() => {
    if (!mounted || !near) return;
    let disposed = false;
    void import('../animation/chipScene')
      .then(async ({ createChipScene, CHIP_DURATION, PRESS_DURATION }: SceneModule) => {
        const scene = await createChipScene({ tier: devicePixelRatio > 1.5 ? 'high' : 'low', background: PAGE_BACKGROUND });
        if (disposed) return scene.dispose();
        sceneRef.current = scene;
        durationRef.current = CHIP_DURATION;
        pressDurationRef.current = PRESS_DURATION;
        scene.canvas.classList.add(styles.canvas);
        scene.canvas.setAttribute('aria-hidden', 'true');
        frameRef.current?.append(scene.canvas);
        fitViewport(scene);
        scene.render(0);
        setReady(true);
      })
      .catch(error => {
        console.error('X1 chip scene could not load', error);
        if (!disposed) setPhase('done');
      });
    return () => {
      disposed = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [mounted, near]);

  // While fullscreen the canvas follows the viewport.
  useEffect(() => {
    if (!ready || phase === 'done') return;
    const fit = () => {
      const scene = sceneRef.current;
      if (!scene) return;
      fitViewport(scene);
      if (phase === 'waiting') scene.render(0);
    };
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [ready, phase]);

  useEffect(() => {
    if (phase !== 'playing' || !covered || alignedRef.current) return;
    const section = document.getElementById('industry');
    if (!section) {
      setPhase('done');
      return;
    }
    const startY = window.scrollY;
    const started = performance.now();
    let frame = 0;
    const align = (now: number) => {
      const progress = Math.min(1, (now - started) / 450);
      const targetY = alignedScrollY(section);
      const eased = 1 - Math.pow(1 - progress, 3);
      window.scrollTo({ top: startY + (targetY - startY) * eased, behavior: 'instant' });
      if (progress < 1) frame = requestAnimationFrame(align);
      else {
        alignedRef.current = true;
        holdAligned();
      }
    };
    frame = requestAnimationFrame(align);
    return () => cancelAnimationFrame(frame);
  }, [phase, covered]);

  // Scrolling down onto the section, the page stops with its top at the top of the viewport
  // and the intro starts there. This runs in the scroll event itself, on the frame the top
  // is crossed: the page is held before a fling can carry it on. Waiting for the section to
  // report itself in view, then for React to apply the lock, took long enough that an iOS
  // fling was already a screen or more past this one-screen section.
  useEffect(() => {
    if (!ready || phase !== 'waiting' || !active) return;
    const isMobile = matchMedia('(max-width: 700px)').matches;
    if (isMobile || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const section = document.getElementById('industry');
    if (!section) return;
    let prevTop = section.getBoundingClientRect().top;
    const scroll = () => {
      const top = section.getBoundingClientRect().top;
      const crossed = prevTop > 1 && top <= 1;
      prevTop = top;
      // Not a jump that lands well past the section (an anchor link, End). A layout shift
      // above (the optics runway collapsing, or iOS undoing its compensation) can carry the
      // page most of a screen past it in one step; that still stops here.
      if (!crossed || top < -window.innerHeight * 2) return;
      // Snaps a slow scroll into place. A fling on iOS carries on regardless, so the
      // fullscreen layer comes up at once (the section's top and the layer are the same
      // colour) to hide it, and holdAligned brings the page back once it comes to rest.
      window.scrollTo({ top: alignedScrollY(section), behavior: 'instant' });
      alignedRef.current = true;
      // Lock now, not once React has applied the phase: input in between would move the page.
      lockPage();
      setInstantCover(true);
      setCovered(true);
      setPhase('playing');
      onPlay?.();
    };
    window.addEventListener('scroll', scroll, { passive: true });
    return () => window.removeEventListener('scroll', scroll);
    // lockPage only reads refs.
  }, [ready, phase, active, onPlay]);

  // Otherwise (coming back up from below, or reloaded onto it) start once the scene is built
  // and the section is in view. Reduced motion skips straight to the card.
  useEffect(() => {
    if (!ready || phase !== 'waiting' || !active || !visible) return;
    const isMobile = matchMedia('(max-width: 700px)').matches;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Still below the top: the stop above starts it once the page gets there.
    const section = document.getElementById('industry');
    if (!isMobile && !reduced && section && section.getBoundingClientRect().top > 1) return;
    if (isMobile || reduced) {
      sceneRef.current?.render(durationRef.current);
      setPhase('done');
      return;
    }
    setPhase('playing');
    onPlay?.();
  }, [ready, phase, active, visible, onPlay]);

  // If the fade-in's transitionend is missed, do not hold the intro on its first frame.
  useEffect(() => {
    if (phase !== 'playing' || covered) return;
    const timer = window.setTimeout(() => setCovered(true), 900);
    return () => window.clearTimeout(timer);
  }, [phase, covered]);

  // The intro runs on its own clock, from the moment the fullscreen layer is opaque, so
  // the all-white first frame is the one that fades in. It pauses with the tab.
  useEffect(() => {
    if (phase !== 'playing' || !covered) return;
    const scene = sceneRef.current;
    if (!scene) return;
    const duration = durationRef.current;
    let elapsed = 0;
    let last = performance.now();
    let frame = 0;
    const card = stillRef.current;
    const zoom = card ? chipZoom(card) : 1;
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000;
      elapsed += dt;
      last = now;
      const time = Math.min(elapsed, duration);
      holdAligned();
      const box = followCard(dt);
      if (box) scene.setLanding({ x: box.x, y: box.y, height: box.height * zoom });
      scene.render(time);
      if (time >= duration) {
        setPhase('revealing');
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    const visibility = () => {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visibility);
    };
    // holdAligned and followCard only read refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, covered]);

  // The chip has landed on the card. Before this frame paints, cut the frame down to the box
  // the chip was just drawn against, so the page shows round it: the chip stays in the same
  // place at the same size, and only the white backdrop round the frame then fades. Until the
  // canvas moves into the card the cut keeps following the card, so a late layout shift is
  // eased in, not jumped.
  //
  // The cut is a clip-path, not the frame's own box: the frame is fixed to the viewport and
  // resizing or moving it is scored as cumulative layout shift, while clipping it to the same
  // place paints the same thing without a layout change to score. The canvas keeps the size
  // it was drawn at (the viewport's), so the scene, the chip and the frame all stay exactly
  // where the intro left them.
  useLayoutEffect(() => {
    if (phase !== 'revealing') return;
    const scene = sceneRef.current;
    const card = stillRef.current;
    const frame = frameRef.current;
    const box = boxRef.current ?? measureCard();
    if (!scene || !card || !frame || !box) {
      setPhase('done');
      return;
    }
    boxRef.current = box;
    const zoom = chipZoom(card);
    const parent = card.parentElement;
    const radius = parent ? getComputedStyle(parent).borderRadius : '0px';
    // What the intro last drew the chip against (the landed card), so the scene is only
    // re-drawn if the card has moved since.
    let landing = { x: box.x, y: box.y, height: box.height * zoom };
    const place = (at: CardBox) => {
      frame.style.clipPath =
        `inset(${snap(at.y - at.height / 2)}px ${snap(innerWidth - at.x - at.width / 2)}px ` +
        `${snap(innerHeight - at.y - at.height / 2)}px ${snap(at.x - at.width / 2)}px round ${radius})`;
      const next = { x: at.x, y: at.y, height: at.height * zoom };
      if (Math.abs(next.x - landing.x) > 0.5 || Math.abs(next.y - landing.y) > 0.5 || Math.abs(next.height - landing.height) > 0.5) {
        landing = next;
        scene.setLanding(next);
        scene.render(durationRef.current);
      }
    };
    place(box);
    let last = performance.now();
    let raf = 0;
    const follow = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000;
      last = now;
      holdAligned();
      const at = followCard(dt);
      if (at) place(at);
      raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    const timer = window.setTimeout(() => setPhase('done'), REVEAL_MS);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
    // measureCard, holdAligned and followCard only read refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Once done the canvas moves into the card and is redrawn at the card's size, held on the last frame.
  useEffect(() => {
    if (phase !== 'done') return;
    const scene = sceneRef.current;
    const target = stillRef.current;
    if (!scene || !target) return;
    // In the card the canvas is the card's size times the phone zoom, centred, drawn at its
    // own framing (where the fullscreen landing left the chip), all on whole device pixels.
    target.append(scene.canvas);
    const fit = () => {
      const rect = target.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const zoom = chipZoom(target);
      const { width, height } = snapSize(scene, rect.width * zoom, rect.height * zoom);
      scene.canvas.style.left = `${snap(rect.left + (rect.width - width) / 2) - rect.left}px`;
      scene.canvas.style.top = `${snap(rect.top + (rect.height - height) / 2) - rect.top}px`;
      drawHeld(scene, width, height, durationRef.current);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(target);
    // Pressing the landed chip sinks it, lights its mark and sends out a halo. The halo is
    // drawn on its own canvas laid over the page (multiplied onto it), so it spreads past
    // the card and its rail, which clip. Nothing renders unless a press is playing; pressing
    // again restarts it.
    const halo = scene.halo;
    halo.canvas.className = styles.haloOverlay;
    halo.canvas.setAttribute('aria-hidden', 'true');
    let raf = 0;
    let started = 0;
    // The overlay is sized in pixels to exactly what it draws, and the halo is placed against
    // the canvas's own box on screen. Sizing it in CSS (100vh) let iOS Safari stretch it to
    // the toolbar-collapsed height while it drew at the visible one, so the halo slid down
    // the lower the chip sat on screen.
    let haloWidth = 0;
    let haloHeight = 0;
    const placeHalo = () => {
      const width = innerWidth;
      const height = innerHeight;
      if (width !== haloWidth || height !== haloHeight) {
        haloWidth = width;
        haloHeight = height;
        halo.canvas.style.width = `${width}px`;
        halo.canvas.style.height = `${height}px`;
        halo.resize(width, height, devicePixelRatio);
      }
      const box = halo.canvas.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      halo.place(rect.left + rect.width / 2 - box.left, rect.top + rect.height / 2 - box.top, rect.height * chipZoom(target));
    };
    const finish = () => {
      scene.setPress(-1);
      scene.render(durationRef.current);
      halo.render(-1);
      halo.canvas.remove();
    };
    const run = (now: number) => {
      const t = (now - started) / 1000;
      const end = pressDurationRef.current;
      scene.setPress(Math.min(t, end));
      scene.render(durationRef.current);
      // Follow the card if the page scrolls mid-press.
      placeHalo();
      halo.render(Math.min(t, end));
      if (t < end) raf = requestAnimationFrame(run);
      else finish();
    };
    pressRef.current = () => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      cancelAnimationFrame(raf);
      if (!halo.canvas.isConnected) document.body.append(halo.canvas);
      placeHalo();
      started = performance.now();
      raf = requestAnimationFrame(run);
    };
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      pressRef.current = null;
      finish();
    };
  }, [phase]);

  // Mouse and pen press on the way down, for a direct feel. Touch waits for the tap
  // (click), so a swipe through the card rail never sinks the chip.
  const lastPointerRef = useRef('mouse');

  // While the intro plays it owns the page: nothing scrolls it, and no other handler sees
  // the input. Not tied to `visible` or `active`: a fling can carry the section under the
  // visibility threshold, and a sideways swipe reached the card rail under the intro,
  // moved it to another card and so dropped the lock mid-playback.
  const locked = phase === 'playing' || phase === 'revealing';
  useEffect(() => {
    if (!locked) return;
    lockPage();
    setHeld(true);
    // lockPage only reads refs.
  }, [locked]);

  // A swipe kept going through the intro is still under way when it ends. Letting go then
  // handed it to the page: the portal it started on was removed, so the rest of it never
  // reached any handler, and iOS scrolled the page on with it, past the cards. Hold the
  // lock until every finger is up and the wheel has gone quiet (a trackpad's momentum),
  // so only a new gesture moves on from here, through the cards' own gate.
  useEffect(() => {
    if (locked || !held) return;
    const started = performance.now();
    let timer = 0;
    const check = () => {
      // Carried off the section, the page is somewhere else now: the hold is given up
      // instead of being kept alive to drag it back.
      if (!onSection()) {
        unlockRef.current?.();
        setHeld(false);
        return;
      }
      // iOS momentum cannot be stopped from script; once it rests (no scroll for
      // SCROLL_QUIET_MS, fingers up) this snaps the page back onto the section.
      // Without the retry here the reveal ended mid-fling and the page stayed
      // past the section, the next one showing under the cards.
      holdAligned();
      const now = performance.now();
      const busy = fingersRef.current > 0 || now - lastWheelRef.current < 250;
      // A lost touchend must not hold the page for good (the next touch also recounts).
      if (busy && now - started < 8000) {
        timer = window.setTimeout(check, 60);
        return;
      }
      unlockRef.current?.();
      setHeld(false);
    };
    check();
    return () => window.clearTimeout(timer);
  }, [locked, held]);

  useEffect(() => () => unlockRef.current?.(), []);

  return (
    <>
      <div
        ref={stillRef}
        className={`${styles.still}${shown ? ' ' + styles.done : ''}`}
        role="img"
        aria-label="X1 silicon"
        onPointerDown={event => {
          lastPointerRef.current = event.pointerType;
          if (event.pointerType !== 'touch' && event.button === 0) pressRef.current?.();
        }}
        onClick={() => {
          if (lastPointerRef.current === 'touch') pressRef.current?.();
        }}
      />
      {mounted &&
        (phase !== 'done' || held) &&
        createPortal(
          <div
            className={styles.portal}
            data-chip-phase={phase}
            data-visible={phase === 'playing' || phase === 'revealing'}
            data-instant={instantCover || undefined}
            onTransitionEnd={event => {
              // Only move the page once the fullscreen layer is fully opaque.
              if (event.target === event.currentTarget && event.propertyName === 'opacity' && phase === 'playing') {
                setCovered(true);
              }
            }}
            aria-hidden="true"
          >
            <div ref={frameRef} className={styles.frame} data-chip-frame />
          </div>,
          document.body
        )}
    </>
  );
}
