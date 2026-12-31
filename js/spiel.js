'use strict';
// ---------- Spielablauf, Spieler, Werkzeuge ----------
const G = {
  map: null, running: false, menu: null, time: 0, slow: false, pause: false, hideUI: false,
  pl: { p: [0, 0, 9], v: [0, 0, 0], yaw: 0, pitch: 0.05, fly: false, ground: true },
  cam: [0, 1.65, 9], camYaw: 0, camPitch: 0, camMode: 0, shake: 0,
  tool: 0, sel: null, hot: [], variant: null,
  fuseType: 1, fuseStart: null, channel: 1, grab: null, rot: 0, tilt: 0,
  keys: {}, later: [], stats: { fired: 0, rocket: 0, shell: 0, cake: 0, fuse: 0, blasts: 0, maxDestroyed: 0 },
  placed: []
};
const TOOLS = [
  { id: 'place', name: 'Aufstellen', icon: '📦', help: 'Klick: hinstellen · Rechtsklick: anzünden · Mausrad: Inventar · R: drehen · X: neigen · G: angezündet werfen' },
  { id: 'lighter', name: 'Feuerzeug', icon: '🔥', help: 'Klick: anzünden (Feuerwerk oder brennbares Holz/Stoff)' },
  { id: 'fuse', name: 'Zündschnur', icon: '🧵', help: 'Klick auf 1. und 2. Feuerwerk · Mausrad: Schnurtyp · Rechtsklick: abbrechen' },
  { id: 'grab', name: 'Greifen', icon: '✋', help: 'Klick: aufheben/ablegen · Rechtsklick: werfen · Mausrad: drehen · X: neigen' },
  { id: 'erase', name: 'Löschen', icon: '🧹', help: 'Klick: Feuerwerk oder Trümmerteil entfernen · Rechtsklick: Hausteil abreißen' },
  { id: 'remote', name: 'Fernzünder', icon: '📡', help: 'Klick: Feuerwerk auf Kanal legen · Rechtsklick: Kanal zünden · Mausrad: Kanal · Enter: alle Kanäle' },
  { id: 'hammer', name: 'Vorschlaghammer', icon: '🔨', help: 'Klick: auf ein Teil hauen' },
];

// Brücken, die andere Module aufrufen
function G_camPos() { return G.cam; }
function G_timeScale() { return G.pause ? 0 : G.speed || 1; }
function G_later(t, fn) { G.later.push({ t, fn }); }
function G_lampFactor() { return SET.dayTime < 0.5 ? 1 : 0.15; }
function G_count(k) { G.stats[k] = (G.stats[k] || 0) + 1; }
function G_remove(it) { if (it.gone) return; it.gone = true; World.destroy(it.b); if (G.grab === it) G.grab = null; if (G.fuseStart === it) G.fuseStart = null; }
function G_spent(it) { it.state = 'spent'; it.t = 0; it.b.flying = false; }

// Bildschirmwackeln: Stärke und Reichweite wachsen mit der Explosion, die Druckwelle kommt leicht verzögert
function G_shake(p, power, radius = 2) {
  const d = V.dist(G.cam, p), k = Math.sqrt(power / 30);
  const nah = radius * 1.3 + 2, weit = nah + 3 + Math.pow(power, 0.78) * 0.35;
  const f = d <= nah ? 1 : Math.pow(clamp(1 - (d - nah) / (weit - nah), 0, 1), 1.7);
  const a = Math.min(1, 0.22 + 0.17 * k) * f;
  if (a < 0.02) return;
  const stoss = () => {
    if (a >= G.shake * 0.7) G.shakeDec = clamp(6.5 - k * 0.7, 1.8, 6); // Große beben länger nach
    G.shake = Math.min(1, Math.max(G.shake, a) + Math.min(G.shake, a) * 0.25);
  };
  if (d > 10) G_later(Math.min(0.5, d / 170), stoss); else stoss();
}

