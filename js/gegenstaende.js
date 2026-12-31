'use strict';
// ---------- Gegenstände in der Welt ----------
const Items = [];
let itemId = 1;
function spawnItem(id, pos, q, variant) {
  const d = DEF[id];
  if (!d) return null;
  const b = World.addBody({ p: pos, q, s: d.s, mat: 'paint', col: [1, 1, 1] });
  b.mass = d.mass || 1.2; b.invM = 1 / b.mass; b.invI = 18 / (b.mass * (d.s[0] ** 2 + d.s[1] ** 2 + d.s[2] ** 2) + 0.02);
  const it = { uid: itemId++, id, d, b, state: 'idle', t: 0, spin: 0, seed: rnd(10), channel: 0, variant: variant || (d.variants ? pick(d.variants) : null) };
  it.at = (x, y, z) => V.add(it.b.p, Q.rot(it.b.q, [x, y, z]));
  b.item = it; b.sleep = false;
  Items.push(it);
  return it;
}
function lightItem(it, delay) {
  if (!it || it.state !== 'idle') return false;
  it.state = 'fuse'; it.t = delay ?? it.d.fuse * rnd(0.92, 1.08);
  if (it.depot) { it.depot = false; for (const o of Items) if (o.depot && o.state === 'idle') { o.depot = false; o.state = 'fuse'; o.t = it.t + V.dist(o.b.p, it.b.p) * .7 + rnd(0, 3); } }
  Snd.hiss(it.b.p, Math.min(it.t, 2), 0.12, 5200);
  for (const f of Fuses) if (!f.lit && (f.a === it || f.b === it)) { f.lit = true; f.from = f.a === it ? f.a : f.b; f.prog = 0; }
  return true;
}
function updateItems(dt) {
  for (let i = Items.length - 1; i >= 0; i--) {
    const it = Items[i];
    if (it.gone) { Items.splice(i, 1); continue; }
    if (it.drop > 0) {
      if (it.b.held || it.b.flying) it.drop = 0;
      else { it.drop -= dt; it.b.q = it.q0.slice(); it.b.w = [0, 0, 0]; if (it.drop <= 0) { it.b.v[0] = it.b.v[2] = 0; it.b.sleep = false; Snd.place(it.b.p); for (let k = 0; k < 5; k++) FX.puff(it.at(0, -it.d.s[1] / 2, 0), [rnd(-1, 1), .3, rnd(-1, 1)], [.7, .65, .55], .25, 1, .3); } }
    }
    if (it.state === 'fuse') {
      it.t -= dt;
      const top = it.at(0, it.d.s[1] / 2 + 0.03, 0);
      for (let k = 0; k < 2; k++) FX.spark({ p: top, v: V.add(V.mul(V.rand(), 1.3), [0, .6, 0]), c: [1, .7, .25], life: rnd(.08, .25), size: .05, g: 5, glow: 4 });
      FX.light(top, [1, .6, .2], 0.8, 0.05);
      if (it.t <= 0) {
        it.state = 'active'; it.t = 0; G_count('fired');
        if (it.d.start) it.d.start(it);
        if (it.d.fire) it.d.fire(it);
      }
    } else if (it.state === 'active') {
      it.t += dt;
      if (it.d.run) it.d.run(it, it.t, dt);
    } else if (it.state === 'spent') {
      it.t += dt;
      if (it.t < 3 && Math.random() < dt * 3) FX.puff(it.at(0, it.d.s[1] / 2, 0), [0, .5, 0], [.6, .6, .6], .25, 3, .25);
      if (it.t > 25) G_remove(it);
    }
  }
}
function renderItems() {
  renderDoors();
  renderNPCs();
  for (const it of Items) {
    const b = it.b;
    if (b.dead) continue;
    const dim = it.state === 'spent' ? 0.35 : 1;
    if (it.d.vis.length) { // Unterseite: Tonpfropfen und Ring, damit es auch umgekippt fertig aussieht
      const h = it.d.s[1], w = Math.min(it.d.s[0], it.d.s[2]);
      R.box(V.add(b.p, Q.rot(b.q, [0, -h / 2 + .004, 0])), b.q, w * .92, .012, w * .92, [.45, .32, .2], 1, 0, .08, 1);
      R.box(V.add(b.p, Q.rot(b.q, [0, -h / 2 - .003, 0])), b.q, w * .4, .012, w * .4, [.12, .1, .1], 1, 0, .08, 1);
    }
    if (it.d.vis.length && V.dist(b.p, G.pl.p) < 22) { // Zierringe und Zündschnur
      const [w, h, dp] = it.d.s, at = (x, y, z) => V.add(b.p, Q.rot(b.q, [x, y, z])), m = Math.min(w, dp);
      for (const y of [-h * .36, h * .36]) R.box(at(0, y, 0), b.q, m * 1.04, h * .045, m * 1.04, [1, .8, .2], 1, 0, .35, 1);
      for (let i = 0; i < 4; i++) R.box(at(i * i * m * .022, h / 2 + .012 + i * .022, 0), b.q, .016, .034, .016, [.25, .2, .15], 1, 0, .1, 1);
      R.box(at(9 * m * .022, h / 2 + .1, 0), b.q, .03, .03, .03, [1, .35, .1], 1, 0, 1.4, 2);
    }
    itemDetails(it);
    for (const pt of it.d.vis) {
      let p = pt.p, q = b.q;
      if (pt.spin && it.spin) {
        const axis = pt.spin === 2 ? [0, 0, 1] : [0, 1, 0];
        const rq = Q.axis(axis[0], axis[1], axis[2], it.spin);
        const c = pt.spin === 2 ? [0, 0.3, 0] : [0, 0, 0];
        p = V.add(c, Q.rot(rq, V.sub(pt.p, c))); q = Q.mul(b.q, rq);
      }
      R.box(V.add(b.p, Q.rot(b.q, p)), q, pt.s[0], pt.s[1], pt.s[2], dim === 1 ? pt.col : [pt.col[0] * dim, pt.col[1] * dim, pt.col[2] * dim], 1, 0, (pt.emis || 0) * (it.state === 'idle' ? 0.25 : 1) + (it.hl ? 0.5 : 0.06), pt.shape, pt.p);
    }
  }
}

