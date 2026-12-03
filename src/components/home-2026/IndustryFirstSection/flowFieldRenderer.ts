/**
 * A warp-speed starfield bursting out from behind a title, rendered with
 * three.js.
 *
 * Light streaks radiate from an ellipse around the title, as if the viewer
 * were flying into it. Each streak is a point travelling toward the camera,
 * so it sits at screen distance 1 / z past the ellipse: it accelerates and
 * lengthens on its own as it nears the edge of the frame. Three layers at
 * different densities, speeds and widths give parallax. Most streaks are
 * cream to gold, a few deep copper or pale ivory, over an espresso ground.
 * Only streak heads run past 1 and bloom.
 * The card-to-section portal is the jump: speed triples and the streaks
 * stretch into long lines. The title is plain white throughout, with no
 * glow.
 */
import * as THREE from 'three-homepage';
import { EffectComposer } from 'three-homepage/examples/jsm/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three-homepage/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three-homepage/examples/jsm/postprocessing/UnrealBloomPass.js';

// Where the vanishing point rests with no pointer over the card, in units of
// the card's half height: left of and above the title.
const REST_X = -0.55;
const REST_Y = 0.32;

export type FlowTitleFont = { size: number; weight: string; family: string; letterSpacing: number };

const VERTEX = `precision highp float;
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`;

// Shared by both passes: where the title sits and how to sample it.
const COMMON = `precision highp float;
uniform vec2 uRes;        // buffer size, device px
uniform float uDpr;
uniform float uTravel;    // depth travelled by the streaks
uniform float uSpeed;     // cruise speed, 0.2 idle to 1 active
uniform float uWarp;      // the portal jump, 0-1
uniform float uDensity;   // 0-1: share of streaks lit, grows on activation
uniform vec2 uPointer;    // vanishing point offset, css px
uniform vec2 uObstacle;   // half extents of the area behind the title, css px
uniform float uScale;     // title scale
uniform float uSpan;      // half height of the card at rest, css px
uniform sampler2D uText;
uniform vec2 uTextHalf;   // half size of the title texture, css px
uniform float uTitleRise; // how far the title sits above its rest, css px

const float TAU = 6.2831853;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

vec2 titleUv(vec2 p) {
  vec2 local = (p - vec2(0., uTitleRise)) / uScale;
  return vec2((local.x + uTextHalf.x) / (2. * uTextHalf.x), (uTextHalf.y - local.y) / (2. * uTextHalf.y));
}

float inTitle(vec2 uv) {
  return step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
}

float titleAt(vec2 p) {
  vec2 uv = titleUv(p);
  return texture(uText, uv).a * inTitle(uv);
}

// One layer of streaks. The circle is cut into n angular cells with one
// ray each; s is the distance past the source ellipse, in units where 1 is
// about the card's half height, and the depth of that point is 1 / s.
// Streaks repeat along each ray with their own period, so every ray carries
// a sparse procession of them.
vec3 rayLayer(float theta, float r, float s, float n, float speed, float width, float gain, float seed) {
  float a = theta / TAU * n + seed;
  float id = mod(floor(a), n) + seed * 17.;
  // The second step keeps a zero density dark: a hash can land on exactly 0,
  // and step(0., 0.) is 1.
  float lit = step(hash(id + 5.3), uDensity) * step(1e-4, uDensity);
  if (lit == 0. || s <= 0.) return vec3(0.);
  // Distance from the ray, css px, so the line keeps a steady width.
  float center = .2 + .6 * hash(id + 1.7);
  float dpx = abs(fract(a) - center) * TAU / n * r;
  // Rays thicken as they come closer, out toward the frame.
  float w = max(width * (.45 + s * 1.3), .55);
  float profile = exp(-.5 * dpx * dpx / (w * w));
  float z = 1. / s;
  float period = 9. + 9. * hash(id + 2.9);
  float along = mod(z + uTravel * speed + hash(id) * period, period);
  // Motion blur: long streaks at cruise, near-continuous lines in the jump.
  float len = (2. + 3. * hash(id + 4.1)) * (.3 + .7 * uSpeed) * (1. + 2. * uWarp);
  float tail = 1. - along / len;
  if (tail <= 0.) return vec3(0.);
  // The head is brightest and runs past 1 so it blooms; the tail fades.
  float body = pow(tail, 1.8) + smoothstep(.9, 1., tail) * .9;
  // Fade in gradually from the source, so it has no visible edge, and let
  // the nearest streaks burn brighter.
  float depth = smoothstep(0., .35, s) * (.45 + .55 * smoothstep(.1, .8, s));
  float pick = hash(id + 6.6);
  // Warm light: cream through gold, with a few copper and ivory accents.
  vec3 tint = mix(vec3(1., .88, .66), vec3(1., .7, .38), hash(id + 7.7));
  if (pick < .1) tint = vec3(.86, .42, .16);
  else if (pick < .16) tint = vec3(1., .96, .86);
  return tint * body * depth * profile * gain;
}

// The whole field, in HDR, around a vanishing point at the title's centre.
vec3 warpField(vec2 p) {
  vec2 q = p - uPointer;
  float r = length(q);
  float theta = atan(q.y, q.x);
  // The source is a small ellipse in the shape of the title, well inside it.
  // Streaks fade in from it gradually, so it has no edge and no shape of its
  // own; they are faint where they pass behind the word.
  vec2 axes = uObstacle * uScale * vec2(.3, .45);
  vec2 dir = q / max(r, 1e-3);
  float rb = 1. / length(dir / axes);
  float s = (r - rb) / (uSpan * 1.2);
  vec3 color = rayLayer(theta, r, s, 460., .55, .5, .55, 0.)
    + rayLayer(theta, r, s, 230., 1., .9, .85, 1.)
    + rayLayer(theta, r, s, 96., 1.7, 1.6, 1.2, 2.);
  return color;
}
`;

