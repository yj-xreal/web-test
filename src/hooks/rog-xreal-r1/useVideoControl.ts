'use client';

import { useEffect, useRef, useState } from 'react';

export interface VideoControlOptions {
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
}

export function useVideoControl(options?: VideoControlOptions) {
  const defaultOptions: VideoControlOptions = { autoPlay: true, muted: true, loop: true };
  const mergedOptions = { ...defaultOptions, ...options };

  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(mergedOptions.autoPlay);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (mergedOptions.autoPlay) {
      video.play().catch(() => {
        setIsPlaying(false);
      });
    }

    const handleCanPlay = () => setIsReady(true);
    video.addEventListener('canplay', handleCanPlay);

    return () => {
      video.removeEventListener('canplay', handleCanPlay);
    };
  }, [mergedOptions.autoPlay]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
    } else {
      video.play().catch(console.error);
    }
    setIsPlaying(!isPlaying);
  };

  const play = () => {
    const video = videoRef.current;
    if (!video) return;
    video.play().catch(console.error);
    setIsPlaying(true);
  };

  const pause = () => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    setIsPlaying(false);
  };

  return {
    videoRef,
    isPlaying,
    isReady,
    togglePlay,
    play,
    pause
  };
}

// Multi-video control (for Ally section with 6 synced videos)
export function useMultiVideoControl(videoIds: string[]) {
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const [isPlaying, setIsPlaying] = useState(true);

  const registerVideo = (id: string, element: HTMLVideoElement | null) => {
    if (element) {
      videoRefs.current.set(id, element);
    } else {
      videoRefs.current.delete(id);
    }
  };

  useEffect(() => {
    videoRefs.current.forEach(video => {
      video.play().catch(() => setIsPlaying(false));
    });
  }, []);

  const toggleAll = () => {
    videoRefs.current.forEach(video => {
      if (isPlaying) {
        video.pause();
      } else {
        video.play().catch(console.error);
      }
    });
    setIsPlaying(!isPlaying);
  };

  const pauseAll = () => {
    videoRefs.current.forEach(video => video.pause());
    setIsPlaying(false);
  };

  const playAll = () => {
    videoRefs.current.forEach(video => {
      video.play().catch(console.error);
    });
    setIsPlaying(true);
  };

  return {
    registerVideo,
    isPlaying,
    toggleAll,
    pauseAll,
    playAll
  };
}