let boomStamp = -1, boomN = 0;
function G_explode(pos, o, kind) {
  const stamp = performance.now() / 50 | 0; if (stamp !== boomStamp) { boomStamp = stamp; boomN = 0; }
  if (++boomN > 3) { const q = pos.slice(); G_later(rnd(.06, .3), () => G_explode(q, o, kind)); return; }
  scareNPCs(pos, o);
  const p = [pos[0], Math.max(0.05, pos[1]), pos[2]];
  const k = Math.pow(o.power / 30, 0.5);
  G.stats.blasts++;
  if (!o.quiet) {
    if (o.small) Snd.pop(p); else Snd.bang(p, clamp(k * 0.75, 0.3, 2.8));
    FX.light(p, [1, 0.72, 0.38], Math.min(600, 22 * k * k + 14), 0.22 + k * 0.1);
    FX.spark({ p, c: [1, .8, .5], life: 0.09, size: 0.8 * o.radius, g: 0, glow: 3 });
    if (!o.small && o.power > 60) FX.addFlash([1, 0.8, 0.5], Math.min(1.5, k * 0.3));
    const n = o.small ? 16 : Math.min(260, 30 + o.power);
    for (let i = 0; i < n; i++) FX.spark({ p, v: V.mul(V.rand(), rnd(3, 6 + k * 6)), c: [1, rnd(.4, .9), rnd(.1, .4)], life: rnd(.15, .7), size: rnd(.05, .14), g: 8, drag: 2, bounce: .4, glow: 3, trail: (!o.small && i % 12 === 0) ? 25 : 0 });
    const smokeN = o.small ? 1 : Math.min(28, 4 + k * 6);
    for (let i = 0; i < smokeN; i++) FX.puff(V.add(p, V.mul(V.rand(), o.radius * .25)), V.mul(V.rand(), rnd(.5, 1.5 + k)), [.6, .57, .55], rnd(.5, .8 + k * .5), rnd(3, 7), .42);
  }
  if (o.fireball) for (let i = 0; i < 160; i++) FX.spark({ p: V.add(p, V.mul(V.rand(), 1)), v: V.mul(V.rand(), rnd(1, 7)), c: [1, rnd(.25, .6), .05], life: rnd(.4, 1.3), size: rnd(.7, 1.5), g: -2.5, drag: 2.4, glow: 1.5 });
  if (o.mushroom) for (let i = 0; i < 120; i++) G_later(rnd(0, 1.6), () => { const up = rnd(0, 1); FX.puff([p[0] + rnd(-1.5, 1.5), p[1] + up * 2, p[2] + rnd(-1.5, 1.5)], [rnd(-2, 2), 3 + up * 8, rnd(-2, 2)], [.55, .42, .35], rnd(2, 3.4), rnd(6, 10), .5); });
  World.blast(p, o.power, o.radius, kind === 'fire');
  for (let i = Doors.length - 1; i >= 0; i--) { const d = Doors[i], c = [d.hx + Math.cos(d.base) * d.w / 2, d.y + d.h / 2, d.hz - Math.sin(d.base) * d.w / 2];
    if (o.power > 55 && V.dist(c, p) < o.radius * .8) { Doors.splice(i, 1); for (let k = 0; k < 4; k++) { const f = World.addBody({ p: [c[0], d.y + d.h * (k + .5) / 4, c[2]], q: Q.axis(0, 1, 0, d.base), s: [d.w, d.h / 4.3, .08], mat: 'wood', col: [.45, .27, .13] }); f.frag = true; f.v = V.add(V.mul(V.norm(V.sub(c, p)), rnd(4, 9)), [0, rnd(2, 5), 0]); f.w = [rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)]; } } }
  // Kettenreaktion bei anderen Feuerwerken
  if (SET.chain && o.power > 20) for (const it of Items) if (it.state === 'idle' && !it.gone && V.dist(it.b.p, p) < o.radius * 0.8 && V.dist(it.b.p, p) > 0.02) lightItem(it, rnd(0.15, 0.8));
  // Wackeln + Druckwelle auf den Spieler
  const d = V.dist(G.cam, p);
  G_shake(p, o.power, o.radius);
  if (d < o.radius && o.power > 40 && !G.pl.fly) { const push = V.norm(V.sub(G.pl.p, p)); const f = (1 - d / o.radius) * Math.min(12, o.power * 0.05); G.pl.v[0] += push[0] * f; G.pl.v[2] += push[2] * f; G.pl.v[1] += f * 0.5; G.pl.ground = false; }
}