// Pass 1: the streaks in HDR.
const FLOW = `${COMMON}
out highp vec4 fragColor;

void main() {
  vec2 p = (gl_FragCoord.xy - uRes * .5) / uDpr;
  fragColor = vec4(warpField(p), 1.);
}`;

// Pass 3: tonemap streaks and bloom, then the title.
const FINAL = `${COMMON}
uniform sampler2D tDiffuse; // streaks + bloom, HDR
uniform float uTitle;       // title reveal, 0-1
in vec2 vUv;
out highp vec4 fragColor;

void main() {
  vec2 p = (gl_FragCoord.xy - uRes * .5) / uDpr;
  // Chromatic dispersion. Light is split radially from the vanishing point,
  // so each streak fans into a spectrum along its own line of travel: red
  // leads outward, violet trails. Nothing is split at the centre, more toward
  // the edges, much more during the jump. Seven taps across the spectrum
  // blend the split smoothly instead of into three ghosts.
  vec2 fromCenter = (p - uPointer) * uDpr / uRes;
  float reach = length(fromCenter * vec2(uRes.x / uRes.y, 1.));
  vec2 spread = fromCenter * (.012 + .03 * uWarp) * smoothstep(.05, .7, reach);
  vec3 hdr = vec3(0.);
  vec3 weight = vec3(0.);
  for (int i = 0; i < 7; i++) {
    float k = float(i) / 6.;
    // Red, orange, yellow, green, cyan, blue, violet across the taps.
    vec3 band = clamp(vec3(1.5 - k * 3., 1. - abs(k - .5) * 3., k * 3. - 1.5), 0., 1.)
      + vec3(smoothstep(.75, 1., k) * .6, 0., 0.);
    hdr += texture(tDiffuse, vUv + spread * (.5 - k)).rgb * band;
    weight += band;
  }
  hdr /= weight;
  // Tonemap on the brightest channel so bright streaks keep their hue
  // instead of every channel clipping toward white.
  float peak = max(max(hdr.r, hdr.g), hdr.b);
  float mapped = peak < .8 ? peak : .8 + .2 * (1. - exp(-(peak - .8) / .2));
  vec3 col = hdr * mapped / max(peak, 1e-4);
  // A flat espresso ground, added after the split so it stays one colour.
  col = 1. - (1. - vec3(.07, .034, .014)) * (1. - col);
  // The title is plain white throughout, small or settled, with no glow.
  col = mix(col, vec3(1.), clamp(titleAt(p) * uTitle, 0., 1.));
  fragColor = vec4(col, 1.);
}`;

