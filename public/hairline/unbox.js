/**
 * Unbox: a long two-piece box on a plinth. The lid is the whole box's length,
 * depth and height; the base, lower, sits inside it, and in the base stands
 * the first pair: a sunglass-shaped AR frame, temples folded, its top half
 * clear of the base's rim. At rest the box is closed and the lid holds the
 * bright stroke. The pointer is projected onto the ground; the nearer it
 * comes, the higher the lid lifts, and once it has cleared the frame the
 * frame takes the bright stroke. The slider is the reach, in world units.
 *
 * The pattern: a field of one. A spring on how open the box is, a falloff by
 * distance to its centre, and a hit test on the ground plane, which never moves.
 */
const {
  Cam, facing, fit, hull, lerp, open, poly, prism, proj, rad, ringAt, rings, rrect, run, unproj,
  spring, stepS, mk, pointer, put, register, disposer, solid,
} = HL;

// the box: about twice as long as it is deep and tall. The lid (BX × BY × LH)
// is the closed box's outside; the base is inset by IN and stands BH tall.
const BX = 80, BY = 38, LH = 36, IN = 1.8, BH = 22, WT = 1.6, BR = 3, PB = 4;
// the pair stands on an insert at SIT, its top under the closed lid
const FW = 66, FH = 23.3, FT = 2.6, TT = 15.2, SIT = 10.5, LIFT = 52, REST = 0, FOLD = rad(4);
const GX = (BX - FW) / 2, GY = BY * 0.62;
// the plinth all three figures share: PW × PD at scale 1.7, centred under the box
const PW = 136, PD = 94, MX = (BX - PW) / 2, MY = (BY - PD) / 2, MX1 = MX + PW, MY1 = MY + PD;

