import * as THREE from 'three-homepage';

/**
 * Surface of the X1 chip: two height maps drawn on canvases and lit as real
 * relief on a metal slab.
 *
 * Etch: a die floorplan (two macro halves, header and footer bands, a cell
 * grid, striped strips, nested blocks) engraved into champagne metal as thin
 * grooves and slight terraces. Face: the X1 package lid, frosted metal with
 * the X1 artwork (ball grid and mark) debossed into it.
 *
 * Canvas channels: R height (0 deepest, 200 the surface), G finish (etch:
 * satin vs. matte; face: 255 on the lid, 0 on the floor of the recess), B
 * face only: the artwork's sharp mask, for the ink fill.
 */

const BASE = 200;

/** Satin champagne metal shared by the etched face, the lid and the body. */
const CHAMPAGNE = (() => {
  // The base metal, with its saturation lifted a little (about 15%) at the same
  // lightness, so the champagne reads warmer without getting darker or more orange.
  const color = new THREE.Color(0xc4b8a4);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl, THREE.SRGBColorSpace);
  return color.setHSL(hsl.h, Math.min(1, hsl.s * 1.15), hsl.l, THREE.SRGBColorSpace);
})();
const GROOVE = 40;

/** Author grid; drawings scale to the canvas. */
const AUTHOR = 1024;

/**
 * Draws the etch height map, and every block that can light up into `cells`
 * as flat IDs (R + G * 256, 0 elsewhere; B 255 marks a small block) so the
 * shader can light them one by one. Small blocks are drawn after the cell
 * they sit in, so they light on their own.
 */
