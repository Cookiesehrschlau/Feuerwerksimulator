'use strict';
// ---------- XXL: Atombombe, Kühlboxen, Zündschnur-Artikel, Icons ----------
SET.debrisMax = Math.max(SET.debrisMax, 2600);
CATS.unshift('XXL', 'Zündschnüre');
def({ id: 'zs_langsam', name: 'Zündschnur langsam', cat: 'Zündschnüre', desc: '0,25 m/s · zwei Feuerwerke anklicken', fuseType: 0, s: [.3, .08, .3], vis: [ballP(0, 0, 0, .3, .3, .1, [.15, .7, .25]), ballP(0, 0, .06, .1, .1, .05, dark)] });
def({ id: 'zs_schnell', name: 'Zündschnur schnell', cat: 'Zündschnüre', desc: '2,5 m/s · zwei Feuerwerke anklicken', fuseType: 2, s: [.3, .08, .3], vis: [ballP(0, 0, 0, .3, .3, .1, [.85, .15, .1]), ballP(0, 0, .06, .1, .1, .05, dark)] });
def({ id: 'atom', name: 'XXL-Atombombe', cat: 'XXL', desc: 'Sirene, Nacht, Riesenpilz', s: [1.1, 2.4, 1.1], fuse: 8, mass: 80,
  vis: [tubeP(0, -.1, 0, 1.05, 1.5, [.24, .3, .2]), ballP(0, .7, 0, 1.05, 1.1, 1.05, [.24, .3, .2]), tubeP(0, .1, 0, 1.09, .22, [1, .8, .05], .6), part(0, -.95, 0, 1.4, .5, .1, dark), part(0, -.95, 0, .1, .5, 1.4, dark), ballP(0, .1, .52, .25, .25, .08, red, 2)],
  start(it) { SET.dayTime = 0; for (let i = 0; i < 6; i++) G_later(i * 1.2, () => Snd.whistle(it.b.p, 1.1)); UI.toast('☢ Atombombe scharf – lauf!'); },
  fire(it) {
    const p = it.b.p.slice(); G_remove(it);
    FX.addFlash([1, .97, .9], 3);
    G_explode(p, { power: 2600, radius: 34, fireball: true }, 'fire');
    for (let i = 0; i < 40; i++) G_later(i * .09, () => { // Pilz: Stiel, dann Kappe
      const h = i * .8, cap = i > 26, R0 = cap ? 11 : 2.5;
      for (let k = 0; k < 14; k++) { const a = rnd(TAU), d = rnd(R0), q = [p[0] + Math.cos(a) * d, p[1] + h * (cap ? .4 : 1) + (cap ? 17 : 0), p[2] + Math.sin(a) * d];
        FX.spark({ p: q, v: [Math.cos(a) * (cap ? 3 : .5), rnd(1, 3), Math.sin(a) * (cap ? 3 : .5)], c: [1, rnd(.25, .8), .05], life: rnd(1.5, 4), size: rnd(1.2, 3), g: -.3, drag: .6, glow: 3 });
        if (k < 3) FX.puff(q, [0, 1.5, 0], [.45, .35, .3], rnd(3, 5), rnd(8, 13), .5); }
      FX.light([p[0], p[1] + h, p[2]], [1, .55, .2], 500, .5);
    });
    for (let w = 0; w < 30; w++) G_later(w * .05, () => { for (let k = 0; k < 90; k++) { const a = k / 90 * TAU, d = 2 + w * 2; FX.spark({ p: [p[0] + Math.cos(a) * d, .4, p[2] + Math.sin(a) * d], c: [1, .85, .6], life: .25, size: .8, g: 0, glow: 3 }); } G.shake = .6; });
    for (let i = 1; i <= 4; i++) G_later(i * .45, () => Snd.bang(p, 2.8));
  } });