// ---------- Zündschnüre ----------
const FUSE_TYPES = [
  { name: 'Langsam 0,25 m/s', speed: 0.25, col: [0.15, 0.7, 0.25] },
  { name: 'Normal 1 m/s', speed: 1, col: [0.85, 0.7, 0.1] },
  { name: 'Schnell 5 m/s', speed: 2.5, col: [0.85, 0.15, 0.1] },
  { name: 'Sofort', speed: 500, col: [0.2, 0.4, 0.95] },
];
const Fuses = [];
function connectFuse(a, b, type) {
  if (!a || !b || a === b || Fuses.some(f => (f.a === a && f.b === b) || (f.a === b && f.b === a))) return false;
  Fuses.push({ a, b, type, lit: false, prog: 0 });
  G_count('fuse');
  return true;
}
function fusePoint(f, t) {
  const from = f.from || f.a, to = from === f.a ? f.b : f.a;
  const p = from.b.p, q = to.b.p, sag = Math.min(0.5, V.dist(p, q) * 0.08);
  return [lerp(p[0], q[0], t), Math.max(0.02, lerp(p[1], q[1], t) - Math.sin(t * Math.PI) * sag), lerp(p[2], q[2], t)];
}
function updateFuses(dt) {
  for (let i = Fuses.length - 1; i >= 0; i--) {
    const f = Fuses[i];
    if (f.a.gone && !f.lit || f.b.gone && !f.lit) { Fuses.splice(i, 1); continue; }
    if (!f.lit) continue;
    const len = Math.max(0.1, V.dist(f.a.b.p, f.b.b.p));
    f.prog += dt * FUSE_TYPES[f.type].speed / len;
    f.fx = (f.fx || 0) - dt; if (f.fx <= 0) { f.fx = 0.35; const h = fusePoint(f, Math.min(1, f.prog)); Snd.hiss(h, 0.4, 0.15, 5200); FX.puff(h, [0, .5, 0], [.6, .6, .6], .15, 2, .3); }
    const p = fusePoint(f, Math.min(1, f.prog));
    for (let k = 0; k < 9; k++) FX.spark({ p, v: V.mul(V.rand(), rnd(.5, 3)), c: [1, .65, .2], life: rnd(.05, .3), size: .06, g: 5, glow: 4 });
    FX.light(p, [1, .55, .15], 1.5, 0.05);
    if (f.prog >= 1) { const to = (f.from === f.b) ? f.a : f.b; Fuses.splice(i, 1); if (!to.gone) lightItem(to, to.d.id === 'knoten' ? 0.02 : 0.25); }
  }
}
function renderFuses() {
  if (G.fuseStart && !G.fuseStart.gone) { const h = aim(); if (h) for (let i = 1; i < 24; i++) R.box(V.add(G.fuseStart.b.p, V.mul(V.sub(h.p, G.fuseStart.b.p), i / 24)), [0, 0, 0, 1], .05, .05, .05, FUSE_TYPES[G.fuseType].col, 1, 0, 1.5, 2); }
  for (const f of Fuses) {
    if (f.lit) { const h = fusePoint(f, Math.min(1, f.prog)), w = .11 + Math.random() * .07; R.box(h, [0, 0, 0, 1], w, w * 1.5, w, [1, .7, .15], 1, 0, 4, 2); R.box(h, [0, 0, 0, 1], w * .5, w * .7, w * .5, [1, 1, .8], 1, 0, 6, 2); }
    const col = FUSE_TYPES[f.type].col;
    const len = V.dist(f.a.b.p, f.b.b.p), n = clamp(Math.ceil(len * 3), 3, 60);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const burnt = f.lit && t1 <= f.prog, glow = burnt && f.prog - t1 < 2 / n;
      const a = fusePoint(f, t0), b = fusePoint(f, t1), d = V.sub(b, a), l = V.len(d), u = V.norm(d);
      const ax = V.cross([0, 0, 1], u), ang = Math.acos(clamp(u[2], -1, 1));
      const q = V.len(ax) > 1e-4 ? (n2 => Q.axis(n2[0], n2[1], n2[2], ang))(V.norm(ax)) : [0, 0, 0, 1];
      R.box(V.mul(V.add(a, b), 0.5), q, burnt ? .018 : .035, burnt ? .018 : .035, l, glow ? [1, .45, .05] : burnt ? [.06, .05, .05] : col, 1, 0, glow ? 2.5 : burnt ? 0 : .4);
    }
  }
}