export function drawEtch(canvas: HTMLCanvasElement, cells: HTMLCanvasElement, random: () => number) {
  const g = canvas.getContext('2d')!;
  const ids = cells.getContext('2d')!;
  const cu = cells.width / AUTHOR;
  ids.fillStyle = '#000';
  ids.fillRect(0, 0, cells.width, cells.height);
  let nextCell = 1;
  const cell = (x: number, y: number, w: number, h: number, small = false) => {
    ids.fillStyle = `rgb(${nextCell % 256} ${Math.floor(nextCell / 256)} ${small ? 255 : 0})`;
    ids.fillRect(Math.round(x * cu), Math.round(y * cu), Math.round(w * cu), Math.round(h * cu));
    nextCell = (nextCell % 65535) + 1;
  };
  const u = canvas.width / AUTHOR;
  const range = (min: number, max: number) => min + random() * (max - min);
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
  const px = (value: number) => Math.round(value * u);
  const lw = Math.max(2, px(1.5));
  const fine = Math.max(1, px(1));

  const fill = (x: number, y: number, w: number, h: number, height: number, finish = 128) => {
    g.fillStyle = `rgb(${height} ${finish} 0)`;
    g.fillRect(px(x), px(y), Math.max(1, px(x + w) - px(x)), Math.max(1, px(y + h) - px(y)));
  };
  // Line widths are in canvas pixels so they stay crisp at any size.
  const hLine = (x: number, y: number, w: number, width = lw, depth = GROOVE) => {
    g.fillStyle = `rgb(${depth} 128 0)`;
    g.fillRect(px(x), px(y), px(x + w) - px(x), width);
  };
  const vLine = (x: number, y: number, h: number, width = lw, depth = GROOVE) => {
    g.fillStyle = `rgb(${depth} 128 0)`;
    g.fillRect(px(x), px(y), width, px(y + h) - px(y));
  };
  const frame = (x: number, y: number, w: number, h: number, width = lw, depth = GROOVE) => {
    hLine(x, y, w, width, depth);
    hLine(x, y + h - width / u, w, width, depth);
    vLine(x, y, h, width, depth);
    vLine(x + w - width / u, y, h, width, depth);
  };

  fill(0, 0, AUTHOR, AUTHOR, BASE);
  // Seal ring: a double line round the edge.
  frame(10, 10, AUTHOR - 20, AUTHOR - 20);
  frame(16, 16, AUTHOR - 32, AUTHOR - 32, fine, 90);

  // A few cell treatments; most cells stay quiet so the grid reads.
  const detail = (x: number, y: number, w: number, h: number) => {
    cell(x, y, w, h);
    const roll = random();
    if (roll < 0.16) {
      fill(x + 2, y + 2, w - 4, h - 4, pick([186, 192, 210]), pick([60, 200]));
    } else if (roll < 0.36) {
      frame(x + 5, y + 5, w - 10, h - 10, fine, 110);
    } else if (roll < 0.5) {
      // Split into thirds with a small block in one of them.
      vLine(x + w / 3, y + 4, h - 8, fine, 100);
      vLine(x + (2 * w) / 3, y + 4, h - 8, fine, 100);
      const slot = Math.floor(random() * 3);
      frame(x + (slot * w) / 3 + 3, y + h * 0.3, w / 3 - 6, h * 0.4, fine, 100);
      cell(x + (slot * w) / 3 + 3, y + h * 0.3, w / 3 - 6, h * 0.4, true);
    } else if (roll < 0.55) {
      // Widely spaced: dense regular lines alias into moiré at a distance.
      for (let ly = y + 8; ly < y + h - 6; ly += range(14, 18)) hLine(x + 4, ly, w - 8, fine, 120);
    } else if (roll < 0.62) {
      fill(x + 6, y + 6, w - 12, h - 12, 214, 200);
      frame(x + 6, y + 6, w - 12, h - 12, fine, 120);
      cell(x + 6, y + 6, w - 12, h - 12, true);
    } else if (roll < 0.8) {
      // A small array of pads, each its own light.
      const across = 2 + Math.floor(random() * 2);
      const down = 2 + Math.floor(random() * 2);
      const pw = (w - 10) / across;
      const ph = (h - 10) / down;
      for (let i = 0; i < across; i++) {
        for (let j = 0; j < down; j++) {
          const px0 = x + 5 + i * pw + 2;
          const py0 = y + 5 + j * ph + 2;
          frame(px0, py0, pw - 4, ph - 4, fine, 105);
          cell(px0, py0, pw - 4, ph - 4, true);
        }
      }
    }
  };

  const stripes = (x: number, y: number, w: number, h: number, pitch: number) => {
    frame(x, y, w, h);
    for (let ly = y + pitch; ly < y + h - 2; ly += pitch) hLine(x + 3, ly, w - 6, fine, 100);
  };

  const band = (x: number, y: number, w: number, h: number) => {
    frame(x, y, w, h);
    for (let bx = x; bx < x + w - 30; ) {
      const bw = Math.min(range(50, 150), x + w - bx);
      vLine(bx + bw, y, h);
      const roll = random();
      if (roll < 0.3) fill(bx + 3, y + 3, bw - 6, h - 6, pick([188, 212]), pick([60, 200]));
      else if (roll < 0.6) {
        hLine(bx + 4, y + h * 0.35, bw - 8, fine, 110);
        hLine(bx + 4, y + h * 0.65, bw - 8, fine, 110);
      } else if (roll < 0.8) frame(bx + 6, y + 6, bw - 12, h - 12, fine, 110);
      cell(bx + 3, y + 3, bw - 6, h - 6, true);
      bx += bw;
    }
  };

  const half = (x: number, w: number) => {
    const top = 34;
    const bottom = AUTHOR - 34;
    const header = range(54, 74);
    const footer = range(50, 66);
    band(x, top, w, header);
    band(x, bottom - footer, w, footer);
    const bodyTop = top + header + 8;
    const bodyBottom = bottom - footer - 8;
    const bodyH = bodyBottom - bodyTop;
    // One striped column down one side, like the bit-line columns of a cache.
    // Its pitch stays coarse so it never beats against the pixel grid.
    const stripCount = 1;
    const stripW = range(30, 40);
    const stripsOnLeft = random() < 0.5;
    const gridW = w - stripCount * (stripW + 6);
    const gridX = stripsOnLeft ? x + stripCount * (stripW + 6) : x;
    for (let i = 0; i < stripCount; i++) {
      const sx = stripsOnLeft ? x + i * (stripW + 6) : x + gridW + 6 + i * (stripW + 6);
      stripes(sx, bodyTop, stripW, bodyH, range(18, 24));
    }
    // The cell grid, with a few merged 2x2 blocks.
    const cols = 4 + Math.floor(random() * 3);
    const rows = 8 + Math.floor(random() * 3);
    const cw = gridW / cols;
    const ch = bodyH / rows;
    frame(gridX, bodyTop, gridW, bodyH);
    const taken = new Set<string>();
    for (let k = 0; k < 2; k++) {
      const c = Math.floor(random() * (cols - 1));
      const r = Math.floor(random() * (rows - 1));
      for (const key of [`${c},${r}`, `${c + 1},${r}`, `${c},${r + 1}`, `${c + 1},${r + 1}`]) taken.add(key);
      fill(gridX + c * cw + 2, bodyTop + r * ch + 2, cw * 2 - 4, ch * 2 - 4, pick([188, 214]), pick([50, 210]));
      frame(gridX + c * cw, bodyTop + r * ch, cw * 2, ch * 2);
      cell(gridX + c * cw, bodyTop + r * ch, cw * 2, ch * 2);
    }
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (taken.has(`${c},${r}`)) continue;
        frame(gridX + c * cw, bodyTop + r * ch, cw, ch, fine, 70);
        detail(gridX + c * cw, bodyTop + r * ch, cw, ch);
      }
    }
  };

  // Two macro halves either side of a raised spine.
  const split = range(0.47, 0.53) * AUTHOR;
  half(28, split - 28 - 8);
  half(split + 8, AUTHOR - 28 - split - 8);
  fill(split - 5, 30, 10, AUTHOR - 60, 222, 200);
  vLine(split - 6, 30, AUTHOR - 60);
  vLine(split + 6 - lw / u, 30, AUTHOR - 60);
}

