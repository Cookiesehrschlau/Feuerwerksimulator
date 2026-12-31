'use strict';
// ---------- Katalog ----------
const part = (x, y, z, sx, sy, sz, col, emis = 0, spin = 0, shape = 0) => ({ p: [x, y, z], s: [sx, sy, sz], col, emis, spin, shape });
const tubeP = (x, y, z, d, h, col, emis = 0) => part(x, y, z, d, h, d, col, emis, 0, 1);
const ballP = (x, y, z, sx, sy, sz, col, emis = 0) => part(x, y, z, sx, sy, sz, col, emis, 0, 2);
const coneP = (x, y, z, d, h, col, emis = 0) => part(x, y, z, d, h, d, col, emis, 0, 3);
const red = [0.75, 0.08, 0.06], paper = [0.85, 0.8, 0.68], dark = [0.1, 0.1, 0.12], stick = [0.6, 0.45, 0.25], tube = [0.28, 0.3, 0.34];

const vis = {
  cracker: (s, c = red) => [tubeP(0, 0, 0, 0.1 * s, 0.24 * s, c), tubeP(0, 0.07 * s, 0, 0.104 * s, 0.025 * s, paper), tubeP(0, -0.07 * s, 0, 0.104 * s, 0.025 * s, paper), tubeP(0, 0.15 * s, 0, 0.016, 0.07 * s, paper)],
  rocket: (s, c) => [part(0, -0.22 * s, 0, 0.028, 0.62 * s, 0.028, stick), tubeP(0.06 * s, 0.12 * s, 0, 0.12 * s, 0.34 * s, c), tubeP(0.06 * s, 0.12 * s, 0, 0.124 * s, 0.07 * s, paper), tubeP(0.06 * s, -0.07 * s, 0, 0.07 * s, 0.05 * s, dark), coneP(0.06 * s, 0.36 * s, 0, 0.14 * s, 0.15 * s, dark)],
  cake: (w, h, d, c, c2) => { const l = [part(0, 0, 0, w, h, d, c), part(0, 0, 0, w + 0.012, h * 0.3, d + 0.012, c2)]; const nx = Math.round(w / 0.11), nz = Math.round(d / 0.11); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const x = -w / 2 + w * (i + 0.5) / nx, z = -d / 2 + d * (k + 0.5) / nz; l.push(tubeP(x, h / 2 + 0.008, z, 0.085, 0.03, paper), tubeP(x, h / 2 + 0.014, z, 0.062, 0.026, dark)); } return l; },
  fountain: (s, c) => [tubeP(0, -0.15 * s, 0, 0.32 * s, 0.04 * s, dark), coneP(0, 0.02 * s, 0, 0.3 * s, 0.34 * s, c), tubeP(0, -0.04 * s, 0, 0.21 * s, 0.07 * s, paper), tubeP(0, 0.15 * s, 0, 0.06 * s, 0.05, dark)],
  mortar: (s, c) => [part(0, -0.34 * s, 0, 0.42 * s, 0.07, 0.42 * s, stick), tubeP(0, 0, 0, 0.23 * s, 0.64 * s, tube), tubeP(0, 0.08 * s, 0, 0.245 * s, 0.14 * s, c), tubeP(0, 0.31 * s, 0, 0.25 * s, 0.035 * s, tube), tubeP(0, 0.325 * s, 0, 0.19 * s, 0.012 * s, dark)],
};

const CATS = ['Böller', 'Boden', 'Fontänen', 'Raketen', 'Batterien', 'Mörser & Bomben', 'Spaß', 'Sprengstoff', 'Eigene'];
const CATALOG = [];
const DEF = {};
function def(o) { CATALOG.push(o); DEF[o.id] = o; return o; }

// Nach dem Knall verschwindet der Körper
function cracker(id, name, desc, s, power, radius, col, fuse = 2.2, extra) {
  def(Object.assign({ id, name, cat: 'Böller', desc, s: [0.11 * s, 0.26 * s, 0.11 * s], fuse, vis: vis.cracker(s, col),
    fire(it) { G_explode(it.b.p, { power, radius }, 'normal'); G_remove(it); } }, extra));
}
cracker('mini', 'Mini-Kracher', 'Klein und frech', 0.8, 11, 0.8, red, 1.5);
cracker('boeller', 'Böller', 'Der Klassiker', 1.2, 30, 1.6, red);
cracker('kanonen', 'Kanonenschlag', 'Sprengt Fenster und Zäune', 1.8, 62, 2.6, [0.55, 0.4, 0.2], 3);
cracker('mega', 'Mega-Kracher', 'Reißt Löcher in Wände', 2.8, 130, 3.8, [0.12, 0.12, 0.14], 3.5);
def({ id: 'kette', name: 'Böllerkette', cat: 'Böller', desc: '40 Knaller hintereinander', s: [0.5, 0.08, 0.2], fuse: 1.5,
  vis: Array.from({ length: 12 }, (_, i) => part(-0.22 + i * 0.04, 0, i % 2 ? 0.05 : -0.05, 0.035, 0.035, 0.11, red)),
  run(it, t, dt) { it.acc = (it.acc || 0) + dt; while (it.acc > 0.11) { it.acc -= 0.11; const p = V.add(it.b.p, [rnd(-.5, .5), rnd(0, .3), rnd(-.5, .5)]); G_explode(p, { power: 8, radius: 0.7, small: true }, 'normal'); it.b.v = [rnd(-1.5, 1.5), rnd(0.5, 2.5), rnd(-1.5, 1.5)]; it.b.sleep = false; } if (t > 4.4) G_remove(it); } });