// ---------- Spieler ----------
function solidAt(x, y, z) {
  const near = World.query([x - 0.28, y + 0.02, z - 0.28, x + 0.28, y + 1.75, z + 0.28]);
  const doors = Doors.filter(d => d.open < .5).map(d => ({ box: doorBox(d) })).filter(({ box: b }) => x + .28 > b[0] && x - .28 < b[3] && y + 1.75 > b[1] && y + .02 < b[4] && z + .28 > b[2] && z - .28 < b[5]);
  return near.filter(b => !b.item && (!b.dyn || b.mass > 1.5)).concat(doors);
}
function updatePlayer(dt) {
  const pl = G.pl, k = G.keys;
  let fx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + (G.joy ? G.joy[0] : 0);
  let fz = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0) - (G.joy ? G.joy[1] : 0);
  if (!G.menu) { // Pfeiltasten: umsehen
    pl.yaw += ((k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0)) * 2.2 * dt;
    pl.pitch = clamp(pl.pitch + ((k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0)) * 1.6 * dt, -1.5, 1.5);
  }
  if (G.menu) { fx = 0; fz = 0; }
  if (G.free) {
    const sinkt = (k.ShiftLeft && !G.joy) || k.ShiftRight, v = (k.ControlLeft ? 26 : 10) * dt, f = lookDir(pl.yaw, pl.pitch), p = G.free.p, up = (k.Space ? 1 : 0) - (sinkt || k.KeyQ || k.KeyC ? 1 : 0);
    p[0] += (f[0] * fz + Math.cos(pl.yaw) * fx) * v; p[1] = Math.max(.2, p[1] + (f[1] * fz + up) * v); p[2] += (f[2] * fz - Math.sin(pl.yaw) * fx) * v;
    return;
  }
  const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; }
  const speed = (k.ShiftLeft || k.ShiftRight ? 9 : 4.6) * (pl.fly ? 1.7 : 1);
  const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw);
  const tx = (-s * fz + c * fx) * speed, tz = (-c * fz - s * fx) * speed;
  const a = 1 - Math.exp(-(pl.ground || pl.fly ? 12 : 2.5) * dt);
  pl.v[0] += (tx - pl.v[0]) * a; pl.v[2] += (tz - pl.v[2]) * a;
  if (pl.fly) {
    const ty = ((k.Space ? 1 : 0) - (k.KeyQ || k.KeyC ? 1 : 0)) * speed;
    pl.v[1] += (ty - pl.v[1]) * a;
  } else {
    pl.v[1] -= 14 * dt;
    if (k.Space && pl.ground && !G.menu) { pl.v[1] = 5.4; pl.ground = false; }
  }
  // Bewegung achsweise, mit Stufen
  for (const axis of [0, 2]) {
    const np = pl.p.slice(); np[axis] += pl.v[axis] * dt;
    const hits = solidAt(np[0], np[1], np[2]);
    if (!hits.length) pl.p = np;
    else {
      const top = Math.max(...hits.map(b => b.box[4]));
      if (top - pl.p[1] < 0.5 && !solidAt(np[0], top + 0.01, np[2]).length) pl.p = [np[0], top + 0.01, np[2]];
      else if (solidAt(pl.p[0], pl.p[1], pl.p[2]).length) pl.p = np; // eingeklemmt: rauslaufen lassen
      else pl.v[axis] = 0;
    }
  }
  let ny = pl.p[1] + pl.v[1] * dt;
  pl.ground = false;
  if (ny <= 0) { ny = 0; pl.v[1] = 0; pl.ground = true; }
  else {
    const hits = solidAt(pl.p[0], ny, pl.p[2]);
    if (hits.length) {
      if (pl.v[1] <= 0) {
        const below = hits.filter(b => b.box[4] < pl.p[1] + 0.5);
        if (below.length) { ny = Math.max(...below.map(b => b.box[4])) + 0.005; pl.ground = true; pl.v[1] = 0; }
        else pl.v[1] = 0;
      } else { ny = pl.p[1]; pl.v[1] = 0; }
    }
  }
  pl.p[1] = Math.min(ny, 80);
  { const d = Math.hypot(pl.p[0], pl.p[2]); if (d > 132) { pl.p[0] *= 132 / d; pl.p[2] *= 132 / d; } }
}

