import * as THREE from 'three-homepage';
import { RoomEnvironment } from 'three-homepage/examples/jsm/environments/RoomEnvironment.js';

/** The authored ball is measured in the 1920 × 1080 video frame. */
const ORIGIN = { x: 955.5, y: 503.5, radius: 132.5, width: 1920, height: 1080 };
/** Seconds for the parted letters to reach their widest. */
const PART_TIME = 0.11;
/** Layers per letter; stacked they read as the letter's thickness. */
const LETTER_LAYERS = 6;
/** How far below eye level the ball passes the viewer, in ball radii. */
const PASS_BELOW = 1.6;
/** Forward speed per unit of the launch setting, in focal lengths per second. */
const LAUNCH_SPEED = 1.05;
/** The letters start to part this long before the ball reaches them, in seconds. */
const PUNCH_LEAD = 0.08;

export interface BreakoutTuning {
  /** Global playback rate, for inspecting frames. */
  speed: number;
  /** Multiplier on the launch speed out of the screen. */
  launch: number;
  /** How hard the ball comes back from behind the viewer, 0–1; the floor grips harder to match. */
  rebound: number;
  /** Where the ball comes to rest, as a fraction of the way to the eye. */
  restDepth: number;
  /** Sideways offset of the resting ball from the card centre, in card widths. */
  restOffset: number;
  /** How hard the ball pushes the letters aside as it passes through them. */
  punch: number;
  /** How far the title floats in front of the card, as a fraction of the camera distance. */
  textDepth: number;
  /** Ripple band width as a fraction of the card width. */
  ringWidth: number;
  /** Maximum refraction offset in CSS pixels. */
  refraction: number;
  /** Channel separation of the refraction, 0 = none. */
  dispersion: number;
  /** Specular rim strength on the glass. */
  highlight: number;
  /** Brightness of the 2D→3D scan line on the ball. */
  scan: number;
}

export const DEFAULT_TUNING: BreakoutTuning = {
  speed: 1,
  launch: 1.4,
  rebound: 0.9,
  restDepth: 0.1,
  restOffset: 0.26,
  punch: 1,
  textDepth: 0.14,
  ringWidth: 0.105,
  refraction: 26,
  dispersion: 0.18,
  highlight: 0,
  scan: 3
};

const ROUND_RECT = /* glsl */ `
float roundRect(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - (halfSize - radius);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}`;

const screenVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The card surface as thick glass. The ball punches straight through and the
// glass answers afterwards with one widening water ripple. Refraction is
// sampled per channel so dispersion only appears where the surface bends.
const screenFragment = /* glsl */ `
uniform sampler2D uVideo;
uniform sampler2D uStill;
uniform float uMix;
uniform vec2 uSize;
uniform vec2 uCoverScale;
uniform float uRadius;
uniform vec2 uRingC;
uniform float uRingR, uRingW, uRingA;
uniform float uRefract, uDisp, uSpec;
varying vec2 vUv;
${ROUND_RECT}

vec2 slope(vec2 p) {
  vec2 g = vec2(0.0);
  vec2 v = p - uRingC;
  float d = length(v);
  float q = (d - uRingR) / uRingW;
  // One broad crest followed by a soft trough, like a single water ripple.
  float e = exp(-q * q);
  g += v / max(d, 1e-3) * e * (-2.0 * q * cos(1.5 * q) - 1.5 * sin(1.5 * q)) * uRingA;
  return g;
}

vec3 media(vec2 p) {
  vec2 uv = (p / uSize - 0.5) * uCoverScale + 0.5;
  uv.y = 1.0 - uv.y;
  return mix(texture2D(uVideo, uv).rgb, texture2D(uStill, uv).rgb, uMix);
}

void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  float edge = roundRect(p - uSize * 0.5, uSize * 0.5, uRadius);
  // Calm the surface where it meets the card edge instead of smearing the border.
  float calm = smoothstep(0.0, 36.0, -edge);
  vec2 g = slope(p) * calm;
  vec2 o = g * uRefract;
  // Channels separate only where the surface bends strongly.
  float spread = uDisp * smoothstep(0.15, 1.0, length(o) / max(uRefract, 1e-3));
  vec3 color = vec3(
    media(p + o * (1.0 - spread)).r,
    media(p + o).g,
    media(p + o * (1.0 + spread)).b);
  // Surface normal in screen space (y down). Light comes from the upper right.
  vec3 n = normalize(vec3(-g * 0.85, 1.0));
  vec3 l = normalize(vec3(0.45, -0.6, 1.0));
  vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
  float rest = pow(h.z, 110.0);
  color *= 1.0 + (dot(n, l) - l.z) * 0.4;
  color += max(pow(max(dot(n, h), 0.0), 110.0) - rest, 0.0) * uSpec;
  gl_FragColor = vec4(color, 1.0 - smoothstep(-0.75, 0.75, edge));
  #include <colorspace_fragment>
}`;

