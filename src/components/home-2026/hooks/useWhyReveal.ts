'use client';
import { useEffect, type RefObject } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { mountHairline, type MountedFigure } from '../animation/hairlineFigures';

/** Scroll time per fact; the timeline runs three of these. */
const SEG = 1.2;
type World = [number, number, number];

/**
 * Where scroll holds the pointer over each figure, for progress t through its
 * fact. World points of the figures in public/hairline, so a change there
 * changes these too.
 */
const DRIVE: ((t: number) => World | null)[] = [
  // unbox: the pointer comes in from the plinth's edge to the box, which opens
  // in step with it (the figure's reach is 36; its opening goes with distance²)
  t => (t <= 0 ? null : [80 + Math.round(36 * Math.sqrt(1 - t)), 19, 0]),
  // podium: up the stack, one year's puck at a time, the latest last
  t => {
    const k = Math.min(8, Math.floor(t * 9));
    return [51, 16, 38 + k * 4.4 + 2.2];
  },
  // stacks: the count goes up a stack at a time, the far row then the near
  t => {
    const n = Math.min(13, Math.floor(t * 14));
    const c = n % 7,
      r = Math.floor(n / 7);
    return [2 + c * 13.5 + 6.75, 2 + r * 27 + 13.5, 52.5];
  }
];

/**
 * Pinned, scroll-scrubbed sequence: one fact at a time, the title line that
 * the fact answers stays in ink. Each fact has its own Hairline figure, and
 * the scroll plays its pointer — 2019 opens the box the first pair came in;
 * #1 lifts each of nine years from the stack on the podium's top step; 700K
 * fills the plinth with that same box, a stack at a time. On exit
 * the frame lifts away so the optics heading arrives on clean paper.
 */
