'use client';

import type { VideoHTMLAttributes } from 'react';
import { forwardRef, useEffect, useRef, useState } from 'react';

export type DeferredVideoSource = {
  src: string;
  type?: string;
  media?: string;
};

type DeferredVideoProps = Omit<VideoHTMLAttributes<HTMLVideoElement>, 'children' | 'src'> & {
  sources: DeferredVideoSource[];
  /** 视口外预载距离 */
  rootMargin?: string;
  /** 首屏场景：跳过懒加载，直接渲染并下载 */
  eager?: boolean;
};

/**
 * 视口触发懒加载视频：进入视口（含 rootMargin 预载）前 preload="none" 且不渲染 source，
 * 触发后命令式注入 source 并 load()（避免浏览器对 JSX source 先自动请求、再被 load() 取消），
 * 并按需 autoplay；不支持 IntersectionObserver 时降级直接加载。
 */
const DeferredVideo = forwardRef<HTMLVideoElement, DeferredVideoProps>(function DeferredVideo(
  { sources, rootMargin = '360px 0px', eager = false, preload = 'auto', autoPlay, ...videoProps },
  ref
) {
  const innerRef = useRef<HTMLVideoElement>(null);
  const sourcesRef = useRef('');
  const [shouldLoad, setShouldLoad] = useState(eager);

  const setRefs = (el: HTMLVideoElement | null) => {
    innerRef.current = el;
    if (typeof ref === 'function') ref(el);
    else if (ref) ref.current = el;
  };

  useEffect(() => {
    if (shouldLoad) return undefined;

    const video = innerRef.current;
    if (!video) return undefined;

    if (typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      {
        threshold: 0.01,
        rootMargin
      }
    );

    observer.observe(video);
    return () => observer.disconnect();
  }, [rootMargin, shouldLoad]);

  useEffect(() => {
    if (!shouldLoad) return;

    const video = innerRef.current;
    if (!video) return;

    if (!eager) {
      // 懒加载：source 由 JSX 渲染会触发浏览器自动请求，再调 load() 会取消该请求，
      // 因此改为命令式注入 source 后仅由 load() 发起一次请求。
      // 通过签名比较仅在 sources 内容真正变化（如桌面/移动端切换）时重新注入，
      // 避免 render 重复触发 load()（load() 会中止当前播放重新缓冲，造成滚动卡顿）。
      // load() 延迟到下一事件循环，避免与 ScrollTrigger 当前帧 tick 同帧阻塞主线程。
      const signature = sources.map(s => `${s.media ?? ''}\u0000${s.type ?? ''}\u0000${s.src}`).join('\n');
      const id = window.setTimeout(() => {
        const v = innerRef.current;
        if (!v) return;
        if (sourcesRef.current === signature) {
          if (autoPlay) {
            v.play().catch(() => {});
          }
          return;
        }
        sourcesRef.current = signature;
        v.querySelectorAll('source').forEach(el => el.remove());
        sources.forEach(s => {
          const el = document.createElement('source');
          el.src = s.src;
          if (s.type) el.type = s.type;
          if (s.media) el.media = s.media;
          v.appendChild(el);
        });
        v.load();
        if (autoPlay) {
          v.play().catch(() => {});
        }
      }, 0);
      return () => window.clearTimeout(id);
    }

    if (autoPlay) {
      video.play().catch(() => {});
    }
    return undefined;
  }, [autoPlay, eager, shouldLoad, sources]);

  return (
    <video ref={setRefs} autoPlay={autoPlay} preload={shouldLoad ? preload : 'none'} {...videoProps}>
      {eager ? sources.map(s => <source key={s.src} src={s.src} type={s.type} media={s.media} />) : null}
    </video>
  );
});

export default DeferredVideo;
