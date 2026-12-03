export type HeroScreenState = {
  active: boolean;
  glowIntensity: number;
  wideProgress: number;
  tiltDegrees: number;
};
declare global {
  interface Window {
    assemblyThreeScreenState: HeroScreenState;
    assemblyThreeScreen?: {
      setActive(value: boolean): void;
      setWideProgress(value: number): void;
      setTiltDegrees(value: number): void;
      setTransitionProgress(value: number, incomingSlot?: 0 | 1, direction?: -1 | 1): void;
      setActiveSlot(slot: 0 | 1): void;
      /**
       * 把某个槽位切到一份媒体（视频或静态图），并同步 3D 屏与 DOM 回退层的源。
       * resolve 表示这份媒体已经可以出画（失败/超时 resolve false，调用方不必中断流程）。
       */
      setSlotMedia(slot: 0 | 1, kind: 'video' | 'image', src: string): Promise<boolean>;
      setGlowIntensity(value: number): void;
      getState(): object;
    };
  }
}