// Boden
def({ id: 'frosch', name: 'Knallfrosch', cat: 'Boden', desc: 'Hüpft knallend herum', s: [0.18, 0.08, 0.12], fuse: 2, vis: [part(0, 0, 0, 0.18, 0.07, 0.12, [0.15, 0.6, 0.2])],
  run(it, t, dt) { it.acc = (it.acc || 0) - dt; if (it.acc <= 0) { it.acc = rnd(0.3, 0.6); it.b.sleep = false; it.b.v = [rnd(-3, 3), rnd(2.5, 4.5), rnd(-3, 3)]; it.b.w = [rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)]; G_explode(it.b.p, { power: 7, radius: 0.6, small: true }, 'normal'); } if (t > 5) G_remove(it); } });
def({ id: 'kreisel', name: 'Bodenkreisel', cat: 'Boden', desc: 'Wirbelt funkensprühend über den Boden', s: [0.24, 0.07, 0.24], fuse: 1.8, vis: [part(0, 0, 0, 0.24, 0.05, 0.07, [0.9, 0.7, 0.1], 0, 1), part(0, 0, 0, 0.07, 0.05, 0.24, [0.1, 0.4, 0.9], 0, 1)],
  start(it) { Snd.hiss(it.b.p, 6, 0.35, 2400); },
  run(it, t, dt) { const a = t * 26; it.spin += dt * 30; for (let k = 0; k < 2; k++) { const an = a + k * Math.PI + rnd(.4); FX.spark({ p: V.add(it.b.p, [Math.cos(an) * .15, .05, Math.sin(an) * .15]), v: [-Math.sin(an) * 7, rnd(0, 2), Math.cos(an) * 7], c: t < 3 ? COL.gold : COL.gruen, life: rnd(.2, .6), size: .12, g: 7, bounce: .4 }); }
    it.b.sleep = false; it.b.v[0] += rnd(-12, 12) * dt; it.b.v[2] += rnd(-12, 12) * dt; if (t > 2 && t < 3.4) it.b.v[1] = 2.5; FX.light(it.b.p, COL.gold, 4, 0.05); if (t > 6) G_spent(it); } });
def({ id: 'bienen', name: 'Bienenschwarm', cat: 'Boden', desc: 'Summende Leuchtbienen in alle Richtungen', s: [0.3, 0.2, 0.3], fuse: 2, vis: [part(0, 0, 0, 0.3, 0.2, 0.3, [0.95, 0.75, 0.05]), part(0, 0, 0, 0.31, 0.06, 0.31, dark)],
  run(it, t, dt) { it.acc = (it.acc || 0) + dt * 24; while (it.acc > 1) { it.acc--; FX.spark({ p: V.add(it.b.p, [0, .2, 0]), v: [rnd(-5, 5), rnd(2, 8), rnd(-5, 5)], c: pick([COL.gelb, COL.orange, COL.gruen]), life: rnd(1.2, 2.4), size: .2, g: -0.5, drag: 1, wander: 45, trail: 14, tl: .25, glow: 3 }); } FX.light(it.b.p, COL.gelb, 4, 0.05); if (Math.random() < dt * 8) Snd.whistle(it.b.p, .25); if (t > 4) G_spent(it); } });
def({ id: 'rauch', name: 'Rauchtopf', cat: 'Boden', desc: 'Dicke bunte Rauchwolke (auch tagsüber toll)', s: [0.16, 0.22, 0.16], fuse: 1.5, variants: ['rot', 'blau', 'gruen', 'lila', 'orange', 'pink'], vis: [part(0, 0, 0, 0.16, 0.22, 0.16, [0.4, 0.4, 0.45])],
  start(it) { Snd.hiss(it.b.p, 4, 0.15, 1200); },
  run(it, t, dt) { const c = COL[it.variant || 'rot']; it.acc = (it.acc || 0) + dt * 16; while (it.acc > 1) { it.acc--; FX.puff(V.add(it.b.p, [0, .25, 0]), [rnd(-.5, .5), rnd(1, 2.4), rnd(-.5, .5)], [c[0] * 3 + .3, c[1] * 3 + .3, c[2] * 3 + .3], rnd(.6, 1.1), rnd(5, 8), .55); } if (t > 14) G_spent(it); } });
