import * as THREE from 'three-homepage';
import { toCreasedNormals } from 'three-homepage/examples/jsm/utils/BufferGeometryUtils.js';
import { home2026_IndustryX1ChipFace } from '@/constants/images/home-2026';
import { chipFaceMaterial, drawEtch, drawFace } from './chipDie';

/**
 * Real-time X1 chip intro. A solid satin champagne-metal chip, always seen
 * straight from above: the camera starts close on the centre of the engraved
 * die floorplan and pulls straight back while the studio light swings round,
 * so the face gradient, the frosted engraving and the bevel rim keep moving. The
 * surface then wipes into the X1 lid (same metal) with its white mark, the chip
 * drops onto the page (it is held up near the camera until then, so it gets
 * smaller in perspective and its shadow emerges from under it and tightens),
 * and a rainbow halo rolls out from the landing. Everything is procedural: both
 * surfaces are height maps drawn on canvases and lit as real relief.
 *
 * World units: the chip is 9.8 wide, the camera looks straight down -z.
 */

export const CHIP_DURATION = 2.95;

/** How long a press of the landed chip plays (seconds): sink, rebound, a pulse and a small halo. */
export const PRESS_DURATION = 1.1;
const PRESS = {
  // How far the chip sinks, as a share of the camera's distance (it reads 5% smaller).
  depth: 0.05,
  // How far the small halo spreads, on the intro halo's 0 to 1 progress.
  ring: 0.4,
  // Strength of the light in the white mark and dots at the bottom of the press.
  pulse: 3,
  // The halo laid over the page: it travels well past the card (about as far as the
  // intro's halo), fading as it goes, so it reads as light spilling out of the card.
  overflowRing: 1,
  overflowOpacity: 0.85,
  // Bigger than the intro's halo, and carrying further before it thins.
  overflowReach: 1.8,
  overflowThin: 0.16,
  // Mostly blue and clean white: red is taken out (blue), hardly any green (pink, purple)
  // or blue (yellow).
  overflowAbsorb: [0.52, 0.04, 0.1] as const
};

/** high: DPR up to 2 with MSAA and 2048 surfaces. low: DPR 1.5, 1024. */
export type ChipTier = 'high' | 'low';

export type LidMark = 'white' | 'metal';

export interface ChipScene {
  canvas: HTMLCanvasElement;
  render(time: number): void;
  resize(width: number, height: number, dpr: number): void;
  /** Pointer in [-1, 1]; moves the light. The view stays top-down. */
  setPointer(x: number, y: number): void;
  /** How the debossed lid mark is finished: filled white, or bare metal. */
  setLidMark(mark: LidMark): void;
  /** Glow around the chip's own highlights: 0 off, 1 default. Never touches the page or the halo. */
  setBloom(strength: number): void;
  /**
   * Where the chip lands, in CSS pixels of the canvas: the centre of the box and the
   * height that box's framing would give it (the scene holds a fixed span across the
   * shorter side). The chip then lands at exactly the size and place it has when the
   * scene is drawn into that box, so a fullscreen intro can hand over to a card with
   * no extra move. null lands it centred at the canvas's own framing.
   */
  setLanding(landing: { x: number; y: number; height: number } | null): void;
  /** Seconds since the landed chip was pressed; anything outside 0 to PRESS_DURATION is no press. */
  setPress(seconds: number): void;
  /**
   * A second, transparent canvas that draws only the press halo, for laying over the page so
   * the halo can spread past the card. Multiply it onto the page (mix-blend-mode: multiply):
   * it is white where there is no halo. The halo is centred on (x, y) in its own CSS pixels
   * and sized for a chip whose card framing is `height` tall (as setLanding).
   */
  halo: {
    canvas: HTMLCanvasElement;
    resize(width: number, height: number, dpr: number): void;
    place(x: number, y: number, height: number): void;
    /** Draws the halo for a press `seconds` in; returns false once there is nothing left to draw. */
    render(seconds: number): boolean;
  };
  stats(): { calls: number; triangles: number; dpr: number };
  dispose(): void;
}

// Phase windows in seconds. One continuous motion, fast - slow - fast:
//   0 - 0.35   the chip shrinks from full screen at once, speeding up to its peak
//   0.35 - 1.5 it slows to a creep (about a tenth of peak speed) but never stops;
//              the etch glow dies, the lid forms and its pattern comes up here
//   1.5 - 1.85 it is pressed down into the middle of the page, accelerating to
//              nearly four times the shrink's top speed at impact (checked numerically)
//   1.85 - 2.95 the halo spreads out from the landing
const T = {
  pullBack: [0, 2],
  light: [0, 1.85],
  flatten: [0.4, 1.1],
  // Only the very first frame is fully lit; cells start going out at once and
  // go out one by one over this span.
  gridOut: [0, 0.8],
  // The chip's glow starts 80% stronger and settles to its tuned strength here.
  glowEase: [0, 1.2],
  morph: [1.05, 1.2],
  pattern: [1.15, 1.7],
  drop: [1.5, 1.85],
  ring: [1.83, 2.95]
} as const;

type Window = readonly [number, number];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const span = (time: number, [start, end]: Window) => clamp01((time - start) / (end - start));
const easeOutQuad = (x: number) => 1 - (1 - x) * (1 - x);
const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeInQuart = (x: number) => x * x * x * x;
/**
 * The shrink's rhythm, fast - slow: its speed is x (1 - x)^5, which gets going
 * within a third of a second, peaks there and decays, plus a steady creep (20%
 * of the travel) so it never comes to rest in mid-air. The press-down then
 * takes over for the last fast part. Position is the bell's integral, the
 * regularised incomplete beta I_x(2, 6), written out as Bernstein terms.
 */
const easeRhythm = (x: number) => {
  let sum = 0;
  for (let j = 2, c = 21; j <= 7; c = (c * (7 - j)) / (j + 1), j++) sum += c * Math.pow(x, j) * Math.pow(1 - x, 7 - j);
  return 0.8 * sum + 0.2 * x;
};
const easeInOutSine = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2;
// The press: down fast, then a damped spring back (it overshoots a little above rest).
const pressSink = (t: number) => {
  const down = 0.08;
  if (t < down) return easeOutQuad(t / down);
  const u = t - down;
  return Math.exp(-7 * u) * Math.cos((2 * Math.PI * u) / 0.34);
};
// The pulse in the mark: on with the sink, then fading.
const pressPulse = (t: number) => (t < 0.06 ? t / 0.06 : Math.exp(-(t - 0.06) * 5));
const lerp = (a: number, b: number, x: number) => a + (b - a) * x;

