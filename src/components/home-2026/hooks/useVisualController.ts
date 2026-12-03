'use client';
import { useEffect } from 'react';
import { AnimationScope } from '../animation/AnimationScope';
import { onNearViewport } from '../media/nearViewport';

type Controller = (scope: AnimationScope) => void | Promise<void>;
/**
 * Deferred module loading is canceled during Strict Mode probes and route changes.
 * With `nearSelector`, the controller (and the WebGL/media it pulls in) loads
 * only once that element comes near the viewport.
 */
export function useVisualController(load: () => Promise<{ default: Controller }>, nearSelector?: string) {
  useEffect(() => {
    let scope: AnimationScope | undefined;
    let armed = false;
    // GSAP runs the callback inside its own context, so hand it a shallow
    // wrapper declared here rather than a closure built at call depth.
    const runInitializer = (owner: AnimationScope, initialize: Controller) => owner.run(() => void initialize(owner));
    const start = () => {
      if (!armed) return;
      scope?.dispose();
      scope = new AnimationScope();
      const owner = scope;
      load().then(({ default: initialize }) => runInitializer(owner, initialize));
    };
    const arm = () => {
      armed = true;
      start();
    };
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', start);
    const host = nearSelector ? document.querySelector(nearSelector) : null;
    const stopWaiting = host ? onNearViewport(host, arm) : (arm(), undefined);
    return () => {
      stopWaiting?.();
      motion.removeEventListener('change', start);
      scope?.dispose();
    };
  }, [load, nearSelector]);
}