def({ id: 'bengal', name: 'Bengalfackel', cat: 'Boden', desc: 'Taucht die Umgebung in farbiges Licht', s: [0.07, 0.4, 0.07], fuse: 1.2, variants: ['rot', 'gruen', 'blau', 'lila', 'gelb', 'weiss'], vis: [part(0, 0, 0, 0.06, 0.4, 0.06, [0.7, 0.15, 0.1]), part(0, -0.2, 0, 0.1, 0.04, 0.1, dark)],
  start(it) { Snd.hiss(it.b.p, 5, 0.2); },
  run(it, t, dt) { const c = COL[it.variant || 'rot'], top = it.at(0, 0.24, 0); it.acc = (it.acc || 0) + dt * 70; while (it.acc > 1) { it.acc--; FX.spark({ p: top, v: [rnd(-.6, .6), rnd(.4, 2), rnd(-.6, .6)], c, life: rnd(.15, .6), size: rnd(.15, .35), g: 1, glow: 3 }); } FX.light(top, c, rnd(16, 20), 0.06); if (Math.random() < dt * 6) FX.puff(top, [0, 1, 0], [.8, .8, .8], .6, 4, .25); if (t > 18) G_spent(it); } });
def({ id: 'wunder', name: 'Wunderkerze', cat: 'Boden', desc: 'Kleine knisternde Sterne', s: [0.03, 0.34, 0.03], fuse: 0.8, vis: [part(0, 0, 0, 0.012, 0.34, 0.012, [.5, .5, .5])],
  run(it, t, dt) { const p = it.at(0, 0.17 - t / 25 * 0.3, 0); it.acc = (it.acc || 0) + dt * 130; while (it.acc > 1) { it.acc--; FX.spark({ p, v: V.mul(V.rand(), rnd(.8, 2.6)), c: [1, .85, .55], life: rnd(.08, .3), size: .045, g: 3, glow: 4 }); } FX.light(p, COL.gold, rnd(2, 3), 0.05); if (t > 20) G_spent(it); } });
def({ id: 'strobo', name: 'Blinkfeuer', cat: 'Boden', desc: 'Grelle Blitze im Takt', s: [0.18, 0.12, 0.18], fuse: 1.5, variants: ['weiss', 'rot', 'blau', 'gruen'], vis: [part(0, 0, 0, 0.18, 0.12, 0.18, [.75, .75, .8])],
  run(it, t, dt) { it.acc = (it.acc || 0) - dt; if (it.acc <= 0) { it.acc = 0.16; const c = COL[it.variant || 'weiss'], p = it.at(0, .12, 0); FX.light(p, c, 45, 0.09); FX.spark({ p, c, life: .06, size: 1.1, g: 0, glow: 6 }); Snd.pop(p); } if (t > 9) G_spent(it); } });
def({ id: 'rad', name: 'Feuerrad', cat: 'Boden', desc: 'Sonnenrad auf einem Pfosten', s: [0.7, 1.3, 0.14], fuse: 2, mass: 6,
  vis: [part(0, -0.2, -0.05, 0.08, 0.9, 0.06, stick), part(0, -0.63, -0.05, 0.6, 0.05, 0.3, stick), part(0, 0.3, 0.02, 0.66, 0.05, 0.05, red, 0, 2), part(0, 0.3, 0.02, 0.05, 0.66, 0.05, red, 0, 2), part(0, 0.3, 0.04, 0.12, 0.12, 0.06, dark, 0, 2)],
  start(it) { Snd.hiss(it.b.p, 8, 0.45, 2800); },
  run(it, t, dt) { const sp = Math.min(t * 6, 15); it.spin += sp * dt; const cs = t < 3 ? COL.gold : t < 6 ? COL.rot : COL.silber;
    for (let k = 0; k < 4; k++) { const a = it.spin + k * TAU / 4; const tip = it.at(Math.cos(a) * .34, .3 + Math.sin(a) * .34, .06); const tan = Q.rot(it.b.q, [Math.sin(a) * 8, -Math.cos(a) * 8, rnd(-.5, 1)]);
      for (let j = 0; j < 3; j++) FX.spark({ p: tip, v: V.mul(tan, rnd(.5, 1)), c: cs, life: rnd(.3, .9), size: .13, g: 6, drag: 1.4, bounce: .4, glow: 2.6 }); }
    FX.light(it.at(0, .3, .3), cs, 14, 0.05); if (t > 8.5) G_spent(it); } });

