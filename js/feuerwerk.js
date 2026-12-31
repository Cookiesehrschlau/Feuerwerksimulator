'use strict';
// ---------- Feuerwerkskörper, Effekte, Zündschnüre ----------
const COL = {
  rot: [1, 0.08, 0.06], gruen: [0.1, 1, 0.22], blau: [0.12, 0.3, 1], gelb: [1, 0.8, 0.1], gold: [1, 0.62, 0.16],
  silber: [0.82, 0.88, 1], lila: [0.7, 0.12, 1], pink: [1, 0.22, 0.6], orange: [1, 0.36, 0.04], tuerkis: [0.05, 0.9, 0.85], weiss: [1, 0.97, 0.92]
};
const BRIGHT = [COL.rot, COL.gruen, COL.blau, COL.gelb, COL.silber, COL.lila, COL.pink, COL.orange, COL.tuerkis];

const EFFECTS = {
  paeonie: 'Päonie', chrysantheme: 'Chrysantheme', dahlie: 'Dahlie', weide: 'Trauerweide', brokat: 'Brokatkrone', kamuro: 'Kamuro',
  palme: 'Palme', ring: 'Ring', doppelring: 'Saturn', herz: 'Herz', stern: 'Stern', smiley: 'Smiley', spirale: 'Spirale',
  crossette: 'Crossette', strobo: 'Strobo', crackling: 'Knisterball', pferdeschweif: 'Pferdeschweif', geist: 'Geisterbombe',
  farbwechsel: 'Farbwechsel', pistill: 'Kugel in Kugel', salut: 'Salut'
};

