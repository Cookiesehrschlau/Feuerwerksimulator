'use strict';
// ---------- Oberfläche: HUD, Menüs, Show, Blaupausen, Werkstatt, Eingabe ----------
const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
};
const download = (name, text) => { const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name }); document.body.append(a); a.click(); a.remove(); };
const pickFile = (accept, fn) => { const i = el('input', { type: 'file', accept, onchange: () => i.files[0] && fn(i.files[0]) }); i.click(); };

// ---------- Show-Editor ----------
const Show = (() => {
  let cues = store.get('show', []), playing = false, t = 0, next = 0, rec = false, recT = 0, music = null, musicName = '';
  const sort = () => { cues.sort((a, b) => a.t - b.t); store.set('show', cues); };
  function lookPoint() {
    const h = aim();
    if (h && h.t < 40) return [h.p[0], h.p[2]];
    const d = lookDir(G.pl.yaw, 0); return [G.pl.p[0] + d[0] * 10, G.pl.p[2] + d[2] * 10];
  }
  function groundY(x, z) { const h = World.raycast([x, 30, z], [0, -1, 0], 31); return h ? h.p[1] : 0; }
  return {
    get cues() { return cues; }, get playing() { return playing; }, get rec() { return rec; }, get time() { return t; },
    get musicName() { return musicName; },
    add(time, id) { const [x, z] = lookPoint(); cues.push({ t: time, id, x, z }); sort(); },
    remove(i) { cues.splice(i, 1); sort(); },
    reset() { cues = []; sort(); },
    set(list) { cues = list.filter(c => DEF[c.id] && isFinite(c.t) && isFinite(c.x) && isFinite(c.z)); sort(); },
    setMusic(file) { if (music) music.pause(); music = new Audio(URL.createObjectURL(file)); musicName = file.name; },
    random(length = 60) {
      const [cx, cz] = lookPoint(), right = [Math.cos(G.pl.yaw), -Math.sin(G.pl.yaw)];
      const at = (tt, id, off) => cues.push({ t: +tt.toFixed(1), id, x: cx + right[0] * off, z: cz + right[1] * off });
      cues = [];
      const shells = CATALOG.filter(d => d.id.startsWith('m_')).map(d => d.id);
      const rockets = ['rakete', 'komet', 'doppel', 'pfeif', 'riese'];
      at(0, 'farb', -5); at(0, 'farb', 5);
      for (let tt = 1; tt < length - 14; tt += rnd(0.9, 2.2)) at(tt, Math.random() < 0.6 ? pick(shells) : pick(rockets), rnd(-7, 7));
      at(8, 'c36', 0); at(length * 0.4, 'c49', -3); at(length * 0.55, 'roemer', -6); at(length * 0.55, 'roemer', 6);
      at(length - 16, 'c100', 0);
      for (let i = 0; i < 18; i++) at(length - 9 + i * 0.3, pick(shells), rnd(-9, 9));
      at(length, 'm_titan', 0);
      sort();
    },
    play() {
      if (!cues.length) { UI.toast('Die Show ist noch leer'); return false; }
      playing = true; t = 0; next = 0; rec = false;
      if (music) { music.currentTime = 0; music.play().catch(() => {}); }
      return true;
    },
    stop() { playing = false; if (music) music.pause(); },
    record(on) { rec = on; if (on) { playing = false; recT = G.time; cues = []; } else sort(); },
    onLight(it) { if (rec && !it.show && it.d.id !== 'knoten') cues.push({ t: +(G.time - recT).toFixed(2), id: it.id, x: it.b.p[0], z: it.b.p[2] }); },
    update(dt) {
      if (!playing) return;
      t += dt;
      while (next < cues.length && cues[next].t <= t) {
        const c = cues[next++], d = DEF[c.id];
        if (!d) continue;
        const it = spawnItem(c.id, [c.x, groundY(c.x, c.z) + d.s[1] / 2 + 0.01, c.z], Q.id());
        it.show = true; lightItem(it, 0.05);
      }
      for (const it of Items) if (it.show && it.state === 'spent' && it.t > 2.5) G_remove(it);
      if (next >= cues.length && t > (cues.length ? cues[cues.length - 1].t : 0) + 10) { playing = false; if (music) music.pause(); UI.toast('🎆 Show beendet'); }
    }
  };
})();
const baseLightItem = lightItem;
lightItem = function (it, delay) { const ok = baseLightItem(it, delay); if (ok) Show.onLight(it); return ok; };