function setFont(ctx: CanvasRenderingContext2D, font: FlowTitleFont) {
  ctx.font = `${font.weight} ${font.size}px ${font.family}`;
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${font.letterSpacing}px`;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
}

function makeTitleTexture(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas);
  // The shaders index rows top-down, as the canvas stores them.
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

export function createFlowFieldRenderer(canvas: HTMLCanvasElement, getOptions: () => { speed: number }, quality?: { pixelRatio?: number }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  const dpr = Math.min(window.devicePixelRatio || 1, quality?.pixelRatio ?? 2);
  renderer.setPixelRatio(dpr);

  const titleCanvas = document.createElement('canvas');
  titleCanvas.width = titleCanvas.height = 1;
  // Reused, since the intro re-rasterises the title every frame.
  const titleCtx = titleCanvas.getContext('2d')!;
  let titleTexture = makeTitleTexture(titleCanvas);

  // Uniform objects shared by both passes, so one write updates each.
  const shared = {
    uRes: { value: new THREE.Vector2(1, 1) },
    uDpr: { value: dpr },
    uTravel: { value: 0 },
    uSpeed: { value: 0 },
    uWarp: { value: 0 },
    uDensity: { value: 0 },
    uPointer: { value: new THREE.Vector2() },
    uObstacle: { value: new THREE.Vector2(1, 1) },
    uScale: { value: 1 },
    uSpan: { value: 1 },
    uText: { value: titleTexture as THREE.Texture },
    uTextHalf: { value: new THREE.Vector2(1, 1) },
    uTitleRise: { value: 0 }
  };
  const material = (fragmentShader: string, extra: Record<string, THREE.IUniform>) =>
    new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERTEX,
      fragmentShader,
      uniforms: { ...shared, ...extra },
      depthTest: false,
      depthWrite: false
    });
  const flowMaterial = material(FLOW, {});
  const finalMaterial = material(FINAL, { tDiffuse: { value: null }, uTitle: { value: 0 } });

  const composer = new EffectComposer(renderer);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.35, 1);
  // Only streak heads run past 1, so they alone bloom; the tails stay crisp.
  (bloom.highPassUniforms as Record<string, THREE.IUniform>).smoothWidth.value = 0.1;
  composer.addPass(new ShaderPass(flowMaterial));
  composer.addPass(bloom);
  composer.addPass(new ShaderPass(finalMaterial));

  let portal = 0;
  let titleAlpha = 0;
  let titleKey = '';
  let titleRise = 0;
  // Where the pointer asks the vanishing point to be, -1 to 1, and where it
  // has eased to so far.
  const pointerTarget = new THREE.Vector2();
  const pointer = new THREE.Vector2();

  return {
    /** Card-to-section expansion, 0-1: the jump to warp, as the title grows. */
    setPortal(progress: number) {
      portal = Math.max(0, Math.min(1, progress));
    },
    /** Streak density on the same 0-1200 scale as the old streak count. */
    setStreakCount(count: number) {
      shared.uDensity.value = Math.max(0, Math.min(1, count / 1200));
    },
    /**
     * Pointer over the card, -1 to 1 on each axis with y up, or 0, 0 to
     * centre. The vanishing point leans a little toward it.
     */
    setPointer(x: number, y: number) {
      pointerTarget.set(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
    },
    /**
     * How far through its rise the title still has to go, 0-1: 1 sits it a
     * little above its rest, 0 at rest where the DOM title is.
     */
    setTitleRise(amount: number) {
      titleRise = Math.max(0, Math.min(1, amount));
    },
    /** The title's reveal, 0-1. */
    setTitleAlpha(alpha: number) {
      titleAlpha = Math.max(0, Math.min(1, alpha));
    },
    /**
     * Rasterise the title with the DOM title's exact font so the two can swap
     * in place. The obstacle is measured from the same text, so the trails
     * follow any change in size or spacing. `display` swaps in other
     * characters, each centred where the real one sits, so the layout and
     * the trails hold still while they change.
     */
    setTitle(text: string, font: FlowTitleFont, display = text) {
      const key = `${display}|${font.size}|${font.weight}|${font.family}|${font.letterSpacing}|${dpr}`;
      if (key === titleKey) return;
      titleKey = key;
      const ctx = titleCtx;
      setFont(ctx, font);
      const metrics = ctx.measureText(text);
      const width = metrics.width;
      // Room for the trailing tracking and scramble glyphs wider than the
      // letters they stand in for.
      const halfWidth = width / 2 + font.size * 0.8 + Math.abs(font.letterSpacing);
      const halfHeight = font.size * 0.9;
      const pixelWidth = Math.ceil(halfWidth * 2 * dpr);
      const pixelHeight = Math.ceil(halfHeight * 2 * dpr);
      const resized = titleCanvas.width !== pixelWidth || titleCanvas.height !== pixelHeight;
      titleCanvas.width = pixelWidth;
      titleCanvas.height = pixelHeight;
      ctx.clearRect(0, 0, pixelWidth, pixelHeight);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      setFont(ctx, font);
      // CSS centres the font's content area in the line box, so the baseline
      // sits (ascent - descent) / 2 below the centre.
      const ascent = metrics.fontBoundingBoxAscent ?? font.size * 0.8;
      const descent = metrics.fontBoundingBoxDescent ?? font.size * 0.2;
      const baseline = (ascent - descent) / 2;
      // Canvas letterSpacing also trails the last glyph and is counted in the
      // centred box, so centred text lands half a space (and, per glyph, half
      // a space again) left of centre. Shift by ls/2 to centre the ink itself;
      // the wide intro tracking made the offset plainly visible.
      const ls = font.letterSpacing;
      if (display === text) {
        ctx.fillText(text, halfWidth + ls / 2, halfHeight + baseline);
      } else {
        const left = halfWidth - (width - ls) / 2;
        for (let i = 0; i < text.length; i++) {
          const before = ctx.measureText(text.slice(0, i)).width;
          const own = ctx.measureText(text[i]).width - ls;
          ctx.fillText(display[i] ?? '', left + before + own / 2 + ls / 2, halfHeight + baseline);
        }
      }
      // GPU storage is fixed at first upload, so a new size needs a new texture.
      if (resized) {
        titleTexture.dispose();
        titleTexture = makeTitleTexture(titleCanvas);
        shared.uText.value = titleTexture;
      } else {
        titleTexture.needsUpdate = true;
      }
      shared.uTextHalf.value.set(pixelWidth / dpr / 2, pixelHeight / dpr / 2);
      shared.uObstacle.value.set(width / 2 + font.size * 0.55, font.size * 0.62);
    },
    /**
     * `restHeight` is the card's height; pass it when the buffer is sized to
     * something larger, like the section during the portal, so the streaks
     * keep their scale and nothing jumps when the buffer changes size.
     */
    resize(width: number, height: number, restHeight = height) {
      shared.uSpan.value = restHeight / 2;
      renderer.setSize(width, height, false);
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
      renderer.getDrawingBufferSize(shared.uRes.value);
    },
    render(deltaSeconds = 1 / 60) {
      const warp = Math.sin(portal * Math.PI * 0.5);
      const speed = getOptions().speed;
      // Cruise is speed 20; the jump triples it.
      shared.uTravel.value += speed * 0.16 * (1 + warp * 2) * deltaSeconds;
      shared.uSpeed.value = Math.min(speed / 20, 1.5);
      shared.uWarp.value = warp;
      shared.uScale.value = 1 + warp * 0.6;
      // About 40px above its rest on a 706px card, scaled with the card.
      shared.uTitleRise.value = titleRise * shared.uSpan.value * 0.12;
      pointer.lerp(pointerTarget, 1 - Math.exp(-deltaSeconds * 6));
      // Scaled to the resting card, so the reach holds through the portal.
      // At rest the vanishing point sits up and to the left of the title, so
      // the streaks fly in at an angle; the pointer swings it from there,
      // over half of the way to the card's edges on either axis.
      const reach = shared.uSpan.value;
      const x = Math.max(-1.3, Math.min(1.3, REST_X + pointer.x * 0.9));
      const y = Math.max(-0.85, Math.min(0.85, REST_Y + pointer.y * 0.6));
      shared.uPointer.value.set(x * reach, y * reach);
      finalMaterial.uniforms.uTitle.value = titleAlpha;
      composer.render(deltaSeconds);
    },
    dispose() {
      composer.dispose();
      bloom.dispose();
      flowMaterial.dispose();
      finalMaterial.dispose();
      titleTexture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