// Zerplatzen einer Bombe am Himmel
function burstEffect(p, s) {
  const fx = s.fx, k = s.size || 1, c1 = s.c1 || pick(BRIGHT), c2 = s.c2 || pick(BRIGHT);
  const sp = 13 * Math.sqrt(k);
  const star = (dir, speed, o) => FX.spark(Object.assign({ p, v: V.mul(dir, speed), c: c1, life: rnd(1.6, 2.2), size: 0.34 * Math.sqrt(k), drag: 1.5, g: 2.6, glow: 3 }, o));
  const sphere = (n, speed, o) => { for (let i = 0; i < n; i++) { const d = V.rand(); star(d, speed * rnd(0.92, 1.06), typeof o === 'function' ? o(d) : o); } };
  // Licht + Blitz + Knall
  FX.light(p, c1, 130 * k, 1.6); FX.light(p, [1, 0.95, 0.85], 160 * k, 0.18); FX.addFlash(c1, 0.55 * Math.min(1.4, k));
  Snd.bang(p, fx === 'salut' ? 2.2 : 0.8 * k);
  G_shake(p, (fx === 'salut' ? 380 : 110) * k, 3);
  for (let i = 0; i < 9; i++) FX.puff(V.add(p, V.mul(V.rand(), 1.5 * k)), V.mul(V.rand(), 2), [0.75, 0.75, 0.8], 2.2 * k, rnd(4, 7), 0.22);
  // Basis-Vektoren für Formen, die zum Spieler zeigen
  const toCam = V.norm(V.sub(G_camPos(), p)); toCam[1] *= 0.3;
  const n = V.norm(toCam), a = V.norm(V.cross([0, 1, 0], n)), b = V.cross(n, a);
  const shape = (pts, speed, o) => { for (const [x, y] of pts) star(V.add(V.mul(a, x), V.mul(b, y)), speed, o); };
  const circle = (num, ax, bx, speed, o) => { for (let i = 0; i < num; i++) { const t = i / num * TAU; star(V.add(V.mul(ax, Math.cos(t)), V.mul(bx, Math.sin(t))), speed * rnd(0.97, 1.03), o); } };
  const N = Math.round(clamp(150 * k, 60, 300));
  switch (fx) {
    case 'paeonie': sphere(N, sp); break;
    case 'chrysantheme': sphere(N * 0.8, sp, { trail: 34, tl: 0.55 }); break;
    case 'dahlie': sphere(N * 0.35, sp * 1.15, { size: 0.6 * Math.sqrt(k), trail: 14, life: 2.3 }); break;
    case 'weide': sphere(N * 0.55, sp * 0.8, () => ({ c: COL.gold, life: rnd(3.8, 4.8), drag: 1.3, g: 3, size: 0.2, trail: 26, tl: 1.5, tc: [0.9, 0.5, 0.12] })); break;
    case 'brokat': sphere(N * 0.6, sp, { c: COL.gold, life: rnd(2.4, 3), trail: 48, tl: 0.9, tc: COL.gold, crackle: 0.25 }); break;
    case 'kamuro': sphere(N * 0.9, sp * 0.95, { c: COL.gold, c2: COL.silber, life: rnd(3, 3.8), size: 0.2, trail: 30, tl: 1.1, tc: COL.gold, strobe: 0 }); break;
    case 'palme':
      for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; star(V.norm([Math.cos(t), rnd(0.25, 0.8), Math.sin(t)]), sp * 1.1, { size: 0.65, life: 2.8, g: 3.6, trail: 90, tl: 1, c: COL.gold, tc: COL.gold }); }
      for (let i = 0; i < 40; i++) FX.spark({ p, v: V.mul(V.rand(), 3), c: c1, life: 1.2, size: 0.3, g: 2, drag: 2 }); break;
    case 'ring': circle(70, a, V.norm(V.add(b, V.mul(n, rnd(-0.8, 0.8)))), sp, {}); break;
    case 'doppelring': sphere(60, sp * 0.55, { c: c2 }); circle(80, a, V.norm(V.add(V.mul(b, 0.35), V.mul(n, 1))), sp * 1.15, {}); break;
    case 'herz': {
      const pts = []; for (let i = 0; i < 80; i++) { const t = i / 80 * TAU; pts.push([Math.pow(Math.sin(t), 3), (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]); }
      shape(pts, sp, { drag: 1.6, g: 1.2 }); break;
    }
    case 'stern': {
      const c = []; for (let i = 0; i < 10; i++) { const t = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.45 : 1.05; c.push([Math.cos(t) * r, Math.sin(t) * r]); }
      const pts = []; for (let i = 0; i < 10; i++) for (let j = 0; j < 9; j++) pts.push([lerp(c[i][0], c[(i + 1) % 10][0], j / 9), lerp(c[i][1], c[(i + 1) % 10][1], j / 9)]);
      shape(pts, sp, { drag: 1.6, g: 1.2 }); break;
    }
    case 'smiley': {
      circle(60, a, b, sp, { c: COL.gelb, g: 1 });
      const pts = []; for (let i = 0; i <= 18; i++) { const t = Math.PI * (1.18 + i / 18 * 0.64); pts.push([Math.cos(t) * 0.6, Math.sin(t) * 0.6]); }
      for (const ex of [-0.34, 0.34]) for (let i = 0; i < 7; i++) pts.push([ex + rnd(-.06, .06), 0.34 + rnd(-.06, .06)]);
      shape(pts, sp, { c: COL.gelb, g: 1 }); break;
    }
    case 'spirale': for (let arm = 0; arm < 4; arm++) for (let i = 0; i < 24; i++) { const r = i / 24, t = arm * TAU / 4 + r * 3.4; star(V.add(V.mul(a, Math.cos(t) * r * 1.2), V.mul(b, Math.sin(t) * r * 1.2)), sp, { c: arm % 2 ? c1 : c2, g: 1 }); } break;
    case 'crossette': sphere(34 * k, sp, { split: rnd(0.55, 0.65), size: 0.42, trail: 30, tc: c1, life: 2 }); Snd.crackle(p, 0.4, 14); break;
    case 'strobo': sphere(N * 0.6, sp * 0.8, { strobe: 9, life: rnd(2.6, 4), drag: 2, g: 1.6, glow: 5, c: c1 }); break;
    case 'crackling': sphere(N * 0.7, sp * 0.85, () => ({ c: COL.gold, life: rnd(0.9, 1.7), crackle: 1, trail: 10 })); setTimeout(() => Snd.crackle(p, 1.3, 30), 700); break;
    case 'pferdeschweif': for (let i = 0; i < 90; i++) star(V.norm([rnd(-.45, .45), rnd(0.1, 1), rnd(-.45, .45)]), sp * rnd(0.3, 0.8), { c: COL.silber, c2: c1, life: rnd(3, 4.2), drag: 1.1, g: 4.2, trail: 30, tl: 1 }); break;
    case 'geist': {
      const axis = V.rand();
      for (let i = 0; i < N; i++) { const d = V.rand(); const phase = (V.dot(d, axis) + 1) / 2; star(d, sp, { c: [c1[0] * 0.06, c1[1] * 0.06, c1[2] * 0.06], glow: 1, life: 2.6 }); G_later(0.25 + phase * 0.9, () => FX.spark({ p: V.add(p, V.mul(d, sp / 1.5 * (1 - Math.exp(-1.5 * (0.25 + phase * 0.9))))), v: V.mul(d, sp * Math.exp(-1.5 * (0.25 + phase * 0.9))), c: phase < 0.5 ? c1 : c2, life: 0.8, size: 0.36, drag: 1.5, g: 2, glow: 3.5 })); }
      break;
    }
    case 'farbwechsel': sphere(N, sp, { c2: c2, life: rnd(2.3, 2.7) }); break;
    case 'pistill': sphere(N * 0.75, sp, { trail: 16, tl: 0.4 }); sphere(N * 0.35, sp * 0.45, { c: c2 }); break;
    case 'salut':
      FX.light(p, [1, 1, 1], 900, 0.3); FX.addFlash([1, 1, 1], 2);
      sphere(120, sp * 1.6, () => ({ c: COL.weiss, life: rnd(0.15, 0.6), size: 0.4, crackle: 0.3 })); break;
  }
}

