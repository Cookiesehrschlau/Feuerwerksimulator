'use strict';
// ---------- Welt: Teile mit eigener Hitbox (OBB), Physik, Einsturz, Brand ----------
const MAT = {
  brick:    { d: 1.8, hp: 26, span: 1.5, pat: 1, snd: 'crash' },
  plaster:  { d: 1.5, hp: 22, span: 1.5, pat: 4, snd: 'crash' },
  stone:    { d: 2.3, hp: 55, span: 1.4, pat: 11, snd: 'crash' },
  concrete: { d: 2.4, hp: 90, span: 2.6, pat: 4, snd: 'crash' },
  wood:     { d: 0.7, hp: 20, span: 3.2, pat: 3, snd: 'crash', burn: 9 },
  tile:     { d: 1.6, hp: 9, span: 2.6, pat: 2, snd: 'crash' },
  glass:    { d: 1.2, hp: 3, span: 1.4, pat: 9, snd: 'glass', alpha: 0.34 },
  metal:    { d: 3.0, hp: 75, span: 4.0, pat: 8, snd: 'crash', tough: true },
  leaf:     { d: 0.25, hp: 7, span: 2.0, pat: 7, snd: null, burn: 4 },
  cloth:    { d: 0.3, hp: 6, span: 2.5, pat: 0, snd: null, burn: 4 },
  paint:    { d: 1.2, hp: 30, span: 2.0, pat: 0, snd: 'crash' },
};