function mulberry32(seed: number) {
  return () => {
    seed = Math.trunc(seed);
    seed = Math.trunc(seed + 0x6d2b79f5);
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CHIP = 9.8;
/** The page: the chip's underside rests here once it has landed. */
const THICKNESS = 0.5;
const GROUND = -THICKNESS / 2;
/** Width of the flat 45-degree chamfer round the top edge. */
const BEVEL = 0.05;
/** Corner radius of the flat top in plan; the outer wall's is this plus BEVEL. */
const CORNER = 0.1;
/** The engraved face covers the flat top, inside the bevel. */
const FACE = CHIP - BEVEL * 2;
// Opening distance as a share of the resting one, and where it looks.
// At 0 s the chip face fills the whole frame, edge to edge, at any aspect ratio. The
// frame at the chip's plane is sized to this share of the face, so the face's rounded
// corners and bevel stay just outside the picture and no white shows at the edges.
const START_COVER = 0.96;
const START_TARGET = new THREE.Vector2(0, 0);
const VIEW_SPAN = 18;
/** Where the studio softbox sits before the environment is turned (degrees). */
const SOFTBOX_AZIMUTH = 45;
const SOFTBOX_ELEVATION = 57;
/** Apparent size once landed, relative to the held chip: the homepage card size. */
const LANDED_SCALE = 0.53;
/** Lid artwork: white, with the ball grid and X1 mark in its alpha. */
const FACE_ARTWORK = home2026_IndustryX1ChipFace;
const FOV = 24;

/**
 * High-contrast product studio for satin metal, as a sky shader: a dark room,
 * one big softbox whose soft edge runs just past the zenith (a top-down face
 * mirrors the zenith, so the edge lays a strong gradient across it), a hot
 * horizon bright away from the softbox and dark under it, which the chamfer
 * turns into a crisp light or dark edge against the face, and a
 * dim fill opposite. Rotating the environment sweeps all of it round.
 */
function studioEnvironment() {
  const env = new THREE.Scene();
  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float elevation = asin(clamp(d.z, -1.0, 1.0));
        // Softbox centred 30 deg off the zenith toward +x/+y, about 34 deg across.
        // Azimuth 45, elevation 57: keep in step with SOFTBOX_AZIMUTH / _ELEVATION.
        vec3 boxAt = normalize(vec3(0.38, 0.38, 0.84));
        // The top-down face mirrors the zenith, which sits at dot 0.84 from the softbox
        // centre, and perspective spreads the face about 0.1 either side of that. The
        // edge is a narrow step centred on it, so the box edge cuts across the face
        // and the face splits into a lit half and a shaded half with a crisp line
        // between them, instead of sitting wholly inside the box and washing out.
        float box = smoothstep(0.825, 0.865, dot(d, boxAt));
        // Brighter on its far side, like a strip box angled at the subject.
        box *= mix(0.7, 1.25, clamp(dot(d.xy, vec2(0.7, 0.7)) * 1.6 + 0.4, 0.0, 1.0));
        // A seen-from-above chamfer mirrors the horizon. Make it bright away
        // from the softbox and dark under it, so each edge reads against the
        // face beside it: dark on the lit upper right, bright on the shaded
        // lower left.
        float horizon = exp(-pow(elevation / 0.3, 2.0));
        float away = dot(normalize(d.xy + 1e-4), normalize(vec2(-0.7, -0.7)));
        float rim = horizon * mix(0.3, 0.52, smoothstep(-0.35, 0.8, away));
        // Dim fill opposite the softbox, so the dark side never goes flat black.
        float fill = smoothstep(0.55, 0.95, dot(d, normalize(vec3(-0.7, -0.2, 0.5))));
        vec3 room = vec3(0.01, 0.01, 0.012) + vec3(0.022) * smoothstep(-0.2, 0.6, d.z);
        // A dim overhead panel, only straight above: the shaded half of the face
        // reads as deep champagne rather than black. Tilted surfaces (the chamfer)
        // look sideways and never see it, so the edge light is unchanged.
        vec3 overhead = vec3(1.0, 0.96, 0.9) * 0.2 * smoothstep(0.5, 0.95, d.z);
        vec3 color = room + overhead + vec3(1.0, 0.98, 0.95) * box * 1.7 + vec3(1.0, 0.97, 0.92) * rim * 4.2 + vec3(0.55, 0.57, 0.6) * fill * 0.3;
        gl_FragColor = vec4(color, 1.0);
      }
    `
  });
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), sky));
  return env;
}

// The shadow square is SHADOW_SQUARE px wide, centred with SHADOW_INSET px
// round it. Canvas shadowBlur N spreads about 1.5N px, so the inset has to
// clear the widest blur or the texture edge cuts the shadow off.
const SHOW_SHADOWS = false;
const SHADOW_SQUARE = 256;
const SHADOW_INSET = 128;
const SHADOW_CANVAS = SHADOW_SQUARE + SHADOW_INSET * 2;

/** Rounded-square shadow: a tight contact shadow, or a wide soft one. */
function shadowTexture(soft = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHADOW_CANVAS;
  const g = canvas.getContext('2d')!;
  const draw = (blur: number, alpha: number, inset: number) => {
    g.shadowColor = `rgb(0 0 0 / ${alpha})`;
    g.shadowBlur = blur;
    g.shadowOffsetX = 1000;
    g.fillStyle = '#000';
    g.beginPath();
    g.roundRect(inset - 1000, inset, SHADOW_SQUARE, SHADOW_SQUARE, 6);
    g.fill();
  };
  if (soft) draw(20, 0.6, SHADOW_INSET);
  else {
    draw(6, 0.55, SHADOW_INSET);
    draw(2, 0.4, SHADOW_INSET);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * A square slab with slightly rounded corners in plan and a small flat
 * 45-degree chamfer on its top and bottom edges.
 */
function chamferedSlab() {
  const half = CHIP / 2 - BEVEL;
  const inner = half - CORNER;
  const outline = new THREE.Shape();
  outline.moveTo(-inner, -half);
  outline.lineTo(inner, -half);
  outline.absarc(inner, -inner, CORNER, -Math.PI / 2, 0, false);
  outline.lineTo(half, inner);
  outline.absarc(inner, inner, CORNER, 0, Math.PI / 2, false);
  outline.lineTo(-inner, half);
  outline.absarc(-inner, inner, CORNER, Math.PI / 2, Math.PI, false);
  outline.lineTo(-half, -inner);
  outline.absarc(-inner, -inner, CORNER, Math.PI, Math.PI * 1.5, false);
  const depth = THICKNESS - BEVEL * 2;
  // One bevel segment gives a flat chamfer.
  const slab = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 1, curveSegments: 8 });
  slab.translate(0, 0, -depth / 2);
  // Smooth round the corner arcs, but keep the 45-degree creases between the
  // top, the chamfer and the wall sharp.
  const creased = toCreasedNormals(slab, THREE.MathUtils.degToRad(30));
  slab.dispose();
  return creased;
}

/**
 * The chip body in the same metal as the face on top of it: the same colour
 * and finish, following the face's wipe so a lid colour change carries over.
 * Its flat chamfer keeps its own normals, so it mirrors the studio horizon.
 */
function bodyMetal(uniforms: ReturnType<typeof chipFaceMaterial>['uniforms']) {
  const material = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.175 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uMorph: uniforms.uMorph, uEtchColor: uniforms.uEtchColor, uFaceColor: uniforms.uFaceColor });
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vChipPos;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vChipPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform float uMorph;\nuniform vec3 uEtchColor;\nuniform vec3 uFaceColor;\nvarying vec3 vChipPos;\nvoid main() {`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Same fade as the face.
        float bodyMix = uMorph;
        // 0.97 matches the face's finish channel on its plain surface.
        diffuseColor.rgb = mix(uEtchColor * 0.97, uFaceColor, bodyMix);`
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n        roughnessFactor = 0.175;');
  };
  return material;
}

// background: the page colour behind the chip (the halo and shadows multiply
// onto it).
export async function createChipScene({ tier, background = 0xffffff }: { tier: ChipTier; background?: number }): Promise<ChipScene> {
  const renderer = new THREE.WebGLRenderer({ antialias: tier === 'high', powerPreference: 'high-performance' });
  const maxDpr = tier === 'high' ? 2 : 1.5;
  renderer.setClearColor(background, 1);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 2, 300);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = studioEnvironment();
  const environment = pmrem.fromScene(studio, 0.02).texture;
  studio.traverse(object => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      (object.material as THREE.Material).dispose();
    }
  });
  scene.environment = environment;
  const key = new THREE.DirectionalLight(0xfff6ea, 2.2);
  scene.add(key, key.target);

  // Surfaces ---------------------------------------------------------------
  const size = tier === 'high' ? 2048 : 1024;
  const surfaceTexture = (canvas: HTMLCanvasElement) => {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
  };
  const etchCanvas = document.createElement('canvas');
  etchCanvas.width = etchCanvas.height = size;
  // Block IDs must never blend; 1024 resolves the smallest pads.
  const cellCanvas = document.createElement('canvas');
  cellCanvas.width = cellCanvas.height = 1024;
  drawEtch(etchCanvas, cellCanvas, mulberry32(11));
  const cellTexture = new THREE.CanvasTexture(cellCanvas);
  cellTexture.colorSpace = THREE.NoColorSpace;
  cellTexture.minFilter = cellTexture.magFilter = THREE.NearestFilter;
  cellTexture.generateMipmaps = false;
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = faceCanvas.height = size;
  const artwork = new Image();
  // The site serves media from the CDN origin, so the source has to be fetched
  // with CORS or WebGL refuses the texture upload (a tainted canvas throws on
  // texImage2D) and the scene runs without its artwork.
  artwork.crossOrigin = 'anonymous';
  artwork.src = FACE_ARTWORK;
  await artwork.decode();
  drawFace(faceCanvas, artwork);
  const etchTexture = surfaceTexture(etchCanvas);
  const faceTexture = surfaceTexture(faceCanvas);
  const surface = chipFaceMaterial(etchTexture, cellTexture, faceTexture, 1 / size, FACE, CORNER);
  surface.uniforms.uInk.value = 1;

  // Chip -------------------------------------------------------------------
  const geometries: THREE.BufferGeometry[] = [];
  const geo = <G extends THREE.BufferGeometry>(geometry: G) => {
    geometries.push(geometry);
    return geometry;
  };
  const root = new THREE.Group();
  scene.add(root);
  const bodyMaterial = bodyMetal(surface.uniforms);
  const body = new THREE.Mesh(geo(chamferedSlab()), bodyMaterial);
  const face = new THREE.Mesh(geo(new THREE.PlaneGeometry(FACE, FACE)), surface.material);
  face.position.z = THICKNESS / 2 + 0.004;
  root.add(body, face);

  // Shadows lie on the page, not on the chip: a tight contact shadow that
  // only forms as the chip lands, and a wide soft one that grows and fades
  // with height.
  const shadowFit = (CHIP * SHADOW_CANVAS) / SHADOW_SQUARE;
  const shadowGeo = geo(new THREE.PlaneGeometry(1, 1));
  const makeShadow = (soft: boolean) => {
    const material = new THREE.MeshBasicMaterial({ map: shadowTexture(soft), color: 0x000000, transparent: true, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(shadowGeo, material);
    mesh.position.z = GROUND + 0.001;
    scene.add(mesh);
    return { mesh, material };
  };
  const contact = makeShadow(false);
  const ambient = makeShadow(true);

  // Rainbow halo -------------------------------------------------------------
  const ringMaterial = new THREE.ShaderMaterial({
    transparent: true,
    // Multiply onto the white page: dst * src.
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      // How much of each colour channel a band takes out of the white page: red out reads
      // blue, green out reads pink, blue out reads yellow. The press halo uses its own.
      uAbsorb: { value: new THREE.Vector3(0.44, 0.15, 0.4) },
      // How fast the light thins with distance from the chip.
      uThin: { value: 0.3 },
      // Stretches the pattern outward from the chip edge (1 = the intro's spread).
      uReach: { value: 1 },
      // 1 keeps the halo off the chip itself (and a little margin round it).
      uChipClear: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uOpacity;
      uniform vec3 uAbsorb;
      uniform float uThin;
      uniform float uReach;
      uniform float uChipClear;
      varying vec2 vPos;
      float sdRoundBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }
      // One broad band, per channel. On the white page each channel is absorbed at
      // its own distance (dispersion): blue first, on the inside (yellow), then
      // green (pink), then red outermost (cyan-blue). x is the distance from the
      // chip edge in half-widths. Where the pulses overlap the colours blend back
      // towards grey-free pastel, and outside every pulse the page is white.
      // One wave front with glass-like layers. Each colour channel has a main fringe
      // whose chip side (sigmaIn) is the tighter and whose outer side (sigmaOut) fades
      // out softly into the page, so the outermost ring has no hard outline, and
      // behind it, towards the chip, a few weaker fringes that die away. The three
      // channels sit at different places, have different widths and ripple at
      // different spacings and phases (red the widest, blue the tightest), so the
      // fringes slide past each other and read as stacked layers of colour.
      vec3 pulse(float x, float centre, float sigmaIn, float sigmaOut, float split, float lambda, float reach) {
        vec3 d = vec3(x) - (vec3(centre) + split * vec3(1.35, 0.1, -0.8));
        vec3 width = vec3(1.55, 0.85, 0.6);
        vec3 z = d / (mix(vec3(sigmaIn), vec3(sigmaOut), step(vec3(0.0), d)) * width);
        vec3 main = exp(-z * z);
        // Behind the main fringe: narrow lobes (cos cubed, so the gaps between them
        // go clear), spaced per channel, fading with distance and absent right at
        // the main fringe so the two never double up.
        vec3 behind = max(-d, vec3(0.0));
        vec3 lam = lambda * vec3(1.25, 1.0, 0.8);
        vec3 lobe = pow(0.5 + 0.5 * cos(6.2832 * behind / lam + vec3(0.0, 2.1, 4.2)), vec3(3.0));
        vec3 start = smoothstep(vec3(0.0), 0.7 * lam, behind);
        vec3 fade = exp(-(behind * behind) / (reach * reach));
        return min(main + 0.62 * lobe * start * fade, vec3(1.0));
      }
      void main() {
        // Chip half-widths, the same scale on both axes: every layer is offset from the
        // chip by the same distance on all sides, so outer layers keep the chip's
        // proportions instead of stretching sideways.
        vec2 u = vPos / 2.6;
        float angle = atan(u.y, u.x);
        float p = uProgress;
        // 0 in the middle of each side, 1 on the four diagonals, a smooth sine
        // between: the one thing that varies round the ring is how wide it is.
        float corner = 0.5 - 0.5 * cos(4.0 * angle);
        // The energy wave: a front travelling out from the chip with crests
        // following behind it, with clear white gaps between them. Each crest
        // further out is wider, more split and weaker, so the light spreads out
        // and thins. Light is kept multiplicatively, so crests that touch never
        // stack into a grey band.
        float front = mix(0.3, 7.0, p);
        float spacing = mix(0.8, 1.5, p);
        // The same rounded box for every crest; offsetting it outward rounds it
        // on its own, as a real wave front would.
        // Distance outside the chip. An ordinary offset from a rounded box gets rounder
        // the further out it goes and turns circular too early, so each layer here is
        // a superellipse instead: a squircle that keeps the chip's square shape at any
        // size. Its exponent n falls from 4 (a soft square) to 2 (a true circle) starting
        // almost at once (p eases out fast, so a late start is felt as very late) and
        // finishing before the halo is fully out.
        float n = mix(4.0, 2.0, smoothstep(0.04, 0.75, p));
        vec2 au = max(abs(u), vec2(1e-4));
        float eSquircle = pow(pow(au.x, n) + pow(au.y, n), 1.0 / n) - 1.0;
        float eRound = sdRoundBox(u, vec2(1.0), 0.45);
        // Next to the chip both agree; the offset-box distance takes over only at the end.
        float e = mix(eSquircle, eRound, smoothstep(0.25, 0.8, p));
        // The true distance from the chip edge, then the pattern's distance, stretched
        // outward from the edge by uReach so a larger halo keeps its shape next to the chip.
        float eChip = e;
        e = max(e, 0.0) / uReach + min(e, 0.0);
        vec3 keep = vec3(1.0);
        for (int k = 0; k < 1; k++) {
          float fk = float(k);
          float centre = front - fk * spacing;
          // A crest only exists once it has left the chip.
          float born = smoothstep(0.2, 0.6, centre);
          // One sine runs round the ring (0 mid-side, 1 on the diagonals) and blends
          // every property, so sides and corners flow into each other with no seam.
          // Corners keep their width (1.9x); the sides are wider than before (1.5x,
          // was 1.0x) and spread their colours further apart.
          // A bump of light where a side turns into a corner (corner = 0.5): 0 at the
          // middle of a side and at the heart of a corner, 1 in between. It only changes
          // brightness; widening the band there as well bulges the outline into petals.
          float joint = sin(3.14159 * corner);
          float sigma = (0.16 + 0.06 * fk + 0.25 * p) * mix(1.5, 1.9, corner);
          float split = (0.21 + 0.08 * fk) * (1.0 + 1.6 * p) * mix(1.4, 1.7, corner);
          // The sides carry less light; the energy gathers in the four corners.
          float gain = pow(0.62, fk) * mix(0.35, 1.0, corner) * (1.0 + 0.5 * joint) * born;
          // Along the four sides the band also reaches inward, towards the chip; the
          // corners and the outer edge keep their width. The same sine as above, so
          // the extra width fades smoothly into the corners.
          float sigmaIn = sigma * 0.8 * (1.0 + 0.35 * (1.0 - corner));
          // The fringes spread and the trail behind the front lengthens as the halo grows.
          float lambda = 0.34 + 0.75 * p;
          float reach = 0.9 + 1.7 * p;
          // Light thins as it travels: strongest next to the chip, fainter every ring
          // further out, whatever the front is doing. The wake behind the front is
          // laid out from the front, so without this the outermost ring is the loudest.
          float thin = exp(-max(e, 0.0) * uThin);
          // Off the chip body (where asked), easing in just outside its edge.
          float clear = mix(1.0, smoothstep(0.02, 0.3, eChip), uChipClear);
          vec3 a = pulse(e, centre, sigmaIn, sigma * mix(1.1, 2.0, p), split, lambda, reach) * uAbsorb * gain * thin * clear;
          // Soft knee: small amounts pass as they are, the deepest are eased off, so
          // the strongest colour never darkens into a hard, contrasty band.
          a = a / (1.0 + 1.3 * a);
          vec3 passed = vec3(1.0) - clamp(a, 0.0, 0.5);
          // Between the pink (green taken out) and the blue (red taken out) both
          // channels are low at once, which is the dullest stretch. Lift it towards
          // white by the amount of that overlap: same hue, lighter, no extra contrast.
          float pinkToBlue = smoothstep(0.0, 0.16, min(a.r, a.g));
          passed = mix(passed, vec3(1.0), 0.4 * pinkToBlue);
          // Taking out only red leaves green and blue, which reads cyan. Let the
          // red-absorbing outer band take a little green with it, so it lands on a
          // true blue. Done after the overlap above, so that lift is not affected.
          passed.g -= 0.6 * (1.0 - passed.r) * passed.g;
          keep *= passed;
        }
        // The whole wave thins as it spreads.
        vec3 transmitted = mix(vec3(1.0), keep, mix(1.0, 0.75, p));
        gl_FragColor = vec4(mix(vec3(1.0), transmitted, uOpacity), 1.0);
      }
    `
  });
  const ring = new THREE.Mesh(geo(new THREE.PlaneGeometry(64, 64)), ringMaterial);
  ring.position.z = GROUND - 0.01;
  // It lies on the page, further from the camera than the held chip it was sized against.
  ring.scale.setScalar(1 / LANDED_SCALE);
  const ringBaseScale = 1 / LANDED_SCALE;
  ring.renderOrder = -1;
  scene.add(ring);

  // Chip-only bloom ----------------------------------------------------------
  // Only the chip is drawn into a half-float target (no page, halo or shadow). Its
  // overbright parts are blurred at two scales and laid back on top: added as light
  // over the chip itself, and as a warm multiplied haze on the white page around it
  // (white cannot be made brighter, so out there the glow has to be a tint).
  // Tuned by measuring the canvas with the glow on and off at the same instant. At a
  // threshold of 1.2 and a gain of 2 the white block flashes get a soft halo (about
  // a tenth of the frame lifted by more than 0.05 early on, almost nothing by more
  // than 0.2) and the settled chip is left alone bar a faint glint on its brightest
  // edges. A threshold of 1.5 with a gain of 1 lifted two thirds of the frame, far
  // too much; 2.4 and above did nothing visible.
  const BLOOM = { threshold: 1.2, knee: 0.6, strength: 2, startBoost: 1.8 };
  const bloomSupported = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  let bloomStrength = BLOOM.strength;
  const bloomTarget = (depth: boolean) =>
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const chipTarget = bloomTarget(true);
  const bloomA = bloomTarget(false);
  const bloomB = bloomTarget(false);
  const bloomC = bloomTarget(false);
  const bloomD = bloomTarget(false);
  const quadScene = new THREE.Scene();
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(geo(new THREE.PlaneGeometry(2, 2)));
  quad.frustumCulled = false;
  quadScene.add(quad);
  const quadVertex = /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `;
  const quadMaterial = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: THREE.ShaderMaterialParameters = {}) =>
    new THREE.ShaderMaterial({ vertexShader: quadVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const brightUniforms = { tMap: { value: null as THREE.Texture | null }, uThreshold: { value: BLOOM.threshold }, uKnee: { value: BLOOM.knee } };
  const brightMaterial = quadMaterial(
    /* glsl */ `
    uniform sampler2D tMap;
    uniform float uThreshold;
    uniform float uKnee;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tMap, vUv);
      float peak = max(c.r, max(c.g, c.b));
      // Soft knee: light just under the threshold starts to count, so the glow
      // fades in rather than switching on at a line.
      float soft = clamp(peak - uThreshold + uKnee, 0.0, 2.0 * uKnee);
      soft = soft * soft / (4.0 * uKnee + 1e-4);
      float keep = max(soft, peak - uThreshold) / max(peak, 1e-4);
      gl_FragColor = vec4(c.rgb * keep, c.a);
    }
  `,
    brightUniforms
  );
  const blurUniforms = { tMap: { value: null as THREE.Texture | null }, uStep: { value: new THREE.Vector2() } };
  const blurMaterial = quadMaterial(
    /* glsl */ `
    uniform sampler2D tMap;
    uniform vec2 uStep;
    varying vec2 vUv;
    void main() {
      vec4 sum = texture2D(tMap, vUv) * 0.227027;
      sum += (texture2D(tMap, vUv + uStep) + texture2D(tMap, vUv - uStep)) * 0.1945946;
      sum += (texture2D(tMap, vUv + uStep * 2.0) + texture2D(tMap, vUv - uStep * 2.0)) * 0.1216216;
      sum += (texture2D(tMap, vUv + uStep * 3.0) + texture2D(tMap, vUv - uStep * 3.0)) * 0.054054;
      sum += (texture2D(tMap, vUv + uStep * 4.0) + texture2D(tMap, vUv - uStep * 4.0)) * 0.016216;
      gl_FragColor = sum;
    }
  `,
    blurUniforms
  );
  const compositeUniforms = { tNear: { value: null as THREE.Texture | null }, tFar: { value: null as THREE.Texture | null }, uStrength: { value: 1 } };
  const compositeHead = /* glsl */ `
    uniform sampler2D tNear;
    uniform sampler2D tFar;
    uniform float uStrength;
    varying vec2 vUv;
  `;
  // Light added over the chip, in display space. a.a is the chip's blurred coverage.
  const glowMaterial = quadMaterial(
    compositeHead +
      /* glsl */ `
    void main() {
      vec4 a = texture2D(tNear, vUv);
      vec4 b = texture2D(tFar, vUv);
      float onChip = smoothstep(0.35, 0.65, a.a);
      // Mostly the tight halo, a little of the wide one; no tone curve on top of it.
      vec3 g = a.rgb * 0.3 + b.rgb * 0.2;
      g = g / (1.0 + g * 2.0);
      gl_FragColor = vec4(g * vec3(1.0, 0.96, 0.88) * 0.4 * uStrength * onChip, 1.0);
    }
  `,
    compositeUniforms,
    { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }
  );
  // Warm haze on the page around the chip: amber takes out blue most, then green.
  const hazeMaterial = quadMaterial(
    compositeHead +
      /* glsl */ `
    void main() {
      vec4 a = texture2D(tNear, vUv);
      vec4 b = texture2D(tFar, vUv);
      float offChip = 1.0 - smoothstep(0.3, 0.7, a.a);
      vec3 g = a.rgb * 0.35 + b.rgb * 0.25;
      float amount = dot(g, vec3(0.3333));
      amount = amount / (1.0 + amount * 2.0);
      vec3 absorb = amount * offChip * uStrength * vec3(0.04, 0.14, 0.32);
      gl_FragColor = vec4(vec3(1.0) - absorb, 1.0);
    }
  `,
    compositeUniforms,
    { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor }
  );
  const drawQuad = (material: THREE.Material, target: THREE.WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCamera);
  };
  const blurPass = (from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, horizontal: boolean) => {
    blurUniforms.tMap.value = from.texture;
    blurUniforms.uStep.value.set(horizontal ? 1 / from.width : 0, horizontal ? 0 : 1 / from.height);
    drawQuad(blurMaterial, to);
  };
  const bloomSize = new THREE.Vector2();
  const sizeBloom = () => {
    renderer.getDrawingBufferSize(bloomSize);
    const at = (shift: number) => [Math.max(1, Math.round(bloomSize.x) >> shift), Math.max(1, Math.round(bloomSize.y) >> shift)] as const;
    chipTarget.setSize(...at(1));
    bloomA.setSize(...at(2));
    bloomB.setSize(...at(2));
    bloomC.setSize(...at(3));
    bloomD.setSize(...at(3));
  };
  const clearColor = new THREE.Color();
  const renderBloom = () => {
    const ringShown = ring.visible;
    const contactShown = contact.mesh.visible;
    const ambientShown = ambient.mesh.visible;
    ring.visible = contact.mesh.visible = ambient.mesh.visible = false;
    renderer.getClearColor(clearColor);
    const clearAlpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(chipTarget);
    renderer.render(scene, camera);
    renderer.setClearColor(clearColor, clearAlpha);
    ring.visible = ringShown;
    contact.mesh.visible = contactShown;
    ambient.mesh.visible = ambientShown;
    // Bright parts down to a quarter size and blurred, then a wider copy at an eighth.
    brightUniforms.tMap.value = chipTarget.texture;
    drawQuad(brightMaterial, bloomA);
    blurPass(bloomA, bloomB, true);
    blurPass(bloomB, bloomA, false);
    blurPass(bloomA, bloomC, true);
    blurPass(bloomC, bloomD, false);
    blurPass(bloomD, bloomC, true);
    blurPass(bloomC, bloomD, false);
    compositeUniforms.tNear.value = bloomA.texture;
    compositeUniforms.tFar.value = bloomD.texture;
    // Stronger at the start, converging on the tuned strength (multiplier 1.8 -> 1).
    compositeUniforms.uStrength.value = bloomStrength * lerp(BLOOM.startBoost, 1, easeInOutSine(span(lastTime, T.glowEase)));
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    drawQuad(hazeMaterial, null);
    drawQuad(glowMaterial, null);
    renderer.autoClear = autoClear;
    renderer.setRenderTarget(null);
  };
  let sceneStats = { calls: 0, triangles: 0 };

  // Press halo overlay -------------------------------------------------------
  // The same halo shader on its own transparent canvas, so it can be laid over the page and
  // spread past the card. A top-down orthographic view of the ring alone: on the chip's own
  // framing the ring plane is drawn at the chip's scale, so mapping CSS pixels straight onto
  // page units keeps it the same size relative to the chip as in the card.
  const haloCanvas = document.createElement('canvas');
  const haloRenderer = new THREE.WebGLRenderer({ canvas: haloCanvas, alpha: true, antialias: false, premultipliedAlpha: false });
  haloRenderer.setClearColor(0xffffff, 1);
  const haloScene = new THREE.Scene();
  const haloCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  haloCamera.position.set(0, 0, 5);
  haloCamera.lookAt(0, 0, 0);
  const haloMaterial = ringMaterial.clone();
  haloMaterial.uniforms.uAbsorb.value.set(...PRESS.overflowAbsorb);
  haloMaterial.uniforms.uThin.value = PRESS.overflowThin;
  haloMaterial.uniforms.uReach.value = PRESS.overflowReach;
  haloMaterial.uniforms.uChipClear.value = 1;
  // On its own canvas there is nothing underneath to multiply onto; draw it opaque and let
  // the page do the multiply (mix-blend-mode on the canvas).
  Object.assign(haloMaterial, { transparent: false, blending: THREE.NoBlending });
  // Larger than the intro's plane: the press halo reaches further and must not hit its edge.
  const haloMesh = new THREE.Mesh(geo(new THREE.PlaneGeometry(200, 200)), haloMaterial);
  haloScene.add(haloMesh);
  const haloView = { width: 1, height: 1 };
  const haloAt = { x: 0, y: 0, height: 1 };
  const halo = {
    canvas: haloCanvas,
    resize(width: number, height: number, dpr: number) {
      haloRenderer.setPixelRatio(Math.min(dpr, maxDpr));
      haloRenderer.setSize(width, height, false);
      haloView.width = width;
      haloView.height = height;
    },
    place(x: number, y: number, height: number) {
      haloPlaced = true;
      haloAt.x = x;
      haloAt.y = y;
      haloAt.height = height;
    },
    render(seconds: number) {
      const k = span(seconds, [0.06, PRESS_DURATION]);
      if (seconds < 0 || seconds >= PRESS_DURATION || k >= 1) {
        haloRenderer.clear();
        return false;
      }
      // In the card's own framing VIEW_SPAN units fill the box's height at the camera's rest
      // distance, where the held chip sits. The landed chip and the ring lie farther away, by
      // 1 / LANDED_SCALE, so on screen a CSS pixel there is VIEW_SPAN / (height * LANDED_SCALE)
      // ring units. The ring plane is drawn unscaled here: that unit already includes it.
      const unitsPerPixel = VIEW_SPAN / (haloAt.height * LANDED_SCALE);
      const halfW = (haloView.width / 2) * unitsPerPixel;
      const halfH = (haloView.height / 2) * unitsPerPixel;
      // Shift the view so the halo's centre lands on (x, y).
      const ox = (haloAt.x - haloView.width / 2) * unitsPerPixel;
      const oy = (haloAt.y - haloView.height / 2) * unitsPerPixel;
      Object.assign(haloCamera, { left: -halfW - ox, right: halfW - ox, top: halfH + oy, bottom: -halfH + oy });
      haloCamera.updateProjectionMatrix();

      haloMaterial.uniforms.uProgress.value = PRESS.overflowRing * easeOutQuad(k);
      haloMaterial.uniforms.uOpacity.value = PRESS.overflowOpacity * Math.min(1, k / 0.08) * (1 - easeInOutCubic(span(k, [0.45, 1])));
      haloRenderer.render(haloScene, haloCamera);
      return true;
    }
  };

  // Frame update -------------------------------------------------------------
  const pointer = new THREE.Vector2();
  const smoothPointer = new THREE.Vector2();
  const lightDirection = new THREE.Vector3();
  // Resting distance for the current aspect; set by resize().
  let restDistance = 40;
  // How high the chip is held above the page, so that in perspective it lands at LANDED_SCALE.
  let lift = 35;
  let lastTime = 0;
  let viewWidth = 1;
  let viewHeight = 1;
  let landing: { x: number; y: number; height: number } | null = null;
  let pressTime = -1;
  let haloPlaced = false;
  // The landing, worked out in resize(): how much farther the camera rests than the
  // canvas's own framing would put it, and how far (in CSS pixels) the picture is shifted
  // so the chip lands on the box's centre.
  const landingShift = new THREE.Vector2();
  let landingFar = 1;
  const placeLanding = () => {
    if (!landing) {
      landingShift.set(0, 0);
      landingFar = 1;
      return;
    }
    // At its own framing the chip lands at FACE / VIEW_SPAN of the shorter side; in the
    // box it lands at that share of the box's height. Resting farther by this ratio
    // makes the two the same size.
    const shorter = Math.min(viewWidth, viewHeight);
    // Below 1 the camera rests nearer than its own framing, for a chip shown larger
    // than the box's framing (a zoomed card).
    landingFar = Math.max(0.2, shorter / Math.max(1, landing.height));
    // The camera stays straight over the chip and the lens is shifted instead (an
    // off-axis view, like a shift lens), so the chip's reflections are exactly those of
    // the card's own framing and nothing changes in brightness at the hand-over. Moving
    // the camera sideways tilted the view onto the metal and dimmed it by a few percent.
    landingShift.set(landing.x - viewWidth / 2, landing.y - viewHeight / 2);
  };
  // Shift the picture by (dx, dy) CSS pixels: a view offset onto a larger virtual frame.
  const applyShift = (dx: number, dy: number) => {
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) camera.clearViewOffset();
    else camera.setViewOffset(viewWidth, viewHeight, -dx, -dy, viewWidth, viewHeight);
  };

  // Straight down throughout; only the distance and the framing change.
  const placeCamera = (time: number) => {
    const p = easeRhythm(span(time, T.pullBack));
    // Interpolate in log space so the zoom reads as an even pull-back.
    // The frame at the rest distance is restSpan tall and restSpan * aspect wide; shrink it
    // until its longer side is START_COVER of the face. A fixed zoom only covered the
    // shorter side, so a wide frame showed white left and right of the chip.
    const restSpan = camera.aspect >= 1 ? VIEW_SPAN : VIEW_SPAN / camera.aspect;
    const startZoom = (FACE * START_COVER) / (restSpan * Math.max(1, camera.aspect));
    // With a landing target the camera ends farther (landingFar), and the picture is
    // shifted (landingShift) so the chip lands in the card's spot at the card's size. The
    // start framing is unchanged: the chip still fills the screen, centred, at 0 s.
    const rest = restDistance * landingFar;
    const distance = rest * Math.pow(startZoom / landingFar, 1 - p);
    camera.position.set(START_TARGET.x * (1 - p), START_TARGET.y * (1 - p), lift + THICKNESS / 2 + distance);
    camera.up.set(0, 1, 0);
    camera.lookAt(camera.position.x, camera.position.y, 0);
    applyShift(landingShift.x * p, landingShift.y * p);
  };

  const update = (time: number) => {
    lastTime = time;
    placeCamera(time);
    // Pressed down hard: it barely moves at first, then slams in at full speed.
    const fall = easeInQuart(span(time, T.drop));
    const height = lift * (1 - fall);
    // A press of the landed chip sinks it away from the camera, by a share of the camera's
    // distance so it reads the same at any framing.
    const pressT = pressTime >= 0 && pressTime < PRESS_DURATION ? pressTime : -1;
    const sink = pressT < 0 ? 0 : pressSink(pressT);
    const toCamera = camera.position.z - THICKNESS / 2 - height;
    root.position.z = height - sink * PRESS.depth * toCamera;
    surface.uniforms.uPulse.value = pressT < 0 ? 0 : pressPulse(pressT) * PRESS.pulse;

    // The view never turns, so the light does. One direction drives the key
    // light, the studio softbox (the reflection that reads as the light) and
    // the shadows: it starts low on the right and climbs round to the upper
    // right, where the softbox sits at rest.
    smoothPointer.lerp(pointer, 0.12);
    const climb = easeInOutSine(span(time, T.light));
    const azimuthDeg = lerp(-20, SOFTBOX_AZIMUTH, climb) - smoothPointer.x * 40;
    const azimuth = THREE.MathUtils.degToRad(azimuthDeg);
    const elevation = THREE.MathUtils.degToRad(lerp(28, SOFTBOX_ELEVATION, climb) + smoothPointer.y * 14);
    lightDirection.set(Math.cos(elevation) * Math.cos(azimuth), Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation));
    key.position.copy(lightDirection).multiplyScalar(30);
    // Turning the studio by this much carries the softbox to the light's azimuth.
    scene.environmentRotation.z = THREE.MathUtils.degToRad(azimuthDeg - SOFTBOX_AZIMUTH);

    const morph = easeInOutSine(span(time, T.morph));
    surface.uniforms.uMorph.value = morph;
    surface.uniforms.uFlatten.value = span(time, T.flatten);
    surface.uniforms.uGridOut.value = span(time, T.gridOut);
    surface.uniforms.uPattern.value = easeInOutSine(span(time, T.pattern));
    surface.uniforms.uTime.value = time;
    // Shadows fall away from the light, further the higher the chip is. While
    // it is held up they sit far below, hidden behind it; they slide in as it
    // drops. The etched die never casts one: they only start with the lid.
    const raised = height / lift;
    const awayX = -Math.cos(azimuth);
    const awayY = -Math.sin(azimuth);
    const reach = Math.min(1.2, THICKNESS / Math.tan(elevation));
    contact.mesh.position.set(awayX * reach, awayY * reach, GROUND + 0.002);
    contact.mesh.scale.setScalar(shadowFit);
    contact.material.opacity = 0.26 * morph * Math.pow(1 - raised, 4);
    const spread = reach + raised * 2.5;
    ambient.mesh.position.set(awayX * spread, awayY * spread, GROUND + 0.001);
    ambient.mesh.scale.setScalar(shadowFit * (1.01 + raised * 0.25));
    ambient.material.opacity = morph * lerp(0.07, 0.03, raised);
    // Page shadows are switched off for now; flip SHOW_SHADOWS to bring them back.
    contact.mesh.visible = ambient.mesh.visible = SHOW_SHADOWS && morph > 0;

    const ringT = span(time, T.ring);
    ring.visible = ringT > 0 && ringT < 1;
    // The halo stays centred on the chip and is sized against it, so it keeps the same
    // spread relative to the chip; scaling it up with the farther rest keeps it as wide
    // on screen as before.
    ring.scale.setScalar(ringBaseScale * landingFar);
    ringMaterial.uniforms.uProgress.value = easeOutQuad(ringT);
    ringMaterial.uniforms.uOpacity.value = Math.min(1, ringT / 0.1) * (1 - easeInOutCubic(span(ringT, [0.5, 1])));
    // A press sends out a small halo of its own once the intro's has gone, unless it is
    // being drawn on the overlay canvas instead (halo.place has been called).
    if (pressT >= 0 && ringT >= 1 && !haloPlaced) {
      const k = span(pressT, [0.06, PRESS_DURATION]);
      ring.visible = k > 0 && k < 1;
      ringMaterial.uniforms.uProgress.value = PRESS.ring * easeOutQuad(k);
      ringMaterial.uniforms.uOpacity.value = 0.8 * Math.min(1, k / 0.08) * (1 - easeInOutCubic(span(k, [0.35, 1])));
    }
  };

  const resize = (width: number, height: number, dpr: number) => {
    renderer.setPixelRatio(Math.min(dpr, maxDpr));
    renderer.setSize(width, height, false);
    sizeBloom();
    const aspect = width / Math.max(1, height);
    camera.aspect = aspect;
    // Hold VIEW_SPAN units across the shorter side, the way the cover-fit video does on 16:9.
    const spanHeight = aspect >= 1 ? VIEW_SPAN : VIEW_SPAN / aspect;
    restDistance = spanHeight / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    viewWidth = width;
    viewHeight = height;
    placeLanding();
    lift = restDistance * landingFar * (1 / LANDED_SCALE - 1);
    camera.updateProjectionMatrix();
    placeCamera(lastTime);
  };

  resize(640, 360, 1);
  update(0);
  // Warm every program up front; the first visible frame must not stall on a compile.
  ring.visible = true;
  renderer.compile(scene, camera);
  if (bloomSupported) renderBloom();

  // dispose() force-loses the context, so anything drawn afterwards would compile against
  // a dead GL context and throw inside three. Drawing is simply over once disposed.
  let disposed = false;

  return {
    canvas,
    render(time) {
      if (disposed) return;
      update(time);
      renderer.render(scene, camera);
      // Counted before the bloom passes, so the readout is the scene's own.
      sceneStats = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      if (bloomSupported && bloomStrength > 0) renderBloom();
    },
    resize,
    setPointer(x, y) {
      pointer.set(x, y);
    },
    setLidMark(mark) {
      surface.uniforms.uInk.value = mark === 'white' ? 1 : 0;
    },
    setBloom(strength) {
      bloomStrength = Math.max(0, strength) * BLOOM.strength;
    },
    setPress(seconds) {
      pressTime = seconds;
    },
    halo,
    setLanding(next) {
      landing = next;
      placeLanding();
      lift = restDistance * landingFar * (1 / LANDED_SCALE - 1);
      placeCamera(lastTime);
    },
    stats() {
      return { ...sceneStats, dpr: renderer.getPixelRatio() };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      geometries.forEach(geometry => geometry.dispose());
      for (const { material } of [contact, ambient]) {
        material.map?.dispose();
        material.dispose();
      }
      haloMaterial.dispose();
      haloRenderer.dispose();
      haloRenderer.forceContextLoss();
      haloCanvas.remove();
      [surface.material, bodyMaterial, ringMaterial, brightMaterial, blurMaterial, glowMaterial, hazeMaterial].forEach(material => material.dispose());
      [chipTarget, bloomA, bloomB, bloomC, bloomD].forEach(target => target.dispose());
      [etchTexture, cellTexture, faceTexture, environment].forEach(texture => texture.dispose());
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    }
  };
}
