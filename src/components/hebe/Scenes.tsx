'use client';

import React, { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Hebe_Scene_Watch_BG_Desktop,
  Hebe_Scene_Watch_BG_Mobile,
  Hebe_Scene_Gaming_BG_Desktop,
  Hebe_Scene_Gaming_BG_Mobile,
  Hebe_Scene_Work_BG_Desktop,
  Hebe_Scene_Work_BG_Mobile
} from '@/constants/images/hebe';

type SceneId = 'gaming' | 'work' | 'watch';

/** 桌面端（≥768px）滚动时间轴：背景交叉淡入 + Ken Burns 缓速放大，标题淡入淡出，指示条联动 */
function createScenesTimeline(scope: React.RefObject<HTMLElement | null>, indicatorEls: (HTMLDivElement | null)[], sceneCount: number) {
  return gsap.context(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 768px)', () => {
      const bgEls = gsap.utils.toArray<HTMLElement>('[data-scene-bg]');
      const titleEls = gsap.utils.toArray<HTMLElement>('[data-scene-title]');
      const dotEls = indicatorEls.filter(Boolean) as HTMLDivElement[];

      // 初始态：仅场景 1 可见
      bgEls.forEach((el, i) => gsap.set(el, { opacity: i === 0 ? 1 : 0, scale: 1 }));
      titleEls.forEach((el, i) => gsap.set(el, { opacity: i === 0 ? 1 : 0 }));
      dotEls.forEach((el, i) => gsap.set(el, { width: i === 0 ? 34 : 8, backgroundColor: i === 0 ? '#ffffff' : '#5a5a5a' }));

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: scope.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.5
        }
      });

      // 每个场景占据等长时间轴段；场景 2/3 在各自段首入场
      for (let i = 1; i < sceneCount; i++) {
        const segStart = i - 1 + 0.25; // 段首 25% 处开始过渡
        // 背景：上一层淡出，本层淡入并 Ken Burns 放大
        tl.to(bgEls[i - 1], { opacity: 0, duration: 0.5 }, segStart)
          .fromTo(bgEls[i], { opacity: 0, scale: 1 }, { opacity: 1, duration: 0.5 }, segStart)
          .to(bgEls[i], { scale: 1.05, duration: 1.25, ease: 'none' }, segStart)
          // 标题：纯淡入淡出，无位移
          .to(titleEls[i - 1], { opacity: 0, duration: 0.5 }, segStart)
          .fromTo(titleEls[i], { opacity: 0 }, { opacity: 1, duration: 0.5 }, segStart)
          // 指示条：胶囊位置切换
          .to(dotEls[i - 1], { width: 8, backgroundColor: '#5a5a5a', duration: 0.3 }, segStart)
          .to(dotEls[i], { width: 34, backgroundColor: '#ffffff', duration: 0.3 }, segStart);
      }
    });
  }, scope);
}

/**
 * 第 6 屏：观影 / 游戏 / 办公 三场景
 * 桌面：外层 300vh + 内层 sticky 吸顶，滚动进度经 ScrollTrigger scrub 驱动 timeline：
 *      背景交叉淡入 + Ken Burns 缓速放大，标题淡入淡出，底部指示条联动。
 * 移动端：静态三段纵列（标题 + 340×190 图上下堆叠，间距 50/10），无滚动动画。
 */
export default function Scenes() {
  const t = useTranslations('HebePage');
  const sectionRef = useRef<HTMLElement>(null);
  const indicatorRefs = useRef<(HTMLDivElement | null)[]>([]);

  const scenes: { id: SceneId; desktop: string; mobile: string; title: string }[] = [
    {
      id: 'watch',
      desktop: Hebe_Scene_Watch_BG_Desktop,
      mobile: Hebe_Scene_Watch_BG_Mobile,
      title: t('hebe_scene_watch_title')
    },
    {
      id: 'gaming',
      desktop: Hebe_Scene_Gaming_BG_Desktop,
      mobile: Hebe_Scene_Gaming_BG_Mobile,
      title: t('hebe_scene_gaming_title')
    },
    {
      id: 'work',
      desktop: Hebe_Scene_Work_BG_Desktop,
      mobile: Hebe_Scene_Work_BG_Mobile,
      title: t('hebe_scene_work_title')
    }
  ];

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const ctx = createScenesTimeline(sectionRef, indicatorRefs.current, scenes.length);

    return () => ctx.revert();
  }, [scenes.length]);

  return (
    /* 埋点 wrapper：mobile/desktop 双根 section 共用一个 DOM id，供 useSectionTracker 定位 */
    <div id="hebe-scenes">
      {/* 移动端：静态三段纵列 */}
      <section className="md:hidden flex flex-col gap-[50px] bg-black px-[25px] py-[40px]">
        {scenes.map(scene => (
          <div key={scene.id} className="flex flex-col gap-[10px]">
            <h2 className="text-white text-[24px] font-medium tracking-[-0.03em] leading-[29px]">{scene.title}</h2>
            <div className="relative w-full aspect-[34/19] rounded-[12px] overflow-hidden">
              <picture className="absolute inset-0">
                <source media="(min-width: 768px)" srcSet={scene.desktop} />
                <img className="w-full h-full object-cover" src={scene.mobile} alt={scene.title} loading="lazy" />
              </picture>
            </div>
          </div>
        ))}
      </section>

      {/* 桌面：300vh sticky 滚动切换 */}
      <section ref={sectionRef} className="hidden md:block relative h-[300vh] bg-[#3a2f28]">
        <div className="sticky top-0 h-screen overflow-hidden">
          {/* 三场景背景叠放 */}
          {scenes.map(scene => (
            <div key={scene.id} data-scene-bg className="absolute inset-0 will-change-transform">
              <picture className="absolute inset-0">
                <source media="(min-width: 768px)" srcSet={scene.desktop} />
                <img className="w-full h-full object-cover" src={scene.mobile} alt={scene.title} loading="lazy" />
              </picture>
            </div>
          ))}

          {/* 底部渐变遮罩（Figma：transparent 76.7% → #000） */}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_76.7%,#000000_100%)]" />

          {/* 标题：指示条上方（Figma 距底 60+8+52=120px） */}
          <div className="absolute inset-x-0 bottom-[120px] z-10 h-[84px]">
            {scenes.map(scene => (
              <h2
                key={scene.id}
                data-scene-title
                className="absolute inset-x-0 bottom-0 text-white text-[70px] font-bold tracking-[-0.04em] leading-[1.2] text-center"
              >
                {scene.title}
              </h2>
            ))}
          </div>

          {/* 指示条：纯展示，随滚动进度切换胶囊 */}
          <div className="absolute inset-x-0 bottom-[60px] z-10 flex items-center justify-center gap-[16px]">
            {scenes.map((scene, index) => (
              <div
                key={scene.id}
                ref={el => {
                  indicatorRefs.current[index] = el;
                }}
                className="h-[8px] rounded-[9px]"
                style={{ width: index === 0 ? 34 : 8, backgroundColor: index === 0 ? '#ffffff' : '#5a5a5a' }}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
