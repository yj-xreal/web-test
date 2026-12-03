'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { home2026_Industry3dofScreen } from '@/constants/images/home-2026';

// Widen from 80% to 90% of the card while keeping the previous height.
const SCREEN_ASPECT = 21 / 8;
const SCREEN_HEIGHT = 1;
const SCREEN_WIDTH = SCREEN_HEIGHT * SCREEN_ASPECT;
const SCREEN_SEGMENTS = 192;
const BEND_ANGLE = 0.85;
// Phones: the screen is only a card wide there, so the desktop bend reads as a
// tight half-pipe. Bend and tilt it less.
const MOBILE_BEND_ANGLE = 0.32;
const SCREEN_TILT = 15;
const MOBILE_SCREEN_TILT = 10;
const ENTER_MS = 650;
const EXIT_MS = 420;
const CURVE_MS = 450;
const easeOut = (value: number) => 1 - (1 - value) ** 3;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/** Reveal phase the card rail reads to stage the title copy. */
function getRevealState(isActive: boolean, curve: number, scale: number) {
  if (!isActive) return scale > 0 ? 'exiting' : 'hidden';
  if (curve === 1) return 'visible';
  return scale < 0.8 ? 'growing' : 'bending';
}

export default function Native3DoFCurvedDisplay({ active, mobile = false }: { active: boolean; mobile?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const activeRef = useRef(active);
  // Only the render loop owns scale, visibility and curvature. A compositor
  // animation can finish while WebGL is still preparing its first visible frame.
  useLayoutEffect(() => {
    activeRef.current = active;
    const video = videoRef.current;
    if (!video) return;
    if (active && !document.hidden) video.play().catch(() => {});
    else video.pause();
  }, [active]);

  // Keep the screen film looping while the card is up. The source element is
  // a hidden 1px video, which browsers (iOS Safari especially) may pause or
  // stop on their own, and nothing resumed it after the tab came back.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const resume = () => {
      if (activeRef.current && !document.hidden && video.paused) video.play().catch(() => {});
    };
    const visibility = () => {
      if (document.hidden) video.pause();
      else resume();
    };
    video.addEventListener('pause', resume);
    video.addEventListener('ended', resume);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      video.removeEventListener('pause', resume);
      video.removeEventListener('ended', resume);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const bendAngle = mobile ? MOBILE_BEND_ANGLE : BEND_ANGLE;
    let disposed = false;
    let frame = 0;
    const cleanupRef = { current: null as null | (() => void) };

    void import('three-homepage').then(THREE => {
      if (disposed) return;

      const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        premultipliedAlpha: false
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, SCREEN_ASPECT, 0.1, 10);

      const texture = new THREE.VideoTexture(video);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;

      const uniforms = {
        map: { value: texture },
        mediaAspect: { value: 16 / 9 },
        screenAspect: { value: SCREEN_ASPECT }
      };
      const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D map;
          uniform float mediaAspect;
          uniform float screenAspect;
          varying vec2 vUv;

          float roundedBox(vec2 point, vec2 bounds, float radius) {
            vec2 delta = abs(point) - bounds + radius;
            return min(max(delta.x, delta.y), 0.0) +
              length(max(delta, 0.0)) - radius;
          }

          void main() {
            vec2 point = (vUv - 0.5) * vec2(screenAspect, 1.0);
            float distanceToEdge = roundedBox(
              point,
              vec2(screenAspect * 0.5, 0.5),
              0.055
            );
            float alpha = 1.0 - smoothstep(
              -max(fwidth(distanceToEdge), 0.001),
              max(fwidth(distanceToEdge), 0.001),
              distanceToEdge
            );
            if (alpha <= 0.01) discard;

            vec2 mediaUv = vUv;
            if (screenAspect > mediaAspect) {
              float crop = mediaAspect / screenAspect;
              mediaUv.y = (mediaUv.y - 0.5) * crop + 0.5;
            } else {
              float crop = screenAspect / mediaAspect;
              mediaUv.x = (mediaUv.x - 0.5) * crop + 0.5;
            }

            // Video textures are uploaded without the sRGB decode (three.js
            // does this inline in its own materials), so decode here too;
            // colorspace_fragment below encodes again, and skipping this
            // double-encodes the film, lifting it grey and desaturated.
            vec4 color = sRGBTransferEOTF(texture2D(map, mediaUv));
            float edge = smoothstep(0.28, 0.5, abs(vUv.x - 0.5));
            color.rgb *= mix(1.0, 0.78, edge);
            gl_FragColor = vec4(color.rgb, color.a * alpha);
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: true,
        toneMapped: false
      });

      const geometry = new THREE.PlaneGeometry(SCREEN_WIDTH, SCREEN_HEIGHT, SCREEN_SEGMENTS, 1);
      const positions = geometry.getAttribute('position');
      const radius = SCREEN_WIDTH / bendAngle;
      const columns = SCREEN_SEGMENTS + 1;

      for (let index = 0; index < positions.count; index++) {
        const column = index % columns;
        const row = Math.floor(index / columns);
        const linearX = (column / SCREEN_SEGMENTS - 0.5) * SCREEN_WIDTH;
        const linearY = (0.5 - row) * SCREEN_HEIGHT;
        const theta = linearX / radius;
        positions.setXYZ(index, radius * Math.sin(theta), linearY, radius * (1 - Math.cos(theta)));
      }
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      // Fit against the final surface throughout the reveal so camera motion
      // does not compete with the outer screen's scale animation.
      const finalPositions = positions.clone();
      let previousCurveProgress = -1;
      const updateCurve = (progress: number) => {
        if (progress === previousCurveProgress) return;
        previousCurveProgress = progress;
        const angle = bendAngle * progress;
        const curveRadius = angle > 0.00001 ? SCREEN_WIDTH / angle : 0;
        for (let index = 0; index < positions.count; index++) {
          const column = index % columns;
          const row = Math.floor(index / columns);
          const x = (column / SCREEN_SEGMENTS - 0.5) * SCREEN_WIDTH;
          const theta = curveRadius ? x / curveRadius : 0;
          positions.setXYZ(
            index,
            curveRadius ? curveRadius * Math.sin(theta) : x,
            (0.5 - row) * SCREEN_HEIGHT,
            curveRadius ? curveRadius * (1 - Math.cos(theta)) : 0
          );
        }
        positions.needsUpdate = true;
      };
      updateCurve(0);

      const mesh = new THREE.Mesh(geometry, material);
      // Match the Hero's Y-up pitch convention. Curvature depends only on X:
      // both ends have positive Z (toward the camera), with the center at Z=0.
      mesh.rotation.x = THREE.MathUtils.degToRad(mobile ? MOBILE_SCREEN_TILT : SCREEN_TILT);
      mesh.frustumCulled = false;
      scene.add(mesh);

      const updateMediaAspect = () => {
        if (video.videoWidth && video.videoHeight) {
          uniforms.mediaAspect.value = video.videoWidth / video.videoHeight;
        }
      };
      const resize = () => {
        const width = Math.max(1, canvas.clientWidth);
        const height = Math.max(1, canvas.clientHeight);
        camera.aspect = width / height;
        // Fit the actual tilted cylindrical surface, not its original flat
        // rectangle. A fixed camera distance clipped the near upper corners,
        // creating the straight cuts and apparent folds at either side.
        mesh.updateMatrixWorld(true);
        const point = new THREE.Vector3();
        const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        // Phones run the canvas edge to edge, so leave it almost no margin.
        const safeFrame = mobile ? 0.99 : 0.96;
        let distance = 0;
        for (let index = 0; index < positions.count; index++) {
          point.fromBufferAttribute(finalPositions, index).applyMatrix4(mesh.matrixWorld);
          distance = Math.max(
            distance,
            point.z + Math.abs(point.y) / (tanHalfFov * safeFrame),
            point.z + Math.abs(point.x) / (tanHalfFov * camera.aspect * safeFrame)
          );
        }
        camera.position.z = distance;
        camera.updateMatrixWorld(true);
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
      };
      const display = canvas.parentElement!;
      let sourceReady = false;
      let wasActive = false;
      let elapsed = 0;
      let curveElapsed = 0;
      let scale = 0;
      let curve = 0;
      let exitScale = 0;
      let exitCurve = 0;
      let lastFrame = 0;
      // Entrance/exit progress, advanced only by rendered frames.
      const advanceEntrance = (isActive: boolean, delta: number) => {
        elapsed += delta;
        if (isActive) {
          scale = easeOut(clamp01(elapsed / ENTER_MS));
          if (scale >= 0.8) curveElapsed += delta;
          const phase = clamp01(curveElapsed / CURVE_MS);
          curve = phase * phase * (3 - 2 * phase);
        } else {
          const remaining = 1 - easeOut(clamp01(elapsed / EXIT_MS));
          scale = exitScale * remaining;
          curve = exitCurve * remaining;
        }
      };
      const render = (now: number) => {
        if (disposed) return;
        // Advance by rendered frames, never by wall-clock time spent loading or
        // compiling. A slow first frame must not consume the entire entrance.
        let delta = lastFrame ? Math.min(now - lastFrame, 1000 / 30) : 0;
        lastFrame = now;
        if (document.hidden || !sourceReady || canvas.clientWidth <= 1) {
          frame = window.requestAnimationFrame(render);
          return;
        }
        const isActive = activeRef.current;
        if (isActive !== wasActive) {
          wasActive = isActive;
          elapsed = 0;
          curveElapsed = 0;
          delta = 0;
          exitScale = scale;
          exitCurve = curve;
          // Every entry starts flat at zero, including interrupted switches.
          if (isActive) {
            scale = 0;
            curve = 0;
          }
        }
        advanceEntrance(isActive, delta);
        updateCurve(curve);
        // Render the matching geometry before exposing this frame's scale.
        if (isActive || scale > 0) renderer.render(scene, camera);
        display.style.transform = `scale(${scale})`;
        display.style.visibility = isActive || scale > 0 ? 'visible' : 'hidden';
        display.dataset.revealState = getRevealState(isActive, curve, scale);
        frame = window.requestAnimationFrame(render);
      };

      const observer = new ResizeObserver(resize);
      observer.observe(canvas);
      video.addEventListener('loadedmetadata', updateMediaAspect);
      const markReady = () => {
        if (disposed) return;
        updateMediaAspect();
        updateCurve(0);
        renderer.render(scene, camera);
        // Warm the texture/shader while the wrapper is still at scale zero.
        sourceReady = true;
        canvas.dataset.ready = 'true';
      };
      video.addEventListener('loadeddata', markReady, { once: true });
      updateMediaAspect();
      resize();
      if (video.readyState >= 2) markReady();
      frame = window.requestAnimationFrame(render);

      const cleanup = () => {
        display.style.transform = 'scale(0)';
        display.style.visibility = 'hidden';
        delete canvas.dataset.ready;
        observer.disconnect();
        video.removeEventListener('loadedmetadata', updateMediaAspect);
        video.removeEventListener('loadeddata', markReady);
        window.cancelAnimationFrame(frame);
        texture.dispose();
        material.dispose();
        geometry.dispose();
        renderer.dispose();
      };
      canvas.dataset.cleanup = 'attached';
      cleanupRef.current = cleanup;
    });

    return () => {
      disposed = true;
      cleanupRef.current?.();
    };
  }, [mobile]);

  return (
    <>
      <canvas ref={canvasRef} className="native-3dof-curved-canvas" />
      <video
        ref={videoRef}
        className="native-3dof-screen-source"
        // The frame is sampled as a WebGL texture below.
        crossOrigin="anonymous"
        src={home2026_Industry3dofScreen}
        muted
        loop
        playsInline
        preload="auto"
        tabIndex={-1}
        aria-hidden="true"
      />
    </>
  );
}
