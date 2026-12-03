import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/** Owns only resources created by one visual controller; never patches browser globals. */
export class AnimationScope {
  disposed = false;
  private disposers: (() => void)[] = [];
  private frames = new Set<number>();
  private timers = new Set<number>();
  private context = gsap.context(() => {});
  // Scope asynchronous GSAP creation without killing animations owned by sibling components.
  readonly gsap = new Proxy(gsap, {
    get: (target, key) => {
      const value = Reflect.get(target, key);
      if (!['to', 'from', 'fromTo', 'set', 'timeline'].includes(String(key))) return value;
      return (...args: unknown[]) => {
        let result;
        this.run(() => {
          result = Reflect.apply(value, target, args);
        });
        return result;
      };
    }
  });
  readonly ScrollTrigger = new Proxy(ScrollTrigger, {
    get: (target, key) => {
      const value = Reflect.get(target, key);
      if (key !== 'create') return value;
      return (...args: unknown[]) => {
        let result;
        this.run(() => {
          result = Reflect.apply(value, target, args);
        });
        return result;
      };
    }
  });
  constructor() {
    gsap.registerPlugin(ScrollTrigger);
  }
  cleanup = (dispose: () => void) => {
    if (this.disposed) dispose();
    else this.disposers.push(dispose);
  };
  run = (callback: () => void) => {
    if (!this.disposed) this.context.add(callback);
  };
  listen = (target: EventTarget, event: string, callback: EventListener, options?: AddEventListenerOptions | boolean) => {
    if (this.disposed) return;
    const listener: EventListener = e => this.run(() => callback(e));
    target.addEventListener(event, listener, options);
    this.cleanup(() => target.removeEventListener(event, listener, options));
  };
  // Dynamic scroll locks remove their listeners explicitly, so keep their identity.
  listenDirect<K extends keyof GlobalEventHandlersEventMap>(
    target: EventTarget,
    event: K,
    callback: (event: GlobalEventHandlersEventMap[K]) => void,
    options?: AddEventListenerOptions | boolean
  ): void;
  listenDirect(target: EventTarget, event: string, callback: EventListener, options?: AddEventListenerOptions | boolean): void;
  listenDirect(target: EventTarget, event: string, callback: EventListener, options?: AddEventListenerOptions | boolean) {
    if (this.disposed) return;
    target.addEventListener(event, callback, options);
    this.cleanup(() => target.removeEventListener(event, callback, options));
  }
  raf = (callback: FrameRequestCallback) => {
    if (this.disposed) return 0;
    const id = requestAnimationFrame(time => {
      this.frames.delete(id);
      this.run(() => callback(time));
    });
    this.frames.add(id);
    return id;
  };
  timeout = (callback: () => void, delay = 0) => {
    if (this.disposed) return 0;
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      this.run(callback);
    }, delay);
    this.timers.add(id);
    return id;
  };
  observer = <T extends { disconnect(): void }>(observer: T) => {
    this.cleanup(() => observer.disconnect());
    return observer;
  };
  videoFrame = (video: HTMLVideoElement, callback: VideoFrameRequestCallback) => {
    const id = video.requestVideoFrameCallback((time, meta) => this.run(() => callback(time, meta)));
    this.cleanup(() => video.cancelVideoFrameCallback(id));
    return id;
  };
  dispose = () => {
    if (this.disposed) return;
    this.disposed = true;
    this.frames.forEach(cancelAnimationFrame);
    this.timers.forEach(clearTimeout);
    this.disposers.reverse();
    this.disposers.forEach(dispose => dispose());
    this.context.revert();
  };
}