function coolbox(id, name, k, col) {
  def({ id, name, cat: 'XXL', desc: 'Hebt ab und explodiert riesig und hell', s: [1.5 * k, 1.1 * k, 1 * k], fuse: 3, mass: 25 * k,
    vis: [part(0, -.1 * k, 0, 1.5 * k, .85 * k, 1 * k, col), part(0, .42 * k, 0, 1.56 * k, .2 * k, 1.06 * k, [.95, .95, .95]), part(0, .58 * k, 0, .7 * k, .09 * k, .12 * k, dark), part(0, .15 * k, .52 * k, .22 * k, .25 * k, .06 * k, dark)],
    start(it) { it.b.flying = true; Snd.hiss(it.b.p, 3, .6, 1800); Snd.whistle(it.b.p, 2); },
    run(it, t, dt) {
      const b = it.b; b.p[1] += (3 + t * 9) * dt; b.p[0] += Math.sin(t * 5) * dt; b.q = Q.axis(0, 1, 0, t * 4); World.refresh(b);
      for (let i = 0; i < 12; i++) FX.spark({ p: it.at(rnd(-.6, .6) * k, -.6 * k, rnd(-.4, .4) * k), v: [rnd(-1, 1), -rnd(4, 9), rnd(-1, 1)], c: [1, rnd(.5, .9), .2], life: rnd(.3, .9), size: .3 * k, g: 3, glow: 4 });
      FX.light(b.p, [1, .6, .2], 40, .06);
      if (t < 2.8) return;
      const p = b.p.slice(); G_remove(it); FX.addFlash([1, 1, 1], 2); G_explode(p, { power: 500 * k, radius: 12 * k, fireball: true }, 'fire');
      ['chrysantheme', 'brokat', 'salut'].forEach((fx, i) => G_later(i * .3, () => burstEffect(p, { fx, size: (3 - i * .5) * k })));
      for (let i = 0; i < 40; i++) { const f = World.addBody({ p: V.add(p, V.mul(V.rand(), k)), s: [.3, .2, .25], mat: 'paint', col: i % 3 ? col.slice() : [.95, .95, .95] }); f.frag = true; f.v = V.mul(V.rand(), rnd(6, 16)); f.w = [rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)]; }
    } });
}
coolbox('kuehlbox', 'Riesen-Kühlbox', 1.3, [.1, .35, .85]);
coolbox('kuehlbox_xxl', 'Mega-Kühlbox', 2.2, [.85, .1, .1]);
const iconCache = {};
function itemIcon(d) {
  if (d.icon) return el('i', {}, d.icon);
   // Frontansicht des 3D-Modells als Bild
  if (!iconCache[d.id]) {
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
    const vs = Array.isArray(d.vis) && d.vis.length ? d.vis.slice() : [{ p: [0, 0, 0], s: d.s, col: [.8, .5, .2] }];
    const m = Math.max(...vs.map(q => Math.max(Math.abs(q.p[0]) + q.s[0] / 2, Math.abs(q.p[1]) + q.s[1] / 2)), .01), z = 44 / m;
    for (const q of vs.sort((a, b) => a.p[2] - b.p[2])) {
      const col = q.col || q.c || [.8, .5, .2], w = Math.max(3, q.s[0] * z), h = Math.max(3, q.s[1] * z), x = 48 + q.p[0] * z, y = 48 - q.p[1] * z;
      g.fillStyle = `rgb(${col.map(v => Math.min(255, v * 255 + 20) | 0)})`; g.beginPath();
      if (q.shape === 2) g.ellipse(x, y, w / 2, h / 2, 0, 0, TAU); else if (q.shape === 3) { g.moveTo(x, y - h / 2); g.lineTo(x + w / 2, y + h / 2); g.lineTo(x - w / 2, y + h / 2); } else g.roundRect(x - w / 2, y - h / 2, w, h, 2);
      g.fill();
    }
    iconCache[d.id] = c.toDataURL();
  }
  return el('img', { src: iconCache[d.id], alt: '' });
}

TOOLS.forEach((t, i) => { if (i) def({ id: 't_' + t.id, name: t.name, cat: 'Werkzeuge', desc: t.help, toolIndex: i, icon: t.icon, s: [.2, .2, .2], vis: [] }); });
CATS.push('Werkzeuge');

cracker('donner', 'Donnerschlag', 'Tiefer Riesenknall', 2.2, 95, 3.2, [.1, .2, .6]);
cracker('riese', 'Riesenböller', 'Sehr groß, sehr laut', 3.6, 220, 5.5, [.7, .05, .05], 4);
cracker('monster', 'Monsterböller', 'Räumt ein halbes Haus ab', 4.8, 420, 8, [.08, .08, .08], 5);
cracker('blitz', 'Blitzknaller', 'Greller weißer Blitz', 1.5, 40, 2, [.85, .85, .9], 2, { fire(it) { FX.addFlash([1, 1, 1], 1.6); G_explode(it.b.p, { power: 40, radius: 2 }, 'normal'); G_remove(it); } });
cracker('dreifach', 'Dreifachschlag', 'Knallt dreimal', 2, 70, 2.8, [.9, .6, .05], 2.5, { fire(it) { const p = it.b.p.slice(); G_remove(it); for (let i = 0; i < 3; i++) G_later(i * .35, () => G_explode(V.add(p, [rnd(-1, 1), 0, rnd(-1, 1)]), { power: 80, radius: 3 }, 'normal')); } });
cracker('cluster', 'Streubombe', 'Verteilt zwölf Knaller', 3, 90, 3, [.2, .45, .2], 3, { fire(it) { const p = it.b.p.slice(); G_remove(it); G_explode(p, { power: 90, radius: 3 }, 'fire'); for (let i = 0; i < 12; i++) G_later(rnd(.2, 1.4), () => G_explode(V.add(p, [rnd(-6, 6), rnd(0, 2), rnd(-6, 6)]), { power: 45, radius: 2.2 }, 'normal')); } });
mortar('m_mega', 'Mega-Kugelbombe', { fx: 'chrysantheme', size: 3.2 });
mortar('m_gold', 'Goldriese', { fx: 'brokat', size: 3 });
mortar('m_donner', 'Donnerbombe', { fx: 'salut', size: 3 });

const baseBurst = burstEffect;
burstEffect = function (p, o) {
  baseBurst(p, o);
  const k = o.size || 1, at = p.slice(), col = o.c2 || pick(BRIGHT), n = SET.gfx === 'niedrig' ? .4 : 1;
  for (let i = 0; i < 24 * n; i++) FX.spark({ p: at, v: V.mul(V.rand(), rnd(1, 4)), c: [1, .97, .85], life: rnd(.2, .55), size: .55 * k, drag: 3, g: 0, glow: 5 });
  G_later(.45, () => { for (let i = 0; i < 90 * n; i++) FX.spark({ p: at, v: V.mul(V.rand(), rnd(5, 12) * Math.sqrt(k)), c: i % 3 ? col : [1, .85, .45], life: rnd(1.8, 3.4), size: rnd(.09, .18) * Math.sqrt(k), drag: 1.7, g: 1.6, glow: 4 }); FX.light(at, col, 70 * k, .9); });
  G_later(1.4, () => { for (let i = 0; i < 40 * n; i++) FX.spark({ p: V.add(at, V.mul(V.rand(), rnd(3, 9) * Math.sqrt(k))), c: [1, 1, 1], life: rnd(.08, .3), size: .3, g: 1, glow: 6 }); Snd.pop(at); });
};