// Fontänen
function fountain(id, name, desc, s, cfg) {
  def({ id, name, cat: 'Fontänen', desc, s: [0.3 * s, 0.34 * s, 0.3 * s], fuse: 1.8, vis: vis.fountain(s, cfg.body),
    start(it) { Snd.hiss(it.b.p, cfg.dur, 0.4, 2600); if (cfg.crackle) Snd.crackle(it.b.p, cfg.dur, 90); },
    run(it, t, dt) {
      const c = cfg.cols[Math.floor(t / (cfg.dur / cfg.cols.length)) % cfg.cols.length] || cfg.cols[0];
      const top = it.at(0, 0.19 * s, 0), ramp = Math.min(1, t * 1.2) * Math.min(1, (cfg.dur - t) * 0.8);
      it.acc = (it.acc || 0) + dt * cfg.rate * ramp;
      while (it.acc > 1) { it.acc--; const d = Q.rot(it.b.q, [rnd(-cfg.spread, cfg.spread), 1, rnd(-cfg.spread, cfg.spread)]); FX.spark({ p: top, v: V.mul(d, cfg.h * rnd(.55, 1.05)), c, life: rnd(.8, 1.6), size: .13 * Math.sqrt(s), g: 7, drag: .8, glow: 2.8, bounce: .3, crackle: cfg.crackle || 0 }); }
      FX.light(it.at(0, .9 * s, 0), c, 17 * s * ramp * rnd(.85, 1.15), 0.06);
      if (Math.random() < dt * 4) FX.puff(it.at(0, 1.5 * s, 0), [0, 1, 0], [.7, .7, .7], .9, 5, .18);
      if (t > cfg.dur) G_spent(it);
    } });
}
fountain('gold', 'Goldfontäne', 'Warmer Goldregen', 1, { body: [.8, .6, .1], cols: [COL.gold], h: 6, spread: .2, rate: 230, dur: 12 });
fountain('farb', 'Farbfontäne', 'Wechselt alle paar Sekunden die Farbe', 1.1, { body: [.2, .3, .8], cols: [COL.rot, COL.gruen, COL.blau, COL.lila, COL.silber], h: 6.5, spread: .22, rate: 240, dur: 16 });
fountain('knister', 'Knisterfontäne', 'Funken, die nochmal knallen', 1.2, { body: [.5, .1, .5], cols: [COL.gold, COL.silber], h: 6.5, spread: .3, rate: 130, dur: 12, crackle: .5 });
fountain('vulkan', 'Riesenvulkan', 'Meterhoher Funkenvulkan', 2, { body: [.7, .2, .05], cols: [COL.orange, COL.gold, COL.silber], h: 12, spread: .2, rate: 420, dur: 18 });

