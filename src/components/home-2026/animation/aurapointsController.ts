import type { AnimationScope } from './AnimationScope';

export default function initializeAuraPoints(scope: AnimationScope) {
  const video = document.querySelector<HTMLVideoElement>('[data-aura-points-video-a]');
  const section = video?.closest<HTMLElement>('.aura-points-section');
  if (!video || !section) return;

  const overlays = [...section.querySelectorAll<HTMLElement>('[data-aura-points-overlay]')];
  const facts = [...section.querySelectorAll<HTMLElement>('.aura-point')];
  const overlaysByFact = [overlays[2], overlays[1], overlays[0]];
  let videoActive = false;
  let manualStop = false;
  let overlaySwapTimer = 0;
  let manualResumeTimer = 0;
  let autoStepTimer = 0;
  let selectedOverlay: HTMLElement | null = null;
  let preReveal = false;
  let initialFade = false;
  let manualTransition = false;
  let introComplete = false;
  let activeFact = 0;

  const updateTabIndicator = () => {
    const active = facts.find(fact => fact.classList.contains('is-active'));
    const grid = section.querySelector<HTMLElement>('.aura-points-grid');
    if (!active || !grid) return;
    grid.style.setProperty('--aura-tab-x', `${active.offsetLeft}px`);
    grid.style.setProperty('--aura-tab-width', `${active.offsetWidth}px`);
  };

  /* The topic selector stays hidden through the intro video and appears
     together with the first card; CSS reads this flag. */
  const markIntroDone = () => {
    section.dataset.auraIntroDone = '';
  };

  const clearIntroDone = () => {
    delete section.dataset.auraIntroDone;
  };

  const clearOverlayClasses = (overlay: HTMLElement) =>
    overlay.classList.remove('is-current', 'is-visible', 'is-entering', 'is-manual-entering', 'is-fade-entering', 'is-leaving');

  const syncOverlays = () => {
    const next = preReveal || introComplete ? overlaysByFact[activeFact] : null;
    if (next === selectedOverlay) return;
    if (overlaySwapTimer) {
      clearTimeout(overlaySwapTimer);
      overlaySwapTimer = 0;
    }
    const previous = selectedOverlay;
    selectedOverlay = next;
    if (!next) {
      overlays.forEach(clearOverlayClasses);
      return;
    }
    // Any card on screen brings the selector with it, whichever path showed
    // it (intro end or skipped intro).
    markIntroDone();
    if (previous && previous !== next) {
      previous.classList.remove('is-entering', 'is-manual-entering', 'is-fade-entering');
      previous.classList.add('is-visible', 'is-leaving');
    }
    overlays.forEach(overlay => {
      if (overlay !== next && overlay !== previous) clearOverlayClasses(overlay);
      overlay.classList.toggle('is-current', overlay === next);
    });
    next.classList.remove('is-leaving', 'is-visible');
    next.getBoundingClientRect();
    let enteringClass = 'is-entering';
    if (initialFade) enteringClass = 'is-fade-entering';
    else if (manualTransition) enteringClass = 'is-manual-entering';
    next.classList.add('is-visible', enteringClass);
    const swapMs = initialFade ? VIDEO_FADE_MS : 850;
    overlaySwapTimer = scope.timeout(() => {
      overlays.forEach(overlay => {
        if (overlay !== next) clearOverlayClasses(overlay);
        else overlay.classList.remove('is-leaving', 'is-entering', 'is-manual-entering', 'is-fade-entering');
      });
      overlaySwapTimer = 0;
    }, swapMs);
  };

  const revealCurrentFact = () => {
    overlays.forEach(clearOverlayClasses);
    selectedOverlay = null;
    syncOverlays();
  };

  /* The first card comes in as the video starts to blur out: both run the
     same 1s blur/opacity cross-fade (.is-fading / .is-fade-entering). */
  const VIDEO_FADE_MS = 1000;
  const revealAfterVideoFade = () => {
    video.classList.add('is-active', 'is-fading');
    if (preReveal) return;
    preReveal = true;
    initialFade = true;
    revealCurrentFact();
    initialFade = false;
  };

  /* No intro to play (the video failed, or autoplay is blocked): fade the
     first frame out and bring the card in after it. */
  const skipIntro = () => {
    introComplete = true;
    revealAfterVideoFade();
  };
  const onPlayRejected = (error: unknown) => {
    // An AbortError only means a pause() interrupted play(); that is not a
    // reason to skip the intro.
    if (error instanceof DOMException && error.name === 'NotAllowedError') skipIntro();
  };

  const clearManualResumeTimer = () => {
    if (manualResumeTimer) {
      clearTimeout(manualResumeTimer);
      manualResumeTimer = 0;
    }
  };

  const clearAutoStepTimer = () => {
    if (autoStepTimer) clearTimeout(autoStepTimer);
    autoStepTimer = 0;
  };

  const scheduleAutoStep = (delay = 4000) => {
    clearAutoStepTimer();
    if (manualStop || !introComplete || document.hidden) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = section.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight) return;
    autoStepTimer = scope.timeout(() => {
      autoStepTimer = 0;
      selectFact((activeFact + 1) % facts.length, { direction: 1 });
      scheduleAutoStep();
    }, delay);
  };

  const resumeAuto = () => {
    clearManualResumeTimer();
    const rect = section.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight) return;
    manualStop = false;
    videoActive = true;
    if (introComplete) {
      video.classList.add('is-active', 'is-fading');
      video.pause();
      syncOverlays();
      scheduleAutoStep();
      return;
    }
    video.classList.add('is-active');
    video.classList.remove('is-fading');
    video.play().catch(onPlayRejected);
  };

  const scheduleAutoResume = () => {
    clearManualResumeTimer();
    manualResumeTimer = scope.timeout(resumeAuto, 10000);
  };

  /* The artwork slides like a carousel: forward brings the next one in from
     the right and pushes the current one out to the left, backward mirrors
     it. Without an explicit direction, the topic order decides. */
  const selectFact = (index: number, { manual = false, direction = Math.sign(index - activeFact) } = {}) => {
    // The selector is hidden until the first card is in; ignore swipes and
    // stray clicks before that, so nothing can show a card over the video.
    if (manual && !('auraIntroDone' in section.dataset)) return;
    if (direction) section.dataset.auraSlide = direction > 0 ? 'next' : 'prev';
    manualTransition = manual;
    if (manual) {
      manualStop = true;
      videoActive = false;
      scheduleAutoResume();
      clearAutoStepTimer();
      video.pause();
      video.classList.add('is-active');
      video.classList.toggle('is-fading', introComplete);
      preReveal = true;
    }
    activeFact = index;
    facts.forEach((fact, factIndex) => {
      const active = factIndex === index;
      fact.classList.toggle('is-active', active);
      fact.setAttribute('aria-pressed', String(active));
    });
    updateTabIndicator();
    syncOverlays();
    manualTransition = false;
  };

  const resetVideo = ({ resetProgress = true } = {}) => {
    videoActive = false;
    manualStop = false;
    clearAutoStepTimer();
    clearManualResumeTimer();
    video.pause();
    if (resetProgress) {
      introComplete = false;
      clearIntroDone();
      clearManualResumeTimer();
      selectedOverlay = null;
      preReveal = false;
      initialFade = false;
      manualTransition = false;
      overlays.forEach(clearOverlayClasses);
      if (video.readyState >= 1) video.currentTime = 0;
      video.classList.add('is-active');
      video.classList.remove('is-fading');
      selectFact(0);
    }
  };

  const playVideo = () => {
    if (manualStop) return;
    videoActive = true;
    if (introComplete) {
      video.classList.add('is-active', 'is-fading');
      video.pause();
      syncOverlays();
      scheduleAutoStep();
      return;
    }
    video.classList.add('is-active');
    video.classList.remove('is-fading');
    video.play().catch(onPlayRejected);
  };

  resetVideo();
  scope.listenDirect(video, 'error', skipIntro);
  scope.listenDirect(video, 'ended', () => {
    if (!videoActive || manualStop) return;
    introComplete = true;
    videoActive = false;
    revealAfterVideoFade();
    video.pause();
    scheduleAutoStep(2000);
  });
  scope.listenDirect(
    video,
    'loadedmetadata',
    () => {
      if (!videoActive) resetVideo();
    },
    { once: true }
  );
  scope.listenDirect(video, 'timeupdate', () => {
    if (!videoActive || manualStop || preReveal) return;
    if (Number.isFinite(video.duration) && video.duration > 1.3 && video.currentTime >= video.duration - 1.3) {
      revealAfterVideoFade();
    }
  });

  const grid = section.querySelector<HTMLElement>('.aura-points-grid');
  grid?.querySelector('[data-step-track]')?.setAttribute('role', 'tablist');
  grid?.querySelector('[data-step-track]')?.setAttribute('aria-label', 'AURA ecosystem topics');
  facts.forEach((fact, index) => {
    const label = fact.querySelector('strong')?.textContent?.trim() || `Topic ${index + 1}`;
    fact.setAttribute('role', 'tab');
    fact.setAttribute('aria-label', label);
    fact.tabIndex = 0;
    scope.listenDirect(fact, 'click', () => selectFact(index, { manual: true }));
    scope.listenDirect(fact, 'keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectFact(index, { manual: true });
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        const next = (index + 1) % facts.length;
        facts[next].focus();
        selectFact(next, { manual: true, direction: 1 });
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        const previous = (index + facts.length - 1) % facts.length;
        facts[previous].focus();
        selectFact(previous, { manual: true, direction: -1 });
      }
    });
  });
  selectFact(0);
  scope.listenDirect(window, 'resize', updateTabIndicator, { passive: true });

  const syncScrollState = () => {
    const rect = section.getBoundingClientRect();
    const inViewport = rect.bottom > 0 && rect.top < innerHeight;
    if (inViewport && rect.top <= 1 && !videoActive && !manualStop) {
      playVideo();
      return;
    }
    if (!inViewport && videoActive) resetVideo({ resetProgress: false });
  };
  scope.listenDirect(window, 'scroll', syncScrollState, { passive: true });
  scope.listenDirect(window, 'resize', syncScrollState, { passive: true });
  scope.listenDirect(document, 'visibilitychange', () => {
    if (document.hidden) clearAutoStepTimer();
    else scheduleAutoStep();
  });
  syncScrollState();
  scope.listenDirect(window, 'pageshow', () => {
    scope.timeout(syncScrollState, 0);
    scope.timeout(syncScrollState, 280);
  });
}