// Spieler gegen Feuerwerk: nicht durchlaufen, sondern schieben (schwere Teile schieben zurück)
function pushItems() {
  const pl = G.pl;
  for (const it of Items) {
    const b = it.b;
    if (it.gone || b.dead || b.held || b.flying || Math.abs(b.p[0] - pl.p[0]) > 3 || Math.abs(b.p[2] - pl.p[2]) > 3) continue;
    World.refresh(b);
    const x = b.box, top = x[4];
    if (pl.p[1] >= top || pl.p[1] + 1.75 <= x[1]) continue;
    // nächster Punkt der Hitbox zum Spieler
    const cx = clamp(pl.p[0], x[0], x[3]), cz = clamp(pl.p[2], x[2], x[5]);
    let dx = cx - pl.p[0], dz = cz - pl.p[2], d = Math.hypot(dx, dz);
    const R0 = 0.3;
    if (d >= R0) continue;
    if (b.mass > 5 && top - pl.p[1] < 0.45 && pl.v[1] <= 0) { pl.p[1] = top; pl.v[1] = 0; pl.ground = true; continue; } // draufsteigen
    let over = R0 - d;
    if (d < 1e-3) { dx = b.p[0] - pl.p[0]; dz = b.p[2] - pl.p[2]; d = Math.hypot(dx, dz) || 1; over = R0; }
    const nx = dx / d, nz = dz / d, share = 1 / (1 + b.mass / 12), speed = Math.max(0.6, Math.hypot(pl.v[0], pl.v[2]));
    b.p[0] += nx * over * share; b.p[2] += nz * over * share;
    const back = [pl.p[0] - nx * over * (1 - share), pl.p[1], pl.p[2] - nz * over * (1 - share)];
    if (!solidAt(back[0], back[1], back[2]).length) pl.p = back;
    b.v[0] = nx * speed * share * 1.3; b.v[2] = nz * speed * share * 1.3;
    b.w[0] = nz * speed * share * 2; b.w[2] = -nx * speed * share * 2; // kippt um
    b.sleep = false; b.st = 0; it.drop = 0; World.refresh(b);
  }
}