/**
 * The X1 lid from the artwork's alpha mask (the ball grid and the X1 mark).
 * Everything the mask covers is debossed into the frosted lid: the mark inside the central window
 * sinks deeper than the ball grid around it. The ink fill keeps the
 * artwork's own sharp edge.
 */
export function drawFace(canvas: HTMLCanvasElement, artwork: CanvasImageSource) {
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const size = canvas.width;
  g.clearRect(0, 0, size, size);
  g.drawImage(artwork, 0, 0, size, size);
  const pixels = g.getImageData(0, 0, size, size);
  const mask = new Float32Array(size * size);
  const sharp = new Uint8Array(size * size);
  for (let i = 0; i < mask.length; i++) {
    sharp[i] = pixels.data[i * 4 + 3];
    mask[i] = sharp[i] / 255;
  }

  // No blur anywhere: the artwork's own antialiased alpha is the wall and
  // the ink edge, so the glyphs stay crisp.

  // The central window around the mark, as a share of the lid.
  const inWindow = (x: number, y: number) => x > 0.29 && x < 0.71 && y > 0.35 && y < 0.65;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      // The mask is used as is, so the wall stays crisp.
      const recess = mask[i] * mask[i] * (3 - 2 * mask[i]);
      const depth = inWindow(x / size, y / size) ? 0.5 : 0.35;
      pixels.data[i * 4] = Math.round(BASE - (BASE - 50) * depth * recess);
      pixels.data[i * 4 + 1] = Math.round(255 - 255 * recess);
      pixels.data[i * 4 + 2] = sharp[i];
      pixels.data[i * 4 + 3] = 255;
    }
  }
  g.putImageData(pixels, 0, 0);
}

