import type { AnimationScope } from './AnimationScope';
import type { ShaderMaterial, Texture, VideoTexture } from 'three-homepage';
import './heroScreenTypes';
export default function initializeHeroScreen(scope: AnimationScope) {
  const { gsap, ScrollTrigger } = scope;

  gsap.registerPlugin(ScrollTrigger);
  const assemblyScreen = document.querySelector<HTMLElement>('[data-assembly-screen]');
  const assemblyCanvas = document.querySelector<HTMLCanvasElement>('[data-assembly-three-screen]');
  const assemblyVideo = document.querySelector<HTMLVideoElement>('[data-assembly-screen-video="0"]');
  const assemblyVideoB = document.querySelector<HTMLVideoElement>('[data-assembly-screen-video="1"]');
  const assemblyImage = document.querySelector<HTMLImageElement>('[data-assembly-screen-image="0"]');
  const assemblyImageB = document.querySelector<HTMLImageElement>('[data-assembly-screen-image="1"]');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SCREEN_HEIGHT = 0.9;
  const SCREEN_WIDTH = (SCREEN_HEIGHT * 16) / 9;
  const SCREEN_ASPECT = SCREEN_WIDTH / SCREEN_HEIGHT;
  const ULTRA_WIDE_ASPECT = 32 / 9;
  const SCREEN_SEGMENTS = 192;
  /* Keep the cylindrical arc below 180deg so its sides never fold behind the
   camera-facing surface or detach visually from the rounded-corner mask. */
  const MAX_SCREEN_CURVE = 0.275;
  /* Match the hero's dimensional presentation with a real perspective lens. */
  const CAMERA_FOV = 45;
  const CAMERA_DISTANCE = 2;
  const CAMERA_WIDE_PULLBACK = 0.95;
  const SCREEN_FORWARD_OFFSET = 0.18;
  const TRANSITION_OFFSET_X = 2.4;
  const SCREEN_EDGE_OVERSCAN_PX = 3;
  /* Leave enough horizontal render room for the 32:9 surface after it widens. */
  const CANVAS_PAD_X = 0.32;
  const CANVAS_PAD_Y = 0.42;
  const SCREEN_CORNER_RADIUS_PX = 20;
  const DEFAULT_BRIGHTNESS = 1.45;
  const DEFAULT_GLOW_INTENSITY = 0.15;
  const BLOOM_RADIUS = 0.76;
  const BLOOM_THRESHOLD = 0.52;
  const BLOOM_SMOOTH_WIDTH = 0.28;
  /* Long enough for a cold media file, short enough that the caller's own guard stays in charge. */
  const MEDIA_READY_TIMEOUT = 2000;

  const clamp = (value: number) => Math.min(1, Math.max(0, value));

  const getBloomStrength = (intensity: number) => {
    const normalized = Math.min(2, Math.max(0, intensity));
    return normalized * (0.34 + normalized * 0.08);
  };

  async function initAssemblyThreeScreen() {
    if (!assemblyScreen || !assemblyCanvas || !assemblyVideo || !assemblyVideoB || reduceMotion) return;

    const [THREE, composerModule, renderPassModule, bloomModule, passModule] = await Promise.all([
      import('three-homepage'),
      import('three-homepage/examples/jsm/postprocessing/EffectComposer.js'),
      import('three-homepage/examples/jsm/postprocessing/RenderPass.js'),
      import('three-homepage/examples/jsm/postprocessing/UnrealBloomPass.js'),
      import('three-homepage/examples/jsm/postprocessing/Pass.js')
    ]);
    if (scope.disposed) return;
    const { EffectComposer } = composerModule;
    const { RenderPass } = renderPassModule;
    const { UnrealBloomPass } = bloomModule;
    const { FullScreenQuad } = passModule;

    const renderer = new THREE.WebGLRenderer({
      canvas: assemblyCanvas,
      antialias: true,
      alpha: true,
      premultipliedAlpha: false,
      powerPreference: 'high-performance'
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 10);
    camera.position.z = CAMERA_DISTANCE;

    const texture = new THREE.VideoTexture(assemblyVideo);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;

    const textureB = new THREE.VideoTexture(assemblyVideoB);
    textureB.colorSpace = THREE.SRGBColorSpace;
    textureB.generateMipmaps = false;
    textureB.minFilter = THREE.LinearFilter;
    textureB.magFilter = THREE.LinearFilter;

    const uniforms = {
      map: { value: texture },
      uResolution: { value: new THREE.Vector2(SCREEN_WIDTH, SCREEN_HEIGHT) },
      uGeometryResolution: {
        value: new THREE.Vector2(SCREEN_WIDTH, SCREEN_HEIGHT)
      },
      uMediaResolution: { value: new THREE.Vector2(16, 9) },
      uRadius: { value: (SCREEN_HEIGHT * SCREEN_CORNER_RADIUS_PX) / 428 },
      uCurve: { value: 0 },
      uManualColorDecode: { value: 1 },
      uBlackThreshold: { value: 0 },
      uBrightness: { value: DEFAULT_BRIGHTNESS },
      uOpacity: { value: 1 },
      uGlowIntensity: { value: 0 },
      uBloomRender: { value: 0 }
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
      varying vec2 vUv;
      uniform float uCurve;
      void main(){
        vUv=uv;
        /* The perspective camera supplies the natural size change with depth;
           keep the mesh coordinates unscaled so curvature is not double
           exaggerated by a second, shader-side squeeze. */
        vec3 curvedPosition=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(curvedPosition,1.0);
      }
    `,
      fragmentShader: `
      uniform sampler2D map;
      uniform vec2 uResolution;
      uniform vec2 uGeometryResolution;
      uniform vec2 uMediaResolution;
      uniform float uRadius;
      uniform float uCurve;
      uniform float uManualColorDecode;
      uniform float uBlackThreshold;
      uniform float uBrightness;
      uniform float uOpacity;
      uniform float uGlowIntensity;
      uniform float uBloomRender;
      varying vec2 vUv;

      float sdRoundedBox(vec2 p,vec2 b,float r){
        vec2 q=abs(p)-b+r;
        return min(max(q.x,q.y),0.0)+length(max(q,0.0))-r;
      }

      void main(){
        vec2 pos=(vUv-.5)*uGeometryResolution;
        vec2 halfSize=uResolution*.5;
        /* The geometry supplies the cylindrical bend. Keep this mask's
           rectangle fixed so its rounded corners remain true corners while
           the surface curves; expanding the mask height would open them up
           into square corners at high curvature. */
        float xRatio=clamp(abs(pos.x)/max(halfSize.x,.001),0.0,1.0);
        float d=sdRoundedBox(pos,halfSize,uRadius);
        /* Use derivatives so the rounded contour gets a stable one-pixel
           transition at every perspective distance instead of a fixed,
           aliased world-space threshold. */
        float contourAa=max(fwidth(d),.0008);
        float alpha=1.0-smoothstep(-contourAa,contourAa,d);
        if(alpha<=0.0)discard;

        float meshRatio=uResolution.x/uResolution.y;
        float mediaRatio=uMediaResolution.x/uMediaResolution.y;
        vec2 uv=clamp(pos/uResolution+.5,vec2(0.0),vec2(1.0));
        if(meshRatio>mediaRatio){
          float ratio=mediaRatio/meshRatio;
          uv.y=(uv.y-.5)*ratio+.5;
        }else{
          float ratio=meshRatio/mediaRatio;
          uv.x=(uv.x-.5)*ratio+.5;
        }

        vec4 color=texture2D(map,uv);
        vec3 decoded=pow(max(color.rgb,vec3(0.0)),vec3(2.2));
        color.rgb=mix(color.rgb,decoded,step(.5,uManualColorDecode));
        float maxChannel=max(max(color.r,color.g),color.b);
        float blackMask=smoothstep(.015,.18,maxChannel);
        float oledAlpha=mix(1.0,blackMask,uBlackThreshold);
        float highlightMask=smoothstep(.62,1.0,maxChannel);
        vec3 hdrColor=color.rgb*uBrightness*(1.0+highlightMask*uGlowIntensity*.16);
        vec3 shoulderStart=vec3(.72);
        vec3 shoulderRange=vec3(.28);
        vec3 shoulder=shoulderStart+shoulderRange*(1.0-exp(-max(hdrColor-shoulderStart,vec3(0.0))/shoulderRange));
        vec3 displayColor=mix(hdrColor,shoulder,step(shoulderStart,hdrColor));
        vec3 finalColor=mix(displayColor,hdrColor,step(.5,uBloomRender));
        float edgeShade=mix(1.0,.72,smoothstep(.18,1.0,xRatio)*uCurve);
        finalColor*=edgeShade;
        float finalAlpha=alpha*color.a*oledAlpha*uOpacity;
        if(finalAlpha<=.01)discard;

        gl_FragColor=vec4(finalColor,finalAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
      transparent: true,
      depthTest: true,
      depthWrite: true,
      blending: THREE.NoBlending,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const screenGeometry = new THREE.PlaneGeometry(1, 1, SCREEN_SEGMENTS, 1);
    const mesh = new THREE.Mesh(screenGeometry, material);
    const materialB = material.clone();
    materialB.uniforms.map.value = textureB;
    const meshB = new THREE.Mesh(screenGeometry, materialB);
    const screenPivot = new THREE.Group();
    const screenPivotB = new THREE.Group();
    mesh.frustumCulled = false;
    meshB.frustumCulled = false;
    screenPivot.position.z = SCREEN_FORWARD_OFFSET;
    screenPivotB.position.z = SCREEN_FORWARD_OFFSET;
    screenPivot.add(mesh);
    screenPivotB.add(meshB);
    scene.add(screenPivot);
    scene.add(screenPivotB);
    let wideProgress = clamp(Number(window.assemblyThreeScreenState?.wideProgress) || 0);
    let tiltDegrees = Math.min(72, Math.max(0, Number(window.assemblyThreeScreenState?.tiltDegrees) || 0));
    let currentGeometryWidth = SCREEN_WIDTH;
    let currentGeometryHeight = SCREEN_HEIGHT;
    let transitionProgress = 0;
    let transitionIncomingSlot: 0 | 1 = 1;
    let transitionDirection: -1 | 1 = 1;
    const updateScreenTilt = () => {
      /* CSS uses -72deg because its Y axis points down. Three.js uses a Y-up
       coordinate system, so the matching camera-facing pitch is +72deg. */
      screenPivot.rotation.x = THREE.MathUtils.degToRad(tiltDegrees);
      screenPivotB.rotation.x = THREE.MathUtils.degToRad(tiltDegrees);
      assemblyScreen.dataset.screenTilt = `-${tiltDegrees.toFixed(2)}deg`;
    };
    const updateScreenTransition = () => {
      const amount = Math.min(1, Math.max(0, transitionProgress));
      const outgoingOffset = -transitionDirection * amount;
      const incomingOffset = transitionDirection * (1 - amount);
      const applyOffset = (pivot: typeof screenPivot, offset: number) => {
        pivot.position.x = offset * TRANSITION_OFFSET_X;
        pivot.position.z = SCREEN_FORWARD_OFFSET;
      };
      applyOffset(transitionIncomingSlot === 0 ? screenPivotB : screenPivot, outgoingOffset);
      applyOffset(transitionIncomingSlot === 0 ? screenPivot : screenPivotB, incomingOffset);
      mesh.visible = true;
      meshB.visible = true;
      assemblyScreen.dataset.screenTransition = amount.toFixed(3);
    };
    const setActiveSlot = (slot: 0 | 1) => {
      const activePivot = slot === 0 ? screenPivot : screenPivotB;
      const inactivePivot = slot === 0 ? screenPivotB : screenPivot;
      activePivot.position.set(0, 0, SCREEN_FORWARD_OFFSET);
      inactivePivot.position.set(transitionDirection * TRANSITION_OFFSET_X, 0, SCREEN_FORWARD_OFFSET);
      mesh.visible = slot === 0;
      meshB.visible = slot === 1;
      assemblyScreen.dataset.screenTransition = '0.000';
    };
    const updateScreenGeometry = () => {
      const displayAspect = SCREEN_ASPECT + (ULTRA_WIDE_ASPECT - SCREEN_ASPECT) * wideProgress;
      const widthRatio = displayAspect / SCREEN_ASPECT;
      const bendAngle = MAX_SCREEN_CURVE * Math.PI * 0.75 * wideProgress;
      const visibleWidth = SCREEN_WIDTH * widthRatio;
      const geometryWidth = currentGeometryWidth * widthRatio;
      const geometryHeight = currentGeometryHeight;
      const curveRadius = bendAngle > 0.001 ? visibleWidth / bendAngle : Infinity;
      /* Pull the lens back only while the surface widens. A true perspective
       projection enlarges the near curved corners; this keeps both rounded
       ends inside the viewport without changing the initial 16:9 framing. */
      camera.position.z = CAMERA_DISTANCE + CAMERA_WIDE_PULLBACK * wideProgress;
      /* Compensate the closer screen's projected scale so the WebGL frame and
       the DOM Hero frame meet at exactly the same 16:9 size during handoff. */
      const framingScale = (camera.position.z - SCREEN_FORWARD_OFFSET) / camera.position.z;
      mesh.scale.setScalar(framingScale);
      meshB.scale.setScalar(framingScale);
      const positions = screenGeometry.getAttribute('position');
      const widthVerts = SCREEN_SEGMENTS + 1;
      for (let index = 0; index < positions.count; index++) {
        const column = index % widthVerts;
        const row = Math.floor(index / widthVerts);
        const linearX = (column / SCREEN_SEGMENTS - 0.5) * geometryWidth;
        const linearY = (0.5 - row) * geometryHeight;
        let nextX = linearX;
        let nextZ = 0;
        if (Number.isFinite(curveRadius)) {
          const theta = linearX / curveRadius;
          nextX = curveRadius * Math.sin(theta);
          nextZ = curveRadius * (1 - Math.cos(theta));
        }
        positions.setXYZ(index, nextX, linearY, nextZ);
      }
      positions.needsUpdate = true;
      screenGeometry.computeVertexNormals();
      screenGeometry.computeBoundingSphere();
      uniforms.uResolution.value.set(visibleWidth, SCREEN_HEIGHT);
      uniforms.uGeometryResolution.value.set(geometryWidth, geometryHeight);
      materialB.uniforms.uResolution.value.set(visibleWidth, SCREEN_HEIGHT);
      materialB.uniforms.uGeometryResolution.value.set(geometryWidth, geometryHeight);
      const screenCurve = MAX_SCREEN_CURVE * wideProgress;
      uniforms.uCurve.value = screenCurve;
      materialB.uniforms.uCurve.value = screenCurve;
      assemblyScreen.dataset.screenAspect = displayAspect.toFixed(3);
      assemblyScreen.dataset.screenCurve = screenCurve.toFixed(3);
      assemblyScreen.dataset.screenFrameScale = framingScale.toFixed(4);
    };

    const bloomComposer = new EffectComposer(renderer);
    const bloomRenderPass = new RenderPass(scene, camera, undefined, undefined, 0);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0, BLOOM_RADIUS, BLOOM_THRESHOLD);
    const highPassUniforms = bloomPass.highPassUniforms as {
      smoothWidth: { value: number };
    };
    bloomPass.radius = BLOOM_RADIUS;
    bloomPass.threshold = BLOOM_THRESHOLD;
    highPassUniforms.smoothWidth.value = BLOOM_SMOOTH_WIDTH;
    const highPassSource = bloomPass.materialHighPassFilter.fragmentShader;
    bloomPass.materialHighPassFilter.fragmentShader = highPassSource.replace(
      'float v = luminance( texel.xyz );',
      'float v = max(max(texel.r, texel.g), texel.b);'
    );
    if (bloomPass.materialHighPassFilter.fragmentShader === highPassSource) {
      throw new Error('The locked Three.js Bloom high-pass shader no longer matches the reference patch.');
    }
    bloomPass.materialHighPassFilter.needsUpdate = true;

    const bloomInputMaterial = bloomPass.basic;
    if (bloomInputMaterial) {
      bloomInputMaterial.transparent = true;
      bloomInputMaterial.depthTest = false;
      bloomInputMaterial.depthWrite = false;
    }
    bloomPass.separableBlurMaterials?.forEach(blurMaterial => {
      const blurSource = blurMaterial.fragmentShader;
      blurMaterial.fragmentShader = blurSource.replace(
        /float weightSum = gaussianCoefficients\[0\];[\s\S]*?gl_FragColor = vec4\(diffuseSum\/weightSum, 1\.0\);/,
        `float weightSum = gaussianCoefficients[0];
        vec4 centerSample = texture2D( colorTexture, vUv );
        vec3 diffuseSum = centerSample.rgb * weightSum;
        float alphaSum = centerSample.a * weightSum;
        for( int i = 1; i < KERNEL_RADIUS; i ++ ) {
          float x = float(i);
          float w = gaussianCoefficients[i];
          vec2 uvOffset = direction * invSize * x;
          vec4 sample1 = texture2D( colorTexture, vUv + uvOffset );
          vec4 sample2 = texture2D( colorTexture, vUv - uvOffset );
          diffuseSum += (sample1.rgb + sample2.rgb) * w;
          alphaSum += (sample1.a + sample2.a) * w;
          weightSum += 2.0 * w;
        }
        gl_FragColor = vec4(diffuseSum / weightSum, alphaSum / weightSum);`
      );
      if (blurMaterial.fragmentShader === blurSource) {
        throw new Error('The locked Three.js Bloom blur shader no longer matches the reference transparency patch.');
      }
      blurMaterial.needsUpdate = true;
    });

    bloomComposer.renderToScreen = false;
    bloomComposer.addPass(bloomRenderPass);
    bloomComposer.addPass(bloomPass);

    const bloomOverlayMaterial = new THREE.ShaderMaterial({
      uniforms: {
        bloomTexture: { value: bloomPass.renderTargetsHorizontal[0].texture }
      },
      vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=vec4(position.xy,0.0,1.0);
      }
    `,
      fragmentShader: `
      uniform sampler2D bloomTexture;
      varying vec2 vUv;
      void main(){
        vec4 bloom=texture2D(bloomTexture,vUv);
        if(bloom.a<=.001)discard;
        gl_FragColor=bloom;
      }
    `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    });
    const bloomOverlay = new FullScreenQuad(bloomOverlayMaterial);

    let active = window.assemblyThreeScreenState?.active === true;
    let glowIntensity = Math.min(DEFAULT_GLOW_INTENSITY, Math.max(0, window.assemblyThreeScreenState?.glowIntensity || 0));
    let lastFrame = performance.now();
    let ready = false;

    const updateMediaResolution = () => {
      if (assemblyVideo.videoWidth && assemblyVideo.videoHeight) {
        uniforms.uMediaResolution.value.set(assemblyVideo.videoWidth, assemblyVideo.videoHeight);
      }
      if (assemblyVideoB.videoWidth && assemblyVideoB.videoHeight) {
        materialB.uniforms.uMediaResolution.value.set(assemblyVideoB.videoWidth, assemblyVideoB.videoHeight);
      }
    };

    const resize = () => {
      const screenWidth = Math.max(1, assemblyScreen.clientWidth);
      const screenHeight = Math.max(1, assemblyScreen.clientHeight);
      const overscanX = (SCREEN_WIDTH * SCREEN_EDGE_OVERSCAN_PX) / screenWidth;
      const overscanY = (SCREEN_HEIGHT * SCREEN_EDGE_OVERSCAN_PX) / screenHeight;
      const geometryWidth = SCREEN_WIDTH + overscanX * 2;
      const geometryHeight = SCREEN_HEIGHT + overscanY * 2;
      currentGeometryWidth = geometryWidth;
      currentGeometryHeight = geometryHeight;
      mesh.scale.set(1, 1, 1);
      const cornerRadius = Math.min(SCREEN_CORNER_RADIUS_PX, screenWidth * 0.5, screenHeight * 0.5);
      uniforms.uRadius.value = (SCREEN_HEIGHT * cornerRadius) / screenHeight;
      assemblyScreen.dataset.screenCornerRadius = `${cornerRadius.toFixed(2)}px`;
      assemblyScreen.dataset.edgeOverscan = `${SCREEN_EDGE_OVERSCAN_PX}px`;
      const renderWidth = Math.max(1, Math.round(screenWidth * (1 + CANVAS_PAD_X * 2)));
      const renderHeight = Math.max(1, Math.round(screenHeight * (1 + CANVAS_PAD_Y * 2)));
      camera.aspect = renderWidth / renderHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(renderWidth, renderHeight, false);
      bloomComposer.setSize(renderWidth, renderHeight);
      bloomPass.setSize(renderWidth, renderHeight);
      updateScreenGeometry();
    };

    const renderFrame = (force = false) => {
      if (!force && !active) return;
      const now = performance.now();
      const delta = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
      lastFrame = now;
      uniforms.uGlowIntensity.value = glowIntensity;
      materialB.uniforms.uGlowIntensity.value = glowIntensity;
      bloomPass.strength = getBloomStrength(glowIntensity);
      assemblyScreen.dataset.bloomStrength = bloomPass.strength.toFixed(4);
      bloomOverlayMaterial.uniforms.bloomTexture.value = bloomPass.renderTargetsHorizontal[0].texture;

      renderer.setClearColor(0x000000, 0);
      uniforms.uBloomRender.value = 1;
      materialB.uniforms.uBloomRender.value = 1;
      material.blending = THREE.NormalBlending;
      materialB.blending = THREE.NormalBlending;
      bloomComposer.render(delta);
      uniforms.uBloomRender.value = 0;
      materialB.uniforms.uBloomRender.value = 0;
      material.blending = THREE.NoBlending;
      materialB.blending = THREE.NoBlending;
      renderer.setRenderTarget(null);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);
      const previousAutoClear = renderer.autoClear;
      renderer.autoClear = false;
      bloomOverlay.render(renderer);
      renderer.autoClear = previousAutoClear;
    };

    const markReady = () => {
      updateMediaResolution();
      renderFrame(true);
      ready = true;
      assemblyScreen.classList.add('is-three-screen-ready');
      assemblyScreen.dataset.screenRenderer = 'three';
      assemblyScreen.dataset.cameraProjection = 'perspective';
      assemblyScreen.dataset.cameraFov = String(CAMERA_FOV);
      assemblyScreen.dataset.bloomPipeline = 'unreal';
      assemblyScreen.dataset.screenOpacity = uniforms.uOpacity.value.toFixed(3);
      assemblyScreen.dataset.screenBrightness = uniforms.uBrightness.value.toFixed(2);
      assemblyScreen.dataset.screenToneMapping = 'soft-shoulder';
      assemblyScreen.dataset.edgeComposite = 'single-alpha';
      assemblyScreen.dataset.blackThreshold = uniforms.uBlackThreshold.value.toFixed(3);
      assemblyScreen.dataset.bloomRadius = bloomPass.radius.toFixed(2);
      assemblyScreen.dataset.bloomThreshold = bloomPass.threshold.toFixed(2);
      assemblyScreen.dataset.bloomSmoothWidth = highPassUniforms.smoothWidth.value.toFixed(2);
    };

    const slotVideos: [HTMLVideoElement, HTMLVideoElement] = [assemblyVideo, assemblyVideoB];
    const slotImages: [HTMLImageElement | null, HTMLImageElement | null] = [assemblyImage, assemblyImageB];
    const slotVideoTextures: [VideoTexture, VideoTexture] = [texture, textureB];
    const slotMaterials: [ShaderMaterial, ShaderMaterial] = [material, materialB];
    /* Still textures are cached by src, so returning to an earlier slide never decodes twice. */
    const imageTextures = new Map<string, Texture>();
    const imageLoader = new THREE.TextureLoader();
    /* What each slot currently shows; media already on screen is never reloaded. */
    const slotMedia: { kind: 'video' | 'image'; src: string }[] = [
      { kind: 'video', src: assemblyVideo.currentSrc || '' },
      { kind: 'video', src: assemblyVideoB.currentSrc || '' }
    ];
    /* Bumped per slot so a slow load that lost its race cannot overwrite newer media. */
    const slotTokens: [number, number] = [0, 0];

    /* Slide srcs may be relative while DOM srcs are always absolute. */
    const normalizeUrl = (src: string) => {
      try {
        return new URL(src, document.baseURI).href;
      } catch {
        return src;
      }
    };

    const onFirstFrameTimeout = (resolve: (ready: boolean) => void) => () => resolve(false);
    const onFirstFrameLoaded = (resolve: (ready: boolean) => void, timer: number) => () => {
      window.clearTimeout(timer);
      resolve(true);
    };
    const waitForFirstFrame = (video: HTMLVideoElement) =>
      new Promise<boolean>(resolve => {
        const timer = window.setTimeout(onFirstFrameTimeout(resolve), MEDIA_READY_TIMEOUT);
        video.addEventListener('loadeddata', onFirstFrameLoaded(resolve, timer), { once: true });
      });

    const applyLoadedImage = (src: string, resolve: (texture: Texture | null) => void) => (loaded: Texture) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.generateMipmaps = false;
      loaded.minFilter = THREE.LinearFilter;
      loaded.magFilter = THREE.LinearFilter;
      imageTextures.set(src, loaded);
      resolve(loaded);
    };
    const resolveMissingImage = (resolve: (texture: Texture | null) => void) => () => resolve(null);
    const loadImageTexture = (src: string) => {
      const cached = imageTextures.get(src);
      if (cached) return Promise.resolve<Texture | null>(cached);
      return new Promise<Texture | null>(resolve => {
        imageLoader.load(src, applyLoadedImage(src, resolve), undefined, resolveMissingImage(resolve));
      });
    };

    /*
     * Swap one slot to a piece of media: a video goes back to its own VideoTexture, a still
     * gets an image texture, and the DOM layer behind the canvas (what a no-WebGL browser
     * shows) is re-sourced to match. Resolving false only means the media was not drawable
     * in time - the caller's transition is free to go ahead regardless.
     */
    const applySlotMedia = async (slot: 0 | 1, kind: 'video' | 'image', src: string): Promise<boolean> => {
      const token = ++slotTokens[slot];
      const material = slotMaterials[slot];
      const video = slotVideos[slot];
      const image = slotImages[slot];
      const applied = slotMedia[slot];
      const isApplied = applied.kind === kind && normalizeUrl(applied.src) === normalizeUrl(src);
      if (kind === 'video') {
        material.uniforms.map.value = slotVideoTextures[slot];
        if (!isApplied || !video.currentSrc) {
          video.src = src;
          video.load();
        }
        void video.play().catch(() => {});
        const drawable = video.readyState >= 2 || (await waitForFirstFrame(video));
        if (slotTokens[slot] !== token) return false;
        updateMediaResolution();
        slotMedia[slot] = { kind, src };
        return drawable;
      }
      if (image && image.getAttribute('src') !== src) image.src = src;
      video.pause();
      const loaded = await loadImageTexture(src);
      if (slotTokens[slot] !== token || !loaded) return false;
      material.uniforms.map.value = loaded;
      const source = loaded.image as HTMLImageElement | undefined;
      if (source?.naturalWidth && source.naturalHeight) {
        material.uniforms.uMediaResolution.value.set(source.naturalWidth, source.naturalHeight);
      }
      /* A still on the leading slot replaces the loadeddata handshake the video path relies on. */
      if (slot === 0 && !ready) markReady();
      else renderFrame(true);
      slotMedia[slot] = { kind, src };
      return true;
    };

    const frameLoop = () => {
      scope.raf(frameLoop);
      renderFrame(false);
    };

    const api = {
      setActive(value: boolean) {
        active = Boolean(value);
        assemblyScreen.dataset.threeActive = String(active);
        if (active) renderFrame(true);
      },
      setGlowIntensity(value: number) {
        glowIntensity = Math.min(2, Math.max(0, Number(value) || 0));
        assemblyScreen.dataset.bloomIntensity = glowIntensity.toFixed(3);
        // The active frame loop consumes the new value; rendering here would
        // run the full Bloom pipeline twice on the same scroll frame.
      },
      setWideProgress(value: number) {
        wideProgress = clamp(Number(value) || 0);
        window.assemblyThreeScreenState.wideProgress = wideProgress;
        updateScreenGeometry();
      },
      setTiltDegrees(value: number) {
        tiltDegrees = Math.min(72, Math.max(0, Number(value) || 0));
        window.assemblyThreeScreenState.tiltDegrees = tiltDegrees;
        updateScreenTilt();
      },
      setTransitionProgress(value: number, incomingSlot: 0 | 1 = transitionIncomingSlot, direction: -1 | 1 = transitionDirection) {
        transitionIncomingSlot = incomingSlot;
        transitionDirection = direction;
        transitionProgress = Math.min(1, Math.max(0, Number(value) || 0));
        updateScreenTransition();
      },
      setActiveSlot(slot: 0 | 1) {
        setActiveSlot(slot);
      },
      setSlotMedia(slot: 0 | 1, kind: 'video' | 'image', src: string) {
        return applySlotMedia(slot, kind, src);
      },
      getState() {
        return {
          active,
          ready,
          wideProgress,
          displayAspect: SCREEN_ASPECT + (ULTRA_WIDE_ASPECT - SCREEN_ASPECT) * wideProgress,
          screenCurve: MAX_SCREEN_CURVE * wideProgress,
          tiltDegrees,
          opacity: uniforms.uOpacity.value,
          blackThreshold: uniforms.uBlackThreshold.value,
          brightness: uniforms.uBrightness.value,
          glowIntensity,
          bloomStrength: bloomPass.strength,
          bloomRadius: bloomPass.radius,
          bloomThreshold: bloomPass.threshold,
          bloomSmoothWidth: highPassUniforms.smoothWidth.value,
          cameraProjection: 'perspective',
          cameraFov: CAMERA_FOV,
          cameraDistance: camera.position.z,
          screenForwardOffset: SCREEN_FORWARD_OFFSET,
          edgeOverscan: SCREEN_EDGE_OVERSCAN_PX,
          geometryResolution: uniforms.uGeometryResolution.value.toArray(),
          mediaResolution: uniforms.uMediaResolution.value.toArray()
        };
      }
    };
    window.assemblyThreeScreen = api;
    assemblyScreen.dataset.threeActive = String(active);

    const resizeObserver = scope.observer(
      new ResizeObserver(() => {
        resize();
        if (ready) renderFrame(true);
      })
    );
    resizeObserver.observe(assemblyScreen);
    scope.listenDirect(window, 'resize', resize, { passive: true });
    scope.listenDirect(assemblyVideo, 'loadedmetadata', () => {
      updateMediaResolution();
      if (ready) renderFrame(true);
    });
    scope.listenDirect(assemblyVideoB, 'loadedmetadata', () => {
      updateMediaResolution();
      if (ready) renderFrame(true);
    });
    scope.listenDirect(assemblyVideo, 'loadeddata', markReady);
    scope.listenDirect(assemblyCanvas, 'webglcontextlost', event => {
      event.preventDefault();
      active = false;
      assemblyScreen.classList.remove('is-three-screen-ready');
      assemblyScreen.dataset.screenRenderer = 'video-fallback';
    });
    scope.listenDirect(assemblyCanvas, 'webglcontextrestored', () => {
      resize();
      active = window.assemblyThreeScreenState?.active === true;
      markReady();
    });

    resize();
    updateMediaResolution();
    api.setGlowIntensity(window.assemblyThreeScreenState?.glowIntensity || 0);
    api.setWideProgress(window.assemblyThreeScreenState?.wideProgress || 0);
    api.setTiltDegrees(window.assemblyThreeScreenState?.tiltDegrees || 0);
    api.setActiveSlot(0);
    if (assemblyVideo.readyState >= 2) markReady();
    scope.cleanup(() => {
      resizeObserver.disconnect();
      texture.dispose();
      textureB.dispose();
      imageTextures.forEach(imageTexture => imageTexture.dispose());
      imageTextures.clear();
      material.dispose();
      materialB.dispose();
      screenGeometry.dispose();
      bloomOverlay.dispose();
      bloomOverlayMaterial.dispose();
      bloomPass.dispose();
      bloomComposer.dispose();
      renderer.dispose();
      assemblyScreen.classList.remove('is-three-screen-ready');
      if (window.assemblyThreeScreen === api) delete window.assemblyThreeScreen;
    });
    frameLoop();
  }

  initAssemblyThreeScreen().catch(error => {
    assemblyScreen?.classList.remove('is-three-screen-ready');
    if (assemblyScreen) assemblyScreen.dataset.screenRenderer = 'video-fallback';
    console.error('Three.js assembly screen initialization failed.', error);
  });
}