function updateCamera(dt) {
  if (G.free) { G.camYaw = G.pl.yaw; G.camPitch = G.pl.pitch; wackeln(G.free.p, dt); return; }
  const pl = G.pl;
  const eye = [pl.p[0], pl.p[1] + 1.62, pl.p[2]];
  let cam = eye, yaw = pl.yaw, pitch = pl.pitch;
  if (G.camMode === 1) { // Verfolgt Raketen und Bomben
    const rk = [...Items].reverse().find(i => i.d.rocket && i.state === 'active');
    const sh = Shells.length ? Shells[Shells.length - 1] : null;
    const target = rk ? rk.b.p : sh ? sh.p : null;
    if (target) G.follow = { p: target.slice(), t: 2.5 };
    if (G.follow && G.follow.t > 0) {
      G.follow.t -= dt;
      const want = V.add(G.follow.p, [7, -1, 9]); want[1] = Math.max(1, want[1]);
      G.fcam = G.fcam ? V.add(G.fcam, V.mul(V.sub(want, G.fcam), 1 - Math.exp(-3 * dt))) : eye.slice();
      const d = V.norm(V.sub(G.follow.p, G.fcam));
      cam = G.fcam; yaw = Math.atan2(-d[0], -d[2]); pitch = Math.asin(d[1]);
    } else G.fcam = null;
  } else if (G.camMode === 2) { // Zuschauer: kreist über der Map
    const a = G.time * 0.08;
    cam = [Math.sin(a) * 34, 9, Math.cos(a) * 34]; yaw = a; pitch = 0.12;
  }
  G.camYaw = yaw; G.camPitch = pitch; wackeln(cam, dt);
}
function wackeln(cam, dt) { // weiches Zittern statt Zufallssprüngen, ändert die Blickrichtung nicht dauerhaft
  G.shake *= Math.exp(-(G.shakeDec || 6) * dt);
  if (G.shake < 0.002) G.shake = 0;
  const s = G.shake * SET.shake, t = performance.now() / 1000, w = (a, b, o) => (Math.sin(t * a + o) + Math.sin(t * b + o * 2.7)) / 2;
  G.cam = [cam[0] + w(47, 29, 0) * s * 0.16, cam[1] + w(53, 34, 1.9) * s * 0.2, cam[2] + w(41, 31, 4.1) * s * 0.16];
  G.camYaw += w(38, 23, 2.3) * s * 0.035; G.camPitch += w(44, 27, 5.2) * s * 0.045;
}

// ---------- Werkzeuge ----------
function aim(skip) { return World.raycast([G.pl.p[0], G.pl.p[1] + 1.62, G.pl.p[2]], lookDir(G.pl.yaw, G.pl.pitch), 45, skip); }
function itemQuat() {
  // erst neigen (vom Spieler weg), dann drehen
  return Q.mul(Q.axis(0, 1, 0, G.pl.yaw + G.rot), Q.axis(1, 0, 0, -G.tilt));
}
function placePos(hit, size) {
  const n = hit.n, h = size[1] / 2;
  if (n[1] > 0.5) {
    const lift = h * Math.cos(G.tilt) + Math.max(size[0], size[2]) / 2 * Math.abs(Math.sin(G.tilt)) + 0.012;
    return [hit.p[0], hit.p[1] + lift, hit.p[2]];
  }
  const r = Math.max(size[0], size[2]) / 2 + 0.02;
  return [hit.p[0] + n[0] * r, hit.p[1] + n[1] * h, hit.p[2] + n[2] * r];
}
function placeSelected() {
  const d = DEF[G.sel]; if (!d || d.fuseType !== undefined) return null;
  const hit = aim(); if (!hit || hit.t > 25) { UI.toast('Zu weit weg – schau auf den Boden oder ein Objekt'); return null; }
  const it = spawnItem(G.sel, placePos(hit, d.s), itemQuat(), G.variant);
  G.placed.push(it); Snd.place(it.b.p);
  const f = lookDir(G.pl.yaw, 0);
  it.b.p[1] += 0.45; it.b.v = [f[0] * 1.3, 0.4, f[2] * 1.3]; it.drop = 0.8; it.q0 = it.b.q.slice(); World.refresh(it.b);
  return it;
}
function throwSelected() {
  const d = DEF[G.sel]; if (!d || d.fuseType !== undefined) return;
  const dir = lookDir(G.pl.yaw, G.pl.pitch);
  const p = V.add([G.pl.p[0], G.pl.p[1] + 1.45, G.pl.p[2]], V.mul(dir, 0.7));
  const it = spawnItem(G.sel, p, itemQuat(), G.variant);
  it.b.v = V.add(V.mul(dir, 12), [G.pl.v[0], 2.5, G.pl.v[2]]); it.b.w = [rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)];
  lightItem(it);
}
function fireChannel(ch) {
  let n = 0;
  for (const it of Items) if (it.channel && (ch === 0 || it.channel === ch) && it.state === 'idle') { lightItem(it, 0.1); n++; }
  UI.toast(n ? `📡 ${n} Feuerwerk(e) gezündet` : 'Auf diesem Kanal liegt nichts');
}

