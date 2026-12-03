/**
 * Stacks: the long two-piece box the first pair came in (unbox.js), closed,
 * stacked five high in fourteen stacks, two rows of seven, filling the plinth
 * all three figures share: seventy boxes, ten thousand pairs a box. At rest
 * every stack is up, and the last box, at the front corner, holds the bright
 * stroke.
 *
 * The pointer counts: over a stack, that stack and the ones before it stand,
 * and the ones after it are taken away. Boxes arriving drop in from above one
 * at a time, bottom first; boxes leaving lift off, top first. The slider is
 * the step between boxes, in ms.
 *
 * The pattern: one of many. Tweens, a stagger by distance, a hit test on each
 * stack's own rest top, and a rest that already says the number.
 */
const {
  Cam, facing, fit, open, poly, prism, proj, ringAt, rings, run, unproj,
  tween, tset, tval, tdone, mk, pointer, put, register, disposer, solid,
} = HL;

const N = 7, CL = 23, CW = 11, T = 10.5, SX = 13.5, SY = 27, PX = N * SX + 4, PY = 2 * SY + 4, PB = 4;
// the plinth all three figures share: PW × PD at scale 1.7, centred under the stacks
const PW = 136, PD = 94, X0 = (PX - PW) / 2, Y0 = (PY - PD) / 2, X1 = X0 + PW, Y1 = Y0 + PD;
const DROP = 26;
// slots back to front, as [col, row]: the far row, then the near one
const SLOTS = Array.from({ length: 2 * N }, (_, n) => [n % N, Math.floor(n / N)]);
const COUNT = SLOTS.map(() => 5);
/** The XREAL wordmark (as on unbox.js's lid), in its own 609 × 134 units. */
const pts = (a) => a.reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(v) : o.push([v]), o), []);
const LOGO = [[0,0,34,0,60,49,63,49,89,0,124,0,84,67,124,134,89,134,63,85,60,85,34,134,0,134,40,67],[144,0,205,0,224,3,238,13,246,26,248,43,247,55,243,66,236,76,225,83,252,134,219,134,195,85,173,85,173,134,144,134],[200,62,207,61,213,57,217,52,218,43,217,35,214,30,208,26,199,24,173,24,173,62],[275,0,365,0,365,24,305,24,305,54,356,54,356,77,305,77,305,110,366,110,366,134,275,134],[465,0,510,134,478,134,468,101,423,101,413,134,381,134,427,0],[461,78,446,29,445,29,430,78],[529,0,559,0,559,110,609,110,609,134,529,134]].map(pts), LS = 15 / 609;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let step = value;

  const C = Cam(45, 0.5, 1.7);
  // Fitted on the plinth alone, as all three figures are: their plinths land on
  // the same pixels, and the tallest pose still clears the top of the frame.
  fit(C, [[X0, Y0, -PB], [X1, Y1, -PB], [X1, Y0, -PB], [X0, Y1, -PB], [X0, Y0, 0]], 200, 218);
  const P = proj(C), front = facing(C);

  // The plinth in a group of its own, under the rest: a page showing the three
  // figures in turn keeps one plinth still and changes only what stands on it.
  const [pr, pi] = rings(X0, Y0, X1, Y1, 10, 2.2);
  put(solid(mk("g", { "data-hl-plinth": "" }, svg)), prism(P, front, pr, pi, -PB, 0));
  const g = mk("g", { "data-hl-body": "" }, svg);

  const stacks = SLOTS.map(([c, r], n) => {
    const x0 = 2 + c * SX + (SX - CW) / 2, y0 = 2 + r * SY + (SY - CL) / 2;
    const [ring, inner] = rings(x0, y0, x0 + CW, y0 + CL, 1.4, 0.8);
    const seam = run(ring, front), boxes = [];
    for (let i = 0; i < COUNT[n]; i++) boxes.push({ i, el: solid(g), seam: mk("path", { class: "nf lo" }, g), v: tween(1), drawn: NaN });
    // each stack's top box carries the wordmark along its length, printed solid
    const mark = mk("path", { class: "dot off" }, g);
    return { n, c, r, x0, y0, ring, inner, seam, cases: boxes, mark, h: COUNT[n] * T };
  });
  const top = (s) => s.cases[s.cases.length - 1];
  // Paint order is depth order, x + y from the far corner, not counting order:
  // a far stack at the right end is nearer than a near one at the left.
  for (const s of [...stacks].sort((a, b) => a.x0 + a.y0 - (b.x0 + b.y0))) {
    for (const cs of s.cases) g.append(cs.el.g, cs.seam);
    g.append(s.mark);
  }

  /** Box cs at v: 1 on its stack, 0 gone; in between it falls the last DROP units. */
  function drawCase(s, cs, v) {
    if (v === cs.drawn) return;
    cs.drawn = v;
    if (v <= 0.001) {
      for (const el of [cs.el.sil, cs.el.cr, cs.seam]) el.setAttribute("d", "");
      if (cs === top(s)) s.mark.setAttribute("d", "");
      return;
    }
    const z0 = cs.i * T + (1 - v) * DROP;
    put(cs.el, prism(P, front, s.ring, s.inner, z0 + 0.3, z0 + T));
    // the lid's rim, a little above the base's foot, round its front
    cs.seam.setAttribute("d", open(ringAt(P, s.seam, z0 + T * 0.12)));
    if (cs !== top(s)) return;
    const mx = s.x0 + CW / 2 - 1.65, my = s.y0 + CL / 2 + 7.5, zt = z0 + T;
    s.mark.setAttribute("d", LOGO.map((o) => poly(o.map(([a, b]) => P(mx + b * LS, my - a * LS, zt)))).join(""));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const s of stacks) for (const cs of s.cases) { drawCase(s, cs, tval(cs.v, now)); if (!tdone(cs.v, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  let act = -2;
  const caption = (a) => (a < 0 ? "rest" : a === 2 * N - 1 ? "≈700K" : `${(a + 1) * 50}K`);
  /** Stands stacks 0 to a and takes the rest away (-1 stands them all). Each
   * box waits by how many boxes from the count's old end it is: arriving
   * boxes land in order, bottom first; leaving ones lift off top first. */
  let shown = stacks.length - 1;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), last = a < 0 ? stacks.length - 1 : a, was = shown;
    act = a;
    shown = last;
    for (const s of stacks) {
      const on = s.n <= last;
      for (const cs of s.cases) {
        const k = on ? (s.n - was - 1) * 5 + cs.i : (was - s.n) * 5 + (s.cases.length - 1 - cs.i);
        tset(cs.v, on ? 1 : 0, now, Math.max(0, k) * step);
        cs.el.sil.classList.toggle("hi", s.n === last && cs === top(s));
      }
    }
    read.textContent = caption(a);
    B.wake();
  }

  // Each stack is tested on its own rest top, so a fanned stack never takes
  // the pointer from the one behind it.
  function hit(p) {
    let best = -1, bd = 1e9;
    for (const s of stacks) {
      const [x, y] = unproj(C, p[0], p[1], s.h);
      const dx = x - (s.x0 + CW / 2), dy = y - (s.y0 + CL / 2);
      if (Math.abs(dx) > SX / 2 + 1 || Math.abs(dy) > SY / 2) continue;
      const dd = Math.hypot(dx / SX, dy / SY);
      if (dd < bd) { bd = dd; best = s.n; }
    }
    return best;
  }

  setActive(-1);
  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { step = v; },
    destroy: bag.dispose,
  };
}

hairline({
  name: "stacks",
  means: "Seventy of the first pair's boxes fill the plinth, ten thousand pairs a box; the pointer counts them up, a box at a time.",
  rules: [1, 2, 5, 10],
  range: [20, 45, 80],
  mount,
});