export function chipFaceMaterial(etch: THREE.Texture, cells: THREE.Texture, face: THREE.Texture, texel: number, size: number, corner: number) {
  const uniforms = {
    uEtch: { value: etch },
    uCells: { value: cells },
    /** Animation time, so the cell glow scrubs with the timeline. */
    uTime: { value: 0 },
    /** 0 to 1: every grid cell starts lit (0) and goes out one by one, handing over to the random flashing (1). */
    uGridOut: { value: 1 },
    /** Light in the white mark and dots when the landed chip is pressed (0 at rest). */
    uPulse: { value: 0 },
    uFace: { value: face },
    uTexel: { value: texel },
    uSize: { value: size },
    uCorner: { value: corner },
    uMorph: { value: 0 },
    /** 0 to 1: the lid pattern grows out of the flat lid (relief, recess shade, ink). */
    uPattern: { value: 0 },
    /** 0 to 1: etched blocks flatten to the plain lid height, a batch at a time. */
    uFlatten: { value: 0 },
    uEtchDepth: { value: 0.03 },
    uFaceDepth: { value: 0.006 },
    uEtchColor: { value: CHAMPAGNE.clone() },
    // The lid is the same metal as the etched face: its plain surface sits
    // at 0.97 of the etch colour (the finish channel's resting value).
    uFaceColor: { value: CHAMPAGNE.clone().multiplyScalar(0.97) },
    // 0: a bare metal recess. 1: the recess filled with white ink.
    uInk: { value: 0 }
  };
  const material = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.3 });
  material.defines = { USE_UV: '' };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        /* glsl */ `
        uniform sampler2D uEtch;
        uniform sampler2D uCells;
        uniform float uTime;
        uniform float uGridOut;
        uniform float uPulse;
        uniform sampler2D uFace;
        uniform float uTexel;
        uniform float uSize;
        uniform float uCorner;
        uniform float uMorph;
        uniform float uPattern;
        uniform float uFlatten;
        uniform float uEtchDepth;
        uniform float uFaceDepth;
        uniform vec3 uEtchColor;
        uniform vec3 uFaceColor;
        uniform float uInk;
        float grainHash(vec2 p) {
          p = fract(p * vec2(443.897, 441.423));
          p += dot(p, p.yx + 19.19);
          return fract((p.x + p.y) * p.x);
        }
        void main() {`
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        // The face is a square plane; trim it to the chip's rounded corners.
        vec2 fromCorner = abs(vUv - 0.5) * uSize - (uSize * 0.5 - uCorner);
        if (length(max(fromCorner, 0.0)) > uCorner) discard;
        // Sample the height at the pixel footprint (never finer than a texel),
        // so lines that shrink below a pixel soften instead of sparkling.
        float fw = max(max(fwidth(vUv.x), fwidth(vUv.y)), uTexel);
        vec2 dx = vec2(fw, 0.0);
        vec2 dy = vec2(0.0, fw);
        // Blocks are the batches: each one flattens its etch relief to the plain
        // lid height at its own moment. Ground between blocks goes in coarse tiles.
        vec4 cellHere = texture2D(uCells, vUv);
        float cellId = floor(cellHere.r * 255.0 + 0.5) + floor(cellHere.g * 255.0 + 0.5) * 256.0;
        float etchFlatAt = cellId > 0.0 ? grainHash(vec2(cellId, 5.5)) : grainHash(floor(vUv * 9.0) + 3.1);
        float etchFlat = smoothstep(etchFlatAt * 0.65, etchFlatAt * 0.65 + 0.35, uFlatten);
        // uMorph only snaps the finish over once everything is flat.
        float surfaceMix = uMorph;
        vec4 etchHere = texture2D(uEtch, vUv);
        etchHere.r = mix(etchHere.r, ${(200 / 255).toFixed(4)}, etchFlat);
        etchHere.g = mix(etchHere.g, 0.5, etchFlat);
        vec4 faceHere = texture2D(uFace, vUv);
        float etchX = (texture2D(uEtch, vUv + dx).r - texture2D(uEtch, vUv - dx).r) * (1.0 - etchFlat);
        float etchY = (texture2D(uEtch, vUv + dy).r - texture2D(uEtch, vUv - dy).r) * (1.0 - etchFlat);
        float faceX = texture2D(uFace, vUv + dx).r - texture2D(uFace, vUv - dx).r;
        float faceY = texture2D(uFace, vUv + dy).r - texture2D(uFace, vUv - dy).r;
        float run = 2.0 * fw * uSize;
        float faceDepth = uFaceDepth * uPattern;
        vec2 slope = vec2(mix(etchX * uEtchDepth, faceX * faceDepth, surfaceMix), mix(etchY * uEtchDepth, faceY * faceDepth, surfaceMix)) / run;
        // Frosted grain, stronger on the lid, faded out once a grain is under a pixel.
        vec2 cell = floor(vUv * 1600.0);
        float grainFade = clamp(1.0 / (1600.0 * fw) - 0.5, 0.0, 1.0);
        vec2 grain = (vec2(grainHash(cell), grainHash(cell + 17.0)) - 0.5) * 0.02 * grainFade;
        vec3 surfaceNormal = normalize(vec3(-slope + grain, 1.0));
        float heightHere = mix(etchHere.r, faceHere.r, surfaceMix);
        float surfaceAo = mix(mix(0.72, 0.94, surfaceMix), 1.0, smoothstep(0.1, 0.72, heightHere));
        // Engraving is laser-frosted: matte where the satin face is glossy, so
        // it reads lighter where the face mirrors the dark studio, darker in
        // the softbox, and the contrast flips as the light moves.
        float frost = 1.0 - smoothstep(0.55, 0.72, etchHere.r);
        vec3 etchColor = uEtchColor * mix(0.9, 1.04, etchHere.g) * mix(1.0, 1.12, frost);
        float recess = (1.0 - faceHere.g) * uPattern;
        // The soft recess only shades the metal; the ink follows the sharp mask.
        float inkEdge = max(fwidth(faceHere.b), 0.02);
        float ink = smoothstep(0.5 - inkEdge, 0.5 + inkEdge, faceHere.b) * uInk * uPattern;
        vec3 faceColor = mix(mix(uFaceColor, uFaceColor * 1.22 + vec3(0.05), recess), vec3(0.97, 0.96, 0.93), ink);
        // White ink is a glossy dielectric-ish fill (low roughness, partly metal).
        float inkCover = ink * surfaceMix;
        diffuseColor.rgb = mix(etchColor, faceColor, surfaceMix);
        // Blocks flash white at random: time is cut into slots per block, some
        // slots fire, and each firing comes on quickly and decays. Small
        // blocks fire more often than whole cells, so the sizes mix.
        float small = step(0.5, cellHere.b);
        float cellGlow = 0.0;
        // At the start the whole face is white, structure lines included. It is kept
        // apart from the random flashes below: this is a steady wash that drains away.
        float gridLit = 0.0;
        // Each cell, and each coarse tile of the ground between cells (the strips and
        // margins), has its own moment to go out: a share of the first 50% of the
        // hand-over, then 30% to fade. The light drains unevenly and lands in the
        // random flashing without a jump. At 0 (the first frame) every one is still lit.
        // pow() leans the moments towards the start, so the light is already draining in the
        // first few frames instead of holding at full and dropping later.
        float outAt = pow(cellId > 0.0 ? grainHash(vec2(cellId, 9.9)) : grainHash(floor(vUv * 9.0) + 5.3), 1.6) * 0.45;
        // Ease-out, not smoothstep: a cell starts dimming the moment its turn comes and
        // falls fast at first, so the drain is visible from the first few frames.
        float tileLit = pow(1.0 - clamp((uGridOut - outAt) / 0.32, 0.0, 1.0), 2.0);
        // The engraved lines go out a little after the tile faces around them, so the
        // drawn structure is the last thing to leave and the face appears out of it.
        float lineLit = pow(1.0 - clamp((uGridOut - outAt - 0.1) / 0.32, 0.0, 1.0), 2.0);
        gridLit = mix(lineLit, tileLit, smoothstep(0.55, 0.72, etchHere.r)) * (1.0 - surfaceMix) * (1.0 - etchFlat);
        if (cellId > 0.0) {
          float rate = mix(3.2, 4.6, grainHash(vec2(cellId, 3.1)));
          float clock = uTime * rate + grainHash(vec2(cellId, 7.7)) * 8.0;
          float slot = floor(clock);
          float fires = step(mix(0.8, 0.62, small), grainHash(vec2(cellId, slot + 11.0)));
          float f = fract(clock);
          float flash = min(f / 0.14, 1.0) * exp(-max(f - 0.14, 0.0) * 3.2);
          cellGlow = fires * flash * mix(0.75, 1.0, grainHash(vec2(cellId, slot + 23.0)));
          // The engraved lines inside a lit cell glow too, but less, so the cell still reads.
          cellGlow *= mix(0.45, 1.0, smoothstep(0.55, 0.72, etchHere.r)) * (1.0 - surfaceMix) * (1.0 - etchFlat);
        }
        float surfaceRoughness = mix(mix(mix(0.2, 0.15, etchHere.g), 0.6, frost), mix(mix(0.175, 0.52, smoothstep(0.0, 0.5, recess)), 0.025, ink), surfaceMix);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n        totalEmissiveRadiance += vec3(1.0, 0.99, 0.97) * cellGlow * 6.0 + vec3(1.0, 0.99, 0.96) * pow(gridLit, 2.2) * 2.6 + vec3(1.0, 0.97, 0.9) * ink * surfaceMix * uPulse;'
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n        roughnessFactor = surfaceRoughness;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n        metalnessFactor = 1.0 - inkCover * 0.3;')
      // The face plane is never rotated, so world axes are its tangent frame.
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(surfaceNormal, 0.0)).xyz);')
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= surfaceAo;
        reflectedLight.indirectSpecular *= surfaceAo;
        reflectedLight.directSpecular *= mix(1.0, surfaceAo, 0.6);`
      );
  };
  return { material, uniforms };
}