function useTool(alt) {
  if (!G.running || G.menu || G.free) return;
  const door = !alt && lookedDoor(); if (door) { toggleDoor(door); return; }
  const tool = TOOLS[G.tool].id;
  const hit = aim(G.grab ? G.grab.b : null);
  const it = hit && hit.b && hit.b.item;
  if (tool === 'place') {
    if (alt) { if (it) zuende(it); else UI.toast('Kein Feuerwerk im Blick'); }
    else placeSelected();
  } else if (tool === 'lighter') {
    if (it) zuende(it);
    else if (hit && hit.t < 6) zuende(null, hit);
    if (hit) for (let i = 0; i < 20; i++) FX.spark({ p: hit.p, v: V.mul(V.rand(), 2), c: [1, .7, .3], life: rnd(.1, .4), size: .06, g: 4 });
  } else if (tool === 'fuse') {
    if (alt) { G.fuseStart = null; UI.toast('Abgebrochen'); return; }
    if (!it) { UI.toast('Schau auf ein Feuerwerk'); return; }
    if (!G.fuseStart || G.fuseStart.gone) { G.fuseStart = it; UI.toast('1. Ende: ' + it.d.name + ' – jetzt das 2. anklicken'); }
    else if (connectFuse(G.fuseStart, it, G.fuseType)) { UI.toast('Verbunden (' + FUSE_TYPES[G.fuseType].name + ')'); G.fuseStart = it; }
    Snd.click();
  } else if (tool === 'grab') {
    if (G.grab) {
      const g = G.grab; G.grab = null; g.b.held = false; g.b.sleep = false; g.b.st = 0;
      if (alt) { g.b.v = V.add(V.mul(lookDir(G.pl.yaw, G.pl.pitch), 14), [0, 2, 0]); g.b.w = [rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)]; }
      else g.b.v = [0, 0, 0];
    } else if (hit && hit.b && (hit.b.item ? !hit.b.flying : hit.b.dyn) && hit.t < 8) {
      G.grab = hit.b.item || { b: hit.b, d: { s: hit.b.h.map(x => x * 2), name: 'Trümmerteil' }, raw: true };
      G.grab.b.held = true; G.grab.b.sleep = false; World.wake(G.grab.b.box); G.rot = 0;
    } else if (hit && hit.b && !hit.b.dyn) UI.toast('Sitzt noch fest – erst losschlagen (Hammer) oder sprengen');
  } else if (tool === 'erase') {
    if (alt) { if (hit && hit.b && !hit.b.item) World.destroy(hit.b); }
    else if (it) G_remove(it);
    else if (hit && hit.b && hit.b.dyn) World.destroy(hit.b);
    Snd.click();
  } else if (tool === 'remote') {
    if (alt) fireChannel(G.channel);
    else if (it) { it.channel = it.channel === G.channel ? 0 : G.channel; UI.toast(it.channel ? `${it.d.name} → Kanal ${G.channel}` : 'Vom Kanal entfernt'); Snd.click(); }
  } else if (tool === 'hammer') {
    G.shake = Math.max(G.shake, 0.08);
    if (hit && hit.b && hit.t < 4) {
      if (hit.b.item) { hit.b.sleep = false; hit.b.v = V.add(V.mul(lookDir(G.pl.yaw, G.pl.pitch), 6), [0, 2, 0]); }
      else World.blast(V.add(hit.p, V.mul(hit.n, 0.05)), 34, 0.75);
      Snd.crash(hit.p);
    }
  }
}
function updateGrab() {
  const g = G.grab; if (!g) return;
  if (g.b.dead) { G.grab = null; return; }
  if (g.b.flying) { g.b.held = false; G.grab = null; return; } // gezündete Rakete reißt sich los
  const dir = lookDir(G.pl.yaw, G.pl.pitch), eye = [G.pl.p[0], G.pl.p[1] + 1.62, G.pl.p[2]];
  const hit = World.raycast(eye, dir, 4, g.b);
  const p = hit && hit.t < 4 ? placePos(hit, g.d.s) : V.add(eye, V.mul(dir, 2.2));
  g.b.p = p; g.b.q = itemQuat(); g.b.v = [0, 0, 0]; g.b.w = [0, 0, 0]; World.refresh(g.b);
}