// Raketen: fliegen entlang ihrer eigenen Achse, prallen an Häusern ab
function rocket(id, name, desc, s, color, cfg) {
  def({ id, name, cat: 'Raketen', desc, s: [0.16 * s, 0.82 * s, 0.16 * s], fuse: 1.6, vis: vis.rocket(s, color), rocket: true,
    start(it) { const b = it.b; b.flying = true; it.dir = Q.rot(b.q, [0, 1, 0]); it.vel = V.mul(it.dir, 4); Snd.launch(b.p); if (cfg.whistle) Snd.whistle(b.p, cfg.time); G_count('rocket'); },
    run(it, t, dt) {
      const b = it.b;
      const w = windVec();
      it.dir = V.norm(V.add(it.dir, [w[0] * dt * .04 + rnd(-cfg.wob, cfg.wob) * dt, dt * 0.12, w[2] * dt * .04 + rnd(-cfg.wob, cfg.wob) * dt]));
      it.vel = V.add(it.vel, V.mul(it.dir, cfg.thrust * dt));
      it.vel[1] -= 9.81 * SET.gravity * dt * 0.5; it.vel = V.mul(it.vel, Math.exp(-0.5 * dt));
      const next = V.add(b.p, V.mul(it.vel, dt));
      let boom = t > cfg.time;
      if (next[1] < 0.1) { next[1] = 0.1; boom = boom || t > 0.3; it.vel[1] = Math.abs(it.vel[1]) * .3; it.dir[1] = Math.abs(it.dir[1]) * .3; }
      if (next[1] < 16 && t > 0.05) {
        const hit = World.query([next[0] - .05, next[1] - .05, next[2] - .05, next[0] + .05, next[1] + .05, next[2] + .05]).find(o => !o.item);
        if (hit) { if (hit.mat === 'glass') World.fracture(hit, V.mul(V.norm(it.vel), 4), 1); else { World.blast(b.p, 14 * s, 0.8); boom = true; next[0] = b.p[0]; next[1] = b.p[1]; next[2] = b.p[2]; } }
      }
      b.p = next;
      const d = V.norm(it.vel), axis = V.cross([0, 1, 0], d), ang = Math.acos(clamp(d[1], -1, 1));
      if (V.len(axis) > 1e-4) { const a = V.norm(axis); b.q = Q.axis(a[0], a[1], a[2], ang); }
      World.refresh(b);
      const tail = V.sub(b.p, V.mul(d, 0.4 * s));
      for (let k = 0; k < 3; k++) FX.spark({ p: V.sub(tail, V.mul(it.vel, rnd(dt))), v: V.add(V.mul(d, -rnd(2, 5)), V.mul(V.rand(), 1)), c: cfg.trail || COL.gold, life: rnd(.2, .8), size: .14 * s, g: 3, glow: 2.5 });
      FX.light(tail, cfg.trail || COL.gold, 6 * s, 0.05);
      if (Math.random() < dt * 25) FX.puff(tail, [0, 0, 0], [.8, .8, .8], .35, 2.5, .25);
      if (boom) {
        const p = b.p.slice();
        for (const spec of cfg.bursts) burstEffect(p, Object.assign({}, spec));
        if (p[1] < 9 || cfg.power) G_explode(p, { power: cfg.power || 30 * s, radius: 2 * s, quiet: true }, 'fire');
        G_remove(it);
      }
    } });
}
rocket('rakete', 'Silvesterrakete', 'Einfach, bunt, schön', 1, [.8, .1, .1], { thrust: 30, time: 1.7, wob: .25, bursts: [{ fx: 'paeonie', size: .6 }] });
rocket('pfeif', 'Pfeifrakete', 'Pfeift beim Steigen', .9, [.9, .6, .1], { thrust: 36, time: 1.5, wob: .5, whistle: true, bursts: [{ fx: 'crackling', size: .55 }] });
rocket('komet', 'Kometenrakete', 'Goldschweif und Trauerweide', 1.3, [.1, .3, .8], { thrust: 30, time: 2.1, wob: .1, bursts: [{ fx: 'weide', size: .9 }] });
rocket('doppel', 'Doppelschlag', 'Zwei Effekte auf einmal', 1.3, [.1, .6, .2], { thrust: 32, time: 1.9, wob: .15, bursts: [{ fx: 'ring', size: .9, c1: COL.gruen }, { fx: 'pistill', size: .6 }] });
rocket('riese', 'Riesenrakete', 'Die ganz Große', 2.1, [.5, .1, .7], { thrust: 34, time: 2.5, wob: .06, bursts: [{ fx: 'brokat', size: 1.5 }, { fx: 'paeonie', size: .8 }] });
rocket('chaos', 'Chaosrakete', 'Fliegt, wohin sie will', 1, [.9, .1, .6], { thrust: 26, time: 2.2, wob: 7, whistle: true, bursts: [{ fx: 'strobo', size: .6 }] });
rocket('spreng', 'Sprengkopf-Rakete', 'Zum Abreißen: Explosion beim Aufprall', 1.8, [.15, .15, .15], { thrust: 30, time: 3, wob: .05, power: 160, bursts: [{ fx: 'salut', size: 1 }] });

// Römische Lichter & Mine
function roman(id, name, desc, cols, fxs) {
  def({ id, name, cat: 'Batterien', desc, s: [0.09, 0.7, 0.09], fuse: 1.8, vis: [part(0, 0, 0, 0.08, 0.7, 0.08, cols[0].map(c => c * .7)), part(0, 0.1, 0, 0.09, 0.1, 0.09, paper), part(0, -0.36, 0, 0.24, 0.04, 0.24, stick)],
    run(it, t, dt) { it.acc = (it.acc ?? 0.8) + dt; if (it.acc > 0.85 && it.shots !== 8) { it.acc = 0; it.shots = (it.shots || 0) + 1; const d = Q.rot(it.b.q, [rnd(-.04, .04), 1, rnd(-.04, .04)]); const c = cols[it.shots % cols.length]; const p = it.at(0, .4, 0); shell(p, V.mul(d, 19), rnd(1, 1.3), { fx: fxs, size: .28, c1: c }, { c, mini: true, size: .34, trail: 45 }); Snd.thump(p); FX.light(p, c, 25, .2); } if (it.shots >= 8 && it.acc > 1.4) G_spent(it); } });
}
roman('roemer', 'Römisches Licht', '8 Leuchtkugeln nacheinander', [COL.rot, COL.gruen, COL.blau, COL.gelb], 'crackling');
roman('roemer2', 'Römisches Licht Deluxe', '8 Kugeln, die zerplatzen', [COL.lila, COL.tuerkis, COL.pink, COL.silber], 'paeonie');