// Each letter of the floating title is a thin rigid plate. Only the glyph's
// alpha is used; the tint carries its shading as it tilts.
const glyphFragment = /* glsl */ `
uniform sampler2D uGlyph;
uniform vec3 uInk;
uniform float uTint;
varying vec2 vUv;
void main() {
  gl_FragColor = vec4(uInk * uTint, texture2D(uGlyph, vUv).a);
  #include <colorspace_fragment>
}`;

// The ball's contact shadow on the floor, in viewport pixels. Nothing is
// cast on the card or page: they are the far wall, not a surface to light.
const pageFragment = /* glsl */ `
uniform vec2 uView;
uniform vec4 uContact;
uniform float uSquash;
varying vec2 vUv;
void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uView;
  vec2 c = (p - uContact.xy) / vec2(uContact.z, uContact.z * uSquash);
  gl_FragColor = vec4(vec3(0.0), exp(-dot(c, c) * 2.2) * uContact.w);
}`;

export function createBreakout({
  card,
  video,
  title,
  still,
  tuning,
  onBallClick
}: {
  card: HTMLElement;
  video: HTMLVideoElement;
  title: HTMLElement;
  still: string;
  tuning: BreakoutTuning;
  /** Called when the resting ball is clicked. */
  onBallClick?: () => void;
}) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  // Only the ball is tone mapped; the card shaders pass the footage through untouched.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  // The overlay covers the viewport the ball was launched in and moves with
  // the card from there, so the room stays attached to it. It sits in page
  // coordinates rather than fixed, so page scrolling carries it natively in
  // step with the card; a scroll listener always lands a frame late on
  // touch devices and the overlay would trail and snap back. It spans the
  // large viewport so mobile toolbars collapsing never resize the scene.
  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'absolute',
    top: '0',
    left: '0',
    width: '100%',
    height: 'var(--stage-h, 100dvh)',
    pointerEvents: 'none',
    zIndex: '1000',
    display: 'none'
  });
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });
  const hitTarget = document.createElement('button');
  hitTarget.type = 'button';
  hitTarget.className = 'real-3d-ball-hit-target';
  hitTarget.setAttribute('aria-label', 'Replay REAL 3D');
  Object.assign(hitTarget.style, {
    position: 'absolute',
    display: 'none',
    padding: '0',
    border: '0',
    borderRadius: '50%',
    background: 'transparent',
    cursor: 'pointer',
    pointerEvents: 'auto',
    touchAction: 'manipulation'
  });
  hitTarget.addEventListener('click', () => onBallClick?.());
  overlay.append(canvas, hitTarget);
  document.body.append(overlay);
  // Card position in the viewport at launch. Tracking the card itself, not
  // just the page scroll, keeps the overlay on it while the card rail is
  // swiped sideways (a native horizontal scroll the window never sees).
  let anchorLeft = 0,
    anchorTop = 0,
    anchorScrollX = 0,
    anchorScrollY = 0;
  // How far the card has moved since launch; zero until the overlay shows.
  const drift = () => {
    if (overlay.style.display === 'none') return { x: 0, y: 0 };
    const rect = card.getBoundingClientRect();
    return { x: rect.left - anchorLeft, y: rect.top - anchorTop };
  };
  const follow = () => {
    if (overlay.style.display === 'none') return;
    // Page scrolling already moves the overlay; only correct for the rest
    // (the card rail swiped sideways, or a pinned stage holding the card).
    const { x, y } = drift();
    overlay.style.transform = `translate(${x + scrollX - anchorScrollX}px, ${y + scrollY - anchorScrollY}px)`;
  };

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.add(new THREE.HemisphereLight(0xfffbf6, 0x9d978d, 0.7));
  const sun = new THREE.DirectionalLight(0xfff6ec, 1.9);
  scene.add(sun, sun.target);
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 20000);

  const videoTexture = new THREE.VideoTexture(video);
  videoTexture.colorSpace = THREE.SRGBColorSpace;
  // The site serves media from the CDN origin, so the source has to be fetched
  // with CORS or WebGL refuses the texture upload (a tainted canvas throws on
  // texImage2D) and the scene runs without its artwork.
  const stillTexture = new THREE.TextureLoader().setCrossOrigin('anonymous').load(still, () => scheduleWarm());
  stillTexture.colorSpace = THREE.SRGBColorSpace;

  const screenUniforms = {
    uVideo: { value: videoTexture },
    uStill: { value: stillTexture },
    uMix: { value: 0 },
    uSize: { value: new THREE.Vector2() },
    uCoverScale: { value: new THREE.Vector2(1, 1) },
    uRadius: { value: 0 },
    uRingC: { value: new THREE.Vector2() },
    uRingR: { value: 0 },
    uRingW: { value: 1 },
    uRingA: { value: 0 },
    uRefract: { value: 0 },
    uDisp: { value: 0 },
    uSpec: { value: 0 }
  };
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: screenUniforms,
      vertexShader: screenVertex,
      fragmentShader: screenFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false
    })
  );
  screen.renderOrder = 1;
  const pageUniforms = {
    uView: { value: new THREE.Vector2() },
    uContact: { value: new THREE.Vector4() },
    uSquash: { value: 0.3 },
    uCard: { value: new THREE.Vector4() }
  };
  const page = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: pageUniforms,
      vertexShader: screenVertex,
      fragmentShader: pageFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false
    })
  );
  page.renderOrder = 0;
  scene.add(page, screen);

  // Behind the screen plane the ball keeps the flat, low-contrast look of the
  // footage and stays inside the card. The plane itself is a thin scan line
  // that converts it into a lit, physical object as it passes through.
  const ballUniforms = {
    uScanW: { value: 1 },
    uScanI: { value: 0 },
    uFlat: { value: new THREE.Color('#ebe7e0') },
    uCard: pageUniforms.uCard,
    uCardR: screenUniforms.uRadius,
    uDpr: { value: 1 },
    uViewH: { value: 1 }
  };
  const ballMaterial = new THREE.MeshStandardMaterial({ color: '#efebe4', roughness: 0.5, metalness: 0, envMapIntensity: 0.35 });
  ballMaterial.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, ballUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWPos;
