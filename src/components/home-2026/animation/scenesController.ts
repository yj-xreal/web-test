import type { AnimationScope } from './AnimationScope';
type SceneRect = { left: number; top: number; width: number; height: number };

/* The opening field: the scene cards and the decorative tiles fly towards the
   camera round the headline. Each tile travels out from the centre along a ray
   (`nx`, `ny`: its offset at depth 1, in half-widths and half-heights of the
   field) as its depth `z` shrinks over time; it is drawn at 1 / z. The ray is
   chosen from the point where the tile first shows (at Z_APPEAR), which is
   spread evenly over the open space round the copy. When the scroll starts the zoom,
   the best-placed scene card is caught where it is and grows from there to
   the full scene while the rest of the field rushes past. */
type Tile = {
  el: HTMLElement;
  /** Index into the scene cards, or -1 for a decorative tile. */
  scene: number;
  ratio: number;
  /** Width at depth 1, as a fraction of the field's long side. */
  size: number;
  nx: number;
  ny: number;
  z: number;
  baseWidth: number;
  baseHeight: number;
  /** As last drawn. */
  rect: SceneRect;
  alpha: number;
  scale: number;
  /** Corner radius last written, in the box's own (unscaled) pixels. */
  corner: number;
  active: boolean;
};
type Catch = { scene: number; rect: SceneRect; alpha: number; radius: number };

const Z_FAR = 3;
/** Depth at which a tile has faded fully in: where it first shows. */
const Z_APPEAR = 2.4;
const Z_NEAR = 0.45;
const Z_RANGE = Z_FAR - Z_NEAR;
/** Seconds for a tile to travel from the far plane to the camera. */
const CYCLE_SECONDS = 11;
/** How far the zoom pushes the camera on through the field (in depth). */
const ZOOM_PUSH = 1.8;
/* The stage's scroll runway, in svh (it matches .scenes-scroll: 100svh of
   stage plus these): the field first speeds up, then the caught card grows to
   the full scene, then the full scene holds. */
const RUNWAY_BOOST = 50;
const RUNWAY_ZOOM = 50;
const RUNWAY_HOLD = 20;
const RUNWAY = RUNWAY_BOOST + RUNWAY_ZOOM + RUNWAY_HOLD;
const BOOST_END = RUNWAY_BOOST / RUNWAY;
const ZOOM_END = (RUNWAY_BOOST + RUNWAY_ZOOM) / RUNWAY;
/** Field speed at the end of the boost, as a multiple of its resting speed. */
const MAX_BOOST = 4;
/** Boost at which the card to be caught is chosen and starts to slow, coming
    to rest as the boost tops out, so it stands still when it starts to grow. */
const SETTLE_FROM = 0.5;
const CARD_RADIUS = 16;
const TILE_RADIUS = 10;
/** Largest a decorative tile gets (at the near plane), as a fraction of the field's long side. */
const TILE_MAX = 0.07 / Z_NEAR;
/** How hard tiles converge on the centre as they recede (1 = true perspective).
    Below 1, far tiles stay spread over the field instead of piling up in the
    middle, while still growing and moving outwards as they approach. */
