import type { AnimationScope } from './AnimationScope';

const ignorePlaybackFailure = () => undefined;

type LineupLayout = {
  viewportWidth: number;
  viewportHeight: number;
  stageHeight: number;
  toolbarGap: number;
  mobile: boolean;
  gap: number;
  sideInset: number;
  navBottom: number;
  deskTopReserve: number;
  deskBottomReserve: number;
  cardWidth: number;
  cardHeight: number;
};

type LineupRail = {
  shrinkPhase: number;
  shrinkProgress: number;
  cornerProgress: number;
  railProgress: number;
  auraWidth: number;
  railHeight: number;
  railTop: number;
  floatingHeadingReady: boolean;
  railX: number;
};

export default function initializeLineup(scope: AnimationScope) {
  const { gsap, ScrollTrigger } = scope;

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lineupPanels = [...document.querySelectorAll<HTMLElement>('[data-lineup] .lineup-panel')];
  const lineupSection = document.querySelector<HTMLElement>('#lineup');
  const lineupDots = [...document.querySelectorAll<HTMLElement>('[data-lineup-dots] .lineup-dot')];
  if (!lineupSection) return;
  /**
   * 面板媒体轮换：面板里可以放任意条媒体。单条常显；两条以上交叉淡入——视频等播完、
   * 图片停 8s，谁轮到谁播（视频会被重置并 play，退场的那条暂停）。
   */
  const setupPanelMedia = (panel: HTMLElement) => {
    const mediaItems = [...panel.querySelectorAll<HTMLElement>('.lineup-panel-media')];
    if (mediaItems.length < 2) return;
    const crossfadeDuration = 500;
    const imageHoldDuration = 8000;
    const isVideo = (element: HTMLElement): element is HTMLVideoElement => element instanceof HTMLVideoElement;
    let current = 0;
    const arm = () => {
      const element = mediaItems[current];
      if (isVideo(element)) scope.listenDirect(element, 'ended', () => advance(current), { once: true });
      else scope.timeout(() => advance(current), imageHoldDuration);
    };
    const onSwapped = (outgoing: HTMLElement, nextIndex: number) => () => {
      outgoing.classList.remove('is-visible');
      if (isVideo(outgoing)) outgoing.pause();
      current = nextIndex;
      arm();
    };
    const advance = (from: number) => {
      /* 迟到的计时器不接力：只有当前这条媒体才能推进轮换。 */
      if (from !== current) return;
      const nextIndex = (from + 1) % mediaItems.length;
      const incoming = mediaItems[nextIndex];
      const outgoing = mediaItems[from];
      const begin = () => {
        if (isVideo(incoming)) {
          try {
            incoming.currentTime = 0;
          } catch {
            /* Media metadata may not be available yet. */
          }
          incoming.play().catch(ignorePlaybackFailure);
        }
        incoming.style.zIndex = '2';
        outgoing.style.zIndex = '1';
        incoming.classList.add('is-visible');
        scope.timeout(onSwapped(outgoing, nextIndex), crossfadeDuration);
      };
      if (isVideo(incoming) && incoming.readyState < 3) {
        scope.listenDirect(incoming, 'canplay', begin, { once: true });
        // iOS ignores preload, so the idle video never buffers and canplay
        // never fires: start it to make it load.
        incoming.play().catch(() => {});
      } else if (isVideo(incoming) && typeof incoming.requestVideoFrameCallback === 'function') scope.videoFrame(incoming, begin);
      else scope.raf(begin);
    };
    arm();
  };
  /* 减弱动效时不轮换：图片仍会常显，视频由 HomeVideo 暂停在第一帧。 */
  if (!reduceMotion) lineupPanels.forEach(setupPanelMedia);
  let activeLineupIndex = -1;
  const activateLineup = (index: number) => {
    if (index === activeLineupIndex) return;
    activeLineupIndex = index;
    lineupPanels.forEach((item, itemIndex) => {
      const active = itemIndex === index;
      item.classList.toggle('is-active', active);
      const tab = item.querySelector<HTMLElement>('.tab');
      if (!tab) return;
      tab.setAttribute('aria-expanded', String(active));
      tab.setAttribute('aria-current', active ? 'step' : 'false');
      tab.tabIndex = 0;
    });
    lineupDots.forEach((dot, dotIndex) => {
      const active = dotIndex === index;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-selected', String(active));
    });
  };
  activateLineup(0);
  const lineupStage = document.querySelector<HTMLElement>('[data-lineup]');
  const lineupRail = document.querySelector<HTMLElement>('[data-lineup-rail]');
  const lineupFloatingHeading = document.querySelector<HTMLElement>('[data-lineup-heading]');
  const lineupDotsBar = document.querySelector<HTMLElement>('[data-lineup-dots]');
  // 站点没有上游首页自带的 `.immersive-header`，可见头部就是本站固定的站点导航：
  // `.header-shell` 是 0 高的占位壳，里面（按端型二选一）那条 fixed 导航才是头部，
  // 量它的底边（含顶部语言条的高度）。
  const siteHeader = document.querySelector<HTMLElement>('.header-shell > div > *');
  const LINEUP_FULL_HOLD_END = 0.1;
  const LINEUP_SHRINK_END = 0.3;
  const LINEUP_RAIL_END = 0.9;
  const clampLineup = (value: number) => Math.max(0, Math.min(1, value));
  const easeLineup = (value: number) => 1 - Math.pow(1 - clampLineup(value), 3);
  const lineupProgressForIndex = (index: number) => {
    if (index <= 0) return LINEUP_FULL_HOLD_END;
    return LINEUP_SHRINK_END + (index / (lineupPanels.length - 1)) * (LINEUP_RAIL_END - LINEUP_SHRINK_END);
  };
  /* Scroll proxy for the phone swipe snap. `behavior: 'instant'` matters:
   html sets `scroll-behavior: smooth`, so 'auto' would start a fresh smooth
   scroll on every frame and lag behind the finger. */
  const scrollProxy = { top: 0 };
  const stopSwipeSnap = () => gsap.killTweensOf(scrollProxy);
  const jumpToLineupPanel = (index: number, velocity?: number) => {
    if (!lineupSection || lineupPanels.length < 2) return;
    activateLineup(index);
    stopSwipeSnap();
    const sectionTop = lineupSection.getBoundingClientRect().top + window.scrollY;
    const scrollRange = Math.max(0, lineupSection.offsetHeight - (lineupStage?.clientHeight ?? window.innerHeight));
    const progress = lineupProgressForIndex(index);
    const targetTop = sectionTop + scrollRange * progress;
    if (velocity === undefined || reduceMotion) {
      window.scrollTo({ top: targetTop, behavior: reduceMotion ? 'instant' : 'smooth' });
      return;
    }
    /* Ease out from the finger's release speed so the rail glides on instead
     of stopping and restarting. Faster flicks settle sooner. */
    scrollProxy.top = window.scrollY;
    const distance = Math.abs(targetTop - scrollProxy.top);
    gsap.to(scrollProxy, {
      top: targetTop,
      duration: Math.max(0.42, Math.min(0.8, 0.8 - Math.abs(velocity) * 0.25)) * Math.min(1, 0.55 + distance / 900),
      ease: 'power3.out',
      onUpdate: () => window.scrollTo({ top: scrollProxy.top, behavior: 'instant' })
    });
  };
  lineupPanels.forEach((panel, index) => {
    const tab = panel.querySelector<HTMLElement>('.tab');
    if (!tab) return;
    scope.listenDirect(tab, 'click', () => jumpToLineupPanel(index));
    /* Keep the entire product panel interactive. The transparent full-card tab
     is the primary target, while this delegated fallback also catches clicks
     on media/content layers that may sit above it during the rail transition. */
    scope.listenDirect(panel, 'click', event => {
      if (event.target instanceof Element && event.target.closest('.tab')) return;
      jumpToLineupPanel(index);
    });
    scope.listenDirect(tab, 'keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        const next = (index + 1) % lineupPanels.length;
        lineupPanels[next].querySelector<HTMLElement>('.tab')?.focus();
        jumpToLineupPanel(next);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        const previous = (index - 1 + lineupPanels.length) % lineupPanels.length;
        lineupPanels[previous].querySelector<HTMLElement>('.tab')?.focus();
        jumpToLineupPanel(previous);
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        const destination = event.key === 'Home' ? 0 : lineupPanels.length - 1;
        lineupPanels[destination].querySelector<HTMLElement>('.tab')?.focus();
        jumpToLineupPanel(destination);
      }
    });
  });
  lineupDots.forEach((dot, index) => {
    scope.listenDirect(dot, 'click', () => jumpToLineupPanel(index));
    scope.listenDirect(dot, 'keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        const next = (index + 1) % lineupDots.length;
        lineupDots[next].focus();
        jumpToLineupPanel(next);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        const previous = (index - 1 + lineupDots.length) % lineupDots.length;
        lineupDots[previous].focus();
        jumpToLineupPanel(previous);
      }
    });
  });
  /* Phones: a horizontal swipe on the pinned stage drags the rail by driving
   the page scroll (the rail is scroll-scrubbed), then snaps to a card. */
  if (lineupStage && lineupPanels.length > 1) {
    const SWIPE_LOCK_PX = 10;
    const SWIPE_STEP_PX = 40;
    /* px/ms: a quick flick changes card even when it travels less than a step. */
    const FLICK_VELOCITY = 0.35;
    let lastX = 0;
    let lastT = 0;
    let velocityX = 0;
    let startX = 0;
    let startY = 0;
    let startScroll = 0;
    let startIndex = 0;
    let dragRatio = 0;
    let axis: 'x' | 'y' | null = null;
    const lineupScrollRange = () => Math.max(0, lineupSection.offsetHeight - lineupStage.clientHeight);
    scope.listenDirect(
      lineupStage,
      'touchstart',
      event => {
        if (!matchMedia('(max-width:700px)').matches) return;
        const touch = event.touches[0];
        if (!touch || event.touches.length > 1) return;
        startX = touch.clientX;
        startY = touch.clientY;
        stopSwipeSnap();
        startScroll = window.scrollY;
        lastX = touch.clientX;
        lastT = event.timeStamp;
        velocityX = 0;
        startIndex = Math.max(0, activeLineupIndex);
        axis = null;
        /* Scroll distance that moves the rail by one card. */
        const cardStep = (lineupPanels[1]?.offsetWidth || 1) + 14;
        const scrollPerCard = (lineupScrollRange() * (LINEUP_RAIL_END - LINEUP_SHRINK_END)) / (lineupPanels.length - 1);
        dragRatio = scrollPerCard / cardStep;
      },
      { passive: true }
    );
    scope.listenDirect(
      lineupStage,
      'touchmove',
      event => {
        const touch = event.touches[0];
        if (!touch || axis === 'y') return;
        const dx = touch.clientX - startX;
        const dy = touch.clientY - startY;
        if (!axis) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_LOCK_PX) return;
          axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
          if (axis === 'y') return;
        }
        const dt = event.timeStamp - lastT;
        if (dt > 0) velocityX = velocityX * 0.4 + ((touch.clientX - lastX) / dt) * 0.6;
        lastX = touch.clientX;
        lastT = event.timeStamp;
        /* Follow the finger only once the rail is in card mode; before that
         the same scroll range is shrinking AURA, so just snap on release. */
        if (startIndex > 0 || lineupStage.classList.contains('is-card-mode')) window.scrollTo({ top: startScroll - dx * dragRatio, behavior: 'instant' });
      },
      { passive: true }
    );
    scope.listenDirect(lineupStage, 'touchend', event => {
      if (axis !== 'x') return;
      axis = null;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - startX;
      /* A finger held still before lifting is not a flick. */
      const velocity = event.timeStamp - lastT > 80 ? 0 : velocityX;
      const flick = Math.abs(velocity) >= FLICK_VELOCITY && Math.sign(velocity) === Math.sign(dx);
      if (Math.abs(dx) < SWIPE_STEP_PX && !flick) {
        jumpToLineupPanel(startIndex, 0);
        return;
      }
      const target = Math.max(0, Math.min(lineupPanels.length - 1, startIndex + (dx < 0 ? 1 : -1)));
      jumpToLineupPanel(target, velocity);
    });
  }
  /* 只有一张面板时没有轨道可推：CSS 把它压成一屏（`[data-lineup-single]`），这里直接
     跳过整个滚动剧场，标题常显。 */
  if (!reduceMotion && lineupStage && lineupRail && lineupPanels.length >= 2) {
    const animateLineupHeading = (panel: HTMLElement) => {
      const heading = panel.querySelector<HTMLElement>('.tab h2');
      if (!heading) return;
      gsap.killTweensOf(heading);
      gsap.set(heading, { '--bg-progress': 30 });
      gsap.to(heading, {
        '--bg-progress': 100,
        duration: 1.2,
        ease: 'power1.inOut'
      });
    };
    const animateLineupFloatingHeading = (heading: HTMLElement) => {
      gsap.killTweensOf(heading);
      // Phones swap the title on every swipe, and a swipe settles in about half a
      // second, so the sweep there is short and starts fast. It also starts at 42:
      // below about 44 the sweep is still left of the text and nothing shows.
      const phone = matchMedia('(max-width:700px)').matches;
      gsap.set(heading, { opacity: 0, '--bg-progress': phone ? 42 : 30 });
      gsap.to(heading, {
        opacity: 1,
        '--bg-progress': 100,
        duration: phone ? 0.45 : 0.9,
        ease: phone ? 'power2.out' : 'power1.inOut'
      });
    };
    let floatingHeadingText = '';
    let floatingHeadingShown = false;
    const measureLineupLayout = (): LineupLayout => {
      const viewportWidth = lineupStage.clientWidth;
      /* 舞台高度与可用高度分开：上游在手机端会为工具条留出底部内边距，
         这里用 padding-bottom 读取（站点的舞台是 100svh，目前恒为 0）。 */
      const stageHeight = lineupStage.clientHeight;
      const toolbarGap = Number.parseFloat(getComputedStyle(lineupStage).paddingBottom) || 0;
      const viewportHeight = stageHeight - toolbarGap;
      const mobile = matchMedia('(max-width:700px)').matches;
      const gap = mobile ? 14 : 24;
      const sideInset = mobile ? Math.max(16, viewportWidth * 0.04) : Math.max(28, Math.min(64, viewportWidth * 0.045));
      /* Desktop cards stay 16:9 but must fit between the fixed nav plus the
       floating heading above, and the dots below: on short windows the card
       shrinks by height instead of running its heading under the nav. */
      const navBottom = mobile ? 0 : Math.max(0, siteHeader?.getBoundingClientRect().bottom ?? 0);
      const deskHeadingHeight = lineupFloatingHeading?.offsetHeight || 26;
      const deskTopReserve = navBottom + 16 + deskHeadingHeight + 16;
      const deskBottomReserve = lineupDotsBar ? stageHeight - lineupDotsBar.getBoundingClientRect().top + lineupStage.getBoundingClientRect().top + 12 : 76;
      const deskMaxCardHeight = Math.max(240, viewportHeight - deskTopReserve - deskBottomReserve);
      const cardWidth = mobile ? viewportWidth * 0.86 : Math.min(1120, viewportWidth * 0.9, (deskMaxCardHeight * 16) / 9);
      /* Phones get portrait cards; cap the height so the floating heading and
       dots keep their room on short screens. */
      const cardHeight = mobile ? Math.min((cardWidth * 4) / 3, viewportHeight * 0.68) : (cardWidth * 9) / 16;
      return {
        viewportWidth,
        viewportHeight,
        stageHeight,
        toolbarGap,
        mobile,
        gap,
        sideInset,
        navBottom,
        deskTopReserve,
        deskBottomReserve,
        cardWidth,
        cardHeight
      };
    };
    const computeLineupRail = (progress: number, layout: LineupLayout): LineupRail => {
      const shrinkPhase = clampLineup((progress - LINEUP_FULL_HOLD_END) / (LINEUP_SHRINK_END - LINEUP_FULL_HOLD_END));
      const shrinkProgress = easeLineup(shrinkPhase);
      /* 圆角与描边同窗（wireframe 让圆角先行会在描边未出时裁出白色缺角，
         观感像一条假边框）：描边隐藏（shrinkProgress ≤ 0.2）时圆角保持 0，
         描边开始淡入后圆角再跟着一起长出来，两个动画始终同进同退。 */
      const cornerProgress = shrinkProgress > 0.2 ? Math.min(1, Math.pow((shrinkProgress - 0.2) / 0.8, 0.6)) : 0;
      const railProgress = clampLineup((progress - LINEUP_SHRINK_END) / (LINEUP_RAIL_END - LINEUP_SHRINK_END));
      const auraWidth = layout.viewportWidth + (layout.cardWidth - layout.viewportWidth) * shrinkProgress;
      const railHeight = layout.stageHeight + (layout.cardHeight - layout.stageHeight) * shrinkProgress;
      /* Centered, but never above the heading's room or into the dots. */
      const parkedTop = layout.mobile
        ? (layout.viewportHeight - layout.cardHeight) / 2
        : Math.min(
            Math.max((layout.viewportHeight - layout.cardHeight) / 2, layout.deskTopReserve),
            Math.max(layout.deskTopReserve, layout.viewportHeight - layout.deskBottomReserve - layout.cardHeight)
          );
      const railTop = parkedTop * shrinkProgress;
      const floatingHeadingReady = shrinkPhase > 0 && railTop >= (layout.mobile ? 18 : 24) + (layout.mobile ? 10 : 16) + 8 + layout.navBottom;
      const railStartX = layout.sideInset * shrinkProgress;
      /* End with the last card centered in the viewport. Using only the
       inter-card distance here would leave wide desktop cards parked well
       past the center line. */
      const lastCardOffset = auraWidth + layout.gap + (lineupPanels.length - 2) * (layout.cardWidth + layout.gap);
      const centeredLastLeft = (layout.viewportWidth - layout.cardWidth) / 2;
      const railEndX = centeredLastLeft - lastCardOffset;
      const railX = railStartX + (railEndX - railStartX) * railProgress;
      return { shrinkPhase, shrinkProgress, cornerProgress, railProgress, auraWidth, railHeight, railTop, floatingHeadingReady, railX };
    };
    const applyLineupRailStyles = (layout: LineupLayout, rail: LineupRail) => {
      /* The rail is parked with a transform, not `top`: writing `top` on every
         scroll frame moved the rail and everything inside it, and Chrome counts
         each of those moves as a layout shift. The rail keeps `top: 0` from CSS
         as its origin. */
      lineupRail.style.height = `${rail.railHeight}px`;
      lineupRail.style.gap = `${layout.gap}px`;
      lineupRail.style.transform = `translate3d(${rail.railX}px,${rail.railTop}px,0)`;
      lineupStage.style.setProperty('--lineup-card-progress', String(rail.shrinkProgress));
    };
    const showFloatingHeading = (headingEl: HTMLElement, heading: string) => {
      if (heading !== floatingHeadingText) {
        floatingHeadingText = heading;
        headingEl.textContent = heading;
        headingEl.classList.remove('is-visible');
        scope.raf(() => {
          headingEl.classList.add('is-visible');
          floatingHeadingShown = true;
          animateLineupFloatingHeading(headingEl);
        });
        return;
      }
      headingEl.classList.add('is-visible');
      floatingHeadingShown = true;
    };
    const hideFloatingHeading = (headingEl: HTMLElement) => {
      floatingHeadingText = '';
      headingEl.classList.remove('is-visible');
      gsap.killTweensOf(headingEl);
      if (floatingHeadingShown) {
        floatingHeadingShown = false;
        gsap.to(headingEl, {
          opacity: 0,
          '--bg-progress': 30,
          duration: 0.34,
          ease: 'power1.out',
          overwrite: true
        });
        return;
      }
      gsap.set(headingEl, {
        opacity: 0,
        '--bg-progress': 30
      });
    };
    const updateFloatingHeading = (activeIndex: number, layout: LineupLayout, rail: LineupRail) => {
      const headingEl = lineupFloatingHeading;
      if (!headingEl) return;
      const heading = lineupPanels[activeIndex]?.querySelector<HTMLElement>('.tab h2')?.textContent?.trim() || '';
      const activePanelLeft = activeIndex === 0 ? rail.railX : rail.railX + rail.auraWidth + layout.gap + (activeIndex - 1) * (layout.cardWidth + layout.gap);
      /* Keep the external title on the same horizontal track as its card. It is
         parked with a transform like the rail: `left`/`top` writes moved it on
         every frame and each move counted as a layout shift. The heading's CSS
         box already sits at `top: 0; left: 0`. */
      /* Keep the title just above the card, with enough clearance to remain
       visibly outside it while the AURA panel is still shrinking. */
      const headingGap = layout.mobile ? 10 : 16;
      const headingHeight = headingEl.offsetHeight || (layout.mobile ? 18 : 24);
      const headingTop = Math.max(layout.mobile ? 10 : 16, rail.railTop - headingHeight - headingGap);
      headingEl.style.transform = `translate3d(${activePanelLeft}px,${headingTop}px,0)`;
      // Desktop: only once the heading clears the fixed nav.
      const floatingVisible = rail.shrinkPhase > 0 && rail.railTop >= headingHeight + headingGap + 8 + layout.navBottom;
      lineupStage.classList.toggle('is-card-mode', floatingVisible);
      if (floatingVisible) {
        showFloatingHeading(headingEl, heading);
        return;
      }
      hideFloatingHeading(headingEl);
    };
    const applyTrackTransform = (track: HTMLElement, index: number, cards: HTMLElement[], layout: LineupLayout, rail: LineupRail) => {
      /* The track is bottom-aligned. Calculate the offset from the actual
       panel and copy heights so the content stays horizontally centered
       and sits just below the card midpoint at every viewport size,
       rather than relying on a fixed percentage that drifts by viewport.
       AURA keeps its original full-screen offset and eases toward this
       card position only while it is shrinking. */
      const copyHeight = Math.max(...cards.map(card => card.getBoundingClientRect().height), 0);
      /* Portrait phone cards keep the copy in the lower band, clear of the face. */
      const cardOffset = layout.mobile ? -24 : -(layout.cardHeight - copyHeight) / 2 + layout.cardHeight * 0.34;
      /* The tab is now a full-card click target and no longer participates in
       layout. Preserve the former header height only for AURA's original
       full-screen vertical anchor. */
      const tabHeight = Math.min(72, Math.max(60, layout.viewportHeight * 0.07));
      const originalTrackHeight = Math.max(0, layout.viewportHeight - tabHeight);
      /* Phones park the full-screen AURA copy low, just above the dots. */
      const originalOffset = (layout.mobile ? -Math.max(52, layout.viewportHeight * 0.06) : -originalTrackHeight * 0.4) - layout.toolbarGap;
      /* Stage AURA's copy movement vertically while keeping its original
       horizontal anchor throughout the transition. */
      const auraDownProgress = easeLineup(clampLineup(rail.shrinkPhase / 0.56));
      const copyOffset = index === 0 ? originalOffset + (cardOffset - originalOffset) * auraDownProgress : cardOffset;
      track.style.transform = `translate3d(0,${copyOffset.toFixed(2)}px,0)`;
    };
    const applyTrackAlignment = (track: HTMLElement, firstCard: HTMLElement | undefined, panel: HTMLElement, index: number, layout: LineupLayout) => {
      /* 首面板（AURA 全幅开屏）对齐 wireframe：PC 端保持左对齐的原始构图
         （缩成卡片后也只动纵向位置，不回中），手机端才居中；其余面板由 CMS 的
         text_align 决定。 */
      const leftAligned = index === 0 ? !layout.mobile : panel.dataset.textAlign === 'left';
      const justify = leftAligned ? 'flex-start' : 'center';
      track.style.justifyContent = justify;
      if (firstCard) {
        firstCard.style.marginLeft = '0px';
        firstCard.style.alignItems = leftAligned ? 'flex-start' : 'center';
        firstCard.style.textAlign = leftAligned ? 'left' : 'center';
        firstCard.querySelector<HTMLElement>('.product-logo-title')?.style.setProperty('justify-content', justify);
        firstCard.querySelector<HTMLElement>('.btn-row')?.style.setProperty('justify-content', justify);
      }
    };
    const resetAuraFirstCard = (firstCard: HTMLElement | undefined, index: number) => {
      if (index !== 0 || !firstCard) return;
      /* 首面板的全幅态不参与卡片入场动画。 */
      firstCard.style.opacity = '1';
      firstCard.style.transform = 'none';
      firstCard.style.willChange = 'auto';
    };
    const applyPanelTrack = (panel: HTMLElement, index: number, layout: LineupLayout, rail: LineupRail) => {
      const track = panel.querySelector<HTMLElement>('.product-track');
      if (!track) return;
      const cards = [...track.querySelectorAll<HTMLElement>('.product-card')];
      const firstCard = cards[0];
      applyTrackTransform(track, index, cards, layout, rail);
      applyTrackAlignment(track, firstCard, panel, index, layout);
      resetAuraFirstCard(firstCard, index);
    };
    const applyPanelFrame = (panel: HTMLElement, index: number, width: number, layout: LineupLayout, rail: LineupRail) => {
      panel.style.width = `${width}px`;
      panel.style.flexBasis = `${width}px`;
      panel.style.borderRadius = `${(layout.mobile ? 22 : 30) * (index === 0 ? rail.cornerProgress : 1)}px`;
      /* 对齐 wireframe：描边用缓动后的 shrinkProgress、阈值 0.2——与圆角的
         快曲线（pow 0.38）同步爬升，圆角裁出的轮廓始终有真边框接住，
         正反向都不出现“裸白角”或残留边框。 */
      const borderAlpha = clampLineup((rail.shrinkProgress - 0.2) / 0.8);
      /* Use one light outline for every family. AURA still keeps its special
         full-bleed state: borderAlpha remains zero until the shrink begins. */
      const borderColor = `rgba(229,229,227,${borderAlpha.toFixed(3)})`;
      panel.style.borderWidth = borderAlpha <= 0 ? '0px' : '1px';
      panel.style.borderColor = borderAlpha > 0 ? borderColor : 'transparent';
    };
    const applyPanelParallax = (panel: HTMLElement, index: number, panelLeft: number, width: number, layout: LineupLayout) => {
      const panelCenter = panelLeft + width / 2;
      const mediaParallaxX = index === 0 ? 0 : Math.max(-32, Math.min(32, (panelCenter - layout.viewportWidth / 2) * 0.16));
      const mediaParallaxY = 0;
      panel.style.setProperty('--lineup-media-x', `${mediaParallaxX.toFixed(2)}px`);
      panel.style.setProperty('--lineup-media-y', `${mediaParallaxY.toFixed(2)}px`);
    };
    const updatePanelHeadingVisibility = (panel: HTMLElement, index: number, panelLeft: number, layout: LineupLayout, rail: LineupRail) => {
      const headingVisible =
        lineupStage.getBoundingClientRect().top <= 1 && rail.floatingHeadingReady && (index === 0 || panelLeft < layout.viewportWidth * 0.88);
      const wasVisible = panel.classList.contains('is-heading-visible');
      if (headingVisible && !wasVisible) {
        panel.classList.add('is-heading-visible');
        animateLineupHeading(panel);
        return;
      }
      if (!headingVisible && wasVisible) {
        gsap.killTweensOf(panel.querySelector<HTMLElement>('.tab h2'));
        panel.classList.remove('is-heading-visible');
      }
    };
    const renderLineupPanel = (panel: HTMLElement, index: number, layout: LineupLayout, rail: LineupRail) => {
      const width = index === 0 ? rail.auraWidth : layout.cardWidth;
      const panelLeft = index === 0 ? rail.railX : rail.railX + rail.auraWidth + layout.gap + (index - 1) * (layout.cardWidth + layout.gap);
      applyPanelFrame(panel, index, width, layout, rail);
      applyPanelTrack(panel, index, layout, rail);
      applyPanelParallax(panel, index, panelLeft, width, layout);
      updatePanelHeadingVisibility(panel, index, panelLeft, layout, rail);
    };
    const renderLineup = (scrollProgress: number) => {
      const progress = clampLineup(scrollProgress);
      const layout = measureLineupLayout();
      const rail = computeLineupRail(progress, layout);
      applyLineupRailStyles(layout, rail);
      lineupPanels.forEach((panel, index) => renderLineupPanel(panel, index, layout, rail));
      const activeIndex = progress < LINEUP_SHRINK_END ? 0 : Math.min(lineupPanels.length - 1, Math.round(rail.railProgress * (lineupPanels.length - 1)));
      activateLineup(activeIndex);
      updateFloatingHeading(activeIndex, layout, rail);
    };
    ScrollTrigger.create({
      id: 'lineupRail',
      trigger: '#lineup',
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      invalidateOnRefresh: true,
      onUpdate: self => renderLineup(self.progress),
      onEnter: self => scope.raf(() => renderLineup(self.progress)),
      onEnterBack: self => scope.raf(() => renderLineup(self.progress)),
      onLeave: () => renderLineup(1),
      onLeaveBack: () => renderLineup(0),
      onRefresh: self => scope.raf(() => renderLineup(self.progress))
    });
    scope.listenDirect(window, 'resize', () => renderLineup(ScrollTrigger.getById('lineupRail')?.progress || 0), { passive: true });
    /* The heading is parked with a transform, so its box has to start at the
       stage origin: the phone layout paints it at `top: 18px; left: 18px`, which
       the inline offsets used to override. */
    if (lineupFloatingHeading) {
      lineupFloatingHeading.style.left = '0px';
      lineupFloatingHeading.style.top = '0px';
    }
    renderLineup(0);
  } else {
    lineupPanels.forEach(panel => panel.classList.add('is-heading-visible'));
  }
  lineupSection.dataset.lineupReady = 'true';
  scope.cleanup(() => delete lineupSection.dataset.lineupReady);
}