uniform float uScanW, uScanI, uCardR, uDpr, uViewH;
uniform vec3 uFlat;
uniform vec4 uCard;
${ROUND_RECT}`
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
float dz = vWPos.z;
float front = smoothstep(-uScanW, uScanW, dz);
vec2 px = vec2(gl_FragCoord.x / uDpr, uViewH - gl_FragCoord.y / uDpr);
if (front < 0.5 && roundRect(px - uCard.xy - uCard.zw * 0.5, uCard.zw * 0.5, uCardR) > 0.0) discard;
gl_FragColor.rgb = mix(uFlat * (0.9 + 0.1 * normal.y), gl_FragColor.rgb, front);
float w = uScanW * 0.9;
vec3 fringe = vec3(exp(-pow((dz + 0.45 * w) / w, 2.0)), exp(-pow(dz / w, 2.0)), exp(-pow((dz - 0.45 * w) / w, 2.0)));
gl_FragColor.rgb += fringe * uScanI;`
      );
  };
  // Keep the ball in the transparent list so renderOrder draws it after the card.
  ballMaterial.transparent = true;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), ballMaterial);
  ball.renderOrder = 2;
  ball.visible = false;
  scene.add(ball);

  let width = 0,
    height = 0,
    focal = 1;
  let cardRect = card.getBoundingClientRect();
  const layout = () => {
    // The overlay's own box: the layout width and the large viewport height,
    // which stay put while mobile toolbars show and hide.
    width = overlay.offsetWidth || document.documentElement.clientWidth;
    height = overlay.offsetHeight || innerHeight;
    focal = height / (2 * Math.tan(THREE.MathUtils.degToRad(25)));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.set(width / 2, height / 2, focal);
    camera.updateProjectionMatrix();
    // Rects are kept in the frame of the viewport the ball was launched in.
    const rect = card.getBoundingClientRect();
    const moved = drift();
    cardRect = new DOMRect(rect.left - moved.x, rect.top - moved.y, rect.width, rect.height);
    const radius = Number.parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0;
    // z = 0 is exactly one CSS pixel per world unit, so DOM rects map directly.
    screen.position.set(cardRect.left + cardRect.width / 2, height - cardRect.top - cardRect.height / 2, 0);
    screen.scale.set(cardRect.width, cardRect.height, 1);
    page.position.set(width / 2, height / 2, 0);
    page.scale.set(width, height, 1);
    const cover = Math.max(cardRect.width / ORIGIN.width, cardRect.height / ORIGIN.height);
    screenUniforms.uSize.value.set(cardRect.width, cardRect.height);
    screenUniforms.uCoverScale.value.set(cardRect.width / (ORIGIN.width * cover), cardRect.height / (ORIGIN.height * cover));
    screenUniforms.uRadius.value = radius;
    pageUniforms.uView.value.set(width, height);
    pageUniforms.uCard.value.set(cardRect.left, cardRect.top, cardRect.width, cardRect.height);
    ballUniforms.uDpr.value = renderer.getPixelRatio();
    ballUniforms.uViewH.value = height;
    paintTitle();
  };
  // The title floats at depth titleZ in front of the card, one plate per
  // letter, placed so that at rest each projects exactly onto its DOM glyph.
  interface Letter {
    group: THREE.Group;
    layers: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[];
    texture: THREE.Texture;
    /** Rest centre in viewport pixels. */
    x: number;
    y: number;
  }
  const letters: Letter[] = [];
  const quad = new THREE.PlaneGeometry(1, 1);
  let titleZ = 0,
    fontSize = 16;
  const clearLetters = () => {
    for (const letter of letters) {
      scene.remove(letter.group);
      letter.layers.forEach(mesh => mesh.material.dispose());
      letter.texture.dispose();
    }
    letters.length = 0;
  };
  const paintTitle = () => {
    clearLetters();
    const dpr = renderer.getPixelRatio();
    const style = getComputedStyle(title);
    const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    fontSize = Number.parseFloat(style.fontSize);
    titleZ = tuning.textDepth * focal;
    const node = title.firstChild;
    if (!(node instanceof Text)) return;
    const ink = new THREE.Color(style.color);
    const range = document.createRange();
    const moved = drift();
    const draw = (char: string, w: number, h: number, pad: number) => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil((w + pad * 2) * dpr);
      canvas.height = Math.ceil((h + pad * 2) * dpr);
      const context = canvas.getContext('2d')!;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.font = font;
      context.textBaseline = 'middle';
      context.fillStyle = '#fff';
      context.fillText(char, pad, pad + h / 2);
      return new THREE.CanvasTexture(canvas);
    };
    for (let i = 0; i < node.data.length; i++) {
      const char = node.data[i];
      if (!char.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const box = range.getBoundingClientRect();
      const pad = fontSize * 0.2;
      const face = draw(char, box.width, box.height, pad);
      const group = new THREE.Group();
      const layers = Array.from({ length: LETTER_LAYERS }, (_, j) => {
        const mesh = new THREE.Mesh(
          quad,
          new THREE.ShaderMaterial({
            uniforms: { uGlyph: { value: face }, uInk: { value: ink }, uTint: { value: 1 } },
            vertexShader: screenVertex,
            fragmentShader: glyphFragment,
            // Depth tested against the ball: it is behind the type until it
            // passes the title's plane, then covers it.
            transparent: true,
            depthTest: true,
            depthWrite: false
          })
        );
        mesh.scale.set(box.width + pad * 2, box.height + pad * 2, 1);
        mesh.renderOrder = 3 + (LETTER_LAYERS - j) * 0.01;
        group.add(mesh);
        return mesh;
      });
      scene.add(group);
      letters.push({ group, layers, texture: face, x: box.left - moved.x + box.width / 2, y: box.top - moved.y + box.height / 2 });
    }
    placeLetters();
  };

  // The ball parts the type as it goes through: letters are swept aside in
  // its wake, carried a little toward the viewer and turned so their
  // thickness shows, then glide back into place with no bounce. Nothing
  // bends; every letter stays a rigid object.
  const light = new THREE.Vector3(0.45, 0.6, 1).normalize();
  const normal = new THREE.Vector3(),
    tiltAxis = new THREE.Vector3();
  const placeLetters = () => {
    const k = (focal - titleZ) / focal;
    const age = punchAt < 0 ? -1 : clock - punchAt;
    for (const letter of letters) {
      const dx = letter.x - punchCenter.x,
        dy = (letter.y - punchCenter.y) * 0.6;
      const d = Math.hypot(dx, dy),
        ux = d > 1e-3 ? dx / d : 0,
        uy = d > 1e-3 ? dy / d : 0;
      // Letters farther from the hole are reached a moment later.
      const t = age < 0 ? -1 : age - d / (punchR * 24);
      // Critically damped: rises to 1 at PART_TIME, then settles with no overshoot.
      const u = t <= 0 ? 0 : t / PART_TIME;
      const part = tuning.punch * u * Math.exp(1 - u) * (0.35 + 0.65 * Math.exp(-((d / (punchR * 3)) ** 2)));
      const grown = THREE.MathUtils.smoothstep(part, 0, 0.15 * Math.max(tuning.punch, 1e-3));
      const push = part * punchR,
        lift = part * punchR * 0.9;
      const sx = letter.x + ux * push,
        sy = letter.y + uy * push;
      letter.group.position.set(width / 2 + (sx - width / 2) * k, height - (height / 2 + (sy - height / 2) * k), titleZ + lift);
      letter.group.scale.set(k, k, 1);
      // The edge facing the hole turns toward the viewer.
      tiltAxis.set(uy, ux, 0);
      letter.group.quaternion.setFromAxisAngle(tiltAxis, part * 0.75);
      normal.set(0, 0, 1).applyQuaternion(letter.group.quaternion);
      const tint = THREE.MathUtils.clamp(1 + (normal.dot(light) - light.z) * 0.9, 0.72, 1.04);
      const thickness = fontSize * 0.2 * grown;
      letter.layers.forEach((mesh, j) => {
        const back = j / (LETTER_LAYERS - 1);
        mesh.position.z = -thickness * back;
        mesh.material.uniforms.uTint.value = j === 0 ? tint : tint * (0.74 - 0.14 * back);
      });
    }
  };

  // Screen-down Y, camera-forward Z; the viewport rays bound the room.
  const pos = new THREE.Vector3(),
    vel = new THREE.Vector3();
  const spin = new THREE.Vector3(),
    axis = new THREE.Vector3(),
    turn = new THREE.Quaternion();
  let radius = 1,
    clock = 0,
    previous = 0,
    frame = 0,
    restTime = 0,
    launchedAt = 0;
  // Floor grip, and how much of its speed the wall behind the viewer gives
  // back, set per launch so the ball rolls to a stop at its spot.
  let grip = 1,
    kick = 0.5;
  let running = false,
    sleeping = false,
    exited = false,
    ringAt = -1,
    punchAt = -1,
    punchR = 1,
    landed = false;
  const ringCenter = new THREE.Vector2(),
    punchCenter = new THREE.Vector2();
  // The page is the far wall of a room that extends past the viewer: a level
  // floor just below eye height, side walls as wide as the view where the
  // ball comes to rest, and a wall behind the viewer that throws it back.
  const planes = (floorY: number, halfWidth: number, backZ: number) => [
    { normal: new THREE.Vector3(1, 0, 0), offset: halfWidth - width / 2, restitution: 0.7, floor: false },
    { normal: new THREE.Vector3(-1, 0, 0), offset: halfWidth + width / 2, restitution: 0.7, floor: false },
    { normal: new THREE.Vector3(0, -1, 0), offset: floorY, restitution: 0.56, floor: true },
    { normal: new THREE.Vector3(0, 0, 1), offset: 0, restitution: 0.4, floor: false },
    { normal: new THREE.Vector3(0, 0, -1), offset: backZ, restitution: -1, floor: false }
  ];
  let room = planes(0, width, 0);
  const project = (x: number, y: number, z: number) => {
    const s = focal / (focal - z);
    return { x: width / 2 + (x - width / 2) * s, y: height / 2 + (y - height / 2) * s, s };
  };

  // Bounce the ball off one wall/floor plane; returns whether it touched the
  // floor during this pass.
  const resolvePlaneCollision = (plane: (typeof room)[number]) => {
    const gap = plane.normal.dot(pos) + plane.offset - radius;
    if (gap > 0.5) return false;
    if (gap < 0) pos.addScaledVector(plane.normal, -gap);
    const vn = vel.dot(plane.normal);
    if (vn >= 0) return plane.floor;
    if (plane.floor && vn < -60) landed = true;
    let e = 0;
    if (vn < -30) e = plane.restitution < 0 ? kick : plane.restitution;
    vel.addScaledVector(plane.normal, -(1 + e) * vn);
    // Each bounce scuffs off some of the slide along the floor.
    if (plane.floor && e > 0) {
      const scuff = Math.exp(-grip * 0.06);
      vel.x *= scuff;
      vel.z *= scuff;
    }
    if (plane.floor) {
      // Contact trades slip for rolling spin.
      const n3 = new THREE.Vector3(plane.normal.x, -plane.normal.y, plane.normal.z);
      const v3 = new THREE.Vector3(vel.x, -vel.y, vel.z);
      spin.lerp(n3.cross(v3).divideScalar(radius), 0.6);
    }
    return plane.floor;
  };

  const step = (h: number) => {
    vel.y += height * 1.8 * h;
    // No air drag: the glass never holds the ball and it keeps its momentum
    // through the flight. Only the floor slows it.
    pos.addScaledVector(vel, h);
    let onFloor = false;
    // Once out, the page is a wall it cannot go back through.
    if (pos.z > radius * 1.5) exited = true;
    for (const plane of exited ? room : [...room.slice(0, 3), room[4]]) {
      if (resolvePlaneCollision(plane)) onFloor = true;
    }
    if (onFloor) {
      const roll = Math.exp(-grip * h);
      vel.x *= roll;
      vel.z *= roll;
      spin.multiplyScalar(Math.exp(-1.2 * h));
    }
    const speed = spin.length();
    if (speed > 1e-4) {
      axis.copy(spin).divideScalar(speed);
      turn.setFromAxisAngle(axis, speed * h);
      ball.quaternion.premultiply(turn);
    }
    restTime = onFloor && vel.length() < 6 ? restTime + h : 0;
    if (restTime > 0.4) {
      vel.set(0, 0, 0);
      spin.set(0, 0, 0);
      sleeping = true;
    }
  };

  const update = (real: number) => {
    const dt = real * tuning.speed;
    clock += dt;
    if (!sleeping) {
      const steps = Math.max(1, Math.ceil(dt * 240));
      for (let i = 0; i < steps && !sleeping; i++) step(dt / steps);
    }
    screenUniforms.uMix.value = Math.min(1, (performance.now() - launchedAt) / 200);

    const screenPos = project(pos.x, pos.y, pos.z);
    const cardX = screenPos.x - cardRect.left,
      cardY = screenPos.y - cardRect.top;
    const z = pos.z;
    // The letters react just as the ball's front reaches their plane.
    if (punchAt < 0 && z + radius + vel.z * PUNCH_LEAD > titleZ) {
      punchAt = clock;
      punchCenter.set(screenPos.x, screenPos.y);
      punchR = radius * screenPos.s;
    }
    placeLetters();
    if (ringAt < 0 && z > 0) {
      ringAt = clock;
      ringCenter.set(cardX, cardY);
    }
    const age = ringAt < 0 ? -1 : clock - ringAt;
    const reach = Math.hypot(cardRect.width, cardRect.height) * 0.8;
    const bandWidth = tuning.ringWidth * cardRect.width;
    screenUniforms.uRingC.value.copy(ringCenter);
    screenUniforms.uRingR.value = age < 0 ? 0 : radius + (reach - radius) * (1 - Math.exp(-age * 1.9));
    screenUniforms.uRingW.value = bandWidth * (1 + Math.max(age, 0) * 0.7);
    screenUniforms.uRingA.value = age < 0 ? 0 : THREE.MathUtils.smoothstep(age, 0, 0.08) * Math.exp(-age * 1.5);
    screenUniforms.uRefract.value = tuning.refraction;
    screenUniforms.uDisp.value = tuning.dispersion;
    screenUniforms.uSpec.value = tuning.highlight;

    const floor = room[2];
    const floorGap = Math.max(0, floor.normal.dot(pos) + floor.offset - radius);
    const reachFloor = radius + floorGap;
    const foot = project(pos.x - floor.normal.x * reachFloor, pos.y - floor.normal.y * reachFloor, pos.z - floor.normal.z * reachFloor);
    // A level floor foreshortens with its drop below eye height.
    pageUniforms.uSquash.value = THREE.MathUtils.clamp((floor.offset - height / 2) / Math.max(focal - pos.z, 1), 0.12, 0.6);
    const nearViewer = 1 - THREE.MathUtils.smoothstep(pos.z, focal - radius * 6, focal - radius * 3);
    pageUniforms.uContact.value.set(
      foot.x,
      foot.y,
      radius * foot.s * 1.15,
      0.32 * Math.exp(-floorGap / (radius * 2.5)) * THREE.MathUtils.smoothstep(z, radius, radius * 4) * nearViewer
    );

    ballUniforms.uScanW.value = radius * 0.07;
    ballUniforms.uScanI.value = tuning.scan * (1 - THREE.MathUtils.smoothstep(Math.abs(z), radius * 0.9, radius * 1.15));
    ball.position.set(pos.x, height - pos.y, pos.z);
    ball.scale.setScalar(radius);
    sun.position.set(ball.position.x + 700, ball.position.y + 900, pos.z + 1000);
    sun.target.position.copy(ball.position);
  };

  const tick = (now: number) => {
    frame = 0;
    if (!running) return;
    const real = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
    previous = now;
    update(real);
    renderer.render(scene, camera);
    const rippleDone = ringAt >= 0 && clock - ringAt > 3;
    if (sleeping && rippleDone) {
      running = false;
      settled = true;
      handBack(true);
      renderer.render(scene, camera);
      return;
    }
    frame = requestAnimationFrame(tick);
  };

  // The card is handed back to the page once everything has settled.
  const handBack = (done: boolean) => {
    screen.visible = !done;
    for (const letter of letters) letter.group.visible = !done;
    // The page's still frame covers the held video once it is back.
    video.style.visibility = 'hidden';
    title.style.visibility = done ? '' : 'hidden';
    // At rest the ball tucks under the fixed header as the page scrolls.
    overlay.style.zIndex = done ? '99' : '1000';
    const p = project(pos.x, pos.y, pos.z),
      r = radius * p.s;
    Object.assign(hitTarget.style, {
      display: done && onBallClick ? 'block' : 'none',
      left: `${p.x - r}px`,
      top: `${p.y - r}px`,
      width: `${r * 2}px`,
      height: `${r * 2}px`
    });
  };
  let settled = false;
  let laidOut = '';
  const relayout = () => {
    // Mobile toolbars fire resize while scrolling; skip it when the stage is unchanged.
    const size = `${overlay.offsetWidth}x${overlay.offsetHeight}`;
    if (size === laidOut && overlay.style.display !== 'none') return;
    laidOut = size;
    layout();
    if (overlay.style.display === 'none' || running) return;
    handBack(settled);
    renderer.render(scene, camera);
  };

  // Lay the overlay over the viewport as it is now, still hidden, and key the
  // layout so an aim taken earlier can be reused if nothing has moved.
  const stage = () => {
    const rect = card.getBoundingClientRect();
    anchorLeft = rect.left;
    anchorTop = rect.top;
    anchorScrollX = scrollX;
    anchorScrollY = scrollY;
    overlay.style.transform = '';
    overlay.style.left = `${scrollX}px`;
    overlay.style.top = `${scrollY}px`;
    // Measure the overlay's box while it is laid out.
    overlay.style.visibility = 'hidden';
    overlay.style.display = 'block';
    const box = [rect.left, rect.top, rect.width, rect.height, overlay.offsetWidth, overlay.offsetHeight];
    return box.map(v => Math.round(v * 2) / 2).join() + JSON.stringify(tuning);
  };
  // The throw as aimed, replayed from the start for every dry run and the launch.
  const aimStart = new THREE.Vector3(),
    aimVel = new THREE.Vector3();
  let aimedFor = '';
  const resetThrow = () => {
    clock = 0;
    restTime = 0;
    sleeping = false;
    exited = false;
    landed = false;
    spin.set(2.4, 3.6, 0.7);
    ball.quaternion.identity();
    pos.copy(aimStart);
    vel.copy(aimVel);
  };
  // Aiming dry-runs the whole throw a few dozen times. It only depends on
  // where the card sits in the viewport, so it can run ahead of the hand-off.
  const aim = (key: string) => {
    layout();
    laidOut = `${overlay.offsetWidth}x${overlay.offsetHeight}`;
    const cover = Math.max(cardRect.width / ORIGIN.width, cardRect.height / ORIGIN.height);
    const sx = cardRect.left + (cardRect.width - ORIGIN.width * cover) / 2 + ORIGIN.x * cover;
    const sy = cardRect.top + (cardRect.height - ORIGIN.height * cover) / 2 + ORIGIN.y * cover;
    const screenRadius = ORIGIN.radius * cover;
    // Start fully behind the plane with the same projected size and center.
    radius = screenRadius / (1 - (2 * screenRadius) / focal);
    const z0 = -2 * radius;
    const s = focal / (focal - z0);
    pos.set(width / 2 + (sx - width / 2) / s, height / 2 + (sy - height / 2) / s, z0);
    // Straight at the viewer, aimed to pass just under the eye: on screen it
    // holds its place and grows until it bursts out past the bottom edge,
    // then the wall behind the viewer sends it back into the room.
    const restZ = Math.max(focal * tuning.restDepth, radius * 1.5);
    const passY = height / 2 + radius * PASS_BELOW;
    const floorY = Math.max(passY + radius * 1.2, pos.y + radius * 1.5);
    room = planes(floorY, Math.max((width / 2) * (1 - restZ / focal) - radius, radius * 2), focal + radius * 4);
    const flight = (focal - z0) / (focal * LAUNCH_SPEED * tuning.launch);
    const gravity = height * 1.8;
    vel.set((width / 2 - pos.x) / flight, (passY - pos.y - 0.5 * gravity * flight * flight) / flight, (focal - z0) / flight);
    // Dry-run the throw to find the kick and sideways drift that stop it at its spot.
    aimStart.copy(pos);
    aimVel.copy(vel);
    // A livelier rebound comes back faster and is braked harder. A harder
    // kick off the back wall always carries it farther into the room, so a
    // bisection finds the kick that stops it at its spot.
    grip = THREE.MathUtils.lerp(0.8, 4, tuning.rebound);
    const calibrateKick = () => {
      let lo = 0,
        hi = 1;
      for (let pass = 0; pass < 16; pass++) {
        kick = (lo + hi) / 2;
        resetThrow();
        // Once it rolls back past its spot it would stop nearer the page.
        for (let i = 0; i < 240 * 12 && !sleeping && !(vel.z < 0 && pos.z < restZ); i++) step(1 / 240);
        if (pos.z < restZ) hi = kick;
        else lo = kick;
      }
      kick = lo;
    };
    // Sideways it only meets the floor's damping, so where it stops is
    // close to linear in the sideways speed; a few secant steps aim it.
    const restX = () => {
      resetThrow();
      for (let i = 0; i < 240 * 12 && !sleeping; i++) step(1 / 240);
      return pos.x;
    };
    calibrateKick();
    const sRest = focal / (focal - restZ);
    const targetX = width / 2 + (cardRect.left + cardRect.width * (0.5 + tuning.restOffset) - width / 2) / sRest;
    let vx0 = aimVel.x,
      x0 = restX();
    let vx1 = vx0 + (targetX - x0) / Math.max(flight * 3, 0.5),
      x1 = 0;
    for (let pass = 0; pass < 4 && Math.abs(x0 - targetX) > 2; pass++) {
      aimVel.x = vx1;
      x1 = restX();
      const next = vx1 + ((targetX - x1) * (vx1 - vx0)) / (x1 - x0 || 1);
      vx0 = vx1;
      x0 = x1;
      vx1 = next;
    }
    aimVel.x = vx0;
    calibrateKick();
    aimedFor = key;
  };
  // One hidden frame with everything in it: the shaders finish linking and the
  // still, the title and the current video frame are uploaded, all ahead of
  // the hand-off frame instead of inside it.
  const warm = () => {
    if (disposed || running) return;
    const shown = ball.visible;
    ball.visible = true;
    renderer.render(scene, camera);
    ball.visible = shown;
  };
  let disposed = false;
  let warmTimer: ReturnType<typeof setTimeout> | undefined;
  function scheduleWarm() {
    clearTimeout(warmTimer);
    // Safari has no requestIdleCallback; a short timeout keeps it off the load path.
    warmTimer = setTimeout(() => {
      if (typeof requestIdleCallback === 'function') requestIdleCallback(warm, { timeout: 1000 });
      else warm();
    }, 500);
  }

  layout();
  addEventListener('resize', relayout);
  addEventListener('scroll', follow, { capture: true, passive: true });
  // Warm up the shaders synchronously. compileAsync() runs the same synchronous
  // compile() first and then polls until the programs report ready; that poll
  // cannot be cancelled, so disposing the renderer on unmount makes it throw
  // from inside a timeout (currentProgram is gone).
  renderer.compile(scene, camera);

  return {
    /** Hand off from the paused video's current frame. */
    launch() {
      cancelAnimationFrame(frame);
      const key = stage();
      // Reuse the aim taken during playback if the card has not moved since.
      if (key !== aimedFor) aim(key);
      resetThrow();
      previous = 0;
      ringAt = -1;
      punchAt = -1;
      running = true;
      settled = false;
      launchedAt = performance.now();
      ball.visible = true;
      overlay.style.visibility = '';
      update(0);
      // The WebGL surface now carries the frame, the title and the ball.
      handBack(false);
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    },
    /**
     * Aim the throw and upload its textures while the footage still plays, so
     * the hand-off frame only has to show the stage.
     */
    prime() {
      if (running || overlay.style.display !== 'none') return;
      aim(stage());
      warm();
      overlay.style.display = 'none';
      overlay.style.visibility = '';
    },
    reset() {
      running = false;
      settled = false;
      cancelAnimationFrame(frame);
      overlay.style.display = 'none';
      handBack(true);
      hitTarget.style.display = 'none';
      video.style.visibility = '';
    },
    get landed() {
      return landed;
    },
    get clock() {
      return clock;
    },
    get debug() {
      return { pos: pos.toArray(), sleeping, kick, grip, letters, punchAt, punchR, punchCenter, titleZ };
    },
    dispose() {
      disposed = true;
      clearTimeout(warmTimer);
      running = false;
      cancelAnimationFrame(frame);
      removeEventListener('resize', relayout);
      removeEventListener('scroll', follow, { capture: true });
      overlay.remove();
      videoTexture.dispose();
      stillTexture.dispose();
      clearLetters();
      environment.dispose();
      pmrem.dispose();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          (object.material as THREE.Material).dispose();
        }
      });
      renderer.dispose();
    }
  };
}