const World = (() => {
  const CELL = 1.5;
  let gridSig = -1;
  let statics = new Set(), bodies = [], grid = new Map(), dgrid = new Map(), decor = [];
  let total = 0, lost = 0, dirty = false, dirtyT = 0, burning = new Set(), stamp = 0;

  const key = (x, y, z) => ((x + 500) * 1000 + (z + 500)) * 200 + (y + 50);

  function refresh(b) {
    Q.mat(b.q, b.R);
    const m = b.R, h = b.h;
    const ex = Math.abs(m[0]) * h[0] + Math.abs(m[3]) * h[1] + Math.abs(m[6]) * h[2];
    const ey = Math.abs(m[1]) * h[0] + Math.abs(m[4]) * h[1] + Math.abs(m[7]) * h[2];
    const ez = Math.abs(m[2]) * h[0] + Math.abs(m[5]) * h[1] + Math.abs(m[8]) * h[2];
    const a = b.box;
    a[0] = b.p[0] - ex; a[1] = b.p[1] - ey; a[2] = b.p[2] - ez; a[3] = b.p[0] + ex; a[4] = b.p[1] + ey; a[5] = b.p[2] + ez;
  }
  function make(o) {
    const h = [o.s[0] / 2, o.s[1] / 2, o.s[2] / 2];
    const m = MAT[o.mat] || MAT.paint;
    const mass = Math.max(0.05, o.s[0] * o.s[1] * o.s[2] * m.d * 8);
    const b = {
      p: o.p.slice(), q: o.q ? o.q.slice() : [0, 0, 0, 1], h, R: new Float32Array(9), box: new Float32Array(6),
      mat: o.mat, m, col: o.col, hp: o.hp ?? m.hp, dyn: false, v: [0, 0, 0], w: [0, 0, 0],
      invM: 1 / mass, invI: 18 / (mass * (o.s[0] ** 2 + o.s[1] ** 2 + o.s[2] ** 2) + 1e-4), mass,
      sleep: false, st: 0, age: 0, dead: false, nb: null, cost: 0, span: m.span, burn: 0, tag: o.tag || null,
      item: null, frag: !!o.frag, mark: 0, emis: o.emis || 0, boom: o.boom || null, shape: o.shape || 0, uvo: o.uvo ? o.uvo.slice() : o.p.slice()
    };
    refresh(b);
    return b;
  }
  function cells(box, fn) {
    const x0 = Math.floor(box[0] / CELL), x1 = Math.floor(box[3] / CELL);
    const y0 = Math.floor(box[1] / CELL), y1 = Math.floor(box[4] / CELL);
    const z0 = Math.floor(box[2] / CELL), z1 = Math.floor(box[5] / CELL);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) fn(key(x, y, z));
  }
  function insert(g, b) { cells(b.box, k => { let c = g.get(k); if (!c) g.set(k, c = []); c.push(b); }); }
  function remove(g, b) { cells(b.box, k => { const c = g.get(k); if (c) { const i = c.indexOf(b); if (i >= 0) c.splice(i, 1); } }); }
  // Alle Teile, deren AABB den Bereich berührt
  function query(box, inclDyn = true) {
    const out = []; const s = ++stamp;
    const add = c => { if (!c) return; for (const b of c) { if (b.mark === s || b.dead) continue; b.mark = s; const a = b.box; if (a[0] <= box[3] && a[3] >= box[0] && a[1] <= box[4] && a[4] >= box[1] && a[2] <= box[5] && a[5] >= box[2]) out.push(b); } };
    cells(box, k => { add(grid.get(k)); if (inclDyn) add(dgrid.get(k)); });
    return out;
  }

  function add(o) { const b = make(o); statics.add(b); insert(grid, b); total++; return b; }
  function addBody(o) { const b = make(o); b.dyn = true; bodies.push(b); return b; }

  // Nachbarschaft + Stützen berechnen
  function finalize() {
    for (const b of statics) b.nb = [];
    for (const b of statics) {
      const a = b.box, e = 0.07;
      for (const o of query([a[0] - e, a[1] - e, a[2] - e, a[3] + e, a[4] + e, a[5] + e], false)) if (o !== b) b.nb.push(o);
    }
    solve(true);
    total = statics.size; lost = 0; dirty = false;
  }
  function edgeCost(u, v) { // Kosten, wenn u das Teil v trägt
    const a = u.box, b = v.box;
    const dx = v.p[0] - u.p[0], dz = v.p[2] - u.p[2], h = Math.hypot(dx, dz);
    const overlapXZ = a[0] < b[3] - 0.02 && a[3] > b[0] + 0.02 && a[2] < b[5] - 0.02 && a[5] > b[2] + 0.02;
    if (u.p[1] < v.p[1] - 0.04 && overlapXZ && a[4] <= b[1] + 0.14) return 0;
    if (u.p[1] > v.p[1] + 0.04 && overlapXZ && b[4] <= a[1] + 0.14) return (u.p[1] - v.p[1]) * 1.6 + 0.3;
    return h + Math.max(0, u.p[1] - v.p[1]) * 0.5;
  }
  function solve(initial) {
    const heap = [];
    const push = (c, b) => { heap.push([c, b]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= c) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = 2 * i + 1; if (l >= heap.length) break; if (l + 1 < heap.length && heap[l + 1][0] < heap[l][0]) l++; if (heap[i][0] <= heap[l][0]) break; [heap[i], heap[l]] = [heap[l], heap[i]]; i = l; } } return top; };
    for (const b of statics) { b.cost = b.box[1] < 0.08 ? 0 : Infinity; if (!b.cost) push(0, b); }
    while (heap.length) {
      const [c, u] = pop();
      if (c > u.cost) continue;
      for (const v of u.nb) {
        if (v.dead || v.dyn) continue;
        const n = c + edgeCost(u, v);
        if (n < v.cost && (initial || n <= v.span)) { v.cost = n; push(n, v); }
      }
    }
    if (initial) {
      for (const b of statics) {
        if (b.cost === Infinity) b.floating = true; // bewusst fest verankert
        else b.span = Math.max(b.m.span, b.cost * 1.12 + 0.35);
      }
    } else {
      const fall = [];
      for (const b of statics) if (b.cost === Infinity && !b.floating) fall.push(b);
      for (const b of fall) detach(b, [rnd(-.15, .15), 0, rnd(-.15, .15)], true);
    }
  }

  function unlink(b) {
    if (b.nb) for (const o of b.nb) if (o.nb) { const i = o.nb.indexOf(b); if (i >= 0) o.nb.splice(i, 1); }
    b.nb = null;
  }
  function detach(b, vel, collapse) {
    if (b.dead) return;
    if (!b.dyn) {
      statics.delete(b); remove(grid, b); unlink(b); b.dyn = true; bodies.push(b); dirty = true;
      if (!b.frag && !b.item) lost++;
      wake(b.box);
    }
    b.sleep = false; b.st = 0;
    if (vel) { b.v[0] += vel[0]; b.v[1] += vel[1]; b.v[2] += vel[2]; }
    const k = collapse ? 0.6 : 4;
    b.w[0] += rnd(-k, k); b.w[1] += rnd(-k, k) * 0.5; b.w[2] += rnd(-k, k);
  }
  function destroy(b) {
    if (b.dead) return;
    if (!b.dyn) { statics.delete(b); remove(grid, b); unlink(b); dirty = true; if (!b.frag) lost++; wake(b.box); }
    else remove(dgrid, b);
    b.dead = true; burning.delete(b);
  }
  function wake(box) {
    const e = 0.25;
    for (const o of query([box[0] - e, box[1] - e, box[2] - e, box[3] + e, box[4] + e, box[5] + e])) if (o.dyn) { o.sleep = false; o.st = 0; }
  }

  function chips(b, vel, n) {
    const c = b.col;
    for (let i = 0; i < n; i++) {
      const p = [b.p[0] + rnd(-1, 1) * b.h[0], b.p[1] + rnd(-1, 1) * b.h[1], b.p[2] + rnd(-1, 1) * b.h[2]];
      FX.spark({ p, v: V.add(vel, V.mul(V.rand(), 3)), c: [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5], life: rnd(0.5, 1.4), size: rnd(0.04, 0.1), g: 9.8, drag: 0.4, glow: b.mat === 'glass' ? 0.8 : 0.25, bounce: 0.3, shrink: 0 });
    }
  }
  // Teil zerbricht in kleinere Stücke
  function fracture(b, vel, force) {
    if (b.dead) return;
    if (b.item) return;
    const size = [b.h[0] * 2, b.h[1] * 2, b.h[2] * 2];
    const max = Math.max(...size);
    if (b.m.snd && Math.random() < 0.12) Snd[b.m.snd](b.p);
    if (b.mat !== 'glass' && b.mat !== 'leaf') FX.puff(b.p, [vel[0] * 0.2, vel[1] * 0.2 + 0.3, vel[2] * 0.2], [b.col[0] + 0.3, b.col[1] + 0.3, b.col[2] + 0.3], rnd(0.4, 0.9), rnd(1.5, 3.5), 0.3);
    if (b.boom) { const boom = b.boom; b.boom = null; destroy(b); G_later(0.08, () => G_explode(b.p, boom, 'fire')); return; }
    if (max < 0.3 || bodies.length > SET.debrisMax) { detach(b, vel); return; }
    const order = [0, 1, 2].sort((i, j) => size[j] - size[i]);
    const cut = [1, 1, 1];
    cut[order[0]] = 2;
    if (size[order[1]] > 0.2 && (force > 1.4 || b.mat === 'glass')) cut[order[1]] = 2;
    if (b.mat === 'glass') cut[order[0]] = 3;
    if (force > 3 && size[order[2]] > 0.2) cut[order[2]] = 2;
    const s = [size[0] / cut[0], size[1] / cut[1], size[2] / cut[2]];
    const parts = [];
    for (let i = 0; i < cut[0]; i++) for (let j = 0; j < cut[1]; j++) for (let k = 0; k < cut[2]; k++) {
      const local = [-b.h[0] + s[0] * (i + 0.5), -b.h[1] + s[1] * (j + 0.5), -b.h[2] + s[2] * (k + 0.5)];
      const p = V.add(b.p, Q.rot(b.q, local));
      const shade = rnd(0.85, 1.08);
      parts.push({ p, q: b.q, s: s.map(x => x * rnd(0.78, 0.96)), mat: b.mat, col: b.col.map(c => c * shade), hp: b.m.hp * 0.7, frag: true, uvo: V.add(b.uvo, local), shape: b.mat === 'leaf' ? b.shape : 0 });
    }
    const burn = b.burn, src = b.p.slice(), bv = b.v.slice();
    destroy(b);
    for (const o of parts) {
      const f = addBody(o);
      const out = V.norm(V.sub(f.p, src));
      f.v = [bv[0] + vel[0] * rnd(0.7, 1.3) + out[0] * rnd(0.3, 2), bv[1] + vel[1] * rnd(0.7, 1.3) + out[1] * rnd(0.3, 2), bv[2] + vel[2] * rnd(0.7, 1.3) + out[2] * rnd(0.3, 2)];
      f.w = [rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)];
      if (burn && Math.random() < 0.6) ignite(f, burn * 0.6);
    }
    chips(b, vel, 3);
  }

  function ignite(b, t) {
    if (!SET.fire || !b.m.burn || b.dead || b.burn > 0 || burning.size > 140) return;
    if (SET.weather === 'regen' && Math.random() < 0.85) return;
    b.burn = t || b.m.burn * rnd(0.8, 1.6); burning.add(b);
  }
  function updateFire(dt) {
    let lc = 0;
    for (const b of burning) {
      if (b.dead) { burning.delete(b); continue; }
      b.burn -= dt * (SET.weather === 'regen' ? 3 : 1);
      const p = [b.p[0] + rnd(-1, 1) * b.h[0], b.p[1] + rnd(-.5, 1) * b.h[1], b.p[2] + rnd(-1, 1) * b.h[2]];
      if (Math.random() < dt * 14) FX.spark({ p, v: [rnd(-.3, .3), rnd(0.6, 1.8), rnd(-.3, .3)], c: [1, rnd(0.3, 0.6), 0.08], life: rnd(0.3, 0.8), size: rnd(0.18, 0.4), g: -1, drag: 1, glow: 1.5 });
      if (Math.random() < dt * 1.2) FX.puff([p[0], p[1] + 0.3, p[2]], [0, 0.8, 0], [0.5, 0.5, 0.5], rnd(0.6, 1.2), rnd(3, 6), 0.35);
      if (lc++ % 4 === 0) FX.light(b.p, [1, 0.45, 0.12], rnd(2.2, 3.6), 0.09);
      b.col = b.col.map(c => c * (1 - dt * 0.09));
      if (Math.random() < dt * 0.35 && b.nb) { const o = pick(b.nb); if (o) ignite(o); }
      if (b.burn <= 0) {
        burning.delete(b); b.burn = 0;
        if (Math.random() < 0.6) { chips(b, [0, 1, 0], 3); destroy(b); } else { b.col = b.col.map(c => c * 0.4); detach(b, [0, 0, 0], true); }
      }
    }
  }

  // ---- Kollision ----
  const corners = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]];
  function corner(b, c, out) {
    const m = b.R, x = c[0] * b.h[0], y = c[1] * b.h[1], z = c[2] * b.h[2];
    out[0] = b.p[0] + m[0] * x + m[3] * y + m[6] * z;
    out[1] = b.p[1] + m[1] * x + m[4] * y + m[7] * z;
    out[2] = b.p[2] + m[2] * x + m[5] * y + m[8] * z;
    return out;
  }
  // Punkt in OBB: liefert [nx,ny,nz,Tiefe] oder null
  function inside(pt, o) {
    const dx = pt[0] - o.p[0], dy = pt[1] - o.p[1], dz = pt[2] - o.p[2], m = o.R;
    let best = Infinity, ax = 0, sg = 1;
    for (let i = 0; i < 3; i++) {
      const l = dx * m[i * 3] + dy * m[i * 3 + 1] + dz * m[i * 3 + 2];
      const pen = o.h[i] - Math.abs(l);
      if (pen <= 0.004) return null;
      if (pen < best) { best = pen; ax = i; sg = l < 0 ? -1 : 1; }
    }
    return [m[ax * 3] * sg, m[ax * 3 + 1] * sg, m[ax * 3 + 2] * sg, best];
  }
  // Impuls zwischen a (dynamisch) und o (oder Boden), n zeigt von o nach a
  function impulse(a, o, pt, n, e) {
    const ra = [pt[0] - a.p[0], pt[1] - a.p[1], pt[2] - a.p[2]];
    let v = V.add(a.v, V.cross(a.w, ra));
    const od = o && o.dyn;
    let rb = null;
    if (od) { rb = V.sub(pt, o.p); v = V.sub(v, V.add(o.v, V.cross(o.w, rb))); }
    const vn = V.dot(v, n);
    if (vn >= 0) return 0;
    const rn = V.cross(ra, n);
    let k = a.invM + a.invI * V.dot(rn, rn);
    if (od) { const r2 = V.cross(rb, n); k += o.invM + o.invI * V.dot(r2, r2); }
    const j = -(1 + (vn < -1.5 ? e : 0)) * vn / k;
    let t = [v[0] - n[0] * vn, v[1] - n[1] * vn, v[2] - n[2] * vn];
    const tl = V.len(t);
    let J = [n[0] * j, n[1] * j, n[2] * j];
    if (tl > 1e-4) { const jt = Math.min(tl / k, j * 0.6); J = [J[0] - t[0] / tl * jt, J[1] - t[1] / tl * jt, J[2] - t[2] / tl * jt]; }
    a.v[0] += J[0] * a.invM; a.v[1] += J[1] * a.invM; a.v[2] += J[2] * a.invM;
    const aw = V.cross(ra, J); a.w[0] += aw[0] * a.invI; a.w[1] += aw[1] * a.invI; a.w[2] += aw[2] * a.invI;
    if (od) {
      o.v[0] -= J[0] * o.invM; o.v[1] -= J[1] * o.invM; o.v[2] -= J[2] * o.invM;
      const bw = V.cross(rb, J); o.w[0] -= bw[0] * o.invI; o.w[1] -= bw[1] * o.invI; o.w[2] -= bw[2] * o.invI;
      if (vn < -0.8) { o.sleep = false; o.st = 0; }
    }
    return -vn;
  }

  const tmp = [0, 0, 0];
  function collide(b) {
    let hit = 0, touched = false, other = null;
    const push = [0, 0, 0];
    const addPush = (n, d) => { for (let i = 0; i < 3; i++) { const c = n[i] * d; if (Math.abs(c) > Math.abs(push[i])) push[i] = c; } };
    // Boden
    if (b.box[1] < 0) {
      for (const c of corners) {
        corner(b, c, tmp);
        if (tmp[1] < 0) { hit = Math.max(hit, impulse(b, null, tmp, [0, 1, 0], 0.2)); addPush([0, 1, 0], -tmp[1]); touched = true; }
      }
    }
    const near = query(b.box);
    for (const o of near) {
      if (o === b) continue;
      const e = 0.18;
      for (const c of corners) {
        corner(b, c, tmp);
        const r = inside(tmp, o);
        if (r) {
          const s = impulse(b, o, tmp, r, e); if (s > hit) { hit = s; other = o; }
          addPush(r, Math.min(r[3], 0.12) * (o.dyn ? 0.5 : 1)); touched = true;
        }
      }
      if (!o.dyn) { // Ecken des anderen Teils in uns (z. B. Brett auf Pfosten)
        for (const c of corners) {
          corner(o, c, tmp);
          const r = inside(tmp, b);
          if (r) { const n = [-r[0], -r[1], -r[2]]; const s = impulse(b, o, tmp, n, e); if (s > hit) { hit = s; other = o; } addPush(n, Math.min(r[3], 0.08)); touched = true; }
        }
      }
    }
    b.p[0] += push[0] * 0.55; b.p[1] += push[1] * 0.55; b.p[2] += push[2] * 0.55;
    if (hit > 6.5 && !b.item) { // Aufprallschaden
      const dmg = (hit - 6) * (1.5 + Math.min(b.mass, 6));
      if (other && !other.dyn && SET.destruction) { other.hp -= dmg * 0.6; if (other.hp <= 0) fracture(other, V.mul(b.v, 0.4), 1); }
      b.hp -= dmg * 0.7;
      if (b.hp <= 0) fracture(b, [0, 0.5, 0], 1);
      else if (b.m.snd && Math.random() < 0.15) Snd[b.m.snd](b.p);
    }
    return touched;
  }

  function step(dt) {
    dirtyT -= dt;
    if (dirty && dirtyT <= 0) { dirty = false; dirtyT = 0.18; solve(false); }
    let sig = bodies.length, moving = false;
    for (const b of bodies) { if (b.dead || (!b.sleep && !b.held && !b.flying)) { moving = true; break; } if (b.held || b.flying) sig += 100000; }
    if (moving || sig !== gridSig) { gridSig = moving ? -1 : sig; dgrid = new Map();
      for (let i = bodies.length - 1; i >= 0; i--) { const b = bodies[i]; if (b.dead) bodies.splice(i, 1); else if (!b.held && !b.flying) insert(dgrid, b); } }
    const sub = 2, h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.dead || b.sleep || b.held || b.flying) continue;
        b.v[1] -= 9.81 * SET.gravity * h;
        const sp = V.len(b.v); if (sp > 28) { b.v = V.mul(b.v, 28 / sp); }
        const ws = V.len(b.w); if (ws > 14) b.w = V.mul(b.w, 14 / ws);
        b.p[0] += b.v[0] * h; b.p[1] += b.v[1] * h; b.p[2] += b.v[2] * h;
        const q = b.q, w = b.w;
        const dq = Q.mul([w[0] * h / 2, w[1] * h / 2, w[2] * h / 2, 0], q);
        q[0] += dq[0]; q[1] += dq[1]; q[2] += dq[2]; q[3] += dq[3]; Q.norm(q);
        refresh(b);
        const touch = collide(b);
        refresh(b);
        if (touch) {
          const damp = Math.pow(0.25, h); b.w[0] *= damp; b.w[1] *= damp; b.w[2] *= damp;
          if (V.len(b.v) < 0.35 && V.len(b.w) < 0.7) { b.st += h; b.v[0] *= 0.93; b.v[2] *= 0.93; b.w = V.mul(b.w, 0.9); } else b.st = Math.max(0, b.st - h);
          if (b.st > 0.45) { b.sleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
        }
        if (Math.abs(b.p[0]) > 200 || Math.abs(b.p[2]) > 200 || b.p[1] < -5) { if (b.item) { b.p = [0, 1, 0]; b.v = [0, 0, 0]; } else destroy(b); }
      }
    }
    for (const b of bodies) b.age += dt;
    // Zu viele Trümmer -> älteste kleine entfernen
    if (bodies.length > 14000) {
      let n = bodies.length - 14000;
      for (const b of bodies) { if (n <= 0) break; if (!b.item && !b.held && b.frag && b.age > 2) { destroy(b); n--; } }
      for (const b of bodies) { if (n <= 0) break; if (!b.item && !b.held && b.sleep) { destroy(b); n--; } }
    }
    updateFire(dt);
  }

  // Strahl gegen alle Hitboxen
  function raycast(o, d, max = 60, skip) {
    let best = null, bt = max, bn = null;
    const test = b => {
      if (b.dead || b === skip || b.held) return;
      const m = b.R, dx = o[0] - b.p[0], dy = o[1] - b.p[1], dz = o[2] - b.p[2];
      let t0 = -Infinity, t1 = Infinity, ax = 0, sg = 1;
      for (let i = 0; i < 3; i++) {
        const e = dx * m[i * 3] + dy * m[i * 3 + 1] + dz * m[i * 3 + 2];
        const f = d[0] * m[i * 3] + d[1] * m[i * 3 + 1] + d[2] * m[i * 3 + 2];
        const h = b.h[i] + (b.item ? 0.06 : 0);
        if (Math.abs(f) < 1e-7) { if (Math.abs(e) > h) return; continue; }
        let a = (-h - e) / f, c = (h - e) / f, s = -1;
        if (a > c) { const q = a; a = c; c = q; s = 1; }
        if (a > t0) { t0 = a; ax = i; sg = s; }
        if (c < t1) t1 = c;
        if (t0 > t1) return;
      }
      if (t1 < 0 || t0 < 0 || t0 >= bt) return;
      bt = t0; best = b; bn = [m[ax * 3] * sg, m[ax * 3 + 1] * sg, m[ax * 3 + 2] * sg];
    };
    for (const b of statics) test(b);
    for (const b of bodies) test(b);
    if (d[1] < 0) { const t = -o[1] / d[1]; if (t < bt) { bt = t; best = null; bn = [0, 1, 0]; } }
    if (!bn) return null;
    return { b: best, t: bt, n: bn, p: [o[0] + d[0] * bt, o[1] + d[1] * bt, o[2] + d[2] * bt] };
  }

  function closest(b, p) {
    const m = b.R, dx = p[0] - b.p[0], dy = p[1] - b.p[1], dz = p[2] - b.p[2];
    let s = 0;
    for (let i = 0; i < 3; i++) { const l = dx * m[i * 3] + dy * m[i * 3 + 1] + dz * m[i * 3 + 2]; const o = Math.abs(l) - b.h[i]; if (o > 0) s += o * o; }
    return Math.sqrt(s);
  }

  // Explosion: Schaden + Druckwelle auf jedes Teil im Radius
  function blast(c, power, radius, fire) {
    const rr = radius * 1.7;
    const hits = query([c[0] - rr, c[1] - rr, c[2] - rr, c[0] + rr, c[1] + rr, c[2] + rr]);
    for (const b of bodies) if (!b.dead && b.flying !== true && V.dist(b.p, c) < rr && !hits.includes(b)) hits.push(b);
    for (const b of hits) {
      if (b.dead) continue;
      const d = closest(b, c);
      const reach = b.mat === 'glass' ? rr : radius;
      if (d > reach) continue;
      const f = Math.pow(1 - d / reach, 1.3);
      const dir = V.norm(V.add(V.sub(b.p, c), [0, 0.25, 0]));
      const speed = Math.min(18, power * f * 0.28 / Math.sqrt(b.mass + 0.4));
      const vel = V.mul(dir, speed);
      if (b.item) { if (b.dyn && !b.flying) { b.sleep = false; b.st = 0; b.v = V.add(b.v, V.mul(vel, 0.6)); b.w = V.add(b.w, V.mul(V.rand(), 5)); } continue; }
      if (!SET.destruction) continue;
      const dmg = power * f;
      if (fire && f > 0.35 && Math.random() < 0.18 * f) ignite(b);
      if (dmg >= b.hp) {
        if (b.boom) fracture(b, vel, 1);
        else if (b.m.tough && dmg < b.hp * 3) { b.hp = b.m.hp * 0.6; b.col = b.col.map(x => x * 0.75); detach(b, vel); }
        else if (dmg > b.hp * 1.25 || b.mat === 'glass') fracture(b, vel, dmg / b.m.hp);
        else detach(b, vel);
      } else {
        b.hp -= dmg * 0.55;
        const k = 1 - Math.min(0.4, dmg / b.m.hp * 0.35); b.col = b.col.map(x => x * k);
        if (dmg > b.m.hp * 0.45) detach(b, vel);
        else if (b.dyn) { b.sleep = false; b.st = 0; b.v = V.add(b.v, vel); b.w = V.add(b.w, V.mul(V.rand(), speed)); }
      }
    }
  }

  function render() {
    const grass = (QUALITY[SET.gfx] || QUALITY.hoch).grass;
    for (const d of decor) {
      if (d.shape === 5 && (!grass || (grass < 1 && d.thin))) continue;
      R.box(d.p, d.q || [0, 0, 0, 1], d.s[0], d.s[1], d.s[2], d.col, 1, d.pat, d.emis || 0, d.shape || 0);
    }
    const one = b => {
      if (b.dead || b.item) return;
      let p = b.p;
      if (b.mat === 'leaf' && !b.dyn) { const w = performance.now() / 700 + p[0] * .7 + p[2]; p = [p[0] + Math.sin(w) * .045, p[1], p[2] + Math.cos(w * .8) * .035]; }
      R.box(p, b.q, b.h[0] * 2, b.h[1] * 2, b.h[2] * 2, b.col, b.m.alpha || 1, b.m.pat, b.emis * G_lampFactor() + (b.burn > 0 ? 0.5 : 0), b.shape, b.uvo);
    };
    for (const b of statics) one(b);
    for (const b of bodies) one(b);
  }

  return {
    add, addBody, finalize, step, raycast, blast, query, detach, destroy, fracture, ignite, wake, render, refresh,
    addDecor(d) { decor.push(d); },
    clear() { gridSig = -1; statics = new Set(); bodies = []; grid = new Map(); dgrid = new Map(); decor = []; burning = new Set(); total = 0; lost = 0; dirty = false; },
    get bodies() { return bodies; }, get statics() { return statics; }, get total() { return total; }, get burning() { return burning.size; },
    get destroyed() { return total ? Math.min(1, lost / total) : 0; }
  };
})();

