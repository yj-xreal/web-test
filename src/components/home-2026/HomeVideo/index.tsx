'use client';
import { useEffect, useRef, useState, type VideoHTMLAttributes } from 'react';
import { useNearViewport } from '../hooks/useNearViewport';

type Props = VideoHTMLAttributes<HTMLVideoElement> & {
  fallbackPoster?: string;
  /** Hold back loading and autoplay until its watch target (see `lazyWatch`,
   *  the closest `section` by default) comes near the viewport. */
  lazy?: boolean;
  /**
   * Near trigger for `lazy`; defaults to watching the closest `section` so media
   * in off-screen rail cards still loads with its section. Override to watch
   * another ancestor instead — the watch target must sit in normal document
   * flow (its rect moves with scroll). A target spanning several viewports (a
   * section, or a `position: fixed` stage that always covers the viewport)
   * reports near at once and defeats the deferral.
   */
  lazyWatch?: { closest?: string | null; ahead?: string };
};

/** Keep the authored video element/crop, with poster fallback and motion policy. */
export default function HomeVideo({ fallbackPoster, lazy = false, lazyWatch, children, onError, onErrorCapture, ...props }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const near = useNearViewport(videoRef, {
    enabled: lazy,
    closest: lazyWatch ? (lazyWatch.closest ?? undefined) : 'section',
    ahead: lazyWatch?.ahead
  });
  useEffect(() => {
    if (!lazy || !near) return;
    // Restart resource selection so the authored preload and autoplay apply
    // now, unless a controller has already started the video.
    const video = videoRef.current;
    if (video?.paused && video.readyState === HTMLMediaElement.HAVE_NOTHING) video.load();
  }, [lazy, near]);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // A source can fail before React hydrates its error handlers.
    if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) setFailed(true);
    const failedSource = () => setFailed(true);
    video.addEventListener('error', failedSource, true);
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let resume = false;
    const enforce = () => {
      if ((motion.matches || document.hidden) && !video.paused) {
        resume = true;
        video.pause();
      }
    };
    const preference = () => {
      if (motion.matches || document.hidden) enforce();
      else if (resume && !video.error) {
        resume = false;
        video.play().catch(() => {
          /* The browser may require a gesture. */
        });
      }
    };
    video.addEventListener('play', enforce);
    motion.addEventListener('change', preference);
    document.addEventListener('visibilitychange', preference);
    enforce();
    return () => {
      video.removeEventListener('error', failedSource, true);
      video.removeEventListener('play', enforce);
      motion.removeEventListener('change', preference);
      document.removeEventListener('visibilitychange', preference);
      video.pause();
    };
  }, []);
  return (
    <video
      {...props}
      ref={videoRef}
      preload={near ? props.preload : 'none'}
      autoPlay={near ? props.autoPlay : false}
      muted
      playsInline
      poster={failed ? fallbackPoster : props.poster}
      data-media-error={failed || undefined}
      aria-label={failed ? 'Video unavailable. A still image is shown.' : props['aria-label']}
      onError={event => {
        setFailed(true);
        onError?.(event);
      }}
      onErrorCapture={event => {
        setFailed(true);
        onErrorCapture?.(event);
      }}
    >
      {children}
    </video>
  );
}
