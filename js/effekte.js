'use strict';
for (const [k, v] of Object.entries({ refl: 1, nass: .3, expo: 1.05, sat: 1.22, con: .18, fov: 70, sicht: 160 })) if (typeof SET[k] !== 'number') SET[k] = v;
// ---------- Feuerzeug und Hammer mit Animation ----------
let flame = null, swing = null;
function zuende(it, hit) {
  if (flame || (it && it.state !== 'idle')) return;
  const pl = G.pl, f = lookDir(pl.yaw, pl.pitch), r = [Math.cos(pl.yaw), 0, -Math.sin(pl.yaw)];
  flame = { it, hit, a: 0, last: performance.now(), lit: false, from: V.add([pl.p[0], pl.p[1] + 1.25, pl.p[2]], V.add(V.mul(f, .5), V.mul(r, .3))) };
  Snd.click();
}
function renderFlame() {
  if (!flame) return;
  const now = performance.now(); flame.a += Math.min(.05, (now - flame.last) / 1000); flame.last = now; // auch bei wenig FPS jede Phase zeigen
  const a = flame.a, it = flame.it;
  if (a > 1.35 || (it && it.gone && !flame.lit)) { flame = null; return; }
  const goal = it ? it.at(0, it.d.s[1] / 2 + .3, 0) : V.add(flame.hit.p, [0, .06, 0]);
  const k0 = a < .5 ? a / .5 : a < .95 ? 1 : 1 - (a - .95) / .4, k = k0 * k0 * (3 - 2 * k0);
  const p = V.add(flame.from, V.mul(V.sub(goal, flame.from), k)); p[1] += Math.sin(k * Math.PI) * .25 - .08 * k;
  const q = Q.mul(Q.axis(0, 1, 0, G.pl.yaw), Q.axis(0, 0, 1, .5 * k)), at = (x, y, z) => V.add(p, Q.rot(q, [x * 1.8, y * 1.8, z * 1.8]));
  const box = (c, rot, x, y, z, ...rest) => R.box(c, rot, x * 1.8, y * 1.8, z * 1.8, ...rest);
  box(p, q, .075, .13, .04, [.85, .12, .1], 1, 0, .25);
  box(at(0, .082, 0), q, .08, .035, .045, [.8, .82, .86], 1, 0, .15);
  box(at(.022, .11, 0), q, .028, .028, .035, [.25, .25, .28], 1, 0, .1, 1);
  box(at(0, -.02, .022), q, .045, .06, .004, [1, .8, .2], 1, 0, .4);
  if (a > .18 && a < 1.15) {
    const w = 1 + Math.sin(a * 60) * .15;
    box(at(-.012, .15, 0), q, .035 * w, .085 * w, .035, [1, .5, .08], 1, 0, 5, 2);
    box(at(-.012, .135, 0), q, .018, .04, .018, [.5, .7, 1], 1, 0, 5, 2);
    FX.light(at(0, .16, 0), [1, .6, .25], 5, .05);
  }
  if (a > .68 && !flame.lit) {
    flame.lit = true;
    if (it) { if (it.state === 'idle' && !it.gone) lightItem(it); } else if (flame.hit.b && flame.hit.b.m.burn) World.ignite(flame.hit.b);
    for (let i = 0; i < 30; i++) FX.spark({ p: goal, v: V.mul(V.rand(), rnd(.5, 2.5)), c: [1, rnd(.6, .9), .3], life: rnd(.15, .5), size: .05, g: 4, glow: 5 });
    Snd.hiss(goal, .8, .35, 5000);
  }
}
// ---------- Weiche NPC-Drehung, Zeichnen der Effekte ----------
const baseNPCs = renderNPCs;
renderNPCs = function () {
  const real = NPCs.map(n => n.a);
  for (const n of NPCs) { n.ra ??= n.a; let d = n.a - n.ra; d = Math.atan2(Math.sin(d), Math.cos(d)); n.ra += d * .12; n.a = n.ra; }
  baseNPCs();
  NPCs.forEach((n, i) => n.a = real[i]);
  renderFlame();
};
// ---------- Noch mehr Details auf den Maps ----------
const baseProps = addProps;
addProps = function (K, id) {
  baseProps(K, id);
  const { deco } = K;
  // Lichterketten rund um den Platz
  const posts = [[-9.4, -9.4], [9.4, -9.4], [9.4, 9.4], [-9.4, 9.4]], cols = [[1, .3, .2], [1, .8, .2], [.3, 1, .4], [.3, .6, 1], [1, .4, .8]];
  posts.forEach(([x, z], s) => {
    if (id !== 'dorf') return;
    deco(x, 2.3, z, .14, 4.6, .14, [.2, .18, .16], 0, 0, 1);
    const [nx, nz] = posts[(s + 1) % 4];
    for (let i = 1; i < 30; i++) { const t = i / 30, px = x + (nx - x) * t, pz = z + (nz - z) * t, y = 4.55 - Math.sin(t * Math.PI) * .8;
      deco(px, y, pz, .12, .15, .12, cols[i % 5], 0, 2.5, 2); deco(px, y + .09, pz, x === nx ? .03 : .76, .02, x === nx ? .76 : .03, [.08, .08, .08]); }
  });
  for (let i = 0; i < 70; i++) { // Gullydeckel, Pfützen, Laub
    const a = i * 2.39996, d = 9 + i * .33, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (i % 7 === 0) deco(x, .022, z, .8, .01, .8, [.16, .17, .18], 5, 0, 1);
    else if (i % 5 === 0) deco(x, .018, z, rnd(.8, 1.8), .006, rnd(.6, 1.4), [.07, .09, .13], 0, 0, 1);
    for (let j = 0; j < 5; j++) deco(x + rnd(-1, 1), .025, z + rnd(-1, 1), .09, .008, .06, pick([[.7, .45, .1], [.55, .2, .08], [.35, .4, .1]]));
  }
};