// Fliegende Bombe / Kugel (kollidiert mit Häusern)
const Shells = [];
function shell(p, v, fuse, spec, opts = {}) {
  Shells.push({ p: p.slice(), v: v.slice(), t: 0, fuse, spec, c: opts.c || COL.gold, size: opts.size || 0.3, trail: opts.trail ?? 30, mini: opts.mini, bounces: 0 });
}
function updateShells(dt) {
  for (let i = Shells.length - 1; i >= 0; i--) {
    const s = Shells[i];
    s.t += dt;
    s.v[1] -= 9.81 * SET.gravity * dt * (s.mini ? 0.5 : 1);
    const w = windVec(); s.v[0] += w[0] * dt * 0.25; s.v[2] += w[2] * dt * 0.25;
    const sp = V.len(s.v) * dt;
    if (sp > 0.001 && s.p[1] < 16) {
      const d = V.norm(s.v);
      const near = World.query([s.p[0] - sp - .1, s.p[1] - sp - .1, s.p[2] - sp - .1, s.p[0] + sp + .1, s.p[1] + sp + .1, s.p[2] + sp + .1]);
      const next = V.add(s.p, V.mul(s.v, dt));
      const hit = near.find(b => !b.item && b.box[0] < next[0] && b.box[3] > next[0] && b.box[1] < next[1] && b.box[4] > next[1] && b.box[2] < next[2] && b.box[5] > next[2]);
      if (hit) {
        if (hit.mat === 'glass') { World.fracture(hit, V.mul(d, 4), 1); Snd.glass(hit.p); }
        else {
          // abprallen an der Fläche
          const dx = (s.p[0] < hit.box[0] || s.p[0] > hit.box[3]) ? 0 : (s.p[1] < hit.box[1] || s.p[1] > hit.box[4]) ? 1 : 2;
          if (!s.mini) World.blast(s.p, 9, 0.6);
          s.v[dx] *= -0.45; s.v = V.mul(s.v, 0.7); s.bounces++;
        }
      }
    }
    s.p = V.add(s.p, V.mul(s.v, dt));
    if (s.p[1] < 0.08) { s.p[1] = 0.08; s.v[1] = Math.abs(s.v[1]) * 0.35; s.v[0] *= 0.7; s.v[2] *= 0.7; }
    FX.spark({ p: s.p, c: s.c, life: 0.05, size: s.size * 1.6, g: 0, glow: 4 });
    let tr = s.trail * dt; tr = (tr | 0) + (Math.random() < tr % 1 ? 1 : 0);
    for (let k = 0; k < tr; k++) FX.spark({ p: V.sub(s.p, V.mul(s.v, rnd(dt))), v: V.mul(V.rand(), 0.7), c: s.c, life: rnd(0.2, 0.7), size: s.size * 0.5, g: 2, glow: 1.6 });
    FX.light(s.p, s.c, s.mini ? 1.6 : 3, 0.05);
    if (s.t >= s.fuse) {
      Shells.splice(i, 1);
      if (s.mini) { // kleiner Effekt (Batterie / Römisches Licht)
        burstEffect(s.p, Object.assign({}, s.spec));
      } else burstEffect(s.p, s.spec);
      if (s.p[1] < 9) G_explode(s.p, { power: 55 * (s.spec.size || 1), radius: 2.5 + 1.5 * (s.spec.size || 1), quiet: true }, 'fire');
    }
  }
}