const SPREAD_POWER = 0.6;
/** Candidate spots tried for each new decorative tile; the roomiest one wins. */
const SPAWN_TRIES = 14;
/** Depths across which a new tile's room is checked: where it is clearly on show. */
const SPACING_DEPTHS = [Z_APPEAR, 1.6, 1.1];
/** Keep this far (px) from the copy and the header when choosing where a tile shows. */
const CLEARANCE = 20;
/** Coarse map of how busy each part of the field has recently been. */
const GRID_COLUMNS = 6;
const GRID_ROWS = 4;
/** Seconds over which the map forgets. */
const GRID_MEMORY = 4;
/** How much a busy area counts against a spot, in px of room. */
const BUSY_PENALTY = 90;
/** Switching between full scenes: the next one wipes in over the last. */
const SWITCH_MS = 860;
const SWITCH_EASE = 'cubic-bezier(0.6, 0, 0.18, 1)';
export default function initializeScenes(scope: AnimationScope) {
  document.querySelectorAll<HTMLElement>('[data-scenes]').forEach(gallery => {
    const scenes = [...gallery.querySelectorAll<HTMLElement>('.scene')];
    const extras = [...gallery.querySelectorAll<HTMLElement>('[data-scene-extra]')];
    const orbit = gallery.querySelector<HTMLElement>('.scene-orbit');
    const centerCopy = gallery.querySelector<HTMLElement>('.scenes-center-copy');
    const sceneNav = gallery.querySelector<HTMLElement>('.scene-nav [data-step-track]');
    const stage = gallery.querySelector<HTMLElement>('.scenes-sticky');
    const centerTitle = gallery.querySelector<HTMLElement>('[data-scene-title]');
    const fullCopy = gallery.querySelector<HTMLElement>('.scene-fullcopy');
    const fullTitle = gallery.querySelector<HTMLElement>('[data-scene-full-title]');
    const fullDetail = gallery.querySelector<HTMLElement>('[data-scene-full-detail]');
    const sceneMedia = [...gallery.querySelectorAll<HTMLVideoElement>('video[data-scene-media]')];
    // 上游把中心标题写死在 JS 里（'Real life.'），会盖掉 JSX 的翻译；
    // 改为读组件放在根节点上的当前语言文案，读不到时才回落到上游英文。
    const defaultTitle = gallery.dataset.sceneDefaultTitle || 'Real life.';
    const sceneData = scenes.map(scene => ({
      title: scene.dataset.sceneTitle || 'real life.',
      detail: scene.querySelector<HTMLElement>('.scene-detail')?.textContent || ''
    }));
    if (!sceneNav || !stage || !orbit) return;
    scope.cleanup(() => sceneNav.replaceChildren());
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ensureSceneMediaPlayback = (scene: Element | null) => {
      const mediaList = scene?.querySelectorAll<HTMLVideoElement>('video[data-scene-media]');
      if (!mediaList) return;
      for (const media of mediaList) {
        media.loop = true;
        media.muted = true;
        media.defaultMuted = true;
        media.playsInline = true;
        media.play().catch(() => undefined);
      }
    };
    sceneMedia.forEach(media => ensureSceneMediaPlayback(media.closest('.scene')));
    let activeScene = -1;
    let reverseScene = -1;
    let isReversing = false;
    let centerCycleTimer = 0;
    let centerCycleIndex = 0;
    let centerCycleActive = false;
    let frame = 0;
    const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
    const setTitle = (index: number) => {
      const data = sceneData[index] || sceneData[0];
      if (fullTitle) fullTitle.textContent = data.title;
      if (fullDetail) fullDetail.textContent = data.detail;
    };
    const clearCenterCycleTimer = () => {
      if (centerCycleTimer) {
        clearTimeout(centerCycleTimer);
        centerCycleTimer = 0;
      }
    };
    const stopCenterCycle = () => {
      centerCycleActive = false;
      clearCenterCycleTimer();
      if (centerTitle) {
        centerTitle.classList.remove('is-cycling');
      }
    };
    const cycleCenterTitle = () => {
      if (!centerCycleActive || !centerTitle || sceneData.length < 2) return;
      const nextIndex = (centerCycleIndex + 1) % sceneData.length;
      centerTitle.classList.add('is-cycling');
      if (reduceMotion) {
        centerCycleIndex = nextIndex;
        centerTitle.textContent = sceneData[centerCycleIndex].title;
        centerCycleTimer = scope.timeout(cycleCenterTitle, 1200);
        return;
      }
      let current = centerTitle.textContent || '';
      const nextTitle = sceneData[nextIndex].title;
      const typeNextCharacter = () => {
        if (!centerCycleActive) return;
        const typedLength = current.length;
        if (typedLength < nextTitle.length) {
          current = nextTitle.slice(0, typedLength + 1);
          centerTitle.textContent = current;
          centerCycleTimer = scope.timeout(typeNextCharacter, 58);
        } else {
          centerCycleIndex = nextIndex;
          centerCycleTimer = scope.timeout(cycleCenterTitle, 1200);
        }
      };
      const deleteNextCharacter = () => {
        if (!centerCycleActive) return;
        current = current.slice(0, -1);
        centerTitle.textContent = current;
        if (current) {
          centerCycleTimer = scope.timeout(deleteNextCharacter, 46);
        } else {
          centerCycleTimer = scope.timeout(typeNextCharacter, 180);
        }
      };
      deleteNextCharacter();
    };
    const startCenterCycle = () => {
      if (reduceMotion || centerCycleActive || !centerTitle || sceneData.length < 2) return;
      centerCycleActive = true;
      centerCycleTimer = scope.timeout(cycleCenterTitle, 900);
    };
    const updateSceneNav = () => {
      [...sceneNav.querySelectorAll<HTMLButtonElement>(':scope > button')].forEach((dot, index) => {
        const active = index === activeScene;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-selected', String(active));
        dot.tabIndex = active ? 0 : -1;
      });
    };
    // ---- Field ----------------------------------------------------------
    let fieldWidth = 0;
    let fieldHeight = 0;
    let fieldLong = 0;
    let titleBox: SceneRect = { left: 0, top: 0, width: 0, height: 0 };
    let headerBottom = 0;
    let fieldZoom = 0;
    /* The element box of every scene card is the whole stage, so growing one
       into the full scene is a plain uniform scale: the box only ever moves and
       scales by `transform`, which never counts towards CLS, while the
       left/top/width/height it replaced did so on every frame. */
    let stageBoxWidth = 0;
    let stageBoxHeight = 0;
    // Scroll-driven boost (0..1) and the card that settles out of the field for it.
    let fieldBoost = 0;
    let settling = -1;
    const busy = new Float32Array(GRID_COLUMNS * GRID_ROWS);
    const cellAt = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= fieldWidth || y >= fieldHeight) return -1;
      return Math.floor((y / fieldHeight) * GRID_ROWS) * GRID_COLUMNS + Math.floor((x / fieldWidth) * GRID_COLUMNS);
    };
    // Fade the map, then count each visible tile where it is now.
    const recordBusy = (seconds: number) => {
      const keep = Math.exp(-seconds / GRID_MEMORY);
      busy.forEach((value, index) => (busy[index] = value * keep));
      tiles.forEach(tile => {
        if (!tile.active || tile.alpha < 0.05) return;
        const cell = cellAt(tile.rect.left + tile.rect.width / 2, tile.rect.top + tile.rect.height / 2);
        if (cell >= 0) busy[cell] += tile.alpha * seconds;
      });
    };
    // How busy a tile's path is, against the field's open cells on average (1 = typical).
    const busyAlong = (tile: Tile) => {
      let total = 0;
      let open = 0;
      busy.forEach(value => {
        if (value > 0) {
          total += value;
          open++;
        }
      });
      if (!open) return 0;
      const mean = total / open;
      let sum = 0;
      let count = 0;
      SPACING_DEPTHS.forEach(depth => {
        const { rect } = project(tile, depth);
        const cell = cellAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
        if (cell < 0) return;
        sum += busy[cell];
        count++;
      });
      return count ? sum / count / mean : 0;
    };
    let caught: Catch | null = null;
    const random = () => Math.random(); // NOSONAR — cosmetic only
    const tiles: Tile[] = [
      ...scenes.map((el, index) => ({ el, scene: index, ratio: 4 / 3 })),
      ...extras.map(el => ({ el, scene: -1, ratio: Number(el.dataset.ratio) || 4 / 3 }))
    ].map(
      tile =>
        ({
          ...tile,
          size: 0,
          nx: 0,
          ny: 0,
          z: Z_FAR,
          baseWidth: 0,
          baseHeight: 0,
          rect: { left: 0, top: 0, width: 0, height: 0 },
          alpha: 0,
          scale: 1,
          corner: -1,
          active: true
        }) satisfies Tile
    );
    const sceneTile = (index: number) => tiles[index];
    const smooth = (value: number) => {
      const t = clamp(value);
      return t * t * (3 - 2 * t);
    };
    // Distance between two boxes: positive when apart, negative when they overlap.
    const gapBetween = (a: SceneRect, b: SceneRect) =>
      Math.max(b.left - (a.left + a.width), a.left - (b.left + b.width), b.top - (a.top + a.height), a.top - (b.top + b.height));
    const project = (tile: Tile, z: number) => {
      const depth = 1 / z;
      const spread = depth ** SPREAD_POWER;
      const width = tile.size * fieldLong * depth;
      const height = width / tile.ratio;
      const x = fieldWidth / 2 + tile.nx * spread * (fieldWidth / 2);
      const y = fieldHeight / 2 + tile.ny * spread * (fieldHeight / 2);
      const rect = { left: x - width / 2, top: y - height / 2, width, height };
      // Faint far away, solid up close, gone just before the camera. Tiles
      // clear out of the headline and copy, and fade before the site header,
      // so neither ever has an image behind it.
      const clearOfTitle = smooth(gapBetween(rect, titleBox) / 24);
      const clearOfHeader = smooth((rect.top - headerBottom) / 48);
      const alpha = smooth((Z_FAR - z) / (Z_FAR - Z_APPEAR)) * clamp((z - Z_NEAR) / 0.12) * clearOfTitle * clearOfHeader;
      return { rect, alpha };
    };
    // Room round a tile when it reaches depth `z`, the rest of the field having
    // moved on by `lead` in depth by then: the smallest gap, in pixels, to
    // another tile, the headline or the header. NaN when off screen.
    const roomAt = (tile: Tile, z: number, lead: number) => {
      const { rect } = project(tile, z);
      if (rect.left + rect.width < 0 || rect.left > fieldWidth || rect.top + rect.height < 0 || rect.top > fieldHeight) return Number.NaN;
      let gap = Math.min(gapBetween(rect, titleBox), rect.top - headerBottom);
      tiles.forEach(other => {
        if (other === tile || !other.active || !other.size || other.scene === caught?.scene) return;
        const otherZ = other.z - lead;
        // Gone by then, or still too faint to matter.
        if (otherZ <= Z_NEAR || otherZ > Z_FAR - 0.4) return;
        gap = Math.min(gap, gapBetween(rect, project(other, otherZ).rect));
      });
      return gap;
    };
    // Aim a tile so it shows at (x, y) on the field when it reaches Z_APPEAR.
    const aimAt = (tile: Tile, x: number, y: number) => {
      const back = Z_APPEAR ** SPREAD_POWER;
      tile.nx = ((x - fieldWidth / 2) / (fieldWidth / 2)) * back;
      tile.ny = ((y - fieldHeight / 2) / (fieldHeight / 2)) * back;
    };
    // Each tile shows first at a spot in the open space round the copy (never
    // behind it, so tiles do not all fade in along its edge) and flies out from
    // there. Of a few random spots, it takes the one with the most room along
    // its coming path, so the field fills evenly. Scene cards keep to their own
    // quarter and nearer the middle, so they stay on screen long enough to be
    // caught. Set `z` before calling.
    const pickSpawnTarget = (tile: Tile, card: boolean, top: number) => {
      let x: number;
      let y: number;
      if (card) {
        // Quarters go top-left, top-right, bottom-right, bottom-left.
        const right = tile.scene === 1 || tile.scene === 2;
        const below = tile.scene >= 2;
        x = fieldWidth / 2 + (right ? 1 : -1) * (0.15 + random() * 0.3) * (fieldWidth / 2);
        y = below
          ? titleBox.top + titleBox.height + CLEARANCE + random() * (fieldHeight - (titleBox.top + titleBox.height) - CLEARANCE) * 0.45
          : top + random() * Math.max(0, titleBox.top - CLEARANCE - top);
      } else {
        x = random() * fieldWidth;
        y = top + random() * (fieldHeight - top);
      }
      return { x, y };
    };
    // Room near others matters up to a point; past it, prefer quieter areas.
    // Tight spots (under 16px from a neighbour) only if nothing better turns up.
    const spawnScore = (tile: Tile) => {
      const depths = SPACING_DEPTHS.filter(depth => depth <= tile.z);
      const rooms = (depths.length ? depths : [tile.z]).map(depth => roomAt(tile, depth, tile.z - depth)).filter(room => !Number.isNaN(room));
      const gap = rooms.length ? Math.min(...rooms) : -Infinity;
      return Math.min(gap, 120) - BUSY_PENALTY * busyAlong(tile) - (gap < 16 ? 400 : 0);
    };
    const spawn = (tile: Tile) => {
      const card = tile.scene >= 0;
      tile.size = card ? 0.085 + random() * 0.02 : 0.04 + random() * 0.03;
      const top = headerBottom + CLEARANCE;
      let best: { nx: number; ny: number } | null = null;
      let bestRoom = -Infinity;
      for (let attempt = 0; attempt < SPAWN_TRIES * 3 && (attempt < SPAWN_TRIES || !best); attempt++) {
        const { x, y } = pickSpawnTarget(tile, card, top);
        aimAt(tile, x, y);
        const shown = project(tile, Z_APPEAR).rect;
        if (gapBetween(shown, titleBox) < CLEARANCE || shown.top < top) continue;
        const room = spawnScore(tile);
        if (room > bestRoom) {
          bestRoom = room;
          best = { nx: tile.nx, ny: tile.ny };
        }
      }
      if (best) Object.assign(tile, best);
    };
    const applyBase = (tile: Tile) => {
      const style = tile.el.style;
      // Override the static collage's corner placement and phone minimum widths.
      style.inset = 'auto';
      style.minWidth = '0';
      style.left = '0px';
      style.top = '0px';
      style.width = `${tile.baseWidth}px`;
      style.height = `${tile.baseHeight}px`;
      style.aspectRatio = 'auto';
      style.transformOrigin = '0 0';
      tile.corner = -1;
      style.filter = 'none';
      style.setProperty('--scene-shade', '0');
      // The stylesheet's will-change includes transform, which would freeze
      // the card's raster at its far-away size (see .scene-extra).
      style.willChange = 'opacity';
    };
    // Place a card at `rect` using only its transform: the element box is the
    // whole stage, so a translate plus a uniform scale lands it exactly on
    // `rect`. Returns the scale, which the corner radius has to be divided by.
    const placeBox = (element: HTMLElement, rect: SceneRect) => {
      const scale = stageBoxWidth > 0 ? rect.width / stageBoxWidth : 1;
      element.style.transform = `translate3d(${rect.left}px,${rect.top}px,0) scale(${scale})`;
      return scale;
    };
    // On-screen corner radius: proportional to the tile, within a readable range.
    const cornerFor = (tile: Tile, width: number) => Math.min(tile.scene >= 0 ? CARD_RADIUS : TILE_RADIUS, Math.max(3, width * 0.08));
    const drawTile = (tile: Tile, zoom: number) => {
      const z = tile.z - ZOOM_PUSH * zoom;
      const { rect, alpha } = z > Z_NEAR ? project(tile, z) : { rect: tile.rect, alpha: 0 };
      tile.rect = rect;
      tile.alpha = alpha * (1 - zoom);
      const style = tile.el.style;
      tile.scale = placeBox(tile.el, rect);
      style.opacity = tile.alpha.toFixed(3);
      // The box is scaled down, so its radius is set in its own pixels to keep
      // the corner the same on screen. Rewrite only when it visibly changes.
      const corner = cornerFor(tile, rect.width) / Math.max(tile.scale, 0.01);
      if (Math.abs(corner - tile.corner) > tile.corner * 0.04) {
        style.borderRadius = `${corner.toFixed(1)}px`;
        tile.corner = corner;
      }
      // Nearer tiles over farther ones, all under the headline (z-index 4).
      let zIndex = '3';
      if (z > 2) zIndex = '1';
      else if (z > 1.1) zIndex = '2';
      style.zIndex = zIndex;
      style.visibility = tile.alpha > 0.002 ? 'visible' : 'hidden';
    };
    const drawField = () => {
      tiles.forEach(tile => {
        if (tile.active && tile.scene !== caught?.scene) drawTile(tile, fieldZoom);
      });
    };
    const advanceField = (seconds: number) => {
      const rest = (Z_RANGE / CYCLE_SECONDS) * seconds;
      const step = rest * (1 + (MAX_BOOST - 1) * smooth(fieldBoost));
      // The settling card eases from its resting speed down to a stop.
      const settle = smooth((fieldBoost - SETTLE_FROM) / (1 - SETTLE_FROM));
      tiles.forEach(tile => {
        if (!tile.active || tile.scene === caught?.scene) return;
        tile.z -= tile.scene >= 0 && tile.scene === settling ? rest * (1 - settle) : step;
        if (tile.z <= Z_NEAR) {
          // Wrap by the whole range so the even spacing in depth holds.
          tile.z += Z_RANGE;
          spawn(tile);
          if (tile.scene === settling) settling = -1;
        }
      });
    };
    const layoutField = () => {
      fieldWidth = orbit.clientWidth;
      fieldHeight = orbit.clientHeight;
      const phone = matchMedia('(max-width: 700px)').matches;
      // Phones are narrow, so size against a wider field there.
      fieldLong = Math.max(fieldWidth, fieldHeight) * (phone ? 1.4 : 1);
      const orbitRect = orbit.getBoundingClientRect();
      // The site header floats over the top of the stage.
      const header = document.querySelector<HTMLElement>('header');
      headerBottom = header ? header.getBoundingClientRect().bottom - orbitRect.top : 0;
      if (headerBottom < 0 || headerBottom > fieldHeight / 3) headerBottom = 72;
      const boxes = [...(centerCopy?.querySelectorAll<HTMLElement>('h2, p') ?? [])].map(element => element.getBoundingClientRect());
      if (boxes.length) {
        const left = Math.min(...boxes.map(box => box.left));
        const top = Math.min(...boxes.map(box => box.top));
        titleBox = {
          left: left - orbitRect.left,
          top: top - orbitRect.top,
          width: Math.max(...boxes.map(box => box.right)) - left,
          height: Math.max(...boxes.map(box => box.bottom)) - top
        };
      }
      // Scene cards take the full stage's box and aspect ratio, so the card that
      // grows into the full scene only ever scales. That keeps the whole zoom on
      // transform: writing left/top/width/height every frame was counted by
      // Chrome as a layout shift on every one of those frames.
      stageBoxWidth = stage.clientWidth;
      stageBoxHeight = stage.clientHeight;
      const stageRatio = stageBoxHeight > 0 ? stageBoxWidth / stageBoxHeight : 4 / 3;
      tiles.forEach(tile => {
        if (tile.scene >= 0) {
          tile.ratio = stageRatio;
          tile.baseWidth = stageBoxWidth;
          tile.baseHeight = stageBoxHeight;
        } else {
          // The box is the size the tile reaches at the near plane, so it is only
          // ever scaled down and stays sharp.
          tile.baseWidth = TILE_MAX * fieldLong;
          tile.baseHeight = tile.baseWidth / tile.ratio;
        }
        if (tile.scene !== caught?.scene) applyBase(tile);
      });
    };
    const seedField = () => {
      // Cards first, a quarter-cycle apart so one is always well placed to be
      // caught; the decorative tiles then make room round them.
      scenes.forEach((_, index) => {
        const tile = sceneTile(index);
        tile.z = 1 + (index * Z_RANGE) / scenes.length;
        spawn(tile);
      });
      tiles
        .filter(tile => tile.scene < 0)
        .forEach((tile, index) => {
          // Spread evenly through the depth range, in a shuffled order.
          tile.z = Z_NEAR + Z_RANGE * (((index * 0.618034) % 1) * 0.96 + 0.02);
          spawn(tile);
        });
    };
    // The card the zoom grows from: whole on screen, clear of the headline and
    // the header, and as large and solid as possible.
    const pickScene = () => {
      let best = -1;
      let bestScore = -1;
      scenes.forEach((_, index) => {
        const tile = sceneTile(index);
        const { left, top, width, height } = tile.rect;
        const inside = left > 12 && top > headerBottom + 12 && left + width < fieldWidth - 12 && top + height < fieldHeight - 12;
        const clear = gapBetween(tile.rect, titleBox) > 8;
        const score = (inside && clear ? 1000 : 0) + width * tile.alpha;
        if (score > bestScore) {
          bestScore = score;
          best = index;
        }
      });
      return Math.max(best, 0);
    };
    const isWellPlaced = (tile: Tile) => {
      const { left, top, width, height } = tile.rect;
      return (
        tile.alpha > 0.5 &&
        left > 12 &&
        top > headerBottom + 12 &&
        left + width < fieldWidth - 12 &&
        top + height < fieldHeight - 12 &&
        gapBetween(tile.rect, titleBox) > 8
      );
    };
    // Choose the card to catch once the boost is under way, and keep it while
    // it is still drifting (re-choosing if it drifts out of a good spot); let
    // it go if the scroll backs off.
    const updateSettling = () => {
      if (fieldBoost < SETTLE_FROM * 0.8) {
        settling = -1;
        return;
      }
      if (fieldBoost < SETTLE_FROM && settling < 0) return;
      const settled = fieldBoost >= 0.999;
      if (settling < 0 || (!settled && !isWellPlaced(sceneTile(settling)))) settling = pickScene();
    };
    const catchScene = (index: number) => {
      const tile = sceneTile(index);
      // Freeze it at the depth it is drawn at, so releasing it later resumes
      // from exactly this spot.
      tile.z -= ZOOM_PUSH * fieldZoom;
      const drawn = project(tile, tile.z);
      caught = {
        scene: index,
        rect: drawn.rect,
        alpha: Math.max(drawn.alpha, 0.001),
        radius: cornerFor(tile, drawn.rect.width)
      };
      placeBox(tile.el, drawn.rect);
      tile.el.style.willChange = '';
    };
    // Returning from a scene other than the caught one: swap the two cards'
    // places in the field so the shrinking card lands in the caught slot.
    const handCatchTo = (index: number) => {
      if (!caught || caught.scene === index) return;
      const from = sceneTile(caught.scene);
      const to = sceneTile(index);
      [from.nx, to.nx] = [to.nx, from.nx];
      [from.ny, to.ny] = [to.ny, from.ny];
      [from.size, to.size] = [to.size, from.size];
      [from.z, to.z] = [to.z, from.z];
      applyBase(from);
      caught.scene = index;
    };
    const releaseCatch = () => {
      if (!caught) return;
      const tile = sceneTile(caught.scene);
      // Back in the field it stays the settling card, so it picks up speed
      // gradually as the scroll backs off rather than all at once.
      settling = caught.scene;
      caught = null;
      tile.el.classList.remove('is-expanded');
      applyBase(tile);
      drawTile(tile, fieldZoom);
    };
    // Runs while the field is on screen and not covered by a full scene.
    let fieldFrame = 0;
    let fieldTime = 0;
    let fieldInView = false;
    const fieldTick = (now: number) => {
      const seconds = fieldTime ? Math.min(now - fieldTime, 50) / 1000 : 0;
      fieldTime = now;
      advanceField(seconds);
      drawField();
      recordBusy(seconds);
      fieldFrame = requestAnimationFrame(fieldTick);
    };
    const syncFieldLoop = () => {
      const run = !reduceMotion && fieldInView && (activeScene === -1 || isReversing);
      if (run && !fieldFrame) {
        fieldTime = 0;
        fieldFrame = requestAnimationFrame(fieldTick);
      } else if (!run && fieldFrame) {
        cancelAnimationFrame(fieldFrame);
        fieldFrame = 0;
      }
    };
    scope.cleanup(() => cancelAnimationFrame(fieldFrame));
    scope
      .observer(
        new IntersectionObserver(entries => {
          fieldInView = entries.at(-1)?.isIntersecting ?? false;
          // Off screen, take the tiles out of painting altogether rather than
          // relying on the stage's clip; the next draw brings them back.
          if (!fieldInView) extras.forEach(extra => (extra.style.visibility = 'hidden'));
          else if (activeScene === -1) drawField();
          syncFieldLoop();
        })
      )
      .observe(gallery);
    const setFrame = (scene: HTMLElement, from: SceneRect, to: SceneRect, progress: number, fromRadius = CARD_RADIUS) => {
      const eased = reduceMotion
        ? 1
        : (() => {
            const t = clamp(progress);
            return t * t * (3 - 2 * t);
          })();
      // Grow geometrically: each step of scroll multiplies the size by the same
      // ratio, which reads as a steady zoom. Growing linearly made the small
      // card balloon to several times its size in the first few steps.
      const grow = (a: number, b: number) => (a > 0 && b > 0 ? a * (b / a) ** eased : a + (b - a) * eased);
      const width = grow(from.width, to.width);
      const height = grow(from.height, to.height);
      // Move in step with the growth, so the card heads for the full frame as it fills it.
      const along = (a: number, b: number, size: number) => (b !== a ? (size - a) / (b - a) : eased);
      const moveX = along(from.width, to.width, width);
      const moveY = along(from.height, to.height, height);
      const scale = placeBox(scene, {
        left: from.left + (to.left - from.left) * moveX,
        top: from.top + (to.top - from.top) * moveY,
        width,
        height
      });
      // The box scales, so the radius is set in its own pixels to keep the
      // corner the same size on screen as the card grows.
      scene.style.borderRadius = `${(fromRadius * (1 - eased)) / Math.max(scale, 0.01)}px`;
      // The shade under the full-scene copy builds up only over the second half of
      // the zoom, so a card that is still small keeps its own colours.
      const shade = clamp((eased - 0.5) / 0.5);
      scene.style.setProperty('--scene-shade', (shade * shade).toFixed(3));
      scene.style.filter = 'none';
    };
    // ---- Scene switching ----------------------------------------------------
    let switchCleanup: (() => void) | null = null;
    // Jump a running switch to its end state (a new switch, a resize or the
    // scroll back out of the full scene takes over from there).
    const settleSwitch = () => {
      const cleanup = switchCleanup;
      switchCleanup = null;
      cleanup?.();
    };
    // The next scene wipes in from the side it lies on, its image drifting in a
    // little behind the edge; the last one is pushed the other way and dims
    // under it. The copy slides out, then wipes back in with the new scene.
    const playSwitch = (from: number, to: number) => {
      if (!fullCopy) return;
      const count = scenes.length;
      // Shortest way round the loop, so Next from the last scene still moves forwards.
      const ahead = (to - from + count) % count;
      const direction = ahead < count / 2 || (ahead === count / 2 && to > from) ? 1 : -1;
      const incoming = scenes[to];
      const outgoing = scenes[from];
      const timing: KeyframeAnimationOptions = { duration: SWITCH_MS, easing: SWITCH_EASE, fill: 'both' };
      const animations: Animation[] = [
        incoming.animate({ clipPath: [direction > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', 'inset(0 0 0 0)'] }, timing),
        outgoing.animate({ transform: ['none', `translateX(${-direction * 14}%)`], filter: ['brightness(1)', 'brightness(0.55)'] }, timing)
      ];
      const media = incoming.querySelector<HTMLElement>('.scene-media');
      if (media) animations.push(media.animate({ transform: [`translateX(${direction * 16}%) scale(1.08)`, 'none'] }, timing));
      const lines = [...fullCopy.querySelectorAll<HTMLElement>('h2, p')];
      const lineShift = `${direction * 32}px`;
      lines.forEach(line =>
        animations.push(
          line.animate(
            { opacity: [1, 0], transform: ['none', `translateX(calc(${lineShift} * -1))`] },
            { duration: 240, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }
          )
        )
      );
      const showCopy = () => {
        setTitle(to);
        fullCopy.classList.remove('is-visible');
        fullCopy.getBoundingClientRect();
        fullCopy.classList.add('is-visible');
      };
      const copyTimer = scope.timeout(() => {
        showCopy();
        for (let index = 0; index < lines.length; index += 1) {
          animations.push(
            lines[index].animate(
              { opacity: [0, 1], transform: [`translateX(${lineShift})`, 'none'] },
              { duration: 640, delay: index * 90, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)', fill: 'backwards' }
            )
          );
        }
      }, SWITCH_MS * 0.32);
      switchCleanup = () => {
        clearTimeout(copyTimer);
        for (const animation of animations) animation.cancel();
        outgoing.classList.remove('is-leaving');
        outgoing.style.visibility = 'hidden';
        outgoing.style.zIndex = '0';
        if (fullCopy.querySelector('[data-scene-full-title]')?.textContent !== sceneData[to].title) showCopy();
      };
      animations[0].onfinish = settleSwitch;
    };
    const activateFullScene = (index: number) => {
      const next = Math.max(0, Math.min(scenes.length - 1, index));
      const previous = activeScene;
      settleSwitch();
      const switching = !reduceMotion && previous >= 0 && previous !== next && !isReversing && stage.classList.contains('has-full-scene');
      activeScene = next;
      stage.classList.add('has-full-scene');
      const fullRect = {
        left: 0,
        top: 0,
        width: stage.clientWidth,
        height: stage.clientHeight
      };
      scenes.forEach((scene, sceneIndex) => {
        const active = sceneIndex === next;
        // While switching, the last scene stays up under the new one.
        const leaving = switching && sceneIndex === previous;
        scene.classList.toggle('is-expanded', active);
        scene.classList.toggle('is-leaving', leaving);
        scene.style.visibility = active || leaving ? 'visible' : 'hidden';
        scene.style.pointerEvents = 'none';
        let sceneZIndex = '0';
        if (active) sceneZIndex = '6';
        else if (leaving) sceneZIndex = '5';
        scene.style.zIndex = sceneZIndex;
        if (active) {
          setFrame(scene, fullRect, fullRect, 1);
          scene.style.opacity = '1';
        }
      });
      // The stylesheet hides the tiles under a full scene.
      extras.forEach(extra => (extra.style.visibility = ''));
      syncFieldLoop();
      ensureSceneMediaPlayback(scenes[next]);
      if (switching) {
        playSwitch(previous, next);
        updateSceneNav();
        return;
      }
      setTitle(next);
      if (fullCopy) {
        fullCopy.classList.remove('is-visible');
        fullCopy.style.opacity = '';
        fullCopy.getBoundingClientRect();
        if (reduceMotion) fullCopy.classList.add('is-visible');
        else scope.raf(() => fullCopy.classList.add('is-visible'));
      }
      updateSceneNav();
    };
    const resetPreview = () => {
      settleSwitch();
      activeScene = -1;
      reverseScene = -1;
      isReversing = false;
      stopCenterCycle();
      stage.classList.remove('has-full-scene');
      fullCopy?.classList.remove('is-visible', 'is-reversing');
      if (fullCopy) {
        fullCopy.querySelectorAll<HTMLElement>('h2,p').forEach(copy => {
          copy.style.clipPath = '';
          copy.style.transform = '';
        });
        fullCopy.style.opacity = '';
      }
      setTitle(0);
      centerCycleIndex = 0;
      if (centerTitle) centerTitle.textContent = defaultTitle;
      fieldZoom = 0;
      releaseCatch();
      scenes.forEach(scene => scene.classList.remove('is-expanded'));
      drawField();
      syncFieldLoop();
      updateSceneNav();
    };
    scenes.forEach((scene, index) => {
      scene.classList.remove('is-active');
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.role = 'tab';
      dot.setAttribute('aria-label', `Show ${sceneData[index].title}`);
      dot.tabIndex = index === 0 ? 0 : -1;
      scope.listenDirect(dot, 'click', () => {
        if (stage.classList.contains('has-full-scene')) activateFullScene(index);
      });
      scope.listenDirect(dot, 'keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        let next = (index - 1 + scenes.length) % scenes.length;
        if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = scenes.length - 1;
        else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % scenes.length;
        sceneNav.querySelectorAll<HTMLButtonElement>(':scope > button')[next]?.focus();
        if (stage.classList.contains('has-full-scene')) activateFullScene(next);
      });
      sceneNav.appendChild(dot);
    });
    // The caught card grows from where it was caught to the full stage while
    // the camera pushes on through the rest of the field.
    const renderZoom = (focusIndex: number, zoom: number) => {
      settleSwitch();
      if (!caught) {
        // Nothing caught yet (the page opened on a full scene, or the layout
        // changed): bring this card to a good spot in the field and catch it.
        const tile = sceneTile(focusIndex);
        tile.z = 1.2 + ZOOM_PUSH * fieldZoom;
        catchScene(focusIndex);
      } else handCatchTo(focusIndex);
      fieldZoom = zoom;
      const fullRect = {
        left: 0,
        top: 0,
        width: stage.clientWidth,
        height: stage.clientHeight
      };
      const scene = scenes[focusIndex];
      const held = caught!;
      setFrame(scene, held.rect, fullRect, zoom, held.radius);
      scene.style.zIndex = '6';
      scene.style.visibility = 'visible';
      scene.style.opacity = (held.alpha + (1 - held.alpha) * smooth(zoom)).toFixed(3);
      extras.forEach(extra => (extra.style.visibility = 'visible'));
      if (reduceMotion || !fieldFrame) drawField();
    };
    const renderReverseCopy = (zoom: number) => {
      if (!fullCopy) return;
      const reveal = Math.max(0, Math.min(1, zoom));
      const copyOpacity = Math.max(0, Math.min(1, (reveal - 0.72) / 0.28));
      fullCopy.classList.add('is-reversing');
      fullCopy.style.opacity = copyOpacity.toFixed(3);
      fullCopy.querySelectorAll<HTMLElement>('h2,p').forEach(copy => {
        copy.style.clipPath = '';
        copy.style.transform = '';
        copy.style.opacity = '';
      });
    };
    // Where the gallery sits against its scroll runway, and the boost that
    // progress drives. Reduced motion has no field to speed up, so the zoom
    // starts straight away.
    const measureScrollProgress = () => {
      const rect = gallery.getBoundingClientRect();
      const distance = Math.max(1, gallery.offsetHeight - (stage?.clientHeight ?? innerHeight));
      const progress = clamp(-rect.top / distance);
      const boostEnd = reduceMotion ? 0 : BOOST_END;
      fieldBoost = boostEnd ? clamp(progress / boostEnd) : 1;
      return { rect, progress, boostEnd };
    };
    // Scrolling back out of a full scene: grow the previously active card back
    // in, with its copy reversing out.
    const renderReversingScene = (zoom: number) => {
      stopCenterCycle();
      if (!isReversing) {
        isReversing = true;
        reverseScene = activeScene;
      }
      syncFieldLoop();
      renderZoom(reverseScene, zoom);
      renderReverseCopy(zoom);
      if (zoom <= 0.001) resetPreview();
    };
    // Still in the field: catch a card once the zoom starts, or release it and
    // let the field settle again as the scroll backs off.
    const renderFieldZoom = (zoom: number) => {
      if (zoom > 0) {
        if (!caught) catchScene(settling >= 0 ? settling : pickScene());
        renderZoom(caught!.scene, zoom);
        return;
      }
      if (caught) {
        fieldZoom = 0;
        releaseCatch();
      }
      updateSettling();
    };
    // Start as soon as any part of the scene layout enters the viewport;
    // waiting for its top edge to reach the sticky position makes the
    // headline feel late when the section is first revealed.
    const syncCenterCycleToGallery = (rect: DOMRect) => {
      const isGalleryVisible = rect.bottom > 0 && rect.top < innerHeight;
      if (isGalleryVisible) startCenterCycle();
      else stopCenterCycle();
    };
    const renderFieldScroll = (rect: DOMRect, zoom: number) => {
      syncCenterCycleToGallery(rect);
      renderFieldZoom(zoom);
      if (reduceMotion) drawField();
    };
    // Back out of a full scene: clear the reversing copy and let the field run.
    const clearReverseCopy = () => {
      isReversing = false;
      reverseScene = -1;
      stopCenterCycle();
      if (!fullCopy) return;
      fullCopy.classList.remove('is-reversing');
      fullCopy.querySelectorAll<HTMLElement>('h2,p').forEach(copy => {
        copy.style.clipPath = '';
        copy.style.transform = '';
      });
      fullCopy.style.opacity = '';
    };
    const activateFullSceneFromField = () => {
      if (activeScene !== -1) return;
      activateFullScene(caught?.scene ?? pickScene());
    };
    const renderScrollZoom = () => {
      const { rect, progress, boostEnd } = measureScrollProgress();
      if (progress < ZOOM_END) {
        const zoom = clamp((progress - boostEnd) / (ZOOM_END - boostEnd));
        if (activeScene !== -1) renderReversingScene(zoom);
        else renderFieldScroll(rect, zoom);
        return;
      }
      clearReverseCopy();
      activateFullSceneFromField();
    };
    const requestScrollRender = () => {
      if (frame) return;
      frame = scope.raf(() => {
        frame = 0;
        renderScrollZoom();
      });
    };
    layoutField();
    seedField();
    drawField();
    setTitle(0);
    scope.listenDirect(window, 'scroll', requestScrollRender, {
      passive: true
    });
    scope.listenDirect(
      window,
      'resize',
      () => {
        // A catch is a spot on the old layout; drop it and re-catch on demand.
        if (caught && activeScene === -1) {
          fieldZoom = 0;
          releaseCatch();
        } else caught = null;
        layoutField();
        if (activeScene === -1) {
          drawField();
          requestScrollRender();
        } else activateFullScene(activeScene);
      },
      { passive: true }
    );
    requestScrollRender();
  });
}
