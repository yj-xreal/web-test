'use client';
import { useEffect, type RefObject } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onNearViewport } from '../media/nearViewport';
import '../animation/heroScreenTypes';

const ignorePlaybackFailure = () => undefined;

/**
 * The scrubbed film sits a full viewport below the hero, so the default
 * `NEAR_VIEWPORT_AHEAD` (150%) marks it near on first paint and drags its
 * download into the first-paint bandwidth window. Its HomeVideo `lazyWatch`
 * and the priming below share this tighter line so both agree on when the
 * assembly actually nears. The film itself lives in a `position: fixed` stage
 * that always covers the viewport, so the watch target is the scroll-driven
 * `[data-assembly]` container and this margin reaches *above* it — near fires
 * half a viewport before the stage fades in, not below it.
 */
export const ASSEMBLY_NEAR_VIEWPORT = '-50%';

export function useHeroAssembly(root: RefObject<HTMLElement | null>, activeRef: RefObject<number>) {
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const heroCopy = section.querySelector<HTMLElement>('[data-hero-copy]');
    const assemblyVideo = section.querySelector<HTMLVideoElement>('[data-assembly-video]');
    const assemblyScreenVideos = [...section.querySelectorAll<HTMLVideoElement>('[data-assembly-screen-video]')];
    if (!heroCopy || !assemblyVideo || !assemblyScreenVideos.length) return;
    const getActiveScreenVideo = () => section.querySelector<HTMLVideoElement>('[data-assembly-screen-video].is-active') ?? assemblyScreenVideos[0];
    const heroSlides = [...section.querySelectorAll<HTMLElement>('.immersive-slide')];
    const sequenceMask = section.querySelector('[data-hero-sequence-mask]');
    const heroWhiteout = document.querySelector('[data-hero-whiteout]');
    const heroBlur = section.querySelector('[data-hero-blur]');
    gsap.registerPlugin(ScrollTrigger);
    window.assemblyThreeScreenState = {
      active: false,
      glowIntensity: 0,
      wideProgress: 0,
      tiltDegrees: 0
    };
    const media = gsap.matchMedia();
    // The assembled setup lives one level above media.add so its callbacks stay
    // within the nesting budget; GSAP still owns the returned cleanup.
    const setupAssembly = (context: gsap.Context) => {
      const reduceMotion = !!context.conditions?.reduce;
      const abort = new AbortController();
      const ASSEMBLY_VIDEO_FPS = 30;
      const ASSEMBLY_FRAME_DURATION = 1 / ASSEMBLY_VIDEO_FPS;
      let seekFrame: number | undefined;
      let queuedTime = 0;
      const hasPendingVideoSeek = () => Math.abs(assemblyVideo.currentTime - queuedTime) >= ASSEMBLY_FRAME_DURATION * 0.5;
      const applyQueuedSeek = () => {
        seekFrame = undefined;
        if (assemblyVideo.seeking) {
          seekFrame = requestAnimationFrame(applyQueuedSeek);
          return;
        }
        if (!hasPendingVideoSeek()) return;
        assemblyVideo.currentTime = queuedTime;
      };
      const queueVideoSeek = (time: number) => {
        const maxTime = Math.max(0, assemblyVideo.duration - 0.001);
        const frameTime = Math.round(Math.min(time, maxTime) * ASSEMBLY_VIDEO_FPS) / ASSEMBLY_VIDEO_FPS;
        const nextTime = Math.min(frameTime, maxTime);
        if (Math.abs(nextTime - queuedTime) < 0.0001) return;
        queuedTime = nextTime;
        seekFrame ??= requestAnimationFrame(applyQueuedSeek);
      };
      const queueVideoSeekUpdate = (playhead: { time: number }) => () => queueVideoSeek(playhead.time);
      assemblyVideo.dataset.scrubFps = String(ASSEMBLY_VIDEO_FPS);
      assemblyVideo.dataset.scrubMode = 'frame-quantized';
      const ASSEMBLY_ANIMATION_START = 'top top';
      const ASSEMBLY_ANIMATION_END = 'bottom top';
      /* Keep the decoded background film and the screen's angle on the same scroll
   interval.  The remaining assembly runway is the intentional post-roll used
   for the mask fade and copy exit before the next section arrives. */
      const setupAssemblyVideoScrub = () => {
        let connected = false;
        const connectAssemblyVideo = () =>
          context.add(() => {
            if (connected) return;
            if (!Number.isFinite(assemblyVideo.duration) || assemblyVideo.duration <= 0) return;
            connected = true;
            assemblyVideo.pause();
            assemblyVideo.currentTime = 0;
            if (reduceMotion) return;
            const playhead = { time: 0 };
            gsap.to(playhead, {
              time: assemblyVideo.duration,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: '[data-assembly]',
                start: ASSEMBLY_ANIMATION_START,
                end: ASSEMBLY_ANIMATION_END,
                scrub: true
              },
              onUpdate: queueVideoSeekUpdate(playhead)
            });
          });
        if (assemblyVideo.readyState >= 1) connectAssemblyVideo();
        else assemblyVideo.addEventListener('loadedmetadata', connectAssemblyVideo, { once: true, signal: abort.signal });
      };
      setupAssemblyVideoScrub();
      /* iOS WebKit (Safari and Chrome alike) ignores preload and never paints a
   paused video that has not played, so the scroll-scrubbed film stayed blank
   however far it was seeked. One muted play/pause makes it decode; the stage
   is still hidden at that point. Low Power Mode rejects that autoplay, so
   retry on the first touch. That play also starts the film's download, so it
   must not run at page load — the film sits a full viewport below the hero
   and would steal first-paint bandwidth. Prime once the assembly nears the
   viewport (matching the HomeVideo `lazy` trigger), keeping the touchstart
   listener as the Low Power Mode retry. */
      let primingObserver: (() => void) | undefined;
      const setupPointerPriming = () => {
        if (!matchMedia('(pointer: coarse)').matches) return;
        let primed = false;
        let nearAssembly = false;
        const markPrimed = () => {
          if (primed) return;
          primed = true;
          assemblyVideo.pause();
          assemblyVideo.currentTime = queuedTime;
          window.removeEventListener('touchstart', primeAssemblyVideo);
        };
        const primeAssemblyVideo = () => {
          if (primed || !nearAssembly) return;
          assemblyVideo.play().then(markPrimed).catch(ignorePlaybackFailure);
        };
        window.addEventListener('touchstart', primeAssemblyVideo, { passive: true, signal: abort.signal });
        primingObserver = onNearViewport(
          // The film video lives in a fixed stage whose rect never leaves the
          // viewport; the scroll-driven assembly container is the real signal.
          assemblyVideo.closest('[data-assembly]') ?? assemblyVideo,
          () => {
            nearAssembly = true;
            primeAssemblyVideo();
          },
          ASSEMBLY_NEAR_VIEWPORT
        );
      };
      setupPointerPriming();
      const setupCopyReveal = () => {
        /* The copy is server-rendered visible (see .immersive-copy in the
     stylesheet), so it paints with the first frame and can carry LCP; nothing
     here starts from opacity 0. The parts only rise into place and the title
     runs its gradient sweep alongside, so the copy is never hidden after it
     has painted. */
        const copyParts = heroCopy.querySelectorAll('h1,p,[data-hero-actions]');
        const gradientLines = heroCopy.querySelectorAll('[data-gradient-line]');
        gsap.set(copyParts, { y: 26 });
        gsap.set(gradientLines, { '--bg-progress': 30 });
        const copyReveal = gsap.timeline({
          delay: 0.15
        });
        copyReveal.to(
          copyParts,
          {
            y: 0,
            duration: 0.75,
            stagger: 0.12,
            ease: 'power2.out'
          },
          0
        );
        copyReveal.to(
          gradientLines,
          {
            '--bg-progress': 100,
            duration: 0.8,
            stagger: 0.12,
            ease: 'power1.inOut'
          },
          0
        );
        if (sequenceMask) {
          /* Darken the backdrop as the copy settles in, on the same timeline. */
          gsap.set(sequenceMask, { autoAlpha: 0 });
          copyReveal.to(sequenceMask, { autoAlpha: 0.4, duration: 0.9, ease: 'power1.out' }, 0);
          /* Hold the mask while the copy begins its exit. The copy reaches roughly
       -160% at bottom 120%; only then does the mask drop away quickly. */
          gsap.fromTo(
            sequenceMask,
            { autoAlpha: 0.4 },
            {
              autoAlpha: 0,
              ease: 'power1.inOut',
              immediateRender: false,
              scrollTrigger: {
                trigger: '.immersive-hero',
                start: 'bottom 300%',
                end: 'bottom 220%',
                scrub: true,
                invalidateOnRefresh: true
              }
            }
          );
        }
      };
      const setupCompactScreenMotion = () => {
        /* Phones: a near full-bleed screen with a shallower pitch and less
     upward travel, so the tilted panel stays readable below the header. */
        const isPhone = matchMedia('(max-width:700px)').matches;
        /* Phones use a shallower final pitch so the parked screen stays large. */
        const screenTiltMax = isPhone ? 68 : 72;
        const tiltForProgress = (progress: number) => screenTiltMax * Math.min(1, Math.max(0, progress));
        const screenLiftPercent = isPhone ? -68 : -60;
        const compactScreen = isPhone
          ? {
              left: () => innerWidth * -0.3,
              top: () => innerHeight * 0.15,
              width: () => innerWidth * 1.6,
              height: () => (innerWidth * 1.6 * 9) / 16
            }
          : {
              left: () => innerWidth * 0.11,
              top: () => innerHeight * 0.11,
              width: () => innerWidth * 0.78,
              height: () => (innerWidth * 0.78 * 9) / 16
            };
        /* The frame is laid out as the 16:9 box that covers its stage, so the
     compact screen (also 16:9) is reached with a uniform scale. The move runs
     through transform only: a left/top/width/height tween is scored as
     cumulative layout shift. The box rests centred in the stage, so the
     translate is measured from that rest position and the scale pivots on the
     bottom centre the stylesheet sets. */
        const heroFrameCompact = () => {
          const frame = section.querySelector<HTMLElement>('[data-hero-video-frame]');
          const stage = frame?.parentElement;
          const stageWidth = stage?.clientWidth || innerWidth;
          const stageHeight = stage?.clientHeight || innerHeight;
          const boxWidth = frame?.offsetWidth || stageWidth;
          const boxHeight = frame?.offsetHeight || stageHeight;
          const targetWidth = isPhone ? innerWidth * 1.6 : innerWidth * 0.78;
          const scale = targetWidth / boxWidth;
          const targetLeft = isPhone ? innerWidth * -0.3 : innerWidth * 0.11;
          const targetTop = isPhone ? innerHeight * 0.15 : innerHeight * 0.11;
          const boxLeft = (stageWidth - boxWidth) / 2;
          const boxTop = (stageHeight - boxHeight) / 2;
          return {
            scale,
            x: targetLeft - boxLeft - (1 - scale) * (boxWidth / 2),
            y: targetTop - boxTop - (1 - scale) * boxHeight,
            /* Keep the 20px on-screen corner radius while the box scales down. */
            borderRadius: 20 / scale
          };
        };
        gsap.fromTo(
          '[data-hero-video-frame]',
          { x: 0, y: 0, scale: 1, borderRadius: 0 },
          {
            x: () => heroFrameCompact().x,
            y: () => heroFrameCompact().y,
            scale: () => heroFrameCompact().scale,
            borderRadius: () => heroFrameCompact().borderRadius,
            ease: 'none',
            scrollTrigger: {
              trigger: '[data-assembly]',
              start: 'top 55%',
              end: 'top top',
              scrub: true,
              invalidateOnRefresh: true
            }
          }
        );
        /* Keep the incoming screen layer on the exact same size path as the hero
     frame.  This removes the small scale/position jump that was visible when
     the Three.js surface took over at the rotation boundary. */
        const fullScreen = {
          left: 0,
          top: 0,
          width: '100vw',
          // Fill the assembly stage, which spans the large viewport like the
          // hero media, so the handoff does not jump by a mobile toolbar.
          height: '100%'
        };
        gsap.fromTo('[data-assembly-screen]', fullScreen, {
          ...compactScreen,
          borderRadius: 20,
          ease: 'none',
          scrollTrigger: {
            trigger: '[data-assembly]',
            start: 'top 55%',
            end: 'top top',
            scrub: true,
            invalidateOnRefresh: true
          }
        });
        return { isPhone, screenLiftPercent, tiltForProgress };
      };
      const setupScreenScrollMotion = (isPhone: boolean, screenLiftPercent: number, tiltForProgress: (progress: number) => number) => {
        gsap.fromTo(
          '[data-hero-video-frame]',
          {
            rotationX: 0,
            yPercent: 0,
            transformPerspective: 1000,
            transformOrigin: '50% 100%'
          },
          {
            rotationX: -72,
            yPercent: -80,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: '[data-assembly]',
              start: ASSEMBLY_ANIMATION_START,
              end: ASSEMBLY_ANIMATION_END,
              scrub: true
            }
          }
        );
        const syncAssemblyScreenShape = (progress: number) => {
          const wideProgress = Math.min(1, Math.max(0, progress));
          window.assemblyThreeScreenState.wideProgress = wideProgress;
          window.assemblyThreeScreen?.setWideProgress(wideProgress);
        };
        const syncAssemblyScreenTilt = (progress: number) => {
          const tiltDegrees = tiltForProgress(progress);
          window.assemblyThreeScreenState.tiltDegrees = tiltDegrees;
          window.assemblyThreeScreen?.setTiltDegrees(tiltDegrees);
        };
        /* The screen pitch now happens inside the same Three.js projection as its
     cylindrical bend. Keep the DOM layer flat and use it only for the upward
     page movement; tilting the already-rendered canvas was what made both
     horizontal edges cave inward together. */
        gsap.fromTo(
          '[data-assembly-screen]',
          { rotationX: 0, yPercent: 0 },
          {
            rotationX: 0,
            yPercent: screenLiftPercent,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: '[data-assembly]',
              start: ASSEMBLY_ANIMATION_START,
              end: ASSEMBLY_ANIMATION_END,
              scrub: true
            }
          }
        );
        const screenTiltStage = { progress: 0 };
        gsap.to(screenTiltStage, {
          progress: 1,
          ease: 'power2.out',
          onUpdate: () => syncAssemblyScreenTilt(screenTiltStage.progress),
          scrollTrigger: {
            trigger: '[data-assembly]',
            start: ASSEMBLY_ANIMATION_START,
            end: ASSEMBLY_ANIMATION_END,
            scrub: true,
            onRefresh: () => syncAssemblyScreenTilt(screenTiltStage.progress),
            onLeave: () => syncAssemblyScreenTilt(1),
            onLeaveBack: () => syncAssemblyScreenTilt(0)
          }
        });
        /* Stage 1: while the screen rotates, move the copy part-way upward but keep
     the surface flat at 16:9. */
        gsap.fromTo(
          '[data-hero-copy]',
          { yPercent: 0, autoAlpha: 1 },
          {
            yPercent: isPhone ? -15 : -40,
            autoAlpha: 1,
            ease: 'power2.out',
            immediateRender: false,
            scrollTrigger: {
              trigger: '[data-assembly]',
              // Phones: the lift runs over the same scroll span, with the
              // same easing, as the scrubbed background film, so the copy
              // and the film move together.
              start: isPhone ? ASSEMBLY_ANIMATION_START : 'top -8%',
              end: ASSEMBLY_ANIMATION_END,
              scrub: true,
              invalidateOnRefresh: true
            }
          }
        );
        /* Stage 2: keep the copy parked at -40%; only the independent progress
     driver continues, expanding and curving the screen after rotation. */
        const wideStage = { progress: 0 };
        gsap.to(wideStage, {
          progress: 1,
          ease: 'none',
          onUpdate: () => syncAssemblyScreenShape(wideStage.progress),
          scrollTrigger: {
            trigger: '.immersive-hero',
            start: 'bottom 160%',
            end: 'bottom 100%',
            scrub: true,
            invalidateOnRefresh: true,
            onRefresh: self => syncAssemblyScreenShape(self.progress),
            onLeave: () => syncAssemblyScreenShape(1),
            onLeaveBack: () => syncAssemblyScreenShape(0)
          }
        });
        const threeScreenGlow = { intensity: 0 };
        gsap.to(threeScreenGlow, {
          intensity: 0.15,
          ease: 'none',
          onUpdate: () => {
            window.assemblyThreeScreenState.glowIntensity = threeScreenGlow.intensity;
            window.assemblyThreeScreen?.setGlowIntensity(threeScreenGlow.intensity);
          },
          scrollTrigger: {
            trigger: '[data-assembly]',
            start: ASSEMBLY_ANIMATION_START,
            end: ASSEMBLY_ANIMATION_END,
            scrub: true
          }
        });
      };
      const setupStageVisibility = () => {
        ScrollTrigger.create({
          trigger: '[data-assembly]',
          start: 'top top',
          end: 'bottom bottom',
          onLeaveBack: () => heroCopy.style.setProperty('--hero-copy-follow-y', '0px')
        });
        gsap.fromTo(
          '[data-assembly-video]',
          { autoAlpha: 0, scale: 1.015 },
          {
            autoAlpha: 1,
            scale: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: '[data-assembly]',
              start: 'top top',
              end: '+=25%',
              scrub: true
            }
          }
        );
        /* Keep the finished assembly visible until the hero itself leaves the
     viewport. The lineup can then cover it at the exact handoff point,
     instead of exposing a blank frame one viewport too early. */
        ScrollTrigger.create({
          trigger: '[data-assembly]',
          start: 'top 60%',
          endTrigger: '.immersive-hero',
          end: 'bottom top',
          onEnter: () => {
            assemblyVideo.pause();
            assemblyVideo.currentTime = 0;
            gsap.set('[data-assembly-stage]', { autoAlpha: 1 });
          },
          onEnterBack: () => {
            gsap.set('[data-assembly-stage]', { autoAlpha: 1 });
            window.assemblyThreeScreenState.active = true;
            window.assemblyThreeScreen?.setActive(true);
          },
          onLeaveBack: () => {
            gsap.set('[data-assembly-stage]', { autoAlpha: 0 });
            window.assemblyThreeScreenState.active = false;
            window.assemblyThreeScreen?.setActive(false);
          },
          onLeave: () => {
            gsap.set('[data-assembly-stage]', { autoAlpha: 0 });
            window.assemblyThreeScreenState.active = false;
            window.assemblyThreeScreen?.setActive(false);
          }
        });
      };
      const setupScreenHandoff = () => {
        const syncHeroVideoToScreen = () => {
          const heroVideo = heroSlides[activeRef.current]?.querySelector('video');
          const assemblyScreenVideo = getActiveScreenVideo();
          if (!heroVideo || !assemblyScreenVideo) return;
          if (Number.isFinite(heroVideo.currentTime) && Number.isFinite(assemblyScreenVideo.duration) && assemblyScreenVideo.duration > 0) {
            const maxTime = Math.max(0, assemblyScreenVideo.duration - 0.001);
            assemblyScreenVideo.currentTime = Math.min(heroVideo.currentTime, maxTime);
          }
          assemblyScreenVideo.play().catch(ignorePlaybackFailure);
        };
        const alignHeroVideoToScreen = () => {
          const heroVideo = heroSlides[activeRef.current]?.querySelector('video');
          const assemblyScreenVideo = getActiveScreenVideo();
          if (!heroVideo || !assemblyScreenVideo) return;
          if (!Number.isFinite(heroVideo.currentTime) || !Number.isFinite(assemblyScreenVideo.duration) || assemblyScreenVideo.duration <= 0) return;
          /* During the short overlap, keep both sources on the same decoded frame
       so a content change cannot be mistaken for a geometry misalignment. */
          const maxTime = Math.max(0, assemblyScreenVideo.duration - 0.001);
          if (Math.abs(heroVideo.currentTime - assemblyScreenVideo.currentTime) > 1 / 48) {
            assemblyScreenVideo.currentTime = Math.min(heroVideo.currentTime, maxTime);
          }
        };
        /* Cross-fade over the last 6% of the compacting phase instead of switching
     visibility at one scroll coordinate.  The screen is activated at the
     start of this handoff so its WebGL frame is already warm when it becomes
     visible. */
        const handoffStart = 'top 6%';
        gsap.fromTo(
          '[data-assembly-screen]',
          { autoAlpha: 0 },
          {
            autoAlpha: 1,
            ease: 'none',
            onUpdate: alignHeroVideoToScreen,
            scrollTrigger: {
              trigger: '[data-assembly]',
              start: handoffStart,
              end: 'top top',
              scrub: true,
              invalidateOnRefresh: true
            }
          }
        );
        gsap.fromTo(
          '[data-hero-media]',
          { autoAlpha: 1 },
          {
            autoAlpha: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: '[data-assembly]',
              start: handoffStart,
              end: 'top top',
              scrub: true,
              invalidateOnRefresh: true
            }
          }
        );
        ScrollTrigger.create({
          trigger: '[data-assembly]',
          start: handoffStart,
          end: 'top top',
          onEnter: () => {
            syncHeroVideoToScreen();
            window.assemblyThreeScreenState.active = true;
            window.assemblyThreeScreen?.setActive(true);
          },
          onEnterBack: () => {
            syncHeroVideoToScreen();
            window.assemblyThreeScreenState.active = true;
            window.assemblyThreeScreen?.setActive(true);
          },
          onLeaveBack: () => {
            gsap.set('[data-assembly-screen]', { autoAlpha: 0 });
            gsap.set('[data-hero-media]', { autoAlpha: 1 });
            window.assemblyThreeScreenState.active = false;
            window.assemblyThreeScreen?.setActive(false);
          }
        });
      };
      const setupHeroWhiteout = () => {
        /* As the product lineup rises over the hero, dissolve the remaining hero
     into a soft backdrop blur and a white field that travels
     upward from the bottom. The whiteout stays beneath the lineup's z-index
     so product content remains crisp while the uncovered hero resolves to
     white without exposing blurred dark edges. */
        const productLineup = document.querySelector('#lineup');
        if (heroWhiteout && heroBlur && productLineup) {
          /* Start a little before the lineup touches the viewport bottom. The layer
       is still physically attached to the lineup's top edge, so the early
       haze and the product page remain on one shared scroll coordinate. */
          const whiteoutTimeline = gsap.timeline({
            scrollTrigger: {
              trigger: productLineup,
              start: 'top 120%',
              end: 'top top',
              scrub: true,
              invalidateOnRefresh: true
            }
          });
          /* Keep the connector at the lineup edge fully opaque. Transparency lives
       only in the upper feather, so the white extension reads as one surface
       with the incoming product page. */
          whiteoutTimeline.set(
            heroWhiteout,
            {
              autoAlpha: 0,
              backdropFilter: 'blur(0px)',
              '--whiteout-solid': '16%',
              '--whiteout-fade': '58%',
              '--whiteout-arc': '30%'
            },
            0
          );
          whiteoutTimeline.set(heroBlur, { backdropFilter: 'blur(0px)' }, 0);
          whiteoutTimeline.to(heroWhiteout, { autoAlpha: 1, duration: 0.04, ease: 'power1.out' }, 0);
          whiteoutTimeline.to(
            heroWhiteout,
            {
              backdropFilter: 'blur(0px)',
              '--whiteout-solid': '100%',
              '--whiteout-fade': '100%',
              '--whiteout-arc': '70%',
              duration: 0.96,
              ease: 'power1.inOut'
            },
            0.04
          );
          whiteoutTimeline.to(
            heroBlur,
            {
              backdropFilter: 'blur(34px)',
              duration: 1,
              ease: 'power1.inOut'
            },
            0
          );
        }
      };
      /* The scroll theatre builds about sixteen ScrollTriggers, which is heavy
   enough to compete with hydration and the hero's first paint. It is deferred
   to the frame after that paint, while the copy reveal stays synchronous so
   the copy's own entrance is never late. Whatever has been scrolled in the
   meantime is picked up by ScrollTrigger as each trigger is created. */
      let theatreFrame: number | undefined;
      const runScrollTheatre = () =>
        context.add(() => {
          const { isPhone, screenLiftPercent, tiltForProgress } = setupCompactScreenMotion();
          setupScreenScrollMotion(isPhone, screenLiftPercent, tiltForProgress);
          setupStageVisibility();
          setupScreenHandoff();
          setupHeroWhiteout();
        });
      const scheduleScrollTheatre = () => {
        /* Two frames: the first one lets the browser paint the copy that is
     already in the SSR markup, the second builds the theatre once that paint
     is on screen. */
        theatreFrame = requestAnimationFrame(() => {
          theatreFrame = requestAnimationFrame(() => {
            theatreFrame = undefined;
            runScrollTheatre();
          });
        });
      };
      if (!reduceMotion) {
        setupCopyReveal();
        scheduleScrollTheatre();
      }

      return () => {
        abort.abort();
        primingObserver?.();
        if (seekFrame !== undefined) cancelAnimationFrame(seekFrame);
        if (theatreFrame !== undefined) cancelAnimationFrame(theatreFrame);
        assemblyVideo.pause();
        window.assemblyThreeScreen?.setActive(false);
      };
    };
    media.add(
      {
        reduce: '(prefers-reduced-motion: reduce)',
        motion: '(prefers-reduced-motion: no-preference)'
      },
      context => setupAssembly(context)
    );
    return () => media.revert();
  }, [root, activeRef]);
}