// Batterien
function cake(id, name, desc, w, d, c1, c2, shots, gap, pattern, effects, finale, power = 1) {
  def({ id, name, cat: 'Batterien', desc, s: [w, 0.26, d], fuse: 2.2, mass: 5, vis: vis.cake(w, 0.26, d, c1, c2),
    start() { G_count('cake'); },
    run(it, t, dt) {
      it.shots = it.shots || 0; it.acc = (it.acc ?? gap) + dt;
      const fin = finale && it.shots > shots * 0.72;
      const g = fin ? gap * 0.3 : gap;
      while (it.acc >= g && it.shots < shots) {
        it.acc -= g; const i = it.shots++;
        let tx = 0, tz = rnd(-.03, .03);
        if (pattern === 'faecher') tx = Math.sin(i * 0.75) * 0.42;
        else if (pattern === 'zickzack') tx = (i % 2 ? 1 : -1) * 0.3;
        else if (pattern === 'v') { tx = (i % 2 ? 1 : -1) * 0.35; }
        else tx = rnd(-.08, .08);
        const dir = V.norm(Q.rot(it.b.q, [tx, 1, tz]));
        const p = it.at(rnd(-w / 3, w / 3), 0.17, rnd(-d / 3, d / 3));
        const fx = effects[Math.floor(i / 4) % effects.length], col = BRIGHT[(Math.floor(i / 3) * 4 + 1) % BRIGHT.length];
        shell(p, V.mul(dir, 23 * power * rnd(.95, 1.05)), rnd(1.15, 1.35), { fx, size: (fin ? .55 : .4) * power, c1: col }, { c: fin ? COL.silber : COL.gold, size: .22 });
        Snd.thump(p); FX.light(p, COL.gold, 30, .16); FX.puff(p, [dir[0] * 2, 2, dir[2] * 2], [.8, .8, .8], .4, 3, .3);
        it.b.sleep = false; it.b.v[1] += 0.15;
      }
      if (it.shots >= shots && it.acc > 2) G_spent(it);
    } });
}
cake('c16', 'Batterie „Funkelspaß“ 16', '16 Schuss Päonien', .46, .46, [.8, .15, .1], [.95, .8, .2], 16, .7, 'gerade', ['paeonie', 'strobo']);
cake('c36', 'Batterie „Pfauenfächer“ 36', 'Breiter Fächer', .7, .5, [.1, .35, .75], [.9, .9, .9], 36, .42, 'faecher', ['chrysantheme', 'paeonie', 'crackling'], true);
cake('c49', 'Batterie „Zickzack“ 49', 'Links, rechts, links…', .7, .7, [.15, .55, .25], [.95, .9, .2], 49, .34, 'zickzack', ['farbwechsel', 'ring', 'crossette'], true);
cake('c25', 'Batterie „Goldregen“ 25', 'Weiden und Brokat', .6, .6, [.25, .15, .05], [1, .7, .2], 25, .8, 'v', ['weide', 'brokat', 'kamuro'], true, 1.15);
cake('c100', 'Verbund „Großfinale“ 120', 'Alles, was geht', 1.1, .8, [.1, .08, .12], [.85, .2, .6], 120, .26, 'faecher', ['paeonie', 'chrysantheme', 'strobo', 'crossette', 'brokat', 'ring', 'pistill', 'herz'], true, 1.1);
def({ id: 'mine', name: 'Feuertopf (Mine)', cat: 'Batterien', desc: 'Schießt eine ganze Ladung Sterne hoch', s: [0.3, 0.4, 0.3], fuse: 2, vis: [part(0, 0, 0, 0.3, 0.4, 0.3, [.55, .1, .5]), part(0, .21, 0, .2, .02, .2, dark)],
  fire(it) { const p = it.at(0, .25, 0); Snd.bang(p, .8); FX.light(p, COL.pink, 120, .8); for (let i = 0; i < 260; i++) { const d = Q.rot(it.b.q, [rnd(-.3, .3), 1, rnd(-.3, .3)]); FX.spark({ p, v: V.mul(d, rnd(9, 24)), c: i % 3 ? COL.pink : COL.tuerkis, life: rnd(1.2, 2.4), size: .24, g: 6, drag: 1, crackle: .2, trail: i % 4 ? 0 : 20, glow: 3 }); } G_spent(it); } });

