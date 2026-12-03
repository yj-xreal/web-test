// Hosts Hairline figures (public/hairline) on the page. The kernel is loaded
// as a classic script, as the package ships it; each figure as a module, so
// their top-level names stay apart. Figures answer the pointer; here the
// scroll timeline plays the pointer, by dispatching the same events the
// kernel listens for at world points of the figure's own camera.

type Point = [number, number];
type World = [number, number, number];
type Read = { textContent: string };
type Handle = { set: (value: number) => void; destroy: () => void };
type Figure = {
  name: string;
  means: string;
  range: [number, number, number];
  mount: (host: { stage: HTMLElement; svg: SVGSVGElement; read: Read }, value: number) => Handle;
};
type Kernel = {
  proj: (camera: unknown) => (x: number, y: number, z: number) => Point;
  mk: (tag: string, attrs: Record<string, string>, parent: Element) => SVGSVGElement;
  inject: (root: Document) => void;
};
type HairlineWindow = Window & { HL?: Kernel; hairline?: (figure: Figure) => void };

const BASE = '/hairline/';
const figures = new Map<string, Figure>();
const waiting = new Map<string, (figure: Figure) => void>();
let kernel: Promise<Kernel> | null = null;
/** The projection the figure being mounted made last: its camera, for driving it. */
let lastProj: ((x: number, y: number, z: number) => Point) | null = null;

function script(src: string, module: boolean) {
  return new Promise<void>((resolve, reject) => {
    const el = document.createElement('script');
    if (module) el.type = 'module';
    el.src = src;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`hairline: could not load ${src}`));
    document.head.appendChild(el);
  });
}

function loadKernel() {
  kernel ??= script(BASE + 'kernel.js', false).then(() => {
    const win = window as HairlineWindow;
    const base = win.HL;
    if (!base) throw new Error('hairline: the kernel did not load');
    // The kernel's exports are getters, so the global is replaced by a copy
    // whose proj remembers the camera. Done before any figure module runs,
    // since figures take what they need from HL when they load.
    const proj = base.proj;
    const HL: Kernel = { ...base, proj: camera => (lastProj = proj(camera)) };
    win.HL = HL;
    win.hairline = figure => {
      figures.set(figure.name, figure);
      waiting.get(figure.name)?.(figure);
    };
    return HL;
  });
  return kernel;
}

async function loadFigure(name: string) {
  await loadKernel();
  const ready = figures.get(name);
  if (ready) return ready;
  const arrived = new Promise<Figure>(resolve => waiting.set(name, resolve));
  await script(`${BASE}${name}.js`, true);
  return arrived;
}

export type MountedFigure = {
  /** Holds the pointer over a world point of the figure, as a hover would. */
  point: (at: World) => void;
  /** Takes the pointer away: the figure returns to rest. */
  leave: () => void;
  destroy: () => void;
};

/** Mounts figure `name` into `stage` at the middle of its range. */
export async function mountHairline(stage: HTMLElement, name: string, onRead?: (text: string) => void): Promise<MountedFigure> {
  const HL = await loadKernel();
  const figure = await loadFigure(name);
  HL.inject(document);
  stage.dataset.hairline = figure.name;
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', figure.means);
  const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage);
  let text = '';
  const read: Read = {
    get textContent() {
      return text;
    },
    set textContent(value) {
      text = value == null ? '' : String(value);
      onRead?.(text);
    }
  };
  lastProj = null;
  const handle = figure.mount({ stage, svg, read }, figure.range[1]);
  const P = lastProj as ((x: number, y: number, z: number) => Point) | null;
  if (!text) read.textContent = 'rest';

  let held = '';
  const fire = (type: string, [x, y]: Point) => {
    const r = stage.getBoundingClientRect();
    stage.dispatchEvent(
      new PointerEvent(type, {
        pointerType: 'mouse',
        pointerId: 1,
        bubbles: true,
        clientX: r.left + (x / 400) * r.width,
        clientY: r.top + (y / 320) * r.height
      })
    );
  };
  return {
    point: at => {
      if (!P) return;
      const key = at.join(',');
      if (key === held) return;
      held = key;
      fire('pointermove', P(...at));
    },
    leave: () => {
      if (held === 'rest') return;
      held = 'rest';
      fire('pointerleave', [0, 0]);
    },
    destroy: () => {
      handle.destroy();
      svg.remove();
    }
  };
}
