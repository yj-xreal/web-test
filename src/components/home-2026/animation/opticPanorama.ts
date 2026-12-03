import { home2026_OpticsPanoramaBg, home2026_OpticsX1Silicon } from '@/constants/images/home-2026';
import type { AnimationScope } from './AnimationScope';
import type { ScrollTrigger as Trigger } from 'gsap/ScrollTrigger';
import type * as Three from 'three-optics';
export default function initializeOpticPanorama(scope: AnimationScope) {
  const { gsap, ScrollTrigger } = scope;

  gsap.registerPlugin(ScrollTrigger);
  const opticSection = document.querySelector<HTMLElement>('[data-optic-panorama]')!;
  const opticStage = document.querySelector<HTMLElement>('[data-optic-stage]')!;
  const opticLayout = document.querySelector<HTMLElement>('.optic-layout')!;
  const opticCanvas = document.querySelector<HTMLCanvasElement>('[data-optic-canvas]')!;
  if (!opticCanvas) return;
  const opticPanorama = opticCanvas.parentElement!;
  const opticTitle = document.querySelector<HTMLElement>('[data-optic-title]')!;
  if (!opticTitle) return;
  const opticTitleHeading = opticTitle.querySelector<HTMLElement>('h2')!;
  const opticFrame = document.querySelector<HTMLElement>('[data-optic-frame]')!;
  const opticFrameMedia = document.querySelector<HTMLElement>('[data-optic-frame-media]')!;
  const opticOutline = document.querySelector<SVGPathElement>('[data-optic-outline]')!;
  const opticSee = document.querySelector<HTMLElement>('[data-optic-see]')!;
  const opticFov = document.querySelector<HTMLElement>('[data-optic-fov]')!;
  const opticCaption = document.querySelector<HTMLElement>('[data-optic-caption]')!;
  // Industry first is an independent document section. The legacy optical-to-
  // Industry handoff remains disabled and must not resolve a live DOM owner.
  const screenTitleCopy = null as HTMLElement | null;
  const screenValidationCardsWrap = document.querySelector<HTMLElement>('.screen-validation-cards-wrap');
  const industryTitleCopy = document.querySelector<HTMLElement>('.screen-validation-industry-copy');
  const industryTitleHeading = industryTitleCopy?.querySelector<HTMLElement>('h2');
  // The optical story now ends on its own World-leading FOV frame.  Keep the
  // former Industry/fullscreen handoff code dormant so a stale ScrollTrigger
  // callback or a late media decode cannot take ownership of the stage.
  const opticHandoffEnabled = false;
  const opticReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const opticTextElements = [opticTitleHeading, opticSee, opticFov].filter(Boolean);
  opticTextElements.forEach(element => element.style.setProperty('--bg-progress', opticReducedMotion ? '100' : '30'));

  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  const smooth = (value: number) => {
    const progress = clamp(value);
    return progress * progress * (3 - 2 * progress);
  };
  // Use one ease-out curve for the optical frame and the camera so each
  // segment starts decisively and settles into its endpoint together.

  const mix = (start: number, end: number, progress: number) => start + (end - start) * progress;

  // Pose value: eased between the handoff start and its target while the
  // handoff runs, otherwise the pre-handoff value.
  const handoffValue = (enabled: boolean, from: number, to: number, morph: number, rest: number) => (enabled ? mix(from, to, morph) : rest);

  function cardsHaveReachedViewport() {
    if (!screenValidationCardsWrap) return true;
    // ScrollTrigger's measured start can land a fraction of a pixel after the
    // actual layout edge. Use a small tolerance so the fixed Industry copy is
    // released on the same frame that the opaque card rail reaches the top.
    return screenValidationCardsWrap.getBoundingClientRect().top <= 4;
  }

  function setLayer(element: HTMLElement, opacity: number, y = 0) {
    element.style.opacity = String(clamp(opacity));
    element.style.transform = `translateY(${y}px)`;
  }

  // Resolve a video texture only from a decoded frame; disposing the scope
  // rejects anything still pending so a late metadata event cannot resurrect a
  // disposed renderer. Kept at this level so the promise callbacks stay shallow.
  function createVideoTexture(THREE: typeof import('three-optics'), video: HTMLVideoElement) {
    return new Promise<Three.VideoTexture>((resolve, reject) => {
      const ready = () => (scope.disposed ? reject(new Error('Renderer disposed')) : resolve(new THREE.VideoTexture(video)));
      scope.cleanup(() => reject(new Error('Renderer disposed')));
      if (video.readyState >= 1) {
        ready();
        return;
      }
      scope.listenDirect(video, 'loadedmetadata', ready, { once: true });
      scope.listenDirect(video, 'error', reject, { once: true });
      video.load();
    });
  }

  async function initOpticPanorama() {
    function hasRequiredOpticNodes() {
      return Boolean(
        opticSection &&
        opticStage &&
        opticCanvas &&
        opticPanorama &&
        opticTitle &&
        opticTitleHeading &&
        opticFrame &&
        opticFrameMedia &&
        opticOutline &&
        opticSee &&
        opticFov &&
        opticCaption
      );
    }

    function assertScrollTriggerAvailable() {
      if (!gsap || !ScrollTrigger) throw new Error('GSAP ScrollTrigger is unavailable.');
    }

    if (!hasRequiredOpticNodes()) return;
    assertScrollTriggerAvailable();

    const THREE = await import('three-optics');
    if (scope.disposed) return;
    const renderer = new THREE.WebGLRenderer({
      canvas: opticCanvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const introCanvas = document.createElement('canvas');
    introCanvas.dataset.opticIntroCanvas = '';
    introCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:2;opacity:0;pointer-events:none;';
    opticStage.append(introCanvas);
    const introRenderer = new THREE.WebGLRenderer({
      canvas: introCanvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    introRenderer.outputColorSpace = THREE.SRGBColorSpace;
    introRenderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x161719);
    const camera = new THREE.PerspectiveCamera(64, 1, 0.1, 10);
    camera.rotation.order = 'YXZ';
    scene.add(camera);
    const introScene = new THREE.Scene();

    const screenAspect = 16 / 9;
    const wideScreenAspect = 21 / 9;
    const initialFrameScale = 1;
    const screenDistance = 2.4;
    const screenSegments = 96;
    // Keep the handoff beats inside the upward move: the label and outline clear
    // first, then the outgoing media yields to the next screen before the lift
    // reaches its final position.
    // The compact layout keeps the optical frame centered from its first
    // visible frame. Do not introduce the former upward handoff lift here.
    const outlineFadeStart = 0.025;
    const outlineFadeDuration = 0.035;
    // The panorama field should clear in the first short beat of the handoff.  Keep
    // this timing independent from the longer screen-shape morph below: the
    // user should see the curved FOV surface resolve against the light field,
    // not carry a slow gray-to-white wash all the way through the fullscreen
    // expansion.
    const handoffBgFadeDuration = 0.06;
    // Let the geometry start morphing before swapping the source frame.  A
    // short lead keeps the outgoing FOV image visible while the Industry video
    // decodes its first frame, so the handoff reads as one continuous surface
    // instead of a one-frame black/source flash.
    const screenCutProgress = 0.06;
    const fovFadeStart = 0.02;
    const fovFadeDuration = 0.03;
    // The media enters at progress .53. Start its focal enlargement sooner so
    // the transition does not leave a long static interval before the zoom.
    // Keep the duration short; clarity is still resolved only at the end.
    // Leave a long final portion of the optical scroll runway for the stroke
    // and its matching video beat. The enlargement follows only after the
    // video has reached its 5-second focal cue.
    // Begin as soon as the outline-following view has recentered, then use the
    // remaining runway for a readable FOV morph. The endpoint stays at .995,
    // but the change now occupies 13.5% instead of only 5.5% of the scrub.
    const focalStart = 0.86;
    const focalDuration = 0.135;
    const focalAt = (progress: number) => smooth((progress - focalStart) / focalDuration);
    const opticCompletionProgress = Math.min(1, focalStart + focalDuration);
    // Keep the FOV label one small beat behind the enlargement, matching the
    // previous relationship while moving the whole beat earlier with the media.
    const fovTitleStart = focalStart + 0.01;
    // The visible screen geometry has its own, longer morph than the camera-FOV
    // change above.  Use that exact clock for both the pose and the following
    // section gate so Industry first cannot unlock while the screen is still
    // growing, widening, or bending.
    const fovMorphDuration = 0.12;
    const handoffRevealProgress = Math.min(1, fovTitleStart + fovMorphDuration);
    // The enlarged surface needs visual room around it. Move the surrounding
    // copy apart during the same focal beat so it reads as being pushed by the
    // growing screen instead of leaving the text fixed in place.
    const opticTextPushDistance = 32;
    function createScreenShape(radius: number, aspect = screenAspect, inset = 0) {
      const halfWidth = Math.max(0.02, aspect * 0.5 - inset);
      const halfHeight = Math.max(0.02, 0.5 - inset);
      const insetRadius = Math.max(0.004, Math.min(radius - inset, halfWidth, halfHeight));
      const screenShape = new THREE.Shape();
      screenShape.moveTo(-halfWidth + insetRadius, -halfHeight);
      screenShape.lineTo(halfWidth - insetRadius, -halfHeight);
      screenShape.quadraticCurveTo(halfWidth, -halfHeight, halfWidth, -halfHeight + insetRadius);
      screenShape.lineTo(halfWidth, halfHeight - insetRadius);
      screenShape.quadraticCurveTo(halfWidth, halfHeight, halfWidth - insetRadius, halfHeight);
      screenShape.lineTo(-halfWidth + insetRadius, halfHeight);
      screenShape.quadraticCurveTo(-halfWidth, halfHeight, -halfWidth, halfHeight - insetRadius);
      screenShape.lineTo(-halfWidth, -halfHeight + insetRadius);
      screenShape.quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth + insetRadius, -halfHeight);
      screenShape.closePath();
      return screenShape;
    }
    // The bevel geometry derives curvature from `curve`; `_radius` is intentionally unused.
    function createScreenGeometry(_radius: number, aspect = screenAspect, inset = 0, curve = 0) {
      const width = Math.max(0.04, aspect - inset * 2);
      const height = Math.max(0.04, 1 - inset * 2);
      // Match ar-vision-pro-simulator/CurvedScreen: start from a segmented unit
      // plane and write its final width, height and centered cylindrical bend
      // directly into the vertex positions. The mesh transform is never used as
      // curvature compensation, so position, rotation and scale remain unchanged.
      const geometry = new THREE.PlaneGeometry(1, 1, screenSegments, 1);
      const positions = geometry.getAttribute('position');
      const curvature = Math.abs(curve);
      const isNegativeCurvature = curve < 0;
      const bendAngle = curvature * Math.PI * 0.75;
      const curveRadius = bendAngle > 0.001 ? width / bendAngle : Infinity;
      const widthVerts = screenSegments + 1;
      for (let index = 0; index < positions.count; index++) {
        const column = index % widthVerts;
        const row = Math.floor(index / widthVerts);
        const linearX = (column / screenSegments - 0.5) * width;
        const linearY = (0.5 - row) * height;
        let nextX = linearX;
        let nextZ = 0;
        if (Number.isFinite(curveRadius) && Math.abs(curveRadius) < 1000) {
          const theta = linearX / curveRadius;
          nextX = curveRadius * Math.sin(theta);
          nextZ = isNegativeCurvature ? curveRadius * (Math.cos(theta) - 1) : curveRadius * (1 - Math.cos(theta));
        }
        positions.setXYZ(index, nextX, linearY, nextZ);
      }
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      return geometry;
    }
    function screenContour(radius: number, aspect: number, inset = 0) {
      const points = createScreenShape(radius, aspect, inset).getPoints(24);
      if (points.length > 1 && points[0].distanceTo(points[points.length - 1]) < 0.0001) points.pop();
      return points;
    }
    function appendContourStrip(positions: number[], first: Three.Vector2[], firstZ: number, second: Three.Vector2[], secondZ: number) {
      const length = Math.min(first.length, second.length);
      for (let index = 0; index < length; index++) {
        const next = (index + 1) % length;
        const a = first[index];
        const b = first[next];
        const c = second[next];
        const d = second[index];
        positions.push(a.x, a.y, firstZ, b.x, b.y, firstZ, c.x, c.y, secondZ, a.x, a.y, firstZ, c.x, c.y, secondZ, d.x, d.y, secondZ);
      }
    }
    function createScreenSideGeometry(radius: number, aspect: number, depth: number, bevel = 0) {
      const outer = screenContour(radius, aspect, 0);
      const inner = screenContour(radius, aspect, bevel);
      const positions: number[] = [];
      const bevelDepth = Math.min(bevel, depth * 0.5);
      appendContourStrip(positions, inner, 0, outer, -bevelDepth);
      appendContourStrip(positions, outer, -bevelDepth, outer, -depth + bevelDepth);
      appendContourStrip(positions, outer, -depth + bevelDepth, inner, -depth);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.computeVertexNormals();
      return geometry;
    }
    let screenRadiusRatio = 0.04;
    let screenGeometryRadius = screenRadiusRatio;
    let screenGeometryAspect = screenAspect;
    let screenGeometryDepth = 0;
    let screenGeometryBevel = 0;
    let screenGeometryCurve = 0;
    let screenGeometry = createScreenGeometry(screenGeometryRadius, screenGeometryAspect, 0, screenGeometryCurve);
    let screenBackGeometry = createScreenGeometry(screenGeometryRadius, screenGeometryAspect, 0, screenGeometryCurve);
    let screenSideGeometry = createScreenSideGeometry(screenGeometryRadius, screenGeometryAspect, screenGeometryDepth, screenGeometryBevel);
    const screenMaskUniforms = {
      uScreenResolution: { value: new THREE.Vector2(screenAspect, 1) },
      uScreenRadius: { value: screenRadiusRatio }
    };
    function updateScreenGeometry(aspect: number, radius: number, depth = 0, curve = 0) {
      const bevel = Math.min(0.025, depth * 0.24, radius * 0.42);
      screenMaskUniforms.uScreenResolution.value.set(aspect, 1);
      screenMaskUniforms.uScreenRadius.value = radius;
      // Keep the small thresholds for ordinary scrub frames, but never skip the
      // exact flat endpoint: otherwise the final handoff frame could retain a
      // barely-visible residual bend (curve < .008) after Industry first lands.
      const reachesFlatEndpoint = Math.abs(curve) < 0.00001 && Math.abs(screenGeometryCurve) >= 0.00001;
      if (
        !reachesFlatEndpoint &&
        Math.abs(aspect - screenGeometryAspect) < 0.006 &&
        Math.abs(radius - screenGeometryRadius) < 0.0005 &&
        Math.abs(depth - screenGeometryDepth) < 0.001 &&
        Math.abs(bevel - screenGeometryBevel) < 0.0005 &&
        Math.abs(curve - screenGeometryCurve) < 0.008
      )
        return;
      const nextGeometry = createScreenGeometry(radius, aspect, bevel, curve);
      const nextBackGeometry = createScreenGeometry(radius, aspect, bevel, curve);
      const nextSideGeometry = createScreenSideGeometry(radius, aspect, depth, bevel);
      screenGeometry.dispose();
      screenBackGeometry.dispose();
      screenSideGeometry.dispose();
      screenGeometry = nextGeometry;
      screenBackGeometry = nextBackGeometry;
      screenSideGeometry = nextSideGeometry;
      screenMesh.geometry = screenGeometry;
      industryScreenMesh.geometry = screenGeometry;
      screenBackMesh.geometry = screenBackGeometry;
      screenBackMesh.position.z = -depth;
      screenBackMesh.visible = depth > 0.001;
      screenSideMesh.geometry = screenSideGeometry;
      screenSideMesh.visible = depth > 0.001;
      screenGeometryAspect = aspect;
      screenGeometryRadius = radius;
      screenGeometryDepth = depth;
      screenGeometryBevel = bevel;
      screenGeometryCurve = curve;
    }
    const screenMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthTest: true,
      depthWrite: true,
      toneMapped: false,
      side: THREE.DoubleSide
    });
    const screenBlurUniform = { value: 0 };
    const screenSaturationUniform = { value: 1 };
    const screenBlurTextureUniform: { value: Three.Texture | null } = {
      value: null
    };
    // Match CurvedScreen.tsx: preserve a complete curved surface and cut the
    // rounded outline in the fragment shader with a signed-distance mask.
    // Geometry curvature can therefore never chamfer or distort the corners.
    const applyRoundedScreenMask = (
      material: Three.MeshBasicMaterial,
      mediaBlurUniform: { value: number } | null = null,
      mediaSaturationUniform: { value: number } | null = null
    ) => {
      material.onBeforeCompile = shader => {
        shader.uniforms.uScreenResolution = screenMaskUniforms.uScreenResolution;
        shader.uniforms.uScreenRadius = screenMaskUniforms.uScreenRadius;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vScreenUv;')
          .replace('#include <uv_vertex>', '#include <uv_vertex>\nvScreenUv=uv;');
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
varying vec2 vScreenUv;
uniform vec2 uScreenResolution;
uniform float uScreenRadius;
float sdScreenRoundedBox(vec2 p,vec2 b,float r){
  vec2 q=abs(p)-b+r;
  return min(max(q.x,q.y),0.0)+length(max(q,0.0))-r;
}`
          )
          .replace(
            '#include <clipping_planes_fragment>',
            `#include <clipping_planes_fragment>
vec2 screenMaskPosition=(vScreenUv-.5)*uScreenResolution;
float screenMaskDistance=sdScreenRoundedBox(screenMaskPosition,uScreenResolution*.5,uScreenRadius);
float screenMaskAlpha=1.0-smoothstep(0.0,.002,screenMaskDistance);
if(screenMaskAlpha<=0.001)discard;
diffuseColor.a*=screenMaskAlpha;`
          );
        if (mediaBlurUniform) {
          shader.uniforms.uMediaBlur = mediaBlurUniform;
          shader.uniforms.uMediaBlurTexture = screenBlurTextureUniform;
          shader.fragmentShader = shader.fragmentShader
            .replace('varying vec2 vScreenUv;', 'varying vec2 vScreenUv;\nuniform float uMediaBlur;\nuniform sampler2D uMediaBlurTexture;')
            .replace(
              '#include <map_fragment>',
              `#include <map_fragment>
#ifdef USE_MAP
if(uMediaBlur>.001){
  vec4 blurredColor=texture2D(uMediaBlurTexture,vMapUv);
  diffuseColor.rgb=mix(diffuseColor.rgb,blurredColor.rgb,clamp(uMediaBlur,0.0,1.0));
}
#endif`
            );
        }
        if (mediaSaturationUniform) {
          shader.uniforms.uMediaSaturation = mediaSaturationUniform;
          shader.fragmentShader = shader.fragmentShader
            .replace('uniform float uScreenRadius;', 'uniform float uScreenRadius;\nuniform float uMediaSaturation;')
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
float screenMediaLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
diffuseColor.rgb=mix(vec3(screenMediaLuma),diffuseColor.rgb,clamp(uMediaSaturation,0.0,1.0));`
            );
        }
      };
      material.customProgramCacheKey = () =>
        `rounded-screen-mask-v4-${mediaBlurUniform ? 'canvas-gaussian-blur' : 'plain'}-${mediaSaturationUniform ? 'saturation' : 'color'}`;
    };
    applyRoundedScreenMask(screenMaterial, screenBlurUniform, screenSaturationUniform);
    const industryScreenMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide
    });
    applyRoundedScreenMask(industryScreenMaterial, screenBlurUniform);
    const screenSideMaterial = new THREE.MeshBasicMaterial({
      color: 0x161719,
      transparent: true,
      opacity: 0,
      depthTest: true,
      depthWrite: true,
      toneMapped: false,
      side: THREE.DoubleSide
    });
    const screenVideoSideColor = new THREE.Color(0x161719);
    const screenMesh = new THREE.Mesh(screenGeometry, screenMaterial);
    screenMesh.position.set(0, 0, -screenDistance);
    screenMesh.renderOrder = 10;
    screenMesh.visible = false;
    const industryScreenMesh = new THREE.Mesh(screenGeometry, industryScreenMaterial);
    industryScreenMesh.renderOrder = 11;
    industryScreenMesh.visible = false;
    const screenBackMesh = new THREE.Mesh(screenBackGeometry, screenSideMaterial);
    screenBackMesh.position.z = 0;
    screenBackMesh.renderOrder = 9;
    screenBackMesh.visible = false;
    const screenSideMesh = new THREE.Mesh(screenSideGeometry, screenSideMaterial);
    screenSideMesh.renderOrder = 9;
    screenSideMesh.visible = false;
    screenMesh.add(screenBackMesh, screenSideMesh, industryScreenMesh);
    camera.add(screenMesh);

    const backdropDistance = 2.8;
    const backdropGeometry = new THREE.PlaneGeometry(2, 2);
    const backdropMaterial = new THREE.MeshBasicMaterial({
      color: 0xeceeed,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
    const backdropMesh = new THREE.Mesh(backdropGeometry, backdropMaterial);
    backdropMesh.position.set(0, 0, -backdropDistance);
    backdropMesh.renderOrder = 5;
    camera.add(backdropMesh);

    const introVideo = document.createElement('video');
    introVideo.muted = true;
    introVideo.playsInline = true;
    // The standalone optical intro clip has been removed. Keep this inert
    // element so the existing cleanup path remains safe without loading media.
    introVideo.preload = 'none';
    introVideo.loop = false;
    introVideo.hidden = true;
    introVideo.dataset.opticIntroVideo = '';
    document.body.append(introVideo);
    const resetIntroVideo = () => {
      introVideo.pause();
      if (introVideo.readyState > 0) introVideo.currentTime = 0;
    };
    const introUniforms = { uMedia: { value: null }, uOpacity: { value: 1 } };
    const introMaterial = new THREE.ShaderMaterial({
      uniforms: introUniforms,
      vertexShader: `
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`,
      fragmentShader: `
uniform sampler2D uMedia;
uniform float uOpacity;
varying vec2 vUv;
vec2 chromaOf(vec3 color){
  return vec2(
    -.168736*color.r-.331264*color.g+.5*color.b,
    .5*color.r-.418688*color.g-.081312*color.b
  );
}
void main(){
  vec4 sourceColor=texture2D(uMedia,vUv);
  vec2 keyChroma=chromaOf(vec3(.254902,.776471,.207843));
  float chromaDistance=distance(chromaOf(sourceColor.rgb),keyChroma);
  float neutralGreen=max(sourceColor.r,sourceColor.b);
  float greenExcess=max(0.0,sourceColor.g-neutralGreen);
  float chromaAlpha=smoothstep(.055,.17,chromaDistance);
  float dominanceAlpha=1.0-smoothstep(.025,.16,greenExcess);
  float alpha=min(chromaAlpha,dominanceAlpha)*sourceColor.a*uOpacity;
  if(alpha<=.008)discard;
  float chromaSpill=1.0-smoothstep(.11,.32,chromaDistance);
  float dominanceSpill=smoothstep(.012,.14,greenExcess);
  float spillMask=max(chromaSpill,dominanceSpill);
  float despilledGreen=min(sourceColor.g,neutralGreen*.94);
  sourceColor.g=mix(sourceColor.g,despilledGreen,spillMask);
  gl_FragColor=vec4(sourceColor.rgb,alpha);
}`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide
    });
    const introMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), introMaterial);
    introMesh.position.set(0, 0, -1.15);
    introMesh.rotation.order = 'YXZ';
    introMesh.renderOrder = 100;
    introMesh.visible = false;
    introScene.add(introMesh);

    let panoramaTexture: Three.Texture | null = null;
    let screenTexture: Three.Texture | null = null;
    let industryTexture: Three.Texture | null = null;
    let introTexture: Three.Texture | null = null;
    let screenBlurTexture: Three.Texture | null = null;
    const screenVideo = opticFrameMedia instanceof HTMLVideoElement ? opticFrameMedia : null;
    const panoramaVideo = document.createElement('video');
    // The site serves media from the CDN origin, so the frame has to be fetched
    // with CORS or WebGL refuses the texture upload and the canvas runs black.
    panoramaVideo.crossOrigin = 'anonymous';
    panoramaVideo.src = home2026_OpticsPanoramaBg;
    panoramaVideo.muted = true;
    panoramaVideo.playsInline = true;
    panoramaVideo.loop = false;
    // Scrubbing needs decoded frames available ahead of the scroll position;
    // metadata-only loading makes every seek wait on another network/decode
    // chunk and produces visible stutter.
    panoramaVideo.preload = 'auto';
    panoramaVideo.dataset.opticPanoramaVideo = '';
    scope.listenDirect(panoramaVideo, 'seeked', () => {
      if (!document.hidden) render();
    });
    scope.listenDirect(panoramaVideo, 'loadeddata', () => syncPanoramaVideo(currentProgress));
    // Keep the panorama itself clipped to the compact card while the transparent
    // WebGL canvas above it remains viewport-wide. Only the enlarged FOV screen
    // can therefore break out of the card boundary.
    const panoramaBackdrop = document.createElement('div');
    panoramaBackdrop.className = 'optic-panorama-backdrop';
    panoramaBackdrop.append(panoramaVideo);
    opticPanorama.prepend(panoramaBackdrop);
    // Keep the blurred source separate from the live VideoTexture. Canvas's
    // filter pipeline performs a continuous Gaussian blur, so there is no
    // coarse sample lattice or visible grid when the effect is strong.
    const screenBlurCanvas = document.createElement('canvas');
    screenBlurCanvas.width = 960;
    screenBlurCanvas.height = 540;
    const screenBlurContext = screenBlurCanvas.getContext('2d');
    const screenBlurRadius = 72;
    const updateScreenBlurFrame = () => {
      const industryFrameAvailable = industryVideoFrameReady || industryVideo.readyState >= 2;
      const blurSource = industryMediaMix > 0.5 && industryFrameAvailable ? industryVideo : screenVideo;
      if (!screenBlurTexture || !screenBlurContext || !blurSource || blurSource.readyState < 2 || screenBlurUniform.value <= 0.001) return;
      screenBlurContext.clearRect(0, 0, screenBlurCanvas.width, screenBlurCanvas.height);
      screenBlurContext.filter = `blur(${(screenBlurRadius * clamp(screenBlurUniform.value)).toFixed(2)}px)`;
      screenBlurContext.drawImage(blurSource, 0, 0, screenBlurCanvas.width, screenBlurCanvas.height);
      screenBlurContext.filter = 'none';
      screenBlurTexture.needsUpdate = true;
    };
    const industryVideo = document.createElement('video');
    industryVideo.crossOrigin = 'anonymous';
    if (opticHandoffEnabled) {
      industryVideo.src = home2026_OpticsX1Silicon;
    }
    industryVideo.muted = true;
    industryVideo.playsInline = true;
    // Preload enough data for the first frame; metadata-only loading can expose
    // a black VideoTexture when a fast scroll reaches the handoff immediately.
    industryVideo.preload = opticHandoffEnabled ? 'auto' : 'none';
    industryVideo.loop = true;
    industryVideo.hidden = true;
    industryVideo.dataset.industryScreenVideo = '';
    let industryVideoFrameReady = false;
    scope.listenDirect(industryVideo, 'loadeddata', () => {
      industryVideoFrameReady = true;
      // A large wheel/touch jump can skip the short scrub interval before the
      // frame is decoded. Re-run the active handoff as soon as it is available.
      if (opticHandoffEnabled && opticStage.classList.contains('is-title-handoff')) {
        updateTitleHandoff(handoffProgress);
      }
    });
    document.body.append(industryVideo);
    let screenMediaAspect = screenAspect;
    let industryMediaAspect = screenAspect;
    let screenPlaneOpacity = 0;
    let industryMediaMix = 0;
    let industryVideoStarted = false;
    // Keep a small, time-based blur pulse around the actual source cut. If the
    // incoming clip decodes late, the pulse begins when its first real frame is
    // available, so the replacement still reads as a soft handoff.
    let industryCutBlurValue = 0;
    let industryCutBlurTween: ReturnType<typeof gsap.to> | null = null;
    let opticIntroActive = false;
    let opticIntroDone = false;
    let opticIntroHasPlayed = false;
    let opticIntroScrollLockY: number | null = null;
    let opticIntroScrollGuard = false;
    let opticIntroFrameTween: ReturnType<typeof gsap.to> | null = null;
    let opticIntroRollbackReveal = false;
    let opticScrollState: { value: number } | null = null;
    let opticScrollTween: ReturnType<typeof gsap.to> | null = null;
    let opticMainTrigger: Trigger | null = null;
    let opticPinReleased = false;

    let currentProgress = 0;
    let opticSequenceCompleted = false;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerCurrentX = 0;
    let pointerCurrentY = 0;
    let pointerFrame = 0;
    let panoramaSeekFrame = 0;
    let panoramaSeekTarget = 0;
    let panoramaSeekLast = 0;
    const pointerInteractionStart = 0.53;
    let mediaFrame = 0;
    let handoffProgress = 0;
    let handoffStartPose: {
      aspect: number;
      curve: number;
      scaleX: number;
      scaleY: number;
      rotationY: number;
      radius: number;
      x: number;
      y: number;
      z: number;
      cameraFov: number;
      cameraRotationX: number;
      cameraRotationY: number;
    } | null = null;
    // Once the card rail reaches the viewport, it owns the section. Keep this
    // explicit instead of deriving ownership solely from ScrollTrigger callback
    // order; at fractional scroll positions the two callbacks can arrive in
    // either order for one frame.
    let cardsTakeoverActive = false;
    // The handoff trigger ends when the Industry title reaches the top of the
    // viewport, but the finished fullscreen screen must remain visible while
    // that title gets its own reading beat. This flag keeps the terminal pose
    // alive until the cards below begin.

    let handoffTrigger: Trigger | null = null;
    let handoffHoldTrigger: Trigger | null = null;
    let opticTextRevealTimeline: ReturnType<typeof gsap.timeline> | null = null;
    let opticTextRevealTrigger: Trigger | null = null;
    let opticCaptionRevealTrigger: Trigger | null = null;
    let opticTitleRevealTimeline: ReturnType<typeof gsap.to> | null = null;
    let opticTitleRevealStarted = false;
    let opticSeeRevealTimeline: ReturnType<typeof gsap.to> | null = null;
    let opticSeeRevealStarted = false;
    let opticFovRevealTimeline: ReturnType<typeof gsap.to> | null = null;
    let opticFovRevealStarted = false;
    let industryTitleRevealTimeline: ReturnType<typeof gsap.to> | null = null;
    let industryTitleRevealStarted = false;
    let opticCaptionRevealTimeline: ReturnType<typeof gsap.to> | null = null;
    let opticCaptionRevealStarted = false;
    let opticCaptionHiddenAfterIntro = false;
    let opticCaptionRollbackHidden = false;
    let hasHandoffBackdrop = false;

    function captureHandoffBackdrop() {
      if (hasHandoffBackdrop) return;
      const wasVisible = screenMesh.visible;
      screenMesh.visible = false;
      render();
      try {
        opticStage.style.setProperty('--handoff-bg-image', `url(${opticCanvas.toDataURL('image/jpeg', 0.9)})`);
        opticStage.style.setProperty('--handoff-bg-fade', '0');
        // The snapshot represents the full viewport. Pin it to the stage origin
        // so the overlap handoff preserves the exact final panorama frame.
        opticStage.style.backgroundPosition = 'center top';
        opticStage.style.backgroundRepeat = 'no-repeat';
        opticStage.style.backgroundSize = '100% 100%';
        // The stage remains sticky during handoff; a fixed background
        // attachment would introduce a second scroll offset.
        opticStage.style.backgroundAttachment = 'scroll';
        opticStage.style.backgroundColor = 'transparent';
        hasHandoffBackdrop = true;
      } catch (error) {
        console.warn('Could not preserve the panorama handoff frame.', error);
      }
      screenMesh.visible = wasVisible;
      render();
    }

    function mountHandoffStage(initialProgress = 0) {
      if (!opticHandoffEnabled) return;
      if (opticIntroActive) return;
      if (opticStage.classList.contains('is-title-handoff')) return;
      if (currentProgress < handoffRevealProgress) return;
      // ScrollTrigger callbacks can run before the optical scrub's final
      // onUpdate when a wheel/touch jump lands directly on this seam.  Never
      // capture that stale 16:9 frame as the handoff origin; rebuild the settled
      // World-leading FOV pose first when the current mesh is not at its terminal
      // wide/curved state yet.
      if (currentProgress < 0.98 || screenGeometryAspect < wideScreenAspect - 0.02 || screenGeometryCurve < 0.35) {
        if (opticScrollState) opticScrollState.value = 1;
        updateScene(1);
      }
      // Snapshot the settled World-leading FOV pose before any handoff setup
      // changes the camera or re-syncs the base frame. The morph can then begin
      // from the exact rendered wide curved surface, even if ScrollTrigger's
      // last optical update landed between two progress values.
      handoffStartPose = {
        aspect: screenGeometryAspect,
        radius: screenGeometryRadius,
        curve: screenGeometryCurve,
        scaleX: screenMesh.scale.x,
        scaleY: screenMesh.scale.y,
        x: screenMesh.position.x,
        y: screenMesh.position.y,
        z: screenMesh.position.z,
        rotationY: screenMesh.rotation.y,
        cameraFov: camera.fov,
        cameraRotationX: camera.rotation.x,
        cameraRotationY: camera.rotation.y
      };
      handoffProgress = clamp(initialProgress);
      captureHandoffBackdrop();
      // Keep the same DOM node and sticky positioning for the full handoff. The
      // optical section owns an overlap runway behind the next section, so no
      // sticky -> fixed switch (and no document reflow) is needed at the seam.
      opticStage.classList.add('is-title-handoff');
      screenTitleCopy?.classList.add('is-handoff-active');
      syncScreenLayout();
      syncMediaCrop(1);
      applyCameraPose();
      scene.background = null;
      backdropMaterial.opacity = 0;
      renderer.setClearColor(0x000000, 0);
      // Prime the handoff at the trigger's actual progress. The first active
      // frame keeps the settled World-leading FOV geometry; subsequent scroll
      // updates morph it toward the fullscreen Industry target.
      updateTitleHandoff(handoffProgress);
      render();
    }

    // The handoff trigger itself ends when the Industry title reaches the top
    // of the viewport. Keep the completed fullscreen pose alive for the title's
    // one-screen reading beat, then release it when the static cards arrive.
    function measuredHandoffProgress(fallback = 0) {
      if (!screenTitleCopy) return clamp(fallback);
      // The handoff trigger spans one viewport: it starts as the copy section
      // reaches the bottom and ends when its top reaches the top. Deriving the
      // value from layout avoids ScrollTrigger's direction-dependent boundary
      // value (which can briefly report 0 when entering backward at the end).
      const top = screenTitleCopy.getBoundingClientRect().top;
      return clamp((innerHeight - top) / Math.max(1, innerHeight));
    }

    function syncCardsTakeoverOwnership() {
      // A momentum/programmatic jump can skip the hold trigger's onLeaveBack
      // callback. Clear a stale ownership bit as soon as the card rail is below
      // the viewport again, allowing the reverse handoff to mount reliably.
      const cardsReached = cardsHaveReachedViewport();
      if (!cardsReached) cardsTakeoverActive = false;
      return cardsReached;
    }

    function completeTitleHandoff() {
      if (!opticHandoffEnabled) return;
      if (opticIntroActive) return;
      // The cards are now the visible section. A late handoff callback must not
      // remount the fullscreen Industry state over them.
      if (cardsTakeoverActive && cardsHaveReachedViewport()) return;
      // A fast reverse jump can bypass the card trigger's onLeaveBack callback;
      // once the rail is below the viewport, its old ownership must not block
      // the Industry handoff from being mounted again.
      cardsTakeoverActive = false;

      if (!opticStage.classList.contains('is-title-handoff')) {
        // When the card rail reverses back into the Industry title, restore the
        // settled FOV pose before capturing the handoff start.  `restoreOpticStage`
        // intentionally leaves the last terminal mesh geometry mounted for the
        // cards, so capturing immediately here would make the reverse morph
        // start from fullscreen and leave no visible wide-screen return.
        // The optical scrub can still contain its old reset value after the
        // card rail has been entered. Rebuild the settled FOV pose explicitly
        // before capturing the reverse handoff origin.
        updateScene(1);
        mountHandoffStage(1);
        return;
      }
      // ScrollTrigger can leave the active range without emitting one final
      // update (for example after a resize). Re-apply the terminal pose so the
      // screen cannot revert to the old curved frame during the hold.
      updateTitleHandoff(1);
    }

    function restoreOpticStage() {
      if (!opticIntroRollbackReveal) {
        opticIntroFrameTween?.kill();
        opticIntroFrameTween = null;
      }
      opticIntroScrollLockY = null;
      opticIntroScrollGuard = false;

      opticIntroActive = false;
      opticIntroDone = opticIntroHasPlayed;
      // Once the intro has played in this page session, keep it hidden during
      // ordinary resets. A rollback callback can opt into the first-frame fade.
      if (!opticIntroRollbackReveal) {
        introMesh.visible = !opticIntroHasPlayed;
        introUniforms.uOpacity.value = opticIntroHasPlayed ? 0 : 1;
      }
      resetIntroVideo();
      handoffProgress = 0;
      handoffStartPose = null;

      screenPlaneOpacity = 1;
      // Clear the handoff-only media state as part of the reset itself.  The
      // ScrollTrigger callback that follows usually calls updateScene(), but a
      // refresh or a direction change can paint one frame before that callback;
      // leaving the mix/blur values alive would make the outgoing canvas sample
      // the Industry source during that frame.
      industryMediaMix = 0;
      screenBlurUniform.value = 0;
      screenSaturationUniform.value = 1;
      screenMaterial.opacity = 1;
      industryScreenMaterial.opacity = 0;
      industryScreenMesh.visible = false;
      screenSideMaterial.opacity = 1;
      if (screenVideo && !screenVideo.paused) screenVideo.pause();
      if (!industryVideo.paused) industryVideo.pause();
      if (industryVideo.readyState > 0) industryVideo.currentTime = 0;
      industryVideoStarted = false;
      industryCutBlurTween?.kill();
      industryCutBlurTween = null;
      industryCutBlurValue = 0;
      resetIndustryTitleReveal();
      opticStage.classList.remove('is-title-handoff');
      screenTitleCopy?.classList.remove('is-handoff-active');
      scene.background = panoramaTexture || new THREE.Color(0x161719);
      renderer.setClearColor(0x161719, 1);
      opticStage.style.removeProperty('--handoff-bg-image');
      opticStage.style.removeProperty('--handoff-bg-fade');
      opticStage.style.backgroundPosition = '';
      opticStage.style.backgroundRepeat = '';
      opticStage.style.backgroundSize = '';
      opticStage.style.backgroundAttachment = '';
      opticStage.style.backgroundColor = '';
      screenTitleCopy?.classList.remove('is-reveal-ready');
      hasHandoffBackdrop = false;
      render();
    }

    // On rollback, hold the intro clip on its first frame and reveal it gently.
    // This is only a visual cue; the clip is not replayed and the main timeline
    // remains driven by its own scroll trigger.

    function hideOpticIntroFrame() {
      opticIntroRollbackReveal = false;
      opticIntroFrameTween?.kill();
      opticIntroFrameTween = null;
      introMesh.visible = false;
      introUniforms.uOpacity.value = 0;
      introCanvas.style.opacity = '0';
      render();
    }

    function keepCompletedOpticCopyVisible() {
      opticTitleRevealTimeline?.kill();
      opticTitleRevealTimeline = null;
      opticTitleRevealStarted = true;
      opticTitle.style.opacity = '1';
      opticTitle.style.setProperty('--optic-title-shift', `${-opticTextPushDistance}px`);
      opticTitleHeading?.style.setProperty('--bg-progress', '100');
      opticCaptionRevealTimeline?.kill();
      opticCaptionRevealTimeline = null;
      opticCaptionRevealStarted = true;
      opticCaptionRollbackHidden = false;
      opticCaptionHiddenAfterIntro = false;
      opticCaption.style.setProperty('--bg-progress', '100');
      opticCaption.style.opacity = '1';
      opticCaption.style.setProperty('--optic-caption-shift', `${opticTextPushDistance}px`);
    }

    function releaseCompletedOpticFlow() {
      if (opticPinReleased || !opticMainTrigger) return;
      // Release the completed pin before any reverse input and return the
      // section to its content-sized flow. Preserve the layout's viewport
      // coordinate while the animation runway is removed.
      const layoutTopBefore = opticLayout.getBoundingClientRect().top;
      const rootStyle = document.documentElement.style;
      const previousScrollBehavior = rootStyle.scrollBehavior;
      rootStyle.scrollBehavior = 'auto';
      opticPinReleased = true;
      // Revert all pin-created inline positioning so the section returns to the
      // normal document flow. Repaint the terminal pose immediately afterwards;
      // otherwise the trigger reset would briefly expose frame 0 underneath the
      // previous section.
      opticMainTrigger.disable(true);
      opticSection.classList.add('is-optic-flow-released');
      const layoutTopAfter = opticLayout.getBoundingClientRect().top;
      const layoutShift = layoutTopAfter - layoutTopBefore;
      if (Math.abs(layoutShift) > 0.5) {
        // The release waits for the page to be at rest (releaseWhenAtRest), so
        // a plain scrollTo is enough. It must not run under a root
        // overflow: hidden: on iOS that moves only the page's own idea of the
        // position, Safari's scroller keeps the old one and takes the page back
        // to it a few frames later, a jump of the whole runway that skipped the
        // X1 section (seen in a device log). Should iOS still restore the old
        // offset, put the compensation back once.
        const target = Math.max(0, window.scrollY + layoutShift);
        window.scrollTo({ top: target, left: 0, behavior: 'instant' });
        const watchUntil = performance.now() + 800;
        const snapBack = () => {
          if (performance.now() > watchUntil) {
            window.removeEventListener('scroll', snapBack);
            return;
          }
          if (Math.abs(window.scrollY - (target - layoutShift)) > 2) return;
          window.removeEventListener('scroll', snapBack);
          window.scrollTo({ top: target, left: 0, behavior: 'instant' });
        };
        window.addEventListener('scroll', snapBack, { passive: true });
        scope.cleanup(() => window.removeEventListener('scroll', snapBack));
      }
      rootStyle.scrollBehavior = previousScrollBehavior;
      opticSequenceCompleted = true;
      currentProgress = 1;
      updateScene(1);
      keepCompletedOpticCopyVisible();
      // Collapsing the optical runway moves every section below it upward.
      // Refresh all triggers, not just the Industry title: the other title
      // reveals (Press, Knowledge, Products…) would otherwise keep start
      // positions a runway too low and sit at their 30% sweep on screen.
      scope.raf(() => ScrollTrigger?.refresh());
    }

    // Collapsing the runway moves the page by up to two screens, and the
    // compensating scrollTo only sticks while nothing else is moving the page.
    // iOS Safari keeps its own pan and momentum offset and overrides it, so a
    // release mid-swipe read as a jump straight past the whole Industry section
    // to the scenes. Wait until no finger is down and the page has stopped.
    // Until then the finished pin simply scrolls on with the page.
    const RELEASE_REST_MS = 200;
    let lastScrollAt = 0;
    let fingersDown = 0;
    let releaseTimer = 0;
    let releaseScrollY = 0;
    scope.listenDirect(window, 'scroll', () => (lastScrollAt = performance.now()), { passive: true });
    const trackFingers = (event: TouchEvent) => (fingersDown = event.touches.length);
    scope.listenDirect(window, 'touchstart', trackFingers, { passive: true });
    scope.listenDirect(window, 'touchend', trackFingers, { passive: true });
    scope.listenDirect(window, 'touchcancel', trackFingers, { passive: true });

    function releaseWhenAtRest() {
      if (opticPinReleased || releaseTimer) return;
      releaseScrollY = window.scrollY;
      const check = () => {
        releaseTimer = 0;
        if (opticPinReleased) return;
        const moved = Math.abs(window.scrollY - releaseScrollY) > 0.5;
        releaseScrollY = window.scrollY;
        // Nor while the X1 cards' scroll gate holds the page. The compensating
        // scrollTo would then fight the gate's own hold on the section. The gate
        // takes the scroll input away rather than locking the root's overflow (see
        // IndustryCards), so it is recognised by its state class, not by a computed
        // overflow: the class carries no styles of its own. Until it lets go, the
        // release waits.
        const held = document.documentElement.classList.contains('industry-card-gate');
        if (held || fingersDown > 0 || moved || performance.now() - lastScrollAt < RELEASE_REST_MS) {
          releaseTimer = scope.timeout(check, 80);
          return;
        }
        releaseCompletedOpticFlow();
      };
      releaseTimer = scope.timeout(check, 80);
    }

    function revealOpticTitle() {
      if (opticTitleRevealStarted || !opticTitleHeading) return;
      opticTitleRevealStarted = true;
      opticTitle.style.opacity = '1';
      opticTitleRevealTimeline?.kill();
      gsap.set(opticTitleHeading, { '--bg-progress': 30 });
      opticTitleRevealTimeline = gsap.to(opticTitleHeading, {
        '--bg-progress': 100,
        duration: 1.2,
        ease: 'power1.inOut'
      });
    }

    function resetOpticTitleReveal() {
      opticTitleRevealStarted = false;
      opticTitleRevealTimeline?.kill();
      opticTitleRevealTimeline = null;
      opticTitle.style.opacity = '0';
      opticTitleHeading?.style.setProperty('--bg-progress', '30');
    }

    function revealOpticSee() {
      if (opticSeeRevealStarted || !opticSee) return;
      opticSeeRevealStarted = true;
      opticSeeRevealTimeline?.kill();
      gsap.set(opticSee, { '--bg-progress': 30 });
      opticSeeRevealTimeline = gsap.to(opticSee, {
        '--bg-progress': 100,
        duration: 1.2,
        ease: 'power1.inOut'
      });
    }

    function revealOpticFov() {
      if (opticFovRevealStarted || !opticFov) return;
      opticFovRevealStarted = true;
      opticFovRevealTimeline?.kill();
      gsap.set(opticFov, { '--bg-progress': 30 });
      opticFovRevealTimeline = gsap.to(opticFov, {
        '--bg-progress': 100,
        duration: 1.2,
        ease: 'power1.inOut'
      });
    }

    // Industry first enters after the FOV label has cleared. Reuse the same
    // text-sweep treatment as the optical labels, but trigger it from the
    // handoff/media state instead of tying it to scroll distance. This keeps the
    // two titles from being visible together and gives the incoming title a
    // deterministic, repeatable entrance on reverse scroll.
    function revealIndustryTitle() {
      if (industryTitleRevealStarted || !industryTitleHeading) return;
      industryTitleRevealStarted = true;
      industryTitleCopy?.classList.add('is-visible');
      industryTitleRevealTimeline?.kill();
      gsap.set(industryTitleHeading, { '--bg-progress': 30 });
      industryTitleRevealTimeline = gsap.to(industryTitleHeading, {
        '--bg-progress': 100,
        duration: 1.2,
        ease: 'power1.inOut'
      });
    }

    function resetIndustryTitleReveal() {
      industryTitleRevealStarted = false;
      industryTitleRevealTimeline?.kill();
      industryTitleRevealTimeline = null;
      industryTitleCopy?.classList.remove('is-visible');
      industryTitleHeading?.style.setProperty('--bg-progress', '30');
    }

    function revealOpticCaption() {
      if (opticCaptionRevealStarted || !opticCaption) return;
      opticCaptionRevealStarted = true;
      opticCaptionRevealTimeline?.kill();
      gsap.set(opticCaption, { '--bg-progress': 30 });
      opticCaptionRevealTimeline = gsap.to(opticCaption, {
        '--bg-progress': 100,
        duration: 1.2,
        ease: 'power1.inOut'
      });
    }

    function fixedFrameSize() {
      const width = opticStage.clientWidth;
      const height = opticStage.clientHeight;
      const gutter = width < 560 ? 32 : 96;
      const maxWidth = Math.min(960, Math.max(0, width - gutter));
      // Phones use a shorter 4:3 card, so a fixed 180px reserve would shrink the
      // frame; keep the frame at the same share of the card instead.
      // Desktop reserves 160px, but no more than 28% of a short stage: a fixed
      // reserve would take most of the card on a low window.
      const maxHeight = Math.max(0, width < 560 ? height * 0.64 : height - Math.min(160, height * 0.28));
      const frameWidth = Math.min(maxWidth, maxHeight * screenAspect);
      return { width: frameWidth, height: frameWidth / screenAspect };
    }

    function applyScreenFrameMetrics(stageWidth: number, finalFrame: { width: number; height: number }) {
      const outlineFrame = {
        width: finalFrame.width * initialFrameScale,
        height: finalFrame.height * initialFrameScale
      };
      // Keep the WebGL screen on the same base rectangle as the visible outline.
      // The World-leading FOV beat owns the enlargement, so it must grow from
      // this shared frame instead of arriving already oversized and appearing
      // vertically displaced from the outline.
      const screenFrame = outlineFrame;
      const radiusPixels = stageWidth < 560 ? 16 : 20;
      const screenRadiusPixels = radiusPixels + 1;
      const nextRadiusRatio = screenFrame.height ? screenRadiusPixels / screenFrame.height : 0;
      screenRadiusRatio = nextRadiusRatio;
      opticFrame.style.width = `${outlineFrame.width}px`;
      opticFrame.style.height = `${outlineFrame.height}px`;
      return screenFrame;
    }

    function syncProjectedScreenScale(renderWidth: number, renderHeight: number, screenFrame: { width: number; height: number }) {
      const visibleWorldHeight = 2 * screenDistance * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const visibleWorldWidth = visibleWorldHeight * camera.aspect;
      screenMesh.scale.set(((screenFrame.width / renderWidth) * visibleWorldWidth) / screenAspect, (screenFrame.height / renderHeight) * visibleWorldHeight, 1);
      screenMesh.userData.baseScaleX = screenMesh.scale.x;
      screenMesh.userData.baseScaleY = screenMesh.scale.y;
      const backdropWorldHeight = 2 * backdropDistance * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      backdropMesh.scale.set(backdropWorldHeight * camera.aspect * 0.55, backdropWorldHeight * 0.55, 1);
    }

    function syncScreenLayout() {
      const stageWidth = opticStage.clientWidth;
      const stageHeight = opticStage.clientHeight;
      if (!stageWidth || !stageHeight) return;
      // The WebGL surface is viewport-wide so the enlarged FOV plane has real
      // render pixels beyond the compact card. Keep the reference frame sized
      // from the card, but project those pixels through the wider canvas.
      const renderWidth = opticCanvas.clientWidth || stageWidth;
      const renderHeight = opticCanvas.clientHeight || stageHeight;
      const screenFrame = applyScreenFrameMetrics(stageWidth, fixedFrameSize());
      syncProjectedScreenScale(renderWidth, renderHeight, screenFrame);
    }

    function applyScreenPose() {
      // With the post-optical handoff disabled, the optical scrub itself owns
      // the full pose timeline.  Keep this driven by the live optical progress;
      // handoffProgress is intentionally dormant until that feature is enabled.

      const isTitleHandoff = opticHandoffEnabled && opticStage.classList.contains('is-title-handoff');
      // World-leading FOV owns the pre-handoff wide-screen transformation. Keep
      // that timeline untouched until the Industry first handoff is mounted.
      const mediaProgress = currentProgress;
      // Keep the existing pre-handoff move and turn entry unchanged. The former
      // 3 ms / Native 3DoF / REAL 3D beats no longer run once Industry starts.
      // The optical screen is a centered, front-facing reference surface for
      // this compact layout. The former 3DoF-style lateral move and turn are
      // intentionally removed; only the FOV size/aspect/curvature morph remains.
      const moveAndTurn = 0;
      const preHandoffRecenterProgress = 1;
      // Use the same eased clock as the camera and panorama video. The 21:9
      // enlargement, width change, and curvature must all occupy the video's
      // 5.0 -> 5.5s focal beat instead of running on a separate later timeline.
      const focalProgress = focalAt(mediaProgress);
      const preHandoffSideTurn = 0;
      const baseScaleX = screenMesh.userData.baseScaleX || screenMesh.scale.x;
      const baseScaleY = screenMesh.userData.baseScaleY || screenMesh.scale.y;
      // Start the lift just before the panorama mask finishes, so the movement can
      // hand straight into the following screen without a dead pause.
      const titleScreenLift = 0;
      const baseScreenCenterY = baseScaleY * 0.2 * titleScreenLift;
      // Preserve the existing screen pose through the pre-handoff optical
      // sequence. The Industry handoff replaces it with its own fixed geometry.
      const visibleWorldHeightAtScreen = 2 * screenDistance * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));

      const stageHeight = opticStage.clientHeight || innerHeight;
      // Keep the enlarged curved surface inside the stage canvas. The base
      // frame is already larger than the old compact card, so the previous
      // 1.55x minimum pushed its top and bottom past the render bounds.
      const upperViewportCoverScale = Math.min(1.4, Math.max(1.08, (visibleWorldHeightAtScreen * 0.78) / baseScaleY));
      // The FOV beat enlarges the screen at the same time as it widens and bends.
      // This branch is used only before Industry first is mounted.
      const fovProgress = focalProgress;
      const baseSettledScale = mix(1, upperViewportCoverScale, fovProgress);
      const baseDisplayAspect = mix(screenAspect, wideScreenAspect, fovProgress);
      // Calculate the fullscreen target directly from the camera frustum. The
      // handoff morph below starts from the settled FOV geometry and reaches this
      // target progressively, so the wide curved surface visibly grows taller
      // and wider while its curvature recedes.
      const fullscreenScale = Math.max(visibleWorldHeightAtScreen, (visibleWorldHeightAtScreen * (camera.aspect || 1)) / screenAspect) * 1.015;
      const handoffMorph = isTitleHandoff ? smooth(handoffProgress) : 0;
      const handoffStartAspect = handoffStartPose?.aspect ?? baseDisplayAspect;
      const handoffStartCurve = handoffStartPose?.curve ?? fovProgress * 0.42;
      const handoffStartScaleX = handoffStartPose?.scaleX ?? baseScaleX * baseSettledScale;
      const handoffStartScaleY = handoffStartPose?.scaleY ?? baseScaleY * baseSettledScale;
      const displayAspect = handoffValue(isTitleHandoff, handoffStartAspect, screenAspect, handoffMorph, baseDisplayAspect);
      // Widen the actual local geometry instead of scaling projected NDC X. This
      // keeps the screen height and its world rotation independent from aspect.
      const geometryAspect = displayAspect;
      const thickness = 0;
      // Use the simulator's curvature convention, where 1.0 maps to a 135° arc.
      // A final value of 1.0 uses the full 135° centered bend exposed by the
      // simulator's screen-curvature control.
      // Keep the curved-screen cue restrained; the 21:9 expansion should read
      // first, with only a gentle cylindrical bend following it.
      const screenCurve = handoffValue(isTitleHandoff, handoffStartCurve, 0, handoffMorph, fovProgress * 0.42);
      const screenScaleX = handoffValue(isTitleHandoff, handoffStartScaleX, fullscreenScale, handoffMorph, baseScaleX * baseSettledScale);
      const screenScaleY = handoffValue(isTitleHandoff, handoffStartScaleY, fullscreenScale, handoffMorph, baseScaleY * baseSettledScale);
      const sideTurn = handoffValue(isTitleHandoff, handoffStartPose?.rotationY ?? preHandoffSideTurn, 0, handoffMorph, preHandoffSideTurn);
      syncOpticFrameShape();
      // Preserve the small physical corner radius while the Industry surface
      // grows into the viewport.
      const preHandoffRadius = screenRadiusRatio / (baseSettledScale || 1);
      const fullscreenRadius = screenRadiusRatio / (baseScaleY > 0 ? fullscreenScale / baseScaleY : 1);
      const geometryRadius = handoffValue(isTitleHandoff, handoffStartPose?.radius ?? preHandoffRadius, fullscreenRadius, handoffMorph, preHandoffRadius);
      updateScreenGeometry(geometryAspect, geometryRadius, thickness, screenCurve);
      screenSideMaterial.color.copy(screenVideoSideColor);
      const nextScreenMap = screenTexture;
      if (nextScreenMap && screenMaterial.map !== nextScreenMap) {
        screenMaterial.map = nextScreenMap;
        screenMaterial.needsUpdate = true;
      }
      if (screenVideo) {
        if (screenMaterial.opacity > 0.001) ensureVideoPlayback(screenVideo);
      }
      // Keep the projected pose tied to the same morph. The local geometry and
      // scale change together, so the surface can grow without a depth jump.
      const poseHalfWidth = screenScaleX * displayAspect * 0.5;
      const turnDepth = Math.abs(Math.sin(sideTurn));
      const lockedCenterDepth = screenDistance + poseHalfWidth * turnDepth;
      screenMesh.scale.set(screenScaleX, screenScaleY, 1);
      // Scale around the same center as the base outline rectangle. The handoff
      // returns the screen from its captured FOV position to the viewport center.
      screenMesh.position.y = handoffValue(isTitleHandoff, handoffStartPose?.y ?? baseScreenCenterY, 0, handoffMorph, baseScreenCenterY);
      const targetPositionZ = -lockedCenterDepth;
      screenMesh.position.z = handoffValue(isTitleHandoff, handoffStartPose?.z ?? targetPositionZ, targetPositionZ, handoffMorph, targetPositionZ);
      const turnSin = Math.sin(sideTurn);
      const turnCos = Math.cos(sideTurn);
      const leftDepth = -(screenMesh.position.z + poseHalfWidth * turnSin);
      const rightDepth = -(screenMesh.position.z - poseHalfWidth * turnSin);
      const projectionScale = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.aspect;
      const projectedEdgeTerm = (-poseHalfWidth * turnCos) / leftDepth + (poseHalfWidth * turnCos) / rightDepth;
      const positionForRatio = (targetCenterRatio: number) =>
        ((targetCenterRatio - 0.5) * 4 * projectionScale - projectedEdgeTerm) / (1 / leftDepth + 1 / rightDepth);
      const isCompact = opticStage.clientWidth < 560;
      const leftTargetX = positionForRatio(isCompact ? 0.5 : 0.25);
      const crossedPositionX = mix(0, leftTargetX, moveAndTurn);
      const preHandoffPositionX = mix(crossedPositionX, 0, preHandoffRecenterProgress);
      screenMesh.position.x = handoffValue(isTitleHandoff, handoffStartPose?.x ?? preHandoffPositionX, 0, handoffMorph, preHandoffPositionX);
      // The screen is parented to the camera, so a positive local X rotation
      // reproduces a downward-looking camera view of the surface.
      const downwardViewPitch = 0;
      screenMesh.rotation.set(downwardViewPitch, sideTurn, 0);
      syncMediaCrop(1, displayAspect);
      // The WebGL screen is lifted in camera space above. Move the DOM frame
      // (including the FOV label and outline) by the same projected amount so
      // the two layers remain locked together during the handoff.
      const preHandoffLiftPx = ((baseScaleY * 0.2 * titleScreenLift) / visibleWorldHeightAtScreen) * stageHeight;
      const titleScreenLiftPx = handoffValue(isTitleHandoff, preHandoffLiftPx, 0, handoffMorph, preHandoffLiftPx);
      opticFrame.style.transform = `translate(-50%,calc(-50% - ${titleScreenLiftPx.toFixed(2)}px))`;
    }

    function applyMediaCrop(texture: Three.Texture | null, mediaAspect: number, focusProgress: number, targetAspect: number) {
      if (!texture) return;
      const screenCrop =
        mediaAspect > targetAspect
          ? {
              repeatX: targetAspect / mediaAspect,
              repeatY: 1,
              offsetX: (1 - targetAspect / mediaAspect) / 2,
              offsetY: 0
            }
          : {
              repeatX: 1,
              repeatY: mediaAspect / targetAspect,
              offsetX: 0,
              offsetY: (1 - mediaAspect / targetAspect) / 2
            };
      const mediaZoom = mix(1.34, 1, focusProgress);
      const repeatX = screenCrop.repeatX / mediaZoom;
      const repeatY = screenCrop.repeatY / mediaZoom;
      texture.repeat.set(repeatX, repeatY);
      texture.offset.set(screenCrop.offsetX + (screenCrop.repeatX - repeatX) / 2, screenCrop.offsetY + (screenCrop.repeatY - repeatY) / 2);
    }

    function syncMediaCrop(focusProgress: number, targetAspect = screenAspect) {
      if (!screenTexture) return;
      applyMediaCrop(screenTexture, screenMediaAspect, focusProgress, targetAspect);
      applyMediaCrop(screenBlurTexture, screenMediaAspect, focusProgress, targetAspect);
      applyMediaCrop(industryTexture, industryMediaAspect, focusProgress, targetAspect);
    }

    function syncIntroLayout() {
      if (!introMesh) return;
      const distance = 1.15;
      // Keep the overlay plane centered along the camera's current viewing
      // direction now that it renders on its own transparent canvas. Without
      // this parent-camera offset, a pitched/yawed camera can expose a gap at
      // the top or bottom of the frame.
      introMesh.position.set(0, 0, -distance).applyQuaternion(camera.quaternion);
      introMesh.rotation.copy(camera.rotation);
      const visibleHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const mediaAspect = introVideo.videoWidth && introVideo.videoHeight ? introVideo.videoWidth / introVideo.videoHeight : camera.aspect;
      // Cover the viewport while preserving the source aspect ratio. The shader
      // receives full-frame UVs, so the green-screen matte remains stable.
      const planeAspect = Math.max(camera.aspect, mediaAspect);
      const overscan = 1.12;
      introMesh.scale.set(visibleHeight * planeAspect * 0.5 * overscan, visibleHeight * 0.5 * overscan, 1);
    }

    function resolveIndustrySourceCut(progress: number) {
      // Cut sources while the screen is still moving. The motion masks the
      // source change, so the two videos never crossfade or sit on top of each
      // other with competing opacity ramps.
      const nextScreenActive = progress >= screenCutProgress;
      const wasIndustryMediaActive = industryMediaMix > 0.5;
      // The source-cut blur is time based. Reset it as soon as the handoff is
      // reversed so a later forward pass always starts with a fresh pulse.
      if (!nextScreenActive && industryCutBlurTween) {
        industryCutBlurTween.kill();
        industryCutBlurTween = null;
        industryCutBlurValue = 0;
      }
      const industryFrameAvailable = industryVideoFrameReady || industryVideo.readyState >= 2;
      // Keep the outgoing frame on screen until the incoming VideoTexture has a
      // decoded frame. The geometry still follows the handoff progress, so a
      // fast scroll cannot reveal an uninitialized (black) texture.
      const showIndustryMedia = nextScreenActive && industryFrameAvailable;
      // Seed the blur buffer with the outgoing frame before switching the source
      // selector. This also runs while the Industry clip is prewarming: its
      // `industryVideoStarted` flag may already be true by the time loadeddata
      // arrives, but the outgoing frame must still be available for the pulse.
      if (nextScreenActive && !wasIndustryMediaActive) {
        const previousIndustryMix = industryMediaMix;
        industryMediaMix = 0;
        screenBlurUniform.value = 1;
        updateScreenBlurFrame();
        industryMediaMix = previousIndustryMix;
      }
      industryMediaMix = showIndustryMedia ? 1 : 0;
      return { nextScreenActive, industryFrameAvailable, showIndustryMedia, wasIndustryMediaActive };
    }

    function startIndustryCutBlurPulse() {
      // The blur texture was seeded with the outgoing frame by
      // resolveIndustrySourceCut. Hold that soft frame for a short real-time
      // beat, then resolve to the incoming clip. This is a blur transition, not
      // an opacity crossfade.
      industryCutBlurTween?.kill();
      const pulse = { value: 1 };
      industryCutBlurValue = 1;
      industryCutBlurTween = gsap.to(pulse, {
        value: 0,
        duration: 0.24,
        ease: 'power2.out',
        onUpdate: () => {
          industryCutBlurValue = pulse.value;
          screenBlurUniform.value = industryCutBlurValue;
          updateScreenBlurFrame();
          render();
        },
        onComplete: () => {
          industryCutBlurTween = null;
          industryCutBlurValue = 0;
          // Do not recompute a scroll-position envelope here. If the user
          // pauses exactly on the cut (or jumps straight to the endpoint), a
          // position-anchored value would keep the screen blurred forever.
          screenBlurUniform.value = 0;
          updateScreenBlurFrame();
          render();
        }
      });
    }

    // The screen cut owns both directions of this playback, so it is split into
    // two methods rather than selected by a boolean parameter.
    function startIndustryVideoPlayback() {
      // While prewarming the incoming clip, the outgoing source is retained.
      // The loadeddata callback above will re-run this handoff and atomically
      // switch once a real frame is available.
      if (!industryVideoStarted) {
        industryVideo.currentTime = 0;
        industryVideoStarted = true;
      }
      ensureVideoPlayback(industryVideo);
    }

    function stopIndustryVideoPlayback() {
      if (!industryVideo.paused) industryVideo.pause();
      if (industryVideo.currentTime > 0.03) industryVideo.currentTime = 0;
      industryVideoStarted = false;
    }

    function syncScreenVideoPlayback() {
      if (screenVideo) {
        if (industryMediaMix < 0.999 && screenPlaneOpacity > 0.001) ensureVideoPlayback(screenVideo);
        else if (!screenVideo.paused) screenVideo.pause();
      }
    }

    function updateIndustryMedia(progress: number) {
      if (!opticHandoffEnabled) return;
      const { nextScreenActive, showIndustryMedia, wasIndustryMediaActive } = resolveIndustrySourceCut(progress);
      if (showIndustryMedia && !wasIndustryMediaActive) startIndustryCutBlurPulse();
      // Keep the blur tied to the real-time pulse rather than to a static scroll
      // coordinate. This lets the transition resolve while the user is paused
      // on the cut, and also handles a fast jump that lands directly at p=1.
      screenBlurUniform.value = industryCutBlurValue;
      // Start the Industry first media as the fullscreen handoff begins. The
      // former 3 ms / Native 3DoF / REAL 3D media sequence is gone; those nodes
      // are now static HTML cards below this stage.
      screenMaterial.opacity = screenPlaneOpacity * (showIndustryMedia ? 0 : 1);
      industryScreenMaterial.opacity = screenPlaneOpacity * industryMediaMix;
      industryScreenMesh.visible = industryScreenMaterial.opacity > 0.001 && Boolean(industryTexture);
      // Play from the cut onwards, including while the first frame is still
      // decoding, so the handoff never waits on a paused clip.
      if (nextScreenActive) startIndustryVideoPlayback();
      else stopIndustryVideoPlayback();
      syncScreenVideoPlayback();
    }

    function updateTitleHandoff(progress: number) {
      if (!opticHandoffEnabled) return;
      // The sticky stage reaches the end of its overlap at the same time as the
      // copy section. Let it release naturally with the page instead of fading
      // or changing its positioning on the boundary.
      const exit = 0;
      handoffProgress = clamp(progress);
      // Keep the panorama backdrop on the same progress curve as the screen morph.
      // This avoids a white field snapping in while the screen is still in its
      // original wide curved shape.
      opticStage.style.setProperty('--handoff-bg-fade', smooth(handoffProgress / handoffBgFadeDuration).toFixed(3));
      const cameraMorph = smooth(handoffProgress);
      // Keep the lens continuous at the seam.  Normally the FOV beat has
      // already settled at 88°, but capturing and interpolating the actual
      // starting lens also covers fast scroll/refresh cases where the optical
      // timeline is a frame or two behind the handoff trigger.
      camera.fov = mix(handoffStartPose?.cameraFov ?? 88, 88, cameraMorph);
      camera.rotation.set(mix(handoffStartPose?.cameraRotationX ?? 0, 0, cameraMorph), mix(handoffStartPose?.cameraRotationY ?? 0, 0, cameraMorph), 0);
      camera.updateProjectionMatrix();
      syncScreenLayout();
      syncMediaCrop(1);
      backdropMaterial.opacity = 0;
      screenPlaneOpacity = 1 - exit;
      screenBlurUniform.value = 0;
      screenSaturationUniform.value = 1;
      screenMaterial.opacity = screenPlaneOpacity;
      screenSideMaterial.opacity = 1 - exit;
      screenMesh.visible = exit < 0.999 && Boolean(screenMaterial.map);
      opticTitle.style.opacity = '0';
      opticSee.style.opacity = '0';
      // Let the FOV label leave with the outgoing screen, just before the
      // rounded outline clears and the next media reveal begins.
      opticFov.style.opacity = String(1 - smooth((progress - fovFadeStart) / fovFadeDuration));
      // Let the rounded frame lead the title out by only a short beat.
      opticOutline.style.opacity = String(1 - smooth((progress - outlineFadeStart) / outlineFadeDuration));
      opticCaption.style.opacity = '0';
      opticStage.style.opacity = String(1 - exit);
      // The former scroll-driven 3ms / Native 3DoF / REAL 3D sequence is
      // removed. Their media now lives in independent cards below Industry.
      applyScreenPose();
      updateIndustryMedia(handoffProgress);
      // Keep the incoming title behind the outgoing FOV label until the source
      // cut has actually landed. The media callback may invoke this function
      // again once the first decoded Industry frame is available.
      const industryTitleStart = Math.max(screenCutProgress, fovFadeStart + fovFadeDuration + 0.01);
      if (handoffProgress >= industryTitleStart && industryMediaMix > 0.5) {
        revealIndustryTitle();
      } else {
        resetIndustryTitleReveal();
      }
      updateScreenBlurFrame();
      render();
    }

    function releaseTitleHandoffAfterHold() {
      if (!opticHandoffEnabled) return;
      if (cardsTakeoverActive && !opticStage.classList.contains('is-title-handoff')) return;
      cardsTakeoverActive = true;
      restoreOpticStage();
      // restoreOpticStage resets materials and flags, but the last handoff
      // frame may still have left the shared mesh in its fullscreen geometry.
      // Re-apply the optical timeline before a later reverse scroll captures
      // the World-leading FOV pose as its handoff origin.
      updateScene(currentProgress);
    }

    function render() {
      renderer.render(scene, camera);
      introRenderer.render(introScene, camera);
    }

    function animateMedia() {
      mediaFrame = 0;
      updateScreenBlurFrame();
      const isPlaying = [panoramaVideo, introVideo, screenVideo, industryVideo].some(video => video && !video.paused && !video.ended);
      const needsFrame = isPlaying;
      if (!needsFrame || document.hidden) return;
      render();
      mediaFrame = scope.raf(animateMedia);
    }

    function queueMediaFrame() {
      if (!mediaFrame && !document.hidden) mediaFrame = scope.raf(animateMedia);
    }

    function ensureVideoPlayback(video: HTMLVideoElement | null) {
      if (!video) return;
      if (video.paused)
        video
          .play()
          .then(queueMediaFrame)
          .catch(() => {});
      else queueMediaFrame();
    }

    function finishOpticIntro() {
      if (!opticIntroActive) return;
      opticIntroActive = false;
      opticIntroDone = true;
      opticIntroScrollLockY = null;
      introMesh.visible = false;
      introUniforms.uOpacity.value = 0;
      introCanvas.style.opacity = '0';
      resetIntroVideo();
      opticCaptionHiddenAfterIntro = true;
      // Do not catch up to wheel movement that happened while the intro played.
      // Resume the main timeline from its start; a subsequent scroll update can
      // then move it forward normally.
      if (opticScrollState) opticScrollState.value = 0;
      updateScene(0);
      revealOpticTitle();
      // The intro video is only the entrance trigger. Once it finishes, always
      // start the title reveal timeline so all three optical titles animate even
      // if ScrollTrigger callbacks fired in a different order.

      opticTextRevealTimeline?.restart();
    }

    function startOpticIntro() {
      // A rollback reveal is only a held first frame. If the user continues
      // downward into the section, treat that as a fresh intro and replay it.
      if (opticIntroDone && opticIntroRollbackReveal) {
        opticIntroDone = false;
        opticIntroHasPlayed = false;
        hideOpticIntroFrame();
        opticCaptionHiddenAfterIntro = false;
        opticCaptionRevealStarted = false;
        opticCaptionRevealTimeline?.kill();
        opticCaptionRevealTimeline = null;
        opticCaption.style.setProperty('--bg-progress', '30');
        opticCaption.style.opacity = '0';
        opticCaption.style.setProperty('--optic-caption-shift', '12px');
      }
      if (opticIntroDone) {
        hideOpticIntroFrame();
        return;
      }
      if (opticIntroActive || !introTexture) return;
      opticCaptionHiddenAfterIntro = false;
      opticCaptionRollbackHidden = false;
      opticIntroScrollLockY = window.scrollY;
      opticIntroActive = true;
      opticIntroHasPlayed = true;
      opticCaptionHiddenAfterIntro = false;
      if (opticScrollState) opticScrollState.value = 0;
      introMesh.visible = true;
      introCanvas.style.opacity = '1';
      introUniforms.uOpacity.value = 1;
      resetIntroVideo();
      syncIntroLayout();
      opticTitleRevealStarted = false;
      opticTitleRevealTimeline?.kill();
      opticTitleRevealTimeline = null;
      opticTitleHeading.style.setProperty('--bg-progress', '30');
      opticSeeRevealStarted = false;
      opticSeeRevealTimeline?.kill();
      opticSeeRevealTimeline = null;
      opticSee.style.setProperty('--bg-progress', '30');
      opticFovRevealStarted = false;
      opticFovRevealTimeline?.kill();
      opticFovRevealTimeline = null;
      opticFov.style.setProperty('--bg-progress', '30');
      opticTitle.style.opacity = '0';
      opticFrame.style.opacity = '0';
      if (!opticCaptionRevealStarted) {
        opticCaption.style.opacity = '1';
        opticCaption.style.setProperty('--optic-caption-shift', '0px');
        revealOpticCaption();
      }
      opticSee.style.opacity = '0';
      opticFov.style.opacity = '0';
      opticOutline.style.opacity = '0';
      ensureVideoPlayback(introVideo);
      updateScene(currentProgress);
    }

    scope.listenDirect(introVideo, 'ended', finishOpticIntro);
    scope.listenDirect(introVideo, 'timeupdate', () => {
      if (opticIntroActive && introVideo.currentTime >= 1) revealOpticTitle();
      if (opticIntroActive && introVideo.duration > 0 && introVideo.duration - introVideo.currentTime <= 0.6) {
        opticCaptionHiddenAfterIntro = true;
        opticCaption.style.opacity = '0';
        opticCaption.style.setProperty('--optic-caption-shift', '12px');
      }
    });

    const blockIntroWheel = (event: Event) => {
      if (!opticIntroActive) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const lockIntroScroll = () => {
      if (!opticIntroActive || opticIntroScrollLockY === null || opticIntroScrollGuard) return;
      if (Math.abs(window.scrollY - opticIntroScrollLockY) < 1) return;
      opticIntroScrollGuard = true;
      window.scrollTo(0, opticIntroScrollLockY);
      scope.raf(() => {
        opticIntroScrollGuard = false;
      });
    };
    scope.listenDirect(window, 'wheel', blockIntroWheel, {
      capture: true,
      passive: false
    });
    scope.listenDirect(window, 'touchmove', blockIntroWheel, {
      capture: true,
      passive: false
    });
    scope.listenDirect(window, 'scroll', lockIntroScroll, { passive: true });

    function handleVisibilityChange() {
      if (!document.hidden) queueMediaFrame();
    }

    function applyCameraPose() {
      const pose = poseAt(currentProgress);
      // Keep the camera pivot locked to the exact scene center. Camera motion
      // for this sequence is deterministic and is not offset by the pointer.
      camera.position.set(0, 0, 0);
      camera.rotation.set(pose.pitch, pose.yaw, 0);
    }

    function animatePointer() {
      pointerFrame = 0;
      if (opticStage.classList.contains('is-title-handoff')) return;
      const interaction = smooth((currentProgress - pointerInteractionStart) / 0.04);
      const desiredX = pointerTargetX * interaction;
      const desiredY = pointerTargetY * interaction;
      pointerCurrentX = mix(pointerCurrentX, desiredX, 0.1);
      pointerCurrentY = mix(pointerCurrentY, desiredY, 0.1);
      applyCameraPose();
      applyScreenPose();
      render();
      if (Math.abs(pointerCurrentX - desiredX) > 0.001 || Math.abs(pointerCurrentY - desiredY) > 0.001) pointerFrame = scope.raf(animatePointer);
    }

    function queuePointerFrame() {
      if (!pointerFrame) pointerFrame = scope.raf(animatePointer);
    }

    function updatePointer(event: PointerEvent) {
      const bounds = opticStage.getBoundingClientRect();
      pointerTargetX = Math.min(1, Math.max(-1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1));
      pointerTargetY = Math.min(1, Math.max(-1, ((event.clientY - bounds.top) / bounds.height) * 2 - 1));
      queuePointerFrame();
    }

    function resetPointer() {
      pointerTargetX = 0;
      pointerTargetY = 0;
      queuePointerFrame();
    }

    function resize() {
      const width = opticCanvas.clientWidth;
      const height = opticCanvas.clientHeight;
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, width < 760 ? 1.25 : 1.6));
      renderer.setSize(width, height, false);
      introRenderer.setPixelRatio(Math.min(devicePixelRatio, width < 760 ? 1.25 : 1.6));
      introRenderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      syncIntroLayout();
      const focusProgress = focalAt(currentProgress);
      const stageGutter = Math.max(0, (width - opticStage.clientWidth) / 2);
      const stageRadius = Number.parseFloat(getComputedStyle(opticStage).borderTopLeftRadius) || 0;
      opticPanorama.style.setProperty('--optic-panorama-gutter', `${stageGutter.toFixed(2)}px`);
      opticPanorama.style.setProperty('--optic-panorama-radius', `${stageRadius.toFixed(2)}px`);
      syncScreenLayout();
      syncMediaCrop(focusProgress);
      applyScreenPose();
      render();
    }

    // The camera rotates around the scene center and follows the complete
    // outline route: upper-left start, upper-right, lower-right, lower-left,
    // upper-left close; it recenters only after the drawing head stops.
    // The background video draws four equal edge segments: top, right, bottom,
    // then left. Each segment lasts one second.
    // The path fractions below still account for the rounded-corner arc lengths,
    // so only the timing stops are evenly spaced.
    const opticCornerStops = [0, 0.25, 0.5, 0.75, 1];
    // Normalized SVG path positions for the start and the completed rounded
    // corners. These are recalculated from the live frame radius below.
    let outlineCornerFractions = [0, 0.323, 0.5, 0.823, 1];

    // The four edge segments still share the outline motion evenly, but the
    // video's first five seconds are compressed into that same drawing window.
    // This makes the video reach its 5s cue exactly when the rounded rectangle
    // closes instead of leaving its first-second tail to play after closure.
    const outlineVideoDuration = 5;
    // Give the four edge strokes a larger share of the optical scroll runway.
    // The previous .05 -> .68 range still let the complete outline fit into too
    // little of the section's usable scroll distance. Use most of the runway so
    // a short wheel movement cannot finish it immediately. The video uses this
    // same range for its first five seconds, keeping the stroke and video
    // synchronized even though the video beat is compressed.
    const outlineScrollStart = 0.05;
    const outlineScrollEnd = 0.82;
    function outlineMotionProgress(progress: number) {
      return clamp((progress - outlineScrollStart) / (outlineScrollEnd - outlineScrollStart));
    }

    function outlineAtProgress(progress: number) {
      const outlineStops = opticCornerStops;
      if (progress <= outlineStops[0]) return 0;
      for (let index = 0; index < outlineStops.length - 1; index++) {
        const start = outlineStops[index];
        const end = outlineStops[index + 1];
        if (progress <= end) {
          // Keep each edge-and-corner segment linear. The background video is
          // scrubbed linearly in the same 1-second intervals; easing here made
          // the stroke visibly outrun the video before each rounded corner.
          const local = clamp((progress - start) / (end - start));
          return mix(outlineCornerFractions[index], outlineCornerFractions[index + 1], local);
        }
      }
      return 1;
    }

    function outlineAt(progress: number) {
      return outlineAtProgress(outlineMotionProgress(progress));
    }

    function syncPanoramaVideo(progress: number) {
      const drawProgress = outlineMotionProgress(progress);
      if (panoramaVideo.readyState < 1) {
        panoramaVideo.pause();
        return;
      }
      const availableDuration = Number.isFinite(panoramaVideo.duration) && panoramaVideo.duration > 0 ? panoramaVideo.duration : outlineVideoDuration;
      // The first five seconds are locked to the four outline edges. Hold the
      // video at 5s until the screen's focal enlargement, map that enlargement
      // exactly to 5.0 -> 5.5s, and only then continue through the remaining
      // video content.
      const screenFocalEnd = focalStart + focalDuration;
      let targetTime = Math.min(availableDuration, 5.5 + ((clamp(progress) - screenFocalEnd) / (1 - screenFocalEnd)) * Math.max(0, availableDuration - 5.5));
      if (progress <= outlineScrollStart) targetTime = 0;
      else if (progress <= outlineScrollEnd) targetTime = drawProgress * Math.min(5, availableDuration);
      else if (progress <= focalStart) targetTime = Math.min(5, availableDuration);
      else if (progress <= screenFocalEnd) targetTime = 5 + focalAt(progress) * Math.max(0, Math.min(0.5, availableDuration - 5));
      panoramaSeekTarget = targetTime;
      if (!panoramaSeekFrame) panoramaSeekFrame = scope.raf(applyPanoramaSeek);
    }

    function applyPanoramaSeek(now = performance.now()) {
      panoramaSeekFrame = 0;
      if (panoramaVideo.readyState < 2) return;
      const delta = panoramaSeekTarget - panoramaVideo.currentTime;
      if (Math.abs(delta) <= 0.022) {
        panoramaVideo.pause();
        panoramaVideo.playbackRate = 1;
        if (Math.abs(delta) > 0.003) panoramaVideo.currentTime = panoramaSeekTarget;
        return;
      }
      if (delta > 0) {
        // Forward scrubbing stays on the decoder's sequential path instead of
        // seeking a compressed MP4 on every wheel event. Adjust the playback
        // rate to converge on the scroll target, then pause at that frame.
        panoramaVideo.playbackRate = Math.min(4, Math.max(0.7, 0.8 + delta * 5));
        panoramaVideo.play().catch(() => {});
      } else if (now - panoramaSeekLast >= 80) {
        // Browsers do not support reliable reverse playback for all codecs, so
        // use a throttled reverse seek only when the user scrolls upward.
        panoramaVideo.pause();
        panoramaVideo.currentTime = panoramaSeekTarget;
        panoramaSeekLast = now;
      }
      panoramaSeekFrame = scope.raf(applyPanoramaSeek);
    }

    function outlinePath(radiusX: number, radiusY: number) {
      if (Math.max(radiusX, radiusY) < 0.01) return 'M0 0H1056V587H0Z';
      return `M${radiusX} 0H${1056 - radiusX}A${radiusX} ${radiusY} 0 0 1 1056 ${radiusY}V${587 - radiusY}A${radiusX} ${radiusY} 0 0 1 ${1056 - radiusX} 587H${radiusX}A${radiusX} ${radiusY} 0 0 1 0 ${587 - radiusY}V${radiusY}A${radiusX} ${radiusY} 0 0 1 ${radiusX} 0Z`;
    }

    function syncOpticFrameShape() {
      const baseFrame = fixedFrameSize();
      const baseWidth = baseFrame.width * initialFrameScale;
      if (!baseWidth) return;
      // Keep the outline as the original, neutral 16:9 reference rectangle.
      // Only the WebGL screen changes shape during the FOV beat.
      const frameWidth = baseWidth;
      const frameHeight = baseFrame.height * initialFrameScale;
      opticFrame.style.width = `${frameWidth}px`;
      opticFrame.style.height = `${frameHeight}px`;
      const radiusPixels = opticStage.clientWidth < 560 ? 16 : 20;
      const radiusX = (radiusPixels * 1056) / frameWidth;
      const radiusY = (radiusPixels * 587) / frameHeight;
      // Ramanujan's ellipse circumference approximation is effectively exact at
      // this small corner radius. It lets the dash head finish each rounded
      // corner at the same timeline stop used by the camera direction.
      const cornerArc = (Math.PI * (3 * (radiusX + radiusY) - Math.sqrt((3 * radiusX + radiusY) * (radiusX + 3 * radiusY)))) / 4;
      const topLength = 1056 - 2 * radiusX;
      const sideLength = 587 - 2 * radiusY;
      const outlineLength = 2 * topLength + 2 * sideLength + 4 * cornerArc;
      // Each value marks the end of one rounded-corner turn along the live
      // SVG perimeter: top-right, bottom-right, bottom-left, then top-left.
      // The arc-length calculation keeps these positions correct when the
      // frame size or corner radius changes.
      outlineCornerFractions = [
        0,
        (topLength + cornerArc) / outlineLength,
        (topLength + sideLength + 2 * cornerArc) / outlineLength,
        (2 * topLength + sideLength + 3 * cornerArc) / outlineLength,
        1
      ];
      opticFrame.style.setProperty('--frame-radius', `${radiusPixels.toFixed(2)}px`);
      opticOutline.setAttribute('d', outlinePath(radiusX, radiusY));
    }

    function poseAt(progress: number) {
      // Follow the four straight-edge directions only. The SVG stroke still
      // draws the real rounded corners, but their changing tangent is ignored
      // for camera motion so the camera does not wobble or cut diagonally while
      // the drawing head travels through an arc.
      const motionProgress = outlineMotionProgress(progress);
      const cameraCorners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
        [-1, -1]
      ];
      const cameraPath = motionProgress * 4;
      const segment = Math.min(3, Math.floor(cameraPath));
      const local = segment === 3 ? 1 : clamp(cameraPath - segment);
      const start = cameraCorners[segment];
      const end = cameraCorners[segment + 1];
      const normalizedX = mix(start[0], end[0], local);
      const normalizedY = mix(start[1], end[1], local);
      const pathYaw = -normalizedX * 0.2;
      const pathPitch = -normalizedY * 0.085;
      // Once the four edges are complete, settle the view at center in a short
      // separate beat after the outline has closed.
      const recenter = smooth((progress - outlineScrollEnd) / 0.04);
      return {
        yaw: mix(pathYaw, 0, recenter),
        pitch: mix(pathPitch, 0, recenter)
      };
    }

    function updateScene(progress: number) {
      const requestedProgress = clamp(progress);
      // The visual sequence is complete as soon as the screen reaches the end
      // of its 5.0 -> 5.5s enlargement beat. Waiting for the section's absolute
      // end meant a quick reverse gesture could replay the tail of the zoom.
      if (requestedProgress >= opticCompletionProgress - 0.001) opticSequenceCompleted = true;
      // Once the optical page has completed, keep its terminal state for the
      // rest of this page session. Reverse scrolling and later re-entry must not
      // replay or reset the sequence.
      currentProgress = opticSequenceCompleted && requestedProgress < opticCompletionProgress ? 1 : requestedProgress;
      if (opticIntroActive) {
        opticStage.style.opacity = '1';
        introMesh.visible = true;
        render();
        return;
      }
      // GSAP's scrubbed optical timeline can keep catching up for a few frames
      // after the handoff trigger has started. Do not let that older timeline
      // overwrite the handoff camera and screen pose: doing so makes the whole
      // panorama appear to rise briefly and then snap back on the next handoff
      // update. We still retain its latest progress so returning upward can
      // restore the correct optical frame.
      if (opticStage.classList.contains('is-title-handoff')) return;
      opticStage.style.opacity = '1';
      opticFrame.style.opacity = '1';
      syncPanoramaVideo(currentProgress);
      const outlineProgress = outlineAt(currentProgress);
      // The frame is rounded from its first visible pixel; there is no square
      // phase or corner-dot handoff.
      // The screen media enters immediately as the See-through title finishes
      // its exit, keeping the handoff continuous with no empty beat.
      const mediaReveal = smooth((currentProgress - 0.53) / 0.025);
      const focalChange = focalAt(currentProgress);
      // Use one normalized clock for all background defocus properties. The
      // overscan now expands on the exact frames that opacity drops: 1 -> 0
      // maps directly to scale 1 -> 1.14, with no independent delay or easing.
      const backgroundDefocusProgress = focalChange;
      const backgroundOpacity = mix(1, 0, backgroundDefocusProgress);
      const backgroundOverscan = mix(1, 1.14, backgroundDefocusProgress);
      opticPanorama.style.setProperty('--optic-background-blur', `${mix(0, 20, backgroundDefocusProgress).toFixed(2)}px`);
      opticPanorama.style.setProperty('--optic-background-opacity', backgroundOpacity.toFixed(3));
      opticPanorama.style.setProperty('--optic-background-scale', backgroundOverscan.toFixed(4));
      const panoramaGutter = Math.max(0, (opticCanvas.clientWidth - opticStage.clientWidth) / 2);
      const panoramaRadius = Number.parseFloat(getComputedStyle(opticStage).borderTopLeftRadius) || 0;
      opticPanorama.style.setProperty('--optic-panorama-gutter', `${panoramaGutter.toFixed(2)}px`);
      opticPanorama.style.setProperty('--optic-panorama-radius', `${panoramaRadius.toFixed(2)}px`);
      applyCameraPose();
      camera.fov = mix(64, 88, focalChange);
      camera.updateProjectionMatrix();
      syncScreenLayout();
      syncMediaCrop(focalChange);

      const titleOpacity = 1 - smooth((currentProgress - 0.17) / 0.04);
      const seeOpacity = smooth((currentProgress - 0.05) / 0.04) * (1 - smooth((currentProgress - 0.53) / 0.04));
      // The screen first resolves as a low-contrast layer. Complete
      // its 60% -> 100% opacity transition during the short beat immediately
      // before the FOV morph, so enlargement always starts fully opaque.
      const screenOpacityReady = smooth((currentProgress - (focalStart - 0.04)) / 0.04);
      const mediaOpacity = mediaReveal * mix(0.6, 1, screenOpacityReady);
      const fovOpacity = smooth((currentProgress - fovTitleStart) / 0.045);
      // Keep the explanatory copy present throughout the optical sequence. It
      // is hidden only by the title handoff, at the same moment as the FOV tag.
      const captionOpacity = opticCaptionHiddenAfterIntro ? 0 : 1;
      const textPush = opticTextPushDistance * focalChange;
      const captionRevealShift = 12 * (1 - captionOpacity);
      setLayer(opticTitle, titleOpacity);
      opticTitle.style.setProperty('--optic-title-shift', `${-textPush}px`);
      applyScreenPose();
      // Keep the stroke mounted for the entire sequence. Toggling the SVG
      // stroke property at the first non-zero progress forces a new paint and
      // causes the rounded frame to flash; opacity and dash offset already
      // provide the required hidden/drawn states.
      // Keep the reference frame through the first part of the enlargement,
      // then fade it during the final 40% so it is fully gone exactly when the
      // enlarged World-leading FOV surface settles.
      const outlineExit = smooth((focalChange - 0.6) / 0.4);
      opticOutline.style.opacity = String(1 - outlineExit);
      // Keep the complete rounded path in the SVG from the first frame and
      // reveal it with normalized dash progress. This prevents the early part
      // of the draw animation from falling back to a square-corner path.
      opticOutline.style.strokeDasharray = '1';
      opticOutline.style.strokeDashoffset = String(1 - outlineProgress);
      opticFrameMedia.style.opacity = '0';
      screenPlaneOpacity = mediaOpacity;
      // The screen enters sharp and in full colour; only its opacity and crop
      // change across the sequence.
      screenBlurUniform.value = 0;
      screenSaturationUniform.value = 1;
      industryMediaMix = 0;
      screenMaterial.opacity = mediaOpacity;
      industryScreenMaterial.opacity = 0;
      industryScreenMesh.visible = false;
      screenSideMaterial.opacity = mediaOpacity;
      screenMesh.visible = mediaOpacity > 0.001 && Boolean(screenMaterial.map);
      if (screenVideo && mediaReveal > 0.001) {
        ensureVideoPlayback(screenVideo);
      } else if (screenVideo && !screenVideo.paused) {
        screenVideo.pause();
      }
      opticFrameMedia.style.transform = 'none';
      setLayer(opticSee, seeOpacity, 10 * (1 - seeOpacity));
      if (currentProgress >= 0.05) revealOpticSee();
      setLayer(opticFov, fovOpacity, 10 * (1 - fovOpacity));
      if (currentProgress >= fovTitleStart) revealOpticFov();
      opticCaption.style.opacity = String(captionOpacity);
      opticCaption.style.setProperty('--optic-caption-shift', `${textPush + captionRevealShift}px`);
      screenTitleCopy?.classList.toggle('is-reveal-ready', currentProgress >= handoffRevealProgress);
      render();
      queuePointerFrame();
      if (opticSequenceCompleted && !opticPinReleased && requestedProgress >= opticCompletionProgress - 0.001) {
        releaseWhenAtRest();
      }
    }

    scope.cleanup(() => {
      cancelAnimationFrame(pointerFrame);
      cancelAnimationFrame(mediaFrame);
      cancelAnimationFrame(panoramaSeekFrame);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('wheel', blockIntroWheel, { capture: true });
      window.removeEventListener('touchmove', blockIntroWheel, {
        capture: true
      });
      window.removeEventListener('scroll', lockIntroScroll);
      opticStage.removeEventListener('pointermove', updatePointer);
      opticStage.removeEventListener('pointerleave', resetPointer);
      restoreOpticStage();
      introMesh.geometry.dispose();
      introMaterial.dispose();
      introRenderer.dispose();
      introCanvas.remove();

      opticTextRevealTrigger?.kill();
      opticCaptionRevealTrigger?.kill();
      opticScrollTween?.kill();
      opticTextRevealTimeline?.kill();
      opticTitleRevealTimeline?.kill();
      opticSeeRevealTimeline?.kill();
      opticFovRevealTimeline?.kill();
      industryTitleRevealTimeline?.kill();
      opticCaptionRevealTimeline?.kill();
      handoffTrigger?.kill();
      handoffHoldTrigger?.kill();
      panoramaTexture?.dispose();
      screenTexture?.dispose();
      screenBlurTexture?.dispose();
      industryTexture?.dispose();
      introTexture?.dispose();
      screenVideo?.pause();
      panoramaVideo.pause();
      panoramaVideo.removeAttribute('src');
      panoramaVideo.load();
      panoramaBackdrop.remove();
      introVideo.pause();
      industryVideo.pause();
      industryVideo.removeAttribute('src');
      industryVideo.load();
      industryVideo.remove();
      screenGeometry.dispose();
      screenBackGeometry.dispose();
      screenSideGeometry.dispose();
      screenMaterial.dispose();
      industryScreenMaterial.dispose();
      screenSideMaterial.dispose();
      backdropGeometry.dispose();
      backdropMaterial.dispose();
      renderer.dispose();
    });

    resize();
    updateScene(0);

    async function loadOpticTextures() {
      const mediaSource = screenVideo?.querySelector<HTMLSourceElement>('source')?.src || opticFrameMedia.getAttribute('src');
      const mediaUrl = mediaSource ? new URL(mediaSource, document.baseURI).href : null;
      const textures = await Promise.all([
        createVideoTexture(THREE, panoramaVideo),
        screenVideo
          ? createVideoTexture(THREE, screenVideo)
          : new THREE.TextureLoader().loadAsync(
              mediaUrl ||
                (() => {
                  throw new Error('Optics media source is missing');
                })()
            ),
        opticHandoffEnabled ? createVideoTexture(THREE, industryVideo) : Promise.resolve(null),
        Promise.resolve(null)
      ]);
      const [panorama, screen, industry, intro] = textures;
      panoramaTexture = panorama;
      screenTexture = screen;
      industryTexture = industry;
      introTexture = intro;
      if (scope.disposed) {
        textures.forEach(texture => texture?.dispose());
        return null;
      }
      if (!panorama || !screen) return null;
      return { panorama, screen, industry, intro };
    }

    const loadedTextures = await loadOpticTextures();
    if (!loadedTextures) return;

    function configureLoadedTextures(panorama: Three.Texture, screen: Three.Texture) {
      panorama.colorSpace = THREE.SRGBColorSpace;
      panorama.anisotropy = renderer.capabilities.getMaxAnisotropy();
      screen.colorSpace = THREE.SRGBColorSpace;
      screen.anisotropy = renderer.capabilities.getMaxAnisotropy();
      screenBlurTexture = new THREE.CanvasTexture(screenBlurCanvas);
      screenBlurTexture.colorSpace = THREE.SRGBColorSpace;
      screenBlurTexture.minFilter = THREE.LinearFilter;
      screenBlurTexture.magFilter = THREE.LinearFilter;
      screenBlurTexture.generateMipmaps = false;
      screenBlurTextureUniform.value = screenBlurTexture;
      if (industryTexture) {
        const industryTextureValue = industryTexture;
        industryTextureValue.colorSpace = THREE.SRGBColorSpace;
        industryTextureValue.anisotropy = renderer.capabilities.getMaxAnisotropy();
      }
      resetIntroVideo();
      // Start directly on the panorama; there is no standalone intro playback or
      // scroll lock before the optical sequence begins.
      opticIntroDone = true;
      opticIntroHasPlayed = true;
      introMesh.visible = false;
      introCanvas.style.opacity = '0';
      introUniforms.uOpacity.value = 0;
      syncIntroLayout();
      if (screenVideo) screenVideo.muted = true;
      const mediaWidth = screenVideo?.videoWidth || (screen.image as HTMLImageElement).width || 1;
      const mediaHeight = screenVideo?.videoHeight || (screen.image as HTMLImageElement).height || 1;
      screenMediaAspect = mediaWidth / mediaHeight;
      industryMediaAspect = industryVideo.videoWidth && industryVideo.videoHeight ? industryVideo.videoWidth / industryVideo.videoHeight : screenAspect;
      syncMediaCrop(focalAt(currentProgress));
      screenMaterial.map = screen;
      screenMaterial.needsUpdate = true;
      industryScreenMaterial.map = industryTexture;
      industryScreenMaterial.needsUpdate = true;
      opticFrameMedia.style.visibility = 'hidden';
      if (screenVideo) screenVideo.pause();
      updateScreenBlurFrame();
      // The live video element supplies the clipped panorama backdrop. Leaving the
      // Three.js scene transparent lets its enlarged screen render outside it.
      scene.background = null;
      opticSection.classList.add('is-panorama-ready');
      updateScene(currentProgress);
    }

    configureLoadedTextures(loadedTextures.panorama, loadedTextures.screen);

    function setupOpticScrollBehavior() {
      if (opticReducedMotion) {
        opticSection.classList.add('is-panorama-fallback');
        updateScene(1);
        return;
      }
      // Keep the opening title primed until the optical page itself enters the
      // viewport. Starting it as soon as Three.js loaded meant the sweep often
      // finished while the user was still reading the preceding section.
      resetOpticTitleReveal();
      // Text reveal is time-based, with scroll used only as its entrance
      // trigger. This keeps the sweep moving at a consistent pace even when the
      // user pauses or scrolls quickly through the section.
      opticTextRevealTimeline = gsap.timeline({ paused: true });
      // Prime the FOV title's sweep without playing it ahead of its visual
      // entrance. The real animation starts from updateScene at the FOV beat.
      opticTextRevealTimeline.set(opticFov, { '--bg-progress': 30 });
      opticTextRevealTrigger = ScrollTrigger.create({
        trigger: opticTitle,
        // Begin exactly when the heading itself enters the viewport. Using the
        // section edge started the sweep while the heading was still below the
        // fold, so slow scrolling could make the animation appear to be gone.
        start: 'top bottom',
        end: 'bottom top',
        invalidateOnRefresh: true,
        onEnter: () => {
          if (!opticIntroDone) {
            return;
          }
          revealOpticTitle();
          opticTextRevealTimeline?.restart();
        },
        onEnterBack: () => {
          if (!opticIntroDone) {
            return;
          }
          revealOpticTitle();
          opticTextRevealTimeline?.restart();
        },
        onLeaveBack: () => {
          if (opticPinReleased || opticSequenceCompleted) {
            keepCompletedOpticCopyVisible();
            return;
          }
          opticTextRevealTimeline?.pause(0);
          resetOpticTitleReveal();
          for (const element of opticTextElements) element.style.setProperty('--bg-progress', '30');
          opticSeeRevealStarted = false;
          opticSeeRevealTimeline?.kill();
          opticSeeRevealTimeline = null;
          opticFovRevealStarted = false;
          opticFovRevealTimeline?.kill();
          opticFovRevealTimeline = null;
          opticCaptionRevealStarted = false;
          opticCaptionRevealTimeline?.kill();
          opticCaptionRevealTimeline = null;
          opticCaption.style.setProperty('--bg-progress', '30');
        }
      });
      opticCaptionRevealTrigger = ScrollTrigger.create({
        trigger: opticCaption,
        start: 'top 95%',
        end: 'bottom top',
        invalidateOnRefresh: true,
        onEnter: () => {
          if (opticCaptionRollbackHidden) return;
          opticCaptionHiddenAfterIntro = false;
          opticCaption.style.opacity = '1';
          opticCaption.style.setProperty('--optic-caption-shift', '0px');
          revealOpticCaption();
        },
        onEnterBack: () => {
          if (opticPinReleased || opticSequenceCompleted) {
            keepCompletedOpticCopyVisible();
            return;
          }
          opticCaptionRollbackHidden = true;
          // Rollback should keep the explanatory copy hidden; it may re-enter
          // only when the user reverses direction and scrolls down again.
          opticCaptionHiddenAfterIntro = true;
          opticCaptionRevealStarted = false;
          opticCaptionRevealTimeline?.kill();
          opticCaptionRevealTimeline = null;
          opticCaption.style.setProperty('--bg-progress', '30');
          opticCaption.style.opacity = '0';
          opticCaption.style.setProperty('--optic-caption-shift', '12px');
        },
        onLeaveBack: () => {
          if (opticPinReleased || opticSequenceCompleted) {
            keepCompletedOpticCopyVisible();
            return;
          }
          opticCaptionRollbackHidden = true;
          opticCaptionHiddenAfterIntro = true;
          opticCaptionRevealStarted = false;
          opticCaptionRevealTimeline?.kill();
          opticCaptionRevealTimeline = null;
          opticCaption.style.setProperty('--bg-progress', '30');
          opticCaption.style.opacity = '0';
          opticCaption.style.setProperty('--optic-caption-shift', '12px');
        }
      });
      const progressState = { value: 0 };
      opticScrollState = progressState;
      opticScrollTween = gsap.to(progressState, {
        value: 1,
        ease: 'none',
        onUpdate: () => {
          if (!opticIntroActive) updateScene(progressState.value);
        },
        scrollTrigger: {
          id: 'opticMain',
          trigger: opticSection,
          start: 'top top',
          pin: opticLayout,
          // The section already provides the full scroll runway. Adding a second
          // pin spacer around the child lets the following sibling travel into
          // view while this layout is still pinned.
          pinSpacing: false,
          anticipatePin: 1,
          onEnter: () => {
            opticSection.classList.remove('is-optic-flow-released');
            // A new downward entry is the reset boundary. Do not reset from
            // onLeaveBack: during a completed reverse pass the enlarged screen
            // must remain visible until the section has actually been exited.
            opticSequenceCompleted = false;
            currentProgress = 0;
            if (opticScrollState) opticScrollState.value = 0;
            updateScene(0);
            startOpticIntro();
          },
          onEnterBack: startOpticIntro,
          onLeaveBack: () => {
            opticIntroScrollLockY = null;
            opticIntroScrollGuard = false;

            opticIntroActive = false;
            opticIntroDone = opticIntroHasPlayed;
            resetIntroVideo();
            // Keep the completed enlarged pose on reverse. Resetting here would
            // paint progress 0 while the optical section is still visible and
            // make the screen disappear; the next downward onEnter performs the
            // actual reset for a fresh visit.
            hideOpticIntroFrame();
          },
          // The optical story owns its own scrub distance. Do not derive this
          // from the following Industry/copy section: that section no longer
          // drives a fullscreen handoff, and its content height can compress
          // the FOV timeline to only a few wheel ticks.
          // Keep only a short settled-FOV beat after the scrub completes. The
          // title and media now share one compact sticky layout, so the section
          // should hand off to the static Industry page without a long blank
          // tail.
          // Release exactly when the bottom of the optical section reaches the
          // bottom of the viewport. Until this point the following section is
          // physically below the viewport, leaving a settled FOV hold between
          // the geometry endpoint and the page transition.
          end: 'bottom bottom',
          // Follow the scroll position directly.
          // Follow the scroll position directly in both directions. A numeric
          // scrub value makes reverse scrolling wait for a catch-up tween, which
          // reads as a pause at the completed screen; direct scrub releases the
          // pin immediately with no rollback delay.
          scrub: true,
          invalidateOnRefresh: true,
          // A reload can restore the browser at a scroll position that is
          // already past the optical section. In that case the scrub tween
          // starts at 0 and may not receive an onUpdate because no new scroll
          // event occurs, leaving the following Industry/card section hidden.
          // Seed the timeline from ScrollTrigger's measured position whenever
          // layout is refreshed so restored scroll positions render correctly.
          onUpdate: () => {
            if (!opticIntroActive) updateScene(progressState.value);
          },
          onRefresh: self => {
            progressState.value = self.progress;
            if (!opticIntroActive) updateScene(progressState.value);
          }
        }
      });
      opticMainTrigger = ScrollTrigger.getById('opticMain') || null;
      if (opticHandoffEnabled && screenTitleCopy) {
        handoffTrigger = ScrollTrigger.create({
          trigger: screenTitleCopy,
          // Begin as the next section reaches the viewport. The optical stage
          // remains sticky while the Industry first stage fills the viewport.
          start: 'top bottom+=2px',
          end: 'top top',
          invalidateOnRefresh: true,
          onEnter: self => mountHandoffStage(measuredHandoffProgress(self.progress)),
          onEnterBack: self => mountHandoffStage(measuredHandoffProgress(self.progress)),
          onLeave: completeTitleHandoff,
          onLeaveBack: () => {
            cardsTakeoverActive = false;
            restoreOpticStage();
            updateScene(currentProgress);
          },
          onUpdate: self => {
            if (opticIntroActive) return;
            if (currentProgress < handoffRevealProgress) {
              restoreOpticStage();
              updateScene(currentProgress);
              return;
            }
            if (self.isActive) {
              const progress = measuredHandoffProgress(self.progress);
              mountHandoffStage(progress);
              updateTitleHandoff(progress);
            } else if (self.progress >= 0.999 && syncCardsTakeoverOwnership()) {
              // ScrollTrigger's card trigger may not have emitted onEnter yet
              // when the wrapper top is a fractional pixel below the viewport.
              // Release immediately so the old title cannot flash at the seam.
              releaseTitleHandoffAfterHold();
            } else if (self.progress >= 0.999) {
              completeTitleHandoff();
            } else {
              restoreOpticStage();
              updateScene(currentProgress);
            }
          },
          onRefresh: self => {
            if (opticIntroActive) return;
            if (currentProgress < handoffRevealProgress) {
              restoreOpticStage();
              updateScene(currentProgress);
              return;
            }
            if (self.isActive) {
              const progress = measuredHandoffProgress(self.progress);
              mountHandoffStage(progress);
              updateTitleHandoff(progress);
            } else if (self.progress >= 0.999 && syncCardsTakeoverOwnership()) {
              releaseTitleHandoffAfterHold();
            } else if (self.progress >= 0.999) {
              completeTitleHandoff();
            } else {
              restoreOpticStage();
              updateScene(currentProgress);
            }
          }
        });
        if (screenValidationCardsWrap) {
          // Release the fullscreen Industry state only when the card rail takes
          // over the viewport. On reverse scroll, restore the terminal pose
          // before the title handoff trigger starts running backward.
          handoffHoldTrigger = ScrollTrigger.create({
            trigger: screenValidationCardsWrap,
            // Enter a few pixels early so a fixed title cannot paint over the
            // first card row while ScrollTrigger rounds the fractional start.
            start: 'top top+=4px',
            invalidateOnRefresh: true,
            onEnter: () => {
              cardsTakeoverActive = true;
              if (!opticIntroActive) releaseTitleHandoffAfterHold();
            },
            onLeaveBack: () => {
              cardsTakeoverActive = false;
              if (!opticIntroActive) completeTitleHandoff();
            }
          });
        }
      }
    }

    setupOpticScrollBehavior();

    function bindOpticPointerControls() {
      if (opticReducedMotion) return;
      scope.listenDirect(opticStage, 'pointermove', updatePointer, {
        passive: true
      });
      scope.listenDirect(opticStage, 'pointerleave', resetPointer, {
        passive: true
      });
    }

    const resizeObserver = scope.observer(new ResizeObserver(resize));
    resizeObserver.observe(opticStage);
    scope.listenDirect(document, 'visibilitychange', handleVisibilityChange);
    bindOpticPointerControls();
    scope.raf(() => ScrollTrigger.refresh());
  }

  initOpticPanorama().catch(error => {
    if (scope.disposed) return;
    console.warn('Optic panorama unavailable; keeping the static fallback.', error);
    if (opticFrameMedia) {
      opticFrameMedia.style.visibility = 'visible';
      opticFrameMedia.style.opacity = '1';
    }
    // The static path does not run the handoff trigger, so keep the Industry
    // heading readable when WebGL/media loading is unavailable.
    industryTitleCopy?.classList.add('is-visible');
    industryTitleHeading?.style.setProperty('--bg-progress', '100');
    opticSection?.classList.add('is-panorama-fallback');
  });
}
