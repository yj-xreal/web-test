/**
 * Podium: one three-step podium, its places punched on the front in dots.
 * The second and third steps stand empty; on the first stands a stack of nine
 * pucks, one a year, set down by hand so no two sit quite in line. At rest the
 * top puck, the latest year, holds the bright stroke. The pointer picks a year
 * by height: that puck lifts clear of the one under it, and every puck above
 * lifts twice as far, staggered out from the one picked. The slider is the gap.
 *
 * The pattern: scrub and pick. Tweens, a stagger by distance, a hit test on
 * the pucks' rest heights, and a rest that is already the claim.
 */
const {
  Cam, clamp, facing, fit, prism, proj, rings, circ,
  tween, tset, tval, tdone, mk, place, pointer, put, register, disposer, solid,
} = HL;

const SW = 34, D = 32, HS = [24, 38, 14], N = 9, R = 11.5, T = 4.4, PB = 4, STEP = 40;
const CX = SW * 1.5, CY = D / 2;
/** Each puck's rest offset: a hand-set stack, never a perfect column. */
const WOB = [[0, 0], [1.1, -0.6], [-0.4, 0.9], [0.9, 0.7], [-1, -0.2], [0.3, -1], [1.2, 0.4], [-0.6, 0.8], [0.4, -0.3]];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let GAP = value;

  const C = Cam(45, 0.5, 1.7);
  // the plinth all three figures share: PW × PD at scale 1.7, centred under the podium
  const PW = 136, PD = 94, X0 = CX - PW / 2, X1 = X0 + PW, Y0 = CY - PD / 2, Y1 = Y0 + PD;
  // Fitted on the plinth alone, as all three figures are: their plinths land on
  // the same pixels, and the top puck at its highest still clears the top of the frame.
  fit(C, [[X0, Y0, -PB], [X1, Y1, -PB], [X1, Y0, -PB], [X0, Y1, -PB], [X0, Y0, 0]], 200, 218);
  const P = proj(C), front = facing(C);

  // The plinth in a group of its own, under the rest: a page showing the three
  // figures in turn keeps one plinth still and changes only what stands on it.
  const [br, bi] = rings(X0, Y0, X1, Y1, 10, 2.2);
  put(solid(mk("g", { "data-hl-plinth": "" }, svg)), prism(P, front, br, bi, -PB, 0));
  const g = mk("g", { "data-hl-body": "" }, svg);

  // second, first, third, left to right: ascending x is back to front. The
  // stack is painted after the first step and before the third, nearer one.
  const place1 = [2, 1, 3], pucks = [];
  const disc = circ(R, 16), inner = circ(R - 1.1, 16);
  const at = (ring, x, y) => ring.map((q) => ({ ...q, u: q.u + x, v: q.v + y }));
  for (let s = 0; s < 3; s++) {
    const [r, i] = rings(s * SW, 0, (s + 1) * SW, D, 3, 1.4);
    put(solid(g), prism(P, front, r, i, 0, HS[s]));
    // its place, in dots punched across the front face
    const n = place1[s];
    for (let d = 0; d < n; d++) place(mk("circle", { r: 1.7, class: "dot off" }, g), P(s * SW + SW / 2 + (d - (n - 1) / 2) * 5, D, HS[s] * 0.55));
    if (s !== 1) continue;
    for (let k = 0; k < N; k++) pucks.push({ k, el: solid(g), z: tween(0), drawn: NaN });
  }

  const z0 = (k) => HS[1] + k * T;
  function drawPuck(p, lift) {
    if (lift === p.drawn) return;
    p.drawn = lift;
    const [dx, dy] = WOB[p.k], x = CX + dx, y = CY + dy;
    put(p.el, prism(P, front, at(disc, x, y), at(inner, x, y), z0(p.k) + lift + 0.35, z0(p.k) + lift + T));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const p of pucks) { drawPuck(p, tval(p.z, now)); if (!tdone(p.z, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  let act = -2;
  /** Opens the stack at year a: its puck rises one gap, those above two (-1 sets them all down). */
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : act;
    act = a;
    for (const p of pucks) {
      const lift = a < 0 || p.k < a ? 0 : p.k === a ? GAP : 2 * GAP;
      tset(p.z, lift, now, from >= 0 ? Math.abs(p.k - from) * STEP : 0);
      p.el.sil.classList.toggle("hi", a < 0 ? p.k === N - 1 : p.k === a);
    }
    read.textContent = a < 0 ? "rest" : `yr ${a + 1}`;
    B.wake();
  }

  // The pucks' rest centres on screen: the pick never reads a lifted puck,
  // so a puck rising out from under the pointer cannot change the choice.
  const mid = pucks.map((p) => P(CX, CY, z0(p.k) + T / 2));
  const half = Math.abs(P(CX + R * 0.71, CY - R * 0.71, 0)[0] - P(CX, CY, 0)[0]) * 1.1;
  function hit([sx, sy]) {
    if (Math.abs(sx - mid[0][0]) > half) return -1;
    const top = mid[N - 1][1], step = mid[0][1] - mid[1][1];
    if (sy > mid[0][1] + step * 1.5 || sy < top - step * 3) return -1;
    return clamp(Math.round((mid[0][1] - sy) / step), 0, N - 1);
  }

  setActive(-1);
  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { GAP = v; const a = act; act = -2; setActive(a); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "podium",
  means: "A podium whose top step holds nine pucks, one a year; the year under the pointer lifts clear of the stack.",
  rules: [1, 2, 5, 10],
  range: [7, 11, 16],
  mount,
});
