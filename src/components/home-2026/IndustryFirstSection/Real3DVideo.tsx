'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './Real3DVideo.module.scss';
import { useNearViewport } from '../hooks/useNearViewport';
import { home2026_IndustryReal3d, home2026_IndustryReal3dH264, home2026_IndustryReal3dBg } from '@/constants/images/home-2026';

// The source is 30 fps: hand off three frames before its original ending.
const END_TRIM_SECONDS = 3 / 30;
// Aim the throw this far into the footage, once the card has slid into place.
// The footage plays off the main thread, so the work does not show.
const PRIME_AT_SECONDS = 0.8;
const STILL = home2026_IndustryReal3dBg;

type Breakout = ReturnType<typeof import('../animation/real3DBreakout').createBreakout>;

export default function Real3DVideo({ active }: { active: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [retry, setRetry] = useState(false);
  const replay = useRef<() => void>(() => {});
  const flightReady = useRef<Promise<Breakout | undefined>>(undefined);
  // The footage and the three.js breakout wait until the Industry section is close.
  const near = useNearViewport(videoRef, { closest: 'section' });

  // Load and warm the GPU before this tab is selected; reuse it on re-entry.
  useEffect(() => {
    if (!near) return;
    const video = videoRef.current;
    // The card screen holds the footage and its floating title.
    const card = video?.closest<HTMLElement>('.screen-validation-card-screen');
    const title = card?.querySelector<HTMLElement>('.industry-card-media-title');
    if (!video || !card || !title) return;
    const ready = import('../animation/real3DBreakout')
      .then(({ createBreakout, DEFAULT_TUNING }) =>
        createBreakout({
          card,
          video,
          title,
          still: STILL,
          tuning: { ...DEFAULT_TUNING },
          onBallClick: () => replay.current()
        })
      )
      .catch(error => {
        console.error('REAL 3D breakout could not load', error);
        return undefined;
      });
    flightReady.current = ready;
    return () => {
      void ready.then(flight => flight?.dispose());
      flightReady.current = undefined;
    };
  }, [near]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !active || !near) return;

    let disposed = false;
    let visible = false;
    let ended = false;
    let launched = false;
    let primed = false;
    let flight: Breakout | undefined;
    const ready = flightReady.current?.then(result => {
      if (!disposed && result) flight = result;
    });
    // Reduced motion keeps the still frame instead of throwing the ball.
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const launch = () => {
      if (launched || reduced || !flight || !visible || document.hidden) return;
      launched = true;
      flight.launch();
    };
    replay.current = () => {
      if (disposed) return;
      flight?.reset();
      launched = false;
      primed = false;
      ended = false;
      video.parentElement?.removeAttribute('data-ended');
      video.currentTime = 0;
      armHandoff();
      video.play().catch(() => setRetry(true));
    };

    video.parentElement?.removeAttribute('data-ended');
    video.currentTime = 0;
    const play = () => {
      if (!visible || document.hidden || ended || disposed) return;
      video
        .play()
        .then(() => {
          if (!disposed) setRetry(false);
        })
        .catch(() => {
          if (!disposed && visible) setRetry(true);
        });
    };
    const finish = async () => {
      if (ended || disposed) return;
      ended = true;
      video.pause();
      video.parentElement?.setAttribute('data-ended', 'true');
      if (!flight) await ready;
      if (!disposed) launch();
    };
    let videoFrame = 0;
    let fallbackFrame = 0;
    const checkHandoff = (mediaTime: number) => {
      if (disposed || ended) return true;
      if (!primed && !reduced && flight && visible && mediaTime >= PRIME_AT_SECONDS) {
        primed = true;
        flight.prime();
      }
      if (Number.isFinite(video.duration) && video.duration > 0 && mediaTime >= Math.max(0, video.duration - END_TRIM_SECONDS) - 0.001) {
        void finish();
        return true;
      }
      return false;
    };
    // Re-arm on every replay as callbacks stop after the handoff.
    const armHandoff = () => {
      if (videoFrame) video.cancelVideoFrameCallback(videoFrame);
      cancelAnimationFrame(fallbackFrame);
      if (typeof video.requestVideoFrameCallback === 'function') {
        const onFrame: VideoFrameRequestCallback = (_, metadata) => {
          if (!checkHandoff(metadata.mediaTime)) {
            videoFrame = video.requestVideoFrameCallback(onFrame);
          }
        };
        videoFrame = video.requestVideoFrameCallback(onFrame);
      } else {
        const onFrame = () => {
          if (!checkHandoff(video.currentTime)) fallbackFrame = requestAnimationFrame(onFrame);
        };
        fallbackFrame = requestAnimationFrame(onFrame);
      }
    };
    armHandoff();
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio > 0.25;
        if (visible) {
          if (ended) launch();
          else play();
        } else video.pause();
      },
      { threshold: [0, 0.25] }
    );
    const visibility = () => {
      if (document.hidden) video.pause();
      else if (ended) launch();
      else play();
    };
    video.addEventListener('ended', finish);
    video.addEventListener('canplay', play);
    video.addEventListener('pointerdown', play);
    document.addEventListener('visibilitychange', visibility);
    observer.observe(video);
    return () => {
      disposed = true;
      if (videoFrame) video.cancelVideoFrameCallback(videoFrame);
      cancelAnimationFrame(fallbackFrame);
      observer.disconnect();
      video.pause();
      video.parentElement?.removeAttribute('data-ended');
      video.currentTime = 0;
      video.removeEventListener('ended', finish);
      video.removeEventListener('canplay', play);
      video.removeEventListener('pointerdown', play);
      document.removeEventListener('visibilitychange', visibility);
      replay.current = () => {};
      flight?.reset();
    };
  }, [active, near]);

  return (
    <div className={styles.stage}>
      {/* The breakout samples this frame as a WebGL texture. */}
      <video
        ref={videoRef}
        className={styles.video}
        tabIndex={-1}
        aria-hidden="true"
        muted
        playsInline
        preload={near ? 'auto' : 'none'}
        crossOrigin="anonymous"
      >
        <source src={home2026_IndustryReal3d} type='video/mp4; codecs="hvc1"' />
        {/* Chromium and Firefox builds without HEVC decode fall back to H.264. */}
        <source src={home2026_IndustryReal3dH264} type="video/mp4" />
      </video>
      {/* Preload the still so the ended event swaps it without a network wait. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img loading="lazy" decoding="async" className={styles.still} src={STILL} alt="" aria-hidden="true" />
      {active && retry && (
        <button
          className={styles.play}
          type="button"
          onClick={() => {
            videoRef.current
              ?.play()
              .then(() => setRetry(false))
              .catch(() => setRetry(true));
          }}
          aria-label="Play REAL 3D video"
        >
          ▶
        </button>
      )}
    </div>
  );
}