export function useWhyReveal(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    gsap.registerPlugin(ScrollTrigger);
    const q = <T extends Element = HTMLElement>(selector: string) => Array.from(section.querySelectorAll<T>(selector));

    // Mounted whatever the motion preference: with less motion they rest.
    const stages = q('[data-why-hl]');
    const mounted: (MountedFigure | null)[] = stages.map(() => null);
    let alive = true;
    stages.forEach((stage, i) => {
      mountHairline(stage, stage.dataset.whyHl ?? '')
        .then(figure => {
          if (!alive) return figure.destroy();
          mounted[i] = figure;
          // The figures not yet in view wait in the pose their fact starts
          // from, so the stacks are already counted down to one when they
          // fade in, and build from there.
          if (i > 0) drive(i, 0);
        })
        .catch(error => console.warn(error));
    });
    const drive = (i: number, t: number) => {
      const figure = mounted[i];
      if (!figure) return;
      const at = DRIVE[i](Math.min(1, Math.max(0, t)));
      if (at) figure.point(at);
      else figure.leave();
    };
    // GSAP's onUpdate takes no arguments, so wrap the indexed painters here
    // rather than one callback level deeper.
    const driveUpdate = (i: number, p: { t: number }) => () => drive(i, p.t);
    const paintUpdate = (paint: (i: number) => void, i: number) => () => paint(i);

    const media = gsap.matchMedia();
    media.add(
      '(prefers-reduced-motion: no-preference)',
      () => {
        const frame = section.querySelector('[data-why-frame]');
        const figures = q('[data-why-figure]');
        const caption = (i: number) => figures[i].querySelector('[data-why-caption]');
        // Each fact is one sentence at the title tier, and it carries the
        // shared sweep itself, so it is a single leaf element: a transformed
        // child would drop out of the clip mask.
        const value = (i: number) => figures[i].querySelector<HTMLElement>('[data-why-value]');

        const values = figures.map((_, i) => value(i)).filter((el): el is HTMLElement => Boolean(el));
        // 手机端（与组件 SCSS 的 width <= 760px 断点一致）跳过扫色 class：
        // Chromium 在手机宽度的 sticky 合成层里不会随 --title-reveal-progress
        // 重新光栅化 background-clip: text 渐变，文案会冻结在中间蓝灰色（PC 端
        // 定格为墨色）。不挂 class 就不生成该图层，文案直接以 CSS 里的墨色上屏，
        // 与 PC 端最终颜色一致；上下场的位移与透明度动画不受影响。
        const sweep = typeof window !== 'undefined' && window.matchMedia('(width <= 760px)').matches ? [] : values;
        sweep.forEach(el => el.classList.add('is-title-reveal-ready'));
        gsap.set(values, { '--title-reveal-progress': 30 });
        // Facts two and three wait below the mask; the reel carries them up.
        gsap.set(value(1), { yPercent: 120 });
        gsap.set(value(2), { yPercent: 120 });
        figures.slice(1).forEach((_, k) => gsap.set(caption(k + 1), { autoAlpha: 0, y: 14 }));
        // Facts two and three are hidden by the timeline, and they share a
        // grid cell with the first: mark the section armed only once those
        // offsets sit in the DOM, so the CSS fallback covers the unarmed gap.
        section.dataset.whyArmed = '';

        // Marks the fact on screen; nothing styles it, the homepage check reads it.
        let active = -1;
        const setActive = (index: number) => {
          if (index === active) return;
          active = index;
          for (let j = 0; j < figures.length; j += 1) {
            figures[j].classList.toggle('is-active', j === index);
          }
        };
        setActive(0);

        // The first sentence answers to two triggers: the approach brings it
        // in, the pinned timeline reels it out. Each tweens its own half of
        // this proxy and one painter combines them, so the result never
        // depends on which trigger renders last — on a reload mid-section
        // both scrub at once, and the approach used to paint 2019 back over
        // the fact on screen.
        // Painted with plain style writes, not gsap.set: these updates also
        // fire inside ScrollTrigger.refresh(), where GSAP renders new
        // zero-duration tweens as reverts and a set strips the inline sweep.
        // A refresh also rewinds the tweens to 0 (painting that) and then
        // restores their progress without callbacks, so the proxy is repainted
        // once every refresh settles.
        const first = { y: 40, alpha: 0, sweep: 30, outY: 0, outAlpha: 1 };
        const paintFirst = () => {
          const el = value(0);
          if (!el) return;
          const alpha = first.alpha * first.outAlpha;
          el.style.transform = `translate(0px, ${first.y + first.outY}%)`;
          el.style.opacity = String(alpha);
          el.style.visibility = alpha > 0 ? 'inherit' : 'hidden';
          el.style.setProperty('--title-reveal-progress', String(first.sweep));
        };
        paintFirst();
        ScrollTrigger.addEventListener('refresh', paintFirst);

        const timeline = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.5,
            invalidateOnRefresh: true
          },
          onUpdate: () => {
            setActive(Math.min(figures.length - 1, Math.floor(timeline.time() / SEG)));
          }
        });
        // Hold the timeline at one SEG per fact, so the scroll spent on each
        // stays the same whatever tweens it carries.
        timeline.to({}, { duration: figures.length * SEG }, 0);
        const captionSwap = (from: number, to: number, at: number) =>
          timeline.to(caption(from), { autoAlpha: 0, y: -14, duration: 0.18 }, at).to(caption(to), { autoAlpha: 1, y: 0, duration: 0.22 }, at + 0.26);

        // Each figure's pointer follows its own stretch of the timeline. The
        // proxies are kept (plays) so a ScrollTrigger refresh can replay them:
        // a refresh rewinds the scrub to 0 (painting the rewind) and then
        // restores the progress without callbacks, so anything painted by
        // hand in an onUpdate — like the drives here — stays wound to 0 until
        // repainted once the refresh settles (same as paintFirst below).
        const plays: { i: number; p: { t: number } }[] = [];
        const play = (i: number, from: number, duration: number) => {
          const p = { t: 0 };
          plays.push({ i, p });
          timeline.to(p, { t: 1, duration, onUpdate: driveUpdate(i, p) }, from);
        };
        // One figure in view at a time. The three share one plinth, so it
        // stays put: only what stands on it rises and fades. The swap runs in
        // sequence — the outgoing figure is gone before the next one rises in
        // from below — since line art cross-faded reads as two drawings laid
        // over each other. Each stage carries --why-body-* for its figure's
        // group (the drift in viewBox units), since a figure may mount after
        // the timeline is built. A proxy per stage is tweened and painted, as
        // with the first sentence: GSAP does not rewind a tweened custom
        // property reliably.
        const bodies = stages.map((_, i) => (i === 0 ? { a: 1, y: 0 } : { a: 0, y: 24 }));
        const paintBody = (i: number) => {
          stages[i].style.setProperty('--why-body-alpha', String(bodies[i].a));
          stages[i].style.setProperty('--why-body-y', String(bodies[i].y));
        };
        stages.forEach((_, i) => paintBody(i));
        // The bodies and the drives are hand-painted like the first sentence,
        // so a refresh needs the same repaint: the scrub tweens restore
        // silently and would leave the figures in the pose the rewind painted
        // — unbox back on the plinth, its pointer gone.
        const paintScrub = () => {
          for (let i = 0; i < stages.length; i += 1) paintBody(i);
          for (const { i, p } of plays) drive(i, p.t);
        };
        ScrollTrigger.addEventListener('refresh', paintScrub);
        const figureSwap = (from: number, to: number, at: number) =>
          timeline
            .fromTo(
              bodies[from],
              { a: 1, y: 0 },
              { a: 0, y: -24, duration: 0.22, ease: 'power2.in', immediateRender: false, onUpdate: paintUpdate(paintBody, from) },
              at
            )
            .fromTo(
              bodies[to],
              { a: 0, y: 24 },
              { a: 1, y: 0, duration: 0.3, ease: 'power2.out', immediateRender: false, onUpdate: paintUpdate(paintBody, to) },
              at + 0.24
            );

        // 2019: the box opens as the stage pins, and stays open.
        play(0, 0, SEG * 0.6);

        // 2019 → #1: the first sentence reels up and out, the next one reels
        // in through its sweep.
        let at = SEG - 0.22;
        timeline
          .to(
            first,
            {
              outY: -120,
              outAlpha: 0,
              duration: 0.3,
              ease: 'power2.in',
              onUpdate: paintFirst
            },
            at
          )
          .to(value(1), { yPercent: 0, duration: 0.34, ease: 'expo.out' }, at + 0.2)
          .to(value(1), { '--title-reveal-progress': 100, duration: 0.52, ease: 'power1.inOut' }, at + 0.2);
        captionSwap(0, 1, at);
        figureSwap(0, 1, at);

        // Nine years, lifted from the stack one after another.
        play(1, SEG + 0.05, SEG * 0.75);

        // #1 → 700K: the same reel, one step further along.
        at = 2 * SEG - 0.22;
        timeline
          .to(value(1), { yPercent: -120, autoAlpha: 0, duration: 0.24, ease: 'power2.in' }, at)
          .to(value(2), { yPercent: 0, duration: 0.3, ease: 'power3.out' }, at + 0.16)
          .to(value(2), { '--title-reveal-progress': 100, duration: 0.52, ease: 'power1.inOut' }, at + 0.16);
        captionSwap(1, 2, at);
        figureSwap(1, 2, at);

        // Fourteen stacks, counted up in turn.
        play(2, 2 * SEG + 0.05, SEG * 0.8);

        // The first sentence arrives on the same rail as the other two: its
        // rise and sweep are scrubbed by the scroll, so all three facts track
        // the wheel rather than a timer — stop halfway and the sentence holds
        // its half-swept state, exactly like the two after it. The window runs
        // from the section top at 30% of the viewport to the pin, so most of
        // the reveal plays while the sentence is already on screen.
        const approach = {
          trigger: section,
          start: 'top 30%',
          end: 'top top',
          scrub: 0.5,
          invalidateOnRefresh: true
        };
        gsap.to(first, {
          y: 0,
          alpha: 1,
          duration: 0.9,
          ease: 'power3.out',
          onUpdate: paintFirst,
          scrollTrigger: { ...approach }
        });
        gsap.to(first, {
          sweep: 100,
          duration: 1.2,
          ease: 'power1.inOut',
          onUpdate: paintFirst,
          scrollTrigger: { ...approach }
        });
        // Entrances go on the wrappers: the timeline owns the stages and the
        // captions, and an entrance firing late must not undo its fades.
        gsap.from(section.querySelector('[data-why-hairline]'), {
          autoAlpha: 0,
          y: 32,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: section, start: 'top 40%', once: true }
        });
        // The first caption's entrance only plays while its fact is still on
        // screen: a reload past the first swap must not fade it back in over
        // the caption the timeline is showing.
        ScrollTrigger.create({
          trigger: section,
          start: 'top 5%',
          once: true,
          onEnter: () => {
            const main = timeline.scrollTrigger;
            if (main && main.progress * timeline.duration() >= SEG - 0.22) return;
            gsap.from(caption(0) ?? [], {
              autoAlpha: 0,
              y: 18,
              duration: 0.8,
              ease: 'power3.out'
            });
          }
        });

        if (frame) {
          gsap.to(frame, {
            yPercent: -8,
            autoAlpha: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'bottom bottom',
              end: 'bottom 40%',
              scrub: true,
              invalidateOnRefresh: true
            }
          });
        }

        return () => {
          for (const figure of figures) figure.classList.remove('is-active');
          for (const el of values) el.classList.remove('is-title-reveal-ready');
          ScrollTrigger.removeEventListener('refresh', paintFirst);
          ScrollTrigger.removeEventListener('refresh', paintScrub);
          // The first sentence is painted by hand, so the context revert
          // does not clear it.
          value(0)?.style.removeProperty('transform');
          value(0)?.style.removeProperty('opacity');
          value(0)?.style.removeProperty('visibility');
          value(0)?.style.removeProperty('--title-reveal-progress');
          delete section.dataset.whyArmed;
          for (const stage of stages) {
            stage.style.removeProperty('--why-body-alpha');
            stage.style.removeProperty('--why-body-y');
          }
        };
      },
      section
    );
    return () => {
      media.revert();
      alive = false;
      mounted.forEach(figure => figure?.destroy());
    };
  }, [root]);
}
