import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

interface UseInViewOptions {
  threshold?: number;
  rootMargin?: string;
  once?: boolean; // 是否只触发一次
  animation?: (element: HTMLElement) => void; // 自定义GSAP动画
}

export const useInView = ({ threshold = 0.1, rootMargin = '0px 0px -50px 0px', once = true, animation }: UseInViewOptions = {}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [isInView, setIsInView] = useState(false);
  const animatedRef = useRef(false); // 记录是否已执行动画

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        const isIntersecting = entry.isIntersecting;
        setIsInView(isIntersecting);

        // 执行动画逻辑
        if (isIntersecting && ref.current && (!once || !animatedRef.current)) {
          animatedRef.current = true;

          // 默认动画（如果未提供自定义动画）
          if (!animation) {
            gsap.fromTo(
              ref.current,
              {
                y: 60,
                opacity: 0,
                filter: 'blur(25px) brightness(0.5)'
              },
              {
                y: 0,
                opacity: 1,
                filter: 'blur(0) brightness(1)',
                duration: 1.2,
                ease: 'power3.out'
              }
            );
          } else {
            // 执行自定义动画
            animation(ref.current);
          }

          // 如果只需要触发一次，停止观察
          if (once && ref.current) {
            observer.unobserve(ref.current);
          }
        }
      },
      { threshold, rootMargin }
    );

    const currentRef = ref.current;
    if (currentRef) {
      observer.observe(currentRef);
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef);
      }
    };
  }, [threshold, rootMargin, once, animation]);

  return { ref, isInView };
};