// Mörser & Kugelbomben
function shellColors(spec) { return { fx: spec.fx, size: spec.size, c1: spec.c1 || pick(BRIGHT), c2: spec.c2 || pick(BRIGHT) }; }
function fireShell(it, spec) {
  const p = it.at(0, 0.36, 0), dir = Q.rot(it.b.q, [0, 1, 0]);
  const k = spec.size || 1;
  shell(p, V.mul(dir, 24 + 7 * k), 1.6 + 0.35 * k, shellColors(spec), { size: .26 * k });
  Snd.thump(p); Snd.whistle(p, 1.1);
  FX.light(p, COL.orange, 90, .3);
  for (let i = 0; i < 60; i++) FX.spark({ p, v: V.add(V.mul(dir, rnd(4, 14)), V.mul(V.rand(), 2)), c: COL.orange, life: rnd(.1, .5), size: .16, g: 6, glow: 3 });
  for (let i = 0; i < 6; i++) FX.puff(p, [dir[0] * rnd(1, 4), dir[1] * rnd(1, 4), dir[2] * rnd(1, 4)], [.85, .85, .85], .6, rnd(3, 6), .4);
  G_count('shell');
}
function mortar(id, name, spec, cat = 'Mörser & Bomben', band) {
  const s = 0.8 + (spec.size || 1) * 0.3;
  return def({ id, name, cat, desc: EFFECTS[spec.fx] + ' · Größe ' + (spec.size || 1).toFixed(1), s: [0.42 * s, 0.72 * s, 0.42 * s], fuse: 2, mass: 4, vis: vis.mortar(s, band || spec.c1 || pick(BRIGHT)),
    fire(it) { fireShell(it, spec); G_spent(it); } });
}
for (const [fx, name] of Object.entries(EFFECTS)) mortar('m_' + fx, name, { fx, size: ['brokat', 'weide', 'kamuro', 'salut'].includes(fx) ? 1.5 : 1.2 });
mortar('m_titan', 'Titanbombe', { fx: 'kamuro', size: 2.6 });
def({ id: 'rack', name: 'Mörser-Rack (6 Rohre)', cat: 'Mörser & Bomben', desc: '6 zufällige Bomben nacheinander', s: [1.3, 0.62, 0.3], fuse: 2.2, mass: 9,
  vis: [part(0, -0.28, 0, 1.3, 0.06, 0.32, stick), ...Array.from({ length: 6 }, (_, i) => part(-0.53 + i * 0.212, 0.02, 0, 0.15, 0.56, 0.15, tube)), part(0, -0.05, 0.1, 1.3, 0.08, 0.03, stick)],
  run(it, t, dt) { it.acc = (it.acc ?? 0.9) + dt; it.shots = it.shots || 0; if (it.acc > 0.9 && it.shots < 6) { it.acc = 0; const x = -0.53 + it.shots * 0.212, at = it.at; const save = it.at; it.at = (a, b, c) => save(a + x, b - 0.05, c); fireShell(it, { fx: pick(Object.keys(EFFECTS)), size: rnd(1, 1.5) }); it.at = at; it.shots++; } if (it.shots >= 6 && it.acc > 1) G_spent(it); } });

// Spaß
def({ id: 'konfetti', name: 'Konfettikanone', cat: 'Spaß', desc: 'Bunte Schnipsel', s: [0.18, 0.6, 0.18], fuse: 0.6, vis: [part(0, 0, 0, .16, .6, .16, [.9, .9, .92]), part(0, -.15, 0, .175, .1, .175, [.9, .2, .5])],
  fire(it) { const p = it.at(0, .32, 0), d = Q.rot(it.b.q, [0, 1, 0]); Snd.thump(p); for (let i = 0; i < 500; i++) FX.spark({ p, v: V.add(V.mul(d, rnd(3, 16)), V.mul(V.rand(), 3)), c: pick(BRIGHT), life: rnd(4, 8), size: .08, g: 1.6, drag: 1.7, wander: 7, glow: .9, shrink: 0 }); G_spent(it); } });
def({ id: 'laterne', name: 'Himmelslaterne', cat: 'Spaß', desc: 'Schwebt ruhig nach oben', s: [0.5, 0.6, 0.5], fuse: 1.5, mass: .3, vis: [part(0, .03, 0, .5, .52, .5, [1, .55, .2], 1.3), part(0, -.26, 0, .2, .05, .2, dark), part(0, .31, 0, .36, .04, .36, [1, .45, .15], 1)],
  start(it) { it.b.flying = true; },
  run(it, t, dt) { const b = it.b, w = windVec(); b.p = [b.p[0] + (w[0] * .5 + Math.sin(t + it.seed) * .15) * dt, b.p[1] + Math.min(1.3, t * .4) * dt, b.p[2] + w[2] * .5 * dt]; b.q = [0, 0, 0, 1]; World.refresh(b); FX.light(b.p, [1, .5, .15], rnd(7, 9), .06); FX.spark({ p: V.add(b.p, [0, -.24, 0]), c: COL.orange, life: .15, size: .22, g: -2, glow: 3 }); if (t > 60 || b.p[1] > 70) G_remove(it); } });
