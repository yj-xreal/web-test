'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './index.module.scss';
import Native3DoFCurvedDisplay from './Native3DoFCurvedDisplay';
import { useNearViewport } from '../hooks/useNearViewport';
import { home2026_IndustryNative3dof, home2026_IndustryNative3dofDesktopPingpong } from '@/constants/images/home-2026';

const INTERACTION_SEEK_RATE = 45;
const AUTO_REVERSE_SEEK_RATE = 60;
const MAX_SPEED_MULTIPLIER = 3.5;
const ACCELERATION = 55;
const DAMPING = 12;
const SEEK_THRESHOLD = 1 / 60;
const INTERACTION_AMPLITUDE = 2;
// Phones: the screen is this share of the viewport width, centred on the card,
// and sits this far from the card's top edge (a share of the card's height;
// negative is above it).
const MOBILE_DISPLAY_WIDTH = 0.92;
const MOBILE_DISPLAY_TOP = 0;
// Phones get the same floating curved display as desktop, but no pointer
// scrubbing: a touch drag there belongs to the card rail.
const MOBILE_QUERY = '(max-width: 700px)';
const FILM_SRC = home2026_IndustryNative3dof;
// The desktop film played forward then reversed, for the phone loop below.
// Bump the query when re-encoding so Safari's media cache lets go of the old file.
const PINGPONG_SRC = `${home2026_IndustryNative3dofDesktopPingpong}?v=1`;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export default function Native3DoFVideo({ active }: { active: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const standbyRef = useRef<HTMLVideoElement>(null);
  const displayRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // The films and the WebGL screen wait until the Industry section is close.
  const near = useNearViewport(stageRef, { closest: 'section' });
  const targetTimeRef = useRef(0);
  const smoothTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const lastFrameAtRef = useRef(0);
  const lastSeekAtRef = useRef(0);
  const [mounted, setMounted] = useState(false);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    setMounted(true);
    const query = matchMedia(MOBILE_QUERY);
    const sync = () => setMobile(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const display = displayRef.current;
    const anchor = anchorRef.current;
    const stage = videoRef.current?.parentElement;
    if (!display || !anchor || !stage) return;

    let frame = 0;
    let previousLeft = Number.NaN;
    let previousTop = Number.NaN;
    let previousWidth = Number.NaN;
    const syncDisplayPosition = () => {
      const bounds = stage.getBoundingClientRect();
      // Page coordinates, so the browser scrolls the display together with
      // the card instead of a frame behind it. The loop still follows the
      // card through the rail's horizontal scroll and ancestor transforms.
      // Never wider than the viewport, so the screen fits on a phone. The
      // portal host clips sideways overflow when the card is off-screen.
      const width = mobile ? document.documentElement.clientWidth * MOBILE_DISPLAY_WIDTH : bounds.width;
      const left = bounds.left + window.scrollX - (width - bounds.width) / 2;
      // Desktop floats the screen just over the card's top edge. The square
      // phone card shows the film taller, so the screen sits inside it,
      // about the same gap above the viewer's head.
      const top = bounds.top + window.scrollY + bounds.height * (mobile ? MOBILE_DISPLAY_TOP : -0.17);
      // Position is carried by the anchor's transform, so following the card
      // never moves a layout box. The display keeps its own transform for the
      // entrance scale.
      if (left !== previousLeft || top !== previousTop) anchor.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      if (width !== previousWidth) display.style.width = `${width}px`;
      previousLeft = left;
      previousTop = top;
      previousWidth = width;
      frame = window.requestAnimationFrame(syncDisplayPosition);
    };
    syncDisplayPosition();
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [mounted, mobile, near]);

  useEffect(() => {
    const video = videoRef.current;
    const screen = video?.parentElement;
    if (!video || !screen) return;

    if (mobile) {
      // Phones play the ping-pong film on two stacked elements and hand off
      // between them instead of using `loop`. iOS Safari implements `loop` as
      // a seek back to 0 that can land after the next pass has already shown
      // a few frames, which reads as the film snapping back. The parked
      // element waits on frame 0, which matches the last frame of the pass.
      const standby = standbyRef.current;
      // The <source media> pick happens once at parse time and is skipped by
      // browsers without support for it; make sure the forward-then-reverse
      // encode is what plays, or each pass ends on a mismatched frame.
      if (!video.currentSrc.includes('pingpong')) {
        video.src = PINGPONG_SRC;
        video.load();
      }
      if (!standby) {
        video.loop = true;
        return;
      }
      video.loop = false;
      standby.loop = false;
      let front = video;
      let back = standby;
      front.style.opacity = '';
      back.style.opacity = '0';
      let onScreen = false;
      let handingOff = false;
      const onFirstFrame = (target: HTMLVideoElement, done: () => void) => {
        let called = false;
        const once = () => {
          if (called) return;
          called = true;
          target.removeEventListener('playing', once);
          target.removeEventListener('timeupdate', once);
          done();
        };
        if (typeof target.requestVideoFrameCallback === 'function') {
          target.requestVideoFrameCallback(once);
          // Safety net if no frame is ever presented (nothing is painting).
          target.addEventListener('timeupdate', once);
        } else {
          // iOS < 15.4: `playing` is the closest signal to the first frame.
          target.addEventListener('playing', once);
        }
      };
      const handoff = () => {
        if (handingOff) return;
        handingOff = true;
        const previous = front;
        const next = back;
        next.play().catch(() => {});
        // Keep the finished pass on screen until the next one has painted.
        onFirstFrame(next, () => {
          next.style.opacity = '';
          previous.style.opacity = '0';
          previous.pause();
          previous.currentTime = 0;
          front = next;
          back = previous;
          handingOff = false;
          if (!onScreen || document.hidden) front.pause();
        });
      };
      const syncPlayback = () => {
        if (!onScreen || document.hidden) front.pause();
        // play() on an ended element seeks it back to 0 in place; hand off instead.
        else if (front.ended) handoff();
        else front.play().catch(() => {});
      };
      const ended = (event: Event) => {
        // Only a playing element ends, and playback is paused off screen.
        if (event.currentTarget === front) handoff();
      };
      const observer = new IntersectionObserver(
        ([entry]) => {
          onScreen = entry.isIntersecting;
          syncPlayback();
        },
        { threshold: 0.25 }
      );
      observer.observe(screen);
      [video, standby].forEach(element => element.addEventListener('ended', ended));
      video.addEventListener('canplay', syncPlayback);
      document.addEventListener('visibilitychange', syncPlayback);
      return () => {
        observer.disconnect();
        [video, standby].forEach(element => {
          element.pause();
          element.removeEventListener('ended', ended);
        });
        video.removeEventListener('canplay', syncPlayback);
        document.removeEventListener('visibilitychange', syncPlayback);
      };
    }

    let isInteracting = false;
    let playbackDirection: 1 | -1 = 1;

    const playLoop = () => {
      isInteracting = false;
      playbackDirection = 1;
      velocityRef.current = 0;
      lastFrameAtRef.current = 0;
      smoothTimeRef.current = video.currentTime;
      targetTimeRef.current = video.currentTime;
      if (active && !document.hidden) video.play().catch(() => {});
    };

    const updateTargetFromPointer = (event: PointerEvent) => {
      if (!active) return;
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const bounds = screen.getBoundingClientRect();
      if (duration <= 0 || bounds.width <= 0) return;

      if (!isInteracting) {
        isInteracting = true;
        playbackDirection = 1;
        video.pause();
        smoothTimeRef.current = video.currentTime;
        targetTimeRef.current = video.currentTime;
        velocityRef.current = 0;
        lastFrameAtRef.current = performance.now();
      }

      const normalizedX = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
      const amplifiedX = 0.5 + (normalizedX - 0.5) * INTERACTION_AMPLITUDE;
      targetTimeRef.current = clamp(amplifiedX * duration, 0, duration);
    };

    const syncFrame = (now: number) => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const elapsed = lastFrameAtRef.current ? Math.min((now - lastFrameAtRef.current) / 1000, 0.05) : 1 / 60;
      lastFrameAtRef.current = now;

      if (active && !isInteracting && playbackDirection === -1 && duration > 0) {
        const nextTime = clamp(smoothTimeRef.current - elapsed, 0, duration);
        smoothTimeRef.current = nextTime;
        const seekInterval = 1000 / AUTO_REVERSE_SEEK_RATE;

        if (!video.seeking && now - lastSeekAtRef.current >= seekInterval && Math.abs(video.currentTime - nextTime) >= SEEK_THRESHOLD) {
          video.currentTime = nextTime;
          lastSeekAtRef.current = now;
        }

        if (nextTime <= 0) {
          playbackDirection = 1;
          video.currentTime = 0;
          video.play().catch(() => {});
        }
      } else if (active && isInteracting && duration > 0) {
        const distance = targetTimeRef.current - smoothTimeRef.current;
        velocityRef.current += distance * ACCELERATION * elapsed;
        velocityRef.current *= Math.exp(-DAMPING * elapsed);
        velocityRef.current = clamp(velocityRef.current, -duration * MAX_SPEED_MULTIPLIER, duration * MAX_SPEED_MULTIPLIER);

        const nextTime = clamp(smoothTimeRef.current + velocityRef.current * elapsed, 0, duration);
        smoothTimeRef.current = nextTime;

        // Seeking an MP4 too often makes the decoder queue work and causes
        // visible stutter. Keep the animation loop smooth, but issue at most
        // one seek per video frame and never replace a seek already in flight.
        const seekInterval = 1000 / INTERACTION_SEEK_RATE;
        if (!video.seeking && now - lastSeekAtRef.current >= seekInterval && Math.abs(video.currentTime - nextTime) >= SEEK_THRESHOLD) {
          video.currentTime = nextTime;
          lastSeekAtRef.current = now;
        }
      }

      frameId = window.requestAnimationFrame(syncFrame);
    };

    const setInitialFrame = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      targetTimeRef.current = clamp(video.currentTime, 0, duration);
      smoothTimeRef.current = targetTimeRef.current;
      if (active) video.play().catch(() => {});
    };

    const reverseAtEnd = () => {
      if (!active || isInteracting) return;
      playbackDirection = -1;
      video.pause();
      smoothTimeRef.current = video.duration;
      lastFrameAtRef.current = performance.now();
      lastSeekAtRef.current = 0;
    };

    const syncPlayback = () => {
      if (!active || document.hidden) video.pause();
      else if (!isInteracting && playbackDirection === 1) video.play().catch(() => {});
    };

    let frameId = window.requestAnimationFrame(syncFrame);
    video.addEventListener('loadedmetadata', setInitialFrame);
    video.addEventListener('canplay', syncPlayback);
    video.addEventListener('ended', reverseAtEnd);
    screen.addEventListener('pointermove', updateTargetFromPointer, {
      passive: true
    });
    screen.addEventListener('pointerleave', playLoop, { passive: true });
    document.addEventListener('visibilitychange', syncPlayback);
    syncPlayback();

    return () => {
      window.cancelAnimationFrame(frameId);
      video.pause();
      video.removeEventListener('loadedmetadata', setInitialFrame);
      video.removeEventListener('canplay', syncPlayback);
      video.removeEventListener('ended', reverseAtEnd);
      screen.removeEventListener('pointermove', updateTargetFromPointer);
      screen.removeEventListener('pointerleave', playLoop);
      document.removeEventListener('visibilitychange', syncPlayback);
    };
  }, [active, mobile, near]);

  return (
    <div ref={stageRef} className="native-3dof-stage">
      <video ref={videoRef} className="native-3dof-video" muted autoPlay={near} playsInline preload={near ? 'auto' : 'none'} tabIndex={-1} aria-hidden="true">
        {/* Phones loop a forward-then-reverse encode: scrubbing backwards by
            seeking, as desktop does, stutters on mobile decoders. The source
            is chosen while parsing, before hydration. */}
        <source src={PINGPONG_SRC} media={MOBILE_QUERY} type="video/mp4" />
        <source src={FILM_SRC} type="video/mp4" />
      </video>
      {mounted && mobile && near && (
        <video
          ref={standbyRef}
          className="native-3dof-video"
          src={PINGPONG_SRC}
          muted
          playsInline
          preload="auto"
          tabIndex={-1}
          aria-hidden="true"
          style={{ opacity: 0 }}
        />
      )}
      {mounted &&
        near &&
        createPortal(
          <div className={styles.portalHost}>
            <div ref={anchorRef} className={styles.portalAnchor}>
              <div ref={displayRef} className={`${styles.portalDisplay} native-3dof-display${active ? ' ' + styles.isActive : ''}`} aria-hidden="true">
                <Native3DoFCurvedDisplay active={active} mobile={mobile} />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