/** Pairs of numbers as points. */
const pts = (a) => a.reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(v) : o.push([v]), o), []);
/** The frame from the front, in its own plane (u across, v up): a brow that dips at the bridge, deep lenses, a tab with a hinge at each end. */
const FRAME = pts([33.1,14.3,33.9,14.4,34.9,14.6,35.8,14.3,36.3,13.5,36.7,12.2,37.1,11.0,37.6,9.7,38.1,8.4,38.8,7.0,39.5,5.6,40.3,4.2,41.3,3.0,42.3,2.0,43.4,1.3,44.7,0.7,46.1,0.4,47.7,0.2,49.1,0.1,50.5,-0.0,51.7,-0.0,53.1,0.1,54.6,0.3,56.2,0.7,57.6,1.1,58.7,1.7,59.6,2.5,60.4,3.4,61.0,4.4,61.5,5.5,62.0,6.7,62.3,8.1,62.6,9.6,62.9,11.0,63.2,12.3,63.5,13.5,63.6,14.3,64.4,15.7,65.9,16.5,66.2,17.2,66.2,20.2,66.0,21.1,62.9,21.8,60.2,22.3,57.6,22.6,55.5,22.9,53.6,23.1,51.4,23.2,48.8,23.1,46.0,22.9,43.0,22.6,39.4,22.4,35.7,22.2,30.5,22.2,26.8,22.4,23.3,22.6,20.3,22.9,17.5,23.1,14.9,23.2,12.7,23.1,10.8,22.9,8.7,22.6,6.1,22.3,3.3,21.8,0.3,21.1,0.1,20.2,0.1,17.2,0.4,16.5,1.9,15.7,2.6,14.3,2.8,13.5,3.1,12.3,3.4,11.0,3.6,9.6,4.0,8.1,4.3,6.7,4.8,5.5,5.3,4.4,5.9,3.4,6.7,2.5,7.6,1.7,8.7,1.1,10.1,0.7,11.7,0.3,13.2,0.1,14.5,-0.0,15.8,-0.0,17.1,0.1,18.6,0.2,20.2,0.4,21.6,0.7,22.9,1.3,24.0,2.0,25.0,3.0,25.9,4.2,26.8,5.6,27.5,7.0,28.2,8.4,28.7,9.7,29.2,11.0,29.6,12.2,30.0,13.5,30.5,14.3,31.4,14.6,32.4,14.4]);
/** The nose bridge's pad, set into the frame between the lenses. */
const PAD = pts([29.4,18.0,30.6,18.8,35.7,18.8,36.8,18.0,36.8,16.3,35.6,15.2,30.7,15.2,29.4,16.3]);
/** A temple from the side (l back from the hinge, v down from its top): a straight arm, then the ear hook. */
const TEMPLE = pts([0.0,-0.0,5.9,0.1,14.0,0.2,23.2,0.4,32.0,0.5,38.0,0.6,42.2,0.5,44.1,0.4,44.9,-0.0,46.0,-0.7,47.0,-1.7,47.9,-2.9,48.8,-4.2,49.6,-5.5,50.2,-6.5,50.4,-7.1,49.4,-8.7,48.8,-8.9,48.5,-8.7,47.9,-8.1,47.1,-7.1,46.1,-6.0,45.3,-4.9,44.0,-3.9,41.1,-2.9,38.0,-2.1,35.7,-1.8,33.8,-2.1,32.1,-3.2,30.5,-4.4,29.2,-4.8,27.5,-5.0,23.9,-4.9,20.0,-4.8,17.0,-4.7,14.0,-4.4,9.9,-4.1,5.9,-3.7,2.4,-3.4,0.0,-3.2]);
const HINGE = [[2.5, 18.7], [FW - 2.5, 18.7]];
/** The XREAL wordmark, in its own 609 × 134 units, one outline per letter and counter. */
const LOGO = [[0,0,34,0,60,49,63,49,89,0,124,0,84,67,124,134,89,134,63,85,60,85,34,134,0,134,40,67],[144,0,205,0,224,3,238,13,246,26,248,43,247,55,243,66,236,76,225,83,252,134,219,134,195,85,173,85,173,134,144,134],[200,62,207,61,213,57,217,52,218,43,217,35,214,30,208,26,199,24,173,24,173,62],[275,0,365,0,365,24,305,24,305,54,356,54,356,77,305,77,305,110,366,110,366,134,275,134],[465,0,510,134,478,134,468,101,423,101,413,134,381,134,427,0],[461,78,446,29,445,29,430,78],[529,0,559,0,559,110,609,110,609,134,529,134]].map(pts);
const circle = (cu, cv, r) => Array.from({ length: 12 }, (_, k) => [cu + r * Math.cos((k * Math.PI) / 6), cv + r * Math.sin((k * Math.PI) / 6)]);

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let R = value;

  const C = Cam(45, 0.5, 1.7);
  // Fitted on the plinth alone, as all three figures are: their plinths land on
  // the same pixels, and the tallest pose still clears the top of the frame.
  fit(C, [[MX, MY, -PB], [MX1, MY1, -PB], [MX1, MY, -PB], [MX, MY1, -PB], [MX, MY, 0]], 200, 218);
  const P = proj(C), front = facing(C);

  // The plinth in a group of its own, under the rest: a page showing the three
  // figures in turn keeps one plinth still and changes only what stands on it.
  const [pr, pi] = rings(MX, MY, MX1, MY1, 10, 2.2);
  put(solid(mk("g", { "data-hl-plinth": "" }, svg)), prism(P, front, pr, pi, -PB, 0));
  const g = mk("g", { "data-hl-body": "" }, svg);

  // The box is an open tray: its far half is painted before the pair, its near half after.
  const outer = rrect(IN, IN, BX - IN, BY - IN, BR - IN, 6), inner = rrect(IN + WT, IN + WT, BX - IN - WT, BY - IN - WT, BR - IN - WT, 6);
  const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());
  mk("path", { d: poly(hull(ringAt(P, outer, 0).concat(ringAt(P, outer, BH)))), class: "sil" }, g);
  mk("path", { d: poly(ringAt(P, inner, BH)), class: "nf" }, g);
  mk("path", { d: open(ringAt(P, run(inner, (q) => !front(q)), BH - 9)), class: "nf lo" }, g);

  // the pair: temples first (always behind the frame), then the frame's back, its face and its lenses
  const pair = mk("g", {}, g);
  const temples = [mk("path", { class: "lo" }, pair), mk("path", { class: "lo" }, pair)];
  const back = mk("path", { class: "lo" }, pair), face = mk("path", { class: "sil" }, pair);
  const pad = mk("path", { class: "nf lo" }, pair), hinges = mk("path", { class: "nf" }, pair);

  const iF = LR(ringAt(P, run(inner, front), BH)), oT = LR(ringAt(P, run(outer, front), BH)), oB = LR(ringAt(P, run(outer, front), 0));
  mk("path", { d: poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]), class: "fo" }, g);
  mk("path", { d: open(iF), class: "nf" }, g);
  mk("path", { d: open([oT[0], ...oB, oT[oT.length - 1]]), class: "nf sil" }, g);

  // the lid, as long, deep and nearly as tall as the closed box, over everything below it
  const lid = solid(g);
  const [lr, li] = rings(0, 0, BX, BY, BR, 1.6);
  // the wordmark, printed solid along the lid's top
  const mark = mk("path", { class: "dot off" }, g), LS = 34 / 609;

  // The pair never moves: drawn once, temples folded across the back.
  const w = (u, v, d = 0) => P(GX + u, GY - d, SIT + v);
  [[0.6, 1], [FW - 0.6, -1]].forEach(([hu, s], k) => {
    const dx = s * Math.cos(FOLD), dy = -Math.sin(FOLD), dd = 1.2 + k * 1.6;
    const at = (l, v) => P(GX + hu + dx * l, GY - FT - dd * Math.cos(FOLD) + dy * l, SIT + TT + v);
    temples[k].setAttribute("d", poly(TEMPLE.map(([l, v]) => at(l, v))));
  });
  back.setAttribute("d", poly(FRAME.map(([u, v]) => w(u, v, FT))));
  face.setAttribute("d", poly(FRAME.map(([u, v]) => w(u, v))));
  pad.setAttribute("d", poly(PAD.map(([u, v]) => w(u, v))));
  hinges.setAttribute("d", HINGE.map(([u, v]) => poly(circle(u, v, 1.5).map(([a, b]) => w(a, b)))).join(""));

  const sp = spring(REST, { eps: 0.002 });
  let drawn = NaN;

  function draw(t) {
    if (t === drawn) return;
    drawn = t;
    const lz = LIFT * t;
    put(lid, prism(P, front, lr, li, lz, lz + LH));
    // bright on the lid until it has lifted past the frame's middle
    const shut = lz < SIT + FH * 0.5;
    lid.sil.classList.toggle("hi", shut);
    face.classList.toggle("hi", !shut);
    const top = lz + LH, mx = BX / 2 - 17, my = BY / 2 - 3.7;
    mark.setAttribute("d", LOGO.map((o) => poly(o.map(([a, b]) => P(mx + a * LS, my + b * LS, top)))).join(""));
  }

  const B = register(stage, (dt) => {
    const m = stepS(sp, dt);
    draw(sp.x);
    return m;
  });
  bag.add(B.unregister);

  /** How open the box is for a pointer at ground point q: 1 over the box, falling to the rest pose at R. */
  function aim(q) {
    if (!q) { sp.t = REST; read.textContent = "rest"; B.wake(); return; }
    const dx = Math.max(0, Math.abs(q[0] - BX / 2) - BX / 2), dy = Math.max(0, Math.abs(q[1] - BY / 2) - BY / 2);
    const u = Math.hypot(dx, dy) / R;
    sp.t = u >= 1 ? REST : lerp(1, REST, u * u);
    read.textContent = u >= 1 ? "rest" : "2019";
    B.wake();
  }

  let over = null;
  bag.add(pointer(stage, {
    move: (p) => { over = unproj(C, p[0], p[1], 0); aim(over); },
    leave: () => { over = null; aim(null); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { R = v; aim(over); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "unbox",
  means: "The first pair in its box: as the pointer comes near, the lid lifts off and shows the glasses standing inside.",
  rules: [1, 3, 5, 9],
  range: [18, 36, 60],
  mount,
});
