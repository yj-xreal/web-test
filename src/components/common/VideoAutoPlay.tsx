'use client';

import { useEffect, useRef, useState } from 'react';

type VideoAutoPlayProps = {
  src: string;
  poster?: string;
  type?: string;
  loop?: boolean;
};
const VideoAutoPlay = ({ src, poster = '', type = 'video/mp4', loop = false }: VideoAutoPlayProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasPlayed, setHasPlayed] = useState(false);

  useEffect(() => {
    const videoEl = videoRef.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasPlayed) {
          if (videoEl) {
            videoEl
              .play()
              .then(() => {
                setHasPlayed(true);
              })
              .catch(err => {
                console.error('Autoplay failed:', err);
              });
          }
        }
      },
      {
        threshold: 0.7 // 完全曝光可见时触发
      }
    );

    if (videoEl) {
      observer.observe(videoEl);
    }

    return () => {
      if (videoEl) {
        observer.unobserve(videoEl);
      }
    };
  }, [hasPlayed]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <video className="w-full h-full object-cover" ref={videoRef} controls playsInline muted={true} loop={loop} poster={poster}>
        <source src={src} type={type} />
        Your browser does not support the video tag.
      </video>
    </div>
  );
};

export default VideoAutoPlay;