// ---------- Blaupausen ----------
const Blueprints = {
  snapshot() {
    const list = Items.filter(i => i.state === 'idle' && !i.gone);
    return {
      map: G.map.id,
      items: list.map(i => ({ id: i.id, p: i.b.p.map(v => +v.toFixed(3)), q: i.b.q.map(v => +v.toFixed(4)), v: i.variant, ch: i.channel })),
      fuses: Fuses.filter(f => !f.lit).map(f => ({ a: list.indexOf(f.a), b: list.indexOf(f.b), t: f.type })).filter(f => f.a >= 0 && f.b >= 0)
    };
  },
  apply(bp) {
    if (!bp || !Array.isArray(bp.items)) { UI.toast('Keine gültige Blaupause'); return; }
    if (bp.map && bp.map !== G.map.id) loadMap(bp.map); else clearFireworks();
    const made = bp.items.map(o => {
      if (!DEF[o.id] || !Array.isArray(o.p) || !Array.isArray(o.q)) return null;
      const it = spawnItem(o.id, o.p, o.q, o.v); it.channel = o.ch || 0; it.b.sleep = true; return it;
    });
    for (const f of bp.fuses || []) if (made[f.a] && made[f.b] && FUSE_TYPES[f.t]) connectFuse(made[f.a], made[f.b], f.t);
    UI.toast('Blaupause geladen: ' + made.filter(Boolean).length + ' Teile');
  },
  all: () => store.get('blueprints', {}),
  save(name) { const a = this.all(); a[name] = this.snapshot(); if (store.set('blueprints', a)) UI.toast('Gespeichert: ' + name); else UI.toast('Speichern geht in diesem Browser nicht – nutze Export'); this.mem = a[name]; },
  quickSave() { this.mem = this.snapshot(); this.save('Schnellspeicher'); },
  quickLoad() { const b = this.all()['Schnellspeicher'] || this.mem; if (b) this.apply(b); else UI.toast('Noch nichts gespeichert'); }
};

// ---------- Bomben-Werkstatt ----------
let customs = store.get('customs', []);
function registerCustom(c) {
  const spec = { fx: c.fx, size: c.size, c1: hexRGB(c.c1), c2: hexRGB(c.c2) };
  mortar(c.id, c.name + ' (Bombe)', spec, 'Eigene');
  rocket(c.id + 'r', c.name + ' (Rakete)', EFFECTS[c.fx] + ' als Rakete', 1.2, spec.c1, { thrust: 32, time: c.time, wob: 0.1, bursts: [spec] });
}
function removeCustom(id) {
  customs = customs.filter(c => c.id !== id); store.set('customs', customs);
  for (const k of [id, id + 'r']) { const i = CATALOG.indexOf(DEF[k]); if (i >= 0) CATALOG.splice(i, 1); for (const it of Items.slice()) if (it.id === k) G_remove(it); delete DEF[k]; }
  G.hot = G.hot.filter(h => DEF[h]); if (!DEF[G.sel]) G.sel = null;
}
customs = customs.filter(c => EFFECTS[c.fx]);
customs.forEach(registerCustom);

// ---------- Aufgaben ----------
const GOALS = [
  ['erst', 'Erster Funke', 'Zünde dein erstes Feuerwerk', () => G.stats.fired >= 1],
  ['rak', 'Raketenstart', 'Starte 10 Raketen', () => G.stats.rocket >= 10],
  ['schnur', 'Verkabelt', 'Lege 5 Zündschnüre', () => G.stats.fuse >= 5],
  ['batt', 'Dauerfeuer', 'Zünde 3 Batterien', () => G.stats.cake >= 3],
  ['bombe', 'Großfeuerwerker', 'Verschieße 15 Kugelbomben', () => G.stats.shell >= 15],
  ['abriss', 'Abrisskommando', 'Zerstöre 25 % einer Map', () => G.stats.maxDestroyed >= 0.25],
  ['total', 'Totalschaden', 'Zerstöre 60 % einer Map', () => G.stats.maxDestroyed >= 0.6],
  ['brand', 'Lagerfeuer deluxe', 'Lass 25 Teile gleichzeitig brennen', () => World.burning >= 25],
];
let goalsDone = store.get('goals', []);