// ---------- Umgebung (Tageszeit, Wetter) ----------
function environment() {
  const day = SET.dayTime; // 0 = Nacht, 0.5 = Dämmerung, 1 = Tag
  const mix = (a, b, c) => day < 0.5 ? a.map((v, i) => lerp(v, b[i], day * 2)) : b.map((v, i) => lerp(v, c[i], day * 2 - 1));
  const cloud = { klar: 0, wolken: 0.7, regen: 1, schnee: 0.8, nebel: 0.6 }[SET.weather] || 0;
  let zen = mix([0.004, 0.007, 0.022], [0.06, 0.08, 0.22], [0.2, 0.42, 0.85]);
  let hor = mix([0.028, 0.038, 0.078], [0.6, 0.26, 0.14], [0.62, 0.76, 0.92]);
  const grey = mix([0.022, 0.026, 0.036], [0.2, 0.17, 0.18], [0.52, 0.55, 0.6]);
  zen = zen.map((v, i) => lerp(v, grey[i] * 0.7, cloud)); hor = hor.map((v, i) => lerp(v, grey[i], cloud));
  const amb = mix([0.075, 0.095, 0.18], [0.28, 0.22, 0.3], [0.46, 0.52, 0.64]);
  const sun = mix([0.24, 0.3, 0.48], [1.1, 0.55, 0.24], [1.25, 1.14, 0.94]).map(v => v * (1 - cloud * 0.65));
  return {
    zen, hor, amb, sunCol: sun, sunDir: V.norm(day > 0.3 ? [0.55, 0.2 + (day - 0.3) * 1.0, 0.45] : [-0.55, 0.6, 0.35]),
    night: clamp(1 - day * 2.2, 0, 1), cloud,
    fog: SET.weather === 'nebel' ? 0.045 : SET.weather === 'regen' || SET.weather === 'schnee' ? 0.011 : 0.0035,
    wet: SET.weather === 'regen' ? 0.6 : 0, flash: FX.flash, flashCol: FX.flashCol
  };
}