def({ id: 'ufo', name: 'UFO-Kreisel', cat: 'Spaß', desc: 'Dreht sich und hebt ab', s: [0.6, 0.12, 0.6], fuse: 1.8, vis: [part(0, 0, 0, .6, .04, .08, [.2, .8, .3], 0, 1), part(0, 0, 0, .08, .04, .6, [.2, .8, .3], 0, 1), part(0, .03, 0, .18, .08, .18, [.8, .8, .85])],
  start(it) { it.b.flying = true; Snd.hiss(it.b.p, 4, .4, 1800); },
  run(it, t, dt) { const b = it.b; it.spin += dt * (10 + t * 12); b.p = [b.p[0] + Math.sin(t * 2 + it.seed) * dt * 1.5, b.p[1] + (t < .8 ? 1 : 6) * dt, b.p[2] + Math.cos(t * 1.7 + it.seed) * dt * 1.5]; World.refresh(b); for (let k = 0; k < 4; k++) { const a = it.spin + k * TAU / 4; FX.spark({ p: V.add(b.p, [Math.cos(a) * .32, 0, Math.sin(a) * .32]), v: [-Math.sin(a) * 4, -1, Math.cos(a) * 4], c: k % 2 ? COL.gruen : COL.lila, life: rnd(.4, .9), size: .16, g: 2, glow: 3 }); } FX.light(b.p, COL.gruen, 9, .05); if (t > 3.6) { burstEffect(b.p.slice(), { fx: 'crackling', size: .6 }); G_remove(it); } } });
def({ id: 'leucht', name: 'Leuchtkugel am Fallschirm', cat: 'Spaß', desc: 'Langsam sinkendes rotes Signallicht', s: [0.14, 0.3, 0.14], fuse: 1, vis: [part(0, 0, 0, .12, .3, .12, [.9, .35, .05])],
  fire(it) { const p = it.at(0, .2, 0); Snd.thump(p); const st = { p: V.add(p, [rnd(-6, 6), 40, rnd(-6, 6)]) }; shell(p, [0, 30, 0], 1.6, { fx: 'ring', size: .2, c1: COL.rot }, { c: COL.rot }); for (let i = 0; i < 240; i++) G_later(1.6 + i * 0.08, () => { const w = windVec(), q = [st.p[0] + w[0] * i * .04, st.p[1] - i * .12, st.p[2] + w[2] * i * .04]; FX.light(q, COL.rot, 60, .12); FX.spark({ p: q, c: COL.rot, life: .12, size: 1.1, g: 0, glow: 5 }); if (i % 6 === 0) FX.puff(q, [0, 1, 0], [.8, .8, .8], .8, 5, .3); }); G_spent(it); } });

// Sprengstoff
def({ id: 'dynamit', name: 'Dynamitbündel', cat: 'Sprengstoff', desc: 'Comic-Sprengsatz: ein Haus wackelt', s: [0.24, 0.34, 0.24], fuse: 4, mass: 2,
  vis: [...[[-.07, -.04], [.07, -.04], [0, .07], [0, -.0]].map(([x, z]) => tubeP(x, 0, z, .11, .34, red)), part(0, 0, 0, .25, .06, .22, dark), part(0, .21, 0, .02, .1, .02, paper)],
  fire(it) { G_explode(it.b.p, { power: 260, radius: 5.5 }, 'fire'); G_remove(it); } });
def({ id: 'gas', name: 'Gasflasche', cat: 'Sprengstoff', desc: 'Feuerball mit Brandgefahr', s: [0.36, 0.8, 0.36], fuse: 3, mass: 8, vis: [tubeP(0, -.06, 0, .38, .64, [.55, .6, .65]), ballP(0, .26, 0, .38, .2, .38, [.55, .6, .65]), tubeP(0, .34, 0, .18, .08, [.4, .42, .45]), part(0, .41, 0, .08, .07, .08, [.8, .1, .1])],
  fire(it) { G_explode(it.b.p, { power: 200, radius: 6.5, fireball: true }, 'fire'); G_remove(it); } });
def({ id: 'fass', name: 'Pulverfass', cat: 'Sprengstoff', desc: 'Kettenreaktionen garantiert', s: [0.6, 0.85, 0.6], fuse: 3.5, mass: 12, vis: [tubeP(0, 0, 0, .62, .85, [.45, .26, .12]), tubeP(0, .24, 0, .65, .07, dark), tubeP(0, -.24, 0, .65, .07, dark)],
  fire(it) { G_explode(it.b.p, { power: 340, radius: 7 }, 'fire'); G_remove(it); } });
def({ id: 'abriss', name: 'Abrissbombe XXL', cat: 'Sprengstoff', desc: 'Legt den halben Platz in Schutt', s: [0.8, 0.8, 0.8], fuse: 6, mass: 30, vis: [ballP(0, 0, 0, .82, .82, .82, dark), tubeP(0, .42, 0, .22, .1, tube), tubeP(0, .52, 0, .04, .16, paper)],
  run(it, t) { if (t > 0.01) { G_explode(it.b.p, { power: 900, radius: 13, fireball: true, mushroom: true }, 'fire'); G_remove(it); } } });
def({ id: 'knoten', name: 'Zündverteiler', cat: 'Spaß', desc: 'Teilt eine Zündschnur auf mehrere auf', s: [0.16, 0.1, 0.16], fuse: 0.05, mass: 1, vis: [part(0, 0, 0, .16, .1, .16, [.95, .8, .1]), part(0, .06, 0, .06, .03, .06, dark)],
  run(it, t) { if (t > 3) G_spent(it); } });

