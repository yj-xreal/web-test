'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Register GSAP plugins
if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export interface ScrollRevealOptions {
  trigger?: string;
  start?: string;
  end?: string;
  scrub?: boolean | number;
  markers?: boolean;
}

// Generic scroll reveal animation hook
export function useScrollReveal(selector: string, animationConfig: gsap.TweenVars = {}, options: ScrollRevealOptions = {}) {
  const containerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const container = containerRef.current;
    if (!container) return;

    const elements = container.querySelectorAll(selector);
    if (elements.length === 0) return;

    const ctx = gsap.context(() => {
      elements.forEach(el => {
        gsap.from(el, {
          ...animationConfig,
          scrollTrigger: {
            trigger: el,
            start: options.start || 'top 85%',
            end: options.end || 'bottom 15%',
            toggleActions: 'play none none reverse',
            ...options
          }
        });
      });
    }, container);

    return () => ctx.revert();
  }, [selector, animationConfig, options]);

  return containerRef;
}

// Pre-configured reveal animations matching original CSS classes
export function useRevealAnimations(containerRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const container = containerRef.current;
    if (!container) return;

    const ctx = gsap.context(() => {
      // .reveal-bottom - fade up from bottom
      const revealBottom = container.querySelectorAll('.reveal-bottom');
      revealBottom.forEach(el => {
        gsap.from(el, {
          y: 30,
          opacity: 0,
          duration: 0.8,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 85%'
          }
        });
      });

      // .reveal-bottom-delay1 - fade up with delay
      const revealDelay1 = container.querySelectorAll('.reveal-bottom-delay1');
      revealDelay1.forEach(el => {
        gsap.from(el, {
          y: 30,
          opacity: 0,
          duration: 0.8,
          delay: 0.2,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 85%'
          }
        });
      });

      // .reveal-animate - generic reveal
      const revealAnimate = container.querySelectorAll('.reveal-animate');
      revealAnimate.forEach(el => {
        gsap.from(el, {
          opacity: 0,
          duration: 1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 80%'
          }
        });
      });

      // .reveal-video - video reveal
      const revealVideo = container.querySelectorAll('.reveal-video');
      revealVideo.forEach(el => {
        gsap.from(el, {
          opacity: 0,
          scale: 0.95,
          duration: 1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 80%'
          }
        });
      });

      // .reveal-list-* - staggered list animations
      const listClasses = [
        { class: '.reveal-list-1', stagger: 0.1 },
        { class: '.reveal-list-4', stagger: 0.15 },
        { class: '.reveal-list-5', stagger: 0.2 },
        { class: '.reveal-list-6', stagger: 0.1 },
        { class: '.reveal-list-10', stagger: 0.2 }
      ];

      listClasses.forEach(({ class: cls, stagger }) => {
        const elements = container.querySelectorAll(cls);
        if (elements.length > 0) {
          gsap.from(elements, {
            y: 40,
            opacity: 0,
            duration: 0.6,
            stagger,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: elements[0],
              start: 'top 85%'
            }
          });
        }
      });

      // sec-immersive - Immersive Title Section animations
      const secImmersive = container.querySelector('#pageContent-sec-immersive');
      if (secImmersive) {
        const hdTitle = secImmersive.querySelector('.hd-title');
        const h2 = secImmersive.querySelector('h2');

        if (hdTitle && h2) {
          // Pin the title section
          ScrollTrigger.create({
            trigger: secImmersive,
            pin: hdTitle,
            start: 'top top',
            end: 'center top',
            scrub: 1
          });

          // Fade in + scale animation
          gsap
            .timeline({
              scrollTrigger: {
                trigger: secImmersive,
                start: 'top bottom',
                end: 'center center',
                scrub: 1
              }
            })
            .from(
              h2,
              {
                autoAlpha: 0,
                duration: 1
              },
              'title'
            )
            .from(
              h2,
              {
                scale: 1.75,
                duration: 3
              },
              'title'
            );

          // Background size animation
          gsap.from(h2, {
            backgroundSize: '200%',
            scrollTrigger: {
              trigger: secImmersive,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1
            }
          });
        }
      }
    }, container);

    return () => ctx.revert();
  }, [containerRef]);
}

// Navigation scroll behavior hook - hide when HeroSection is visible
export function useNavScroll(navRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const nav = navRef.current;
    if (!nav) return;

    const heroSection = document.getElementById('pageContent-sec-overview');
    if (!heroSection) return;

    // Use IntersectionObserver to detect when HeroSection is in view
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Hide nav when HeroSection is visible, show when it's not
        if (entry.isIntersecting) {
          nav.classList.add('is-hidden');
        } else {
          nav.classList.remove('is-hidden');
        }
      },
      {
        threshold: 0.1,
        rootMargin: '-50px 0px 0px 0px'
      }
    );

    observer.observe(heroSection);

    return () => {
      observer.disconnect();
    };
  }, [navRef]);
}

// Section visibility tracking for nav highlighting
export function useSectionHighlight(sectionIds: string[], onActiveChange: (activeId: string) => void) {
  const onActiveChangeRef = useRef(onActiveChange);
  onActiveChangeRef.current = onActiveChange;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateActiveSection = () => {
      const navOffset = 150;
      let activeSectionId = sectionIds[0];

      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const section = document.getElementById(sectionIds[i]);
        if (!section) continue;

        const rect = section.getBoundingClientRect();
        if (rect.top <= navOffset) {
          activeSectionId = sectionIds[i];
          break;
        }
      }

      const scrollBottom = window.scrollY + window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollBottom >= docHeight - 100) {
        activeSectionId = sectionIds.at(-1) || sectionIds[0];
      }

      onActiveChangeRef.current(activeSectionId);
    };

    updateActiveSection();

    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          updateActiveSection();
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, [sectionIds]);
}