// ---------- Hauptschleife ----------
let lampT = 0;
function tick(dt) {
  G.time += dt;
  for (let i = G.later.length - 1; i >= 0; i--) { const l = G.later[i]; l.t -= dt; if (l.t <= 0) { G.later.splice(i, 1); l.fn(); } }
  Show.update(dt);
  updateItems(dt); updateFuses(dt); updateShells(dt);
  World.step(dt);
  FX.weather(dt, G.cam);
  FX.update(dt);
  G.stats.maxDestroyed = Math.max(G.stats.maxDestroyed, World.destroyed);
}
let lampCache = [], lampFor = null;
function lampLights() {
  if (SET.dayTime > 0.7) return [];
  if (lampFor !== World.statics) { lampFor = World.statics; lampCache = [...World.statics].filter(b => b.tag === 'lamp'); }
  // abgerissene oder umgefallene Laternen leuchten nicht mehr
  return lampCache.filter(b => !b.dead && !b.dyn).map(b => ({ p: b.p, c: [1, 0.68, 0.34], i: (b.h[0] < 0.1 ? 2.2 : 7) * (1 - SET.dayTime), halo: b.h[0] < 0.1 ? 0.5 : 1.5 }));
}
function render() {
  const env = environment();
  const lamps = lampLights();
  const lights = FX.topLights(G.cam, lamps);
  const haze = SET.weather === 'klar' ? 0.11 : 0.24;
  FX.pack(G.cam, env, lights, lamps.map(l => ({ p: l.p, c: l.c, a: haze * (1 - SET.dayTime), size: l.halo * 1.6 })));
  R.begin();
  World.render(); renderItems(); renderFuses();
  // Vorschau beim Aufstellen
  if (G.running && !G.menu && TOOLS[G.tool].id === 'place' && !G.hideUI && G.camMode === 0) {
    const d = DEF[G.sel], hit = aim();
    if (d && hit && hit.t < 25) {
      const p = placePos(hit, d.s), q = itemQuat();
      R.box(p, q, d.s[0] * 1.08, d.s[1] * 1.05, d.s[2] * 1.08, [0.3, 1, 0.55], 0.25, 0, 0.6);
    }
  }
  R.draw({ cam: G.cam, yaw: G.camYaw, pitch: G.camPitch, env, lights, pts: FX.pts, smoke: FX.smoke, time: G.time, fov: SET.fov * Math.PI / 180 });
}
let last = 0, acc = 0, fpsT = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
  if (!G.running) return;
  const paused = G.pause || (G.menu && G.menu !== 'show');
  if (!paused) {
    updatePlayer(Math.min(real, 0.05)); pushItems(); updateNPCs(Math.min(real, .05) * G_timeScale());
    acc += real * G_timeScale();
    let n = 0;
    const step = 1 / 60;
    if (G_timeScale() < 1 && acc < step) { tick(acc); acc = 0; }
    while (acc >= step && n < 8) { tick(step); acc -= step; n++; }
    if (n === 8) acc = 0;
  }
  updateGrab();
  updateCamera(real);
  CULL.p = G.cam; CULL.f = lookDir(G.camYaw, G.camPitch);
  Snd.listener.p = G.cam;
  render();
  frames++; fpsT += real;
  if (fpsT > 0.5) {
    G.fps = Math.round(frames / fpsT); frames = 0; fpsT = 0;
    G.slowFrames = !paused && G.fps < 22 ? (G.slowFrames || 0) + 1 : 0;
  }
  UI.hud();
}

function loadMap(id) {
  G.free = null; Items.length = 0; Fuses.length = 0; Shells.length = 0; G.later = []; G.grab = null; G.fuseStart = null; G.placed = []; G.follow = null;
  Show.stop(); FX.clear();
  G.map = Maps.load(id);
  Object.assign(G.pl, { p: G.map.spawn.slice(), v: [0, 0, 0], yaw: G.map.yaw, pitch: 0.12 });
  G.stats.maxDestroyed = 0;
  if (id === 'industrie') fillDepot();
  spawnNPCs(id);
}
function fillDepot() {
  const ids = ['rakete', 'gold', 'c36', 'm_chrysantheme', 'boeller', 'kanonen', 'bengal', 'wunder', 'donner', 'm_brokat', 'm_weide', 'dreifach'].filter(i => DEF[i]);
  let n = 0;
  for (let x = -17; x <= -7; x += .62) for (let z = -2.6; z <= 3.8; z += .8) {
    if (Math.abs(x + 14.5) < .8 || Math.abs(x + 9.5) < .8 || (Math.abs(z + 2) < .4 || Math.abs(z - 4) < .4) && (Math.abs(x + 16.5) < .5 || Math.abs(x + 7.5) < .5)) continue;
    const d = DEF[ids[n++ % ids.length]], it = spawnItem(d.id, [x, d.s[1] / 2 + .01, z], [0, 0, 0, 1]);
    it.b.sleep = true; it.depot = true;
  }
}
