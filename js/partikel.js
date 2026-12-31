'use strict';
// ---------- Partikel, Rauch, Lichter, Wetter ----------
const FX = (() => {
  const N = 42000, S = 1800;
  const P = []; const SM = []; let lights = [];
  const pts = { data: new Float32Array((N + 600) * 11), n: 0 }, smoke = { data: new Float32Array((S + 100) * 11), n: 0 };
  let flash = 0, flashCol = [1, 1, 1];

  function spark(o) {
    if (P.length >= N) return null;
    const p = {
      x: o.p[0], y: o.p[1], z: o.p[2], vx: o.v ? o.v[0] : 0, vy: o.v ? o.v[1] : 0, vz: o.v ? o.v[2] : 0,
      c: o.c || [1, 0.8, 0.4], c2: o.c2 || null, life: o.life || 1, t: 0, size: o.size || 0.15, drag: o.drag ?? 1,
      g: o.g ?? 4, glow: o.glow ?? 2.2, trail: o.trail || 0, tc: o.tc || null, tl: o.tl || 0.5, strobe: o.strobe || 0,
      crackle: o.crackle || 0, split: o.split || 0, bounce: o.bounce || 0, wander: o.wander || 0, shrink: o.shrink ?? 1
    };
    P.push(p); return p;
  }
  function puff(p, v, col, size, life, alpha = 0.35) {
    if (SM.length >= S) SM.shift();
    SM.push({ x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], c: col, size, life, t: 0, a: alpha, seed: Math.random() });
  }
  function light(p, c, i, life = 0.3) { if (lights.length < 160) lights.push({ p: p.slice(), c, i, i0: i, life, t: 0 }); }
  function addFlash(c, k) { if (k > flash) { flash = k; flashCol = c; } }

  function update(dt) {
    const w = windVec();
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.t += dt;
      if (p.t >= p.life) {
        if (p.crackle && Math.random() < p.crackle) for (let k = 0; k < 4; k++) spark({ p: [p.x + rnd(-.3, .3), p.y + rnd(-.3, .3), p.z + rnd(-.3, .3)], c: [1, 0.95, 0.8], life: rnd(0.05, 0.22), size: 0.3, g: 1, glow: 5 });
        P[i] = P[P.length - 1]; P.pop(); continue;
      }
      if (p.split && p.t > p.split) { // Crossette
        const v = [p.vx, p.vy, p.vz], a = V.norm(V.cross(v, V.rand())), b = V.norm(V.cross(v, a));
        for (const d of [a, V.mul(a, -1), b, V.mul(b, -1)]) spark({ p: [p.x, p.y, p.z], v: V.add(V.mul(v, 0.3), V.mul(d, 7)), c: p.c, life: rnd(0.6, 1), size: p.size * 0.85, g: p.g, drag: 1.4, trail: 26, tc: p.c });
        p.split = 0; p.life = p.t;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx = p.vx * k + w[0] * p.drag * dt * 0.8; p.vz = p.vz * k + w[2] * p.drag * dt * 0.8; p.vy = p.vy * k - p.g * SET.gravity * dt;
      if (p.wander) { p.vx += rnd(-1, 1) * p.wander * dt; p.vy += rnd(-1, 1) * p.wander * dt; p.vz += rnd(-1, 1) * p.wander * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.03) { p.y = 0.03; if (p.bounce) { p.vy = -p.vy * p.bounce; p.vx *= 0.7; p.vz *= 0.7; } else { p.vy = 0; p.vx *= 0.8; p.vz *= 0.8; } }
      if (p.trail) {
        let n = p.trail * dt; n = (n | 0) + (Math.random() < n % 1 ? 1 : 0);
        for (let j = 0; j < n; j++) spark({ p: [p.x - p.vx * dt * Math.random(), p.y - p.vy * dt * Math.random(), p.z - p.vz * dt * Math.random()], v: [rnd(-.3, .3), rnd(-.3, .3), rnd(-.3, .3)], c: p.tc || p.c, life: p.tl * rnd(0.5, 1.2), size: p.size * 0.55, g: 1.2, drag: 2, glow: 1.3 });
      }
    }
    for (let i = SM.length - 1; i >= 0; i--) {
      const s = SM[i]; s.t += dt;
      if (s.t >= s.life) { SM.splice(i, 1); continue; }
      const k = Math.exp(-1.1 * dt);
      s.vx = s.vx * k + w[0] * 1.1 * dt; s.vy = s.vy * k + 0.35 * dt; s.vz = s.vz * k + w[2] * 1.1 * dt;
      s.x += s.vx * dt; s.y = Math.max(0.1, s.y + s.vy * dt); s.z += s.vz * dt;
    }
    for (let i = lights.length - 1; i >= 0; i--) {
      const l = lights[i]; l.t += dt;
      if (l.t >= l.life) { lights.splice(i, 1); continue; }
      const f = 1 - l.t / l.life; l.i = l.i0 * f * f;
    }
    flash *= Math.exp(-7 * dt);
  }

  // Die wichtigsten Lichter für diesen Frame
  function topLights(cam, fixed = []) { // fixed: Dauerlichter wie Laternen
    const all = lights.concat(fixed);
    for (const l of all) l.s = l.i / (8 + V.dist(l.p, cam));
    const sorted = all.slice().sort((a, b) => b.s - a.s);
    const out = [];
    for (const l of sorted) {
      if (out.length >= MAXL) break;
      const near = out.find(o => V.dist(o.p, l.p) < 1.2);
      if (near) { // zusammenfassen
        const t = near.i + l.i;
        near.c = [0, 1, 2].map(k => (near.c[k] * near.i + l.c[k] * l.i) / t); near.i = Math.min(t, Math.max(near.i, l.i) * 1.6);
      } else out.push({ p: l.p, c: l.c, i: l.i });
    }
    return out;
  }

  function pack(cam, env, ls, halos = []) {
    let n = 0; const d = pts.data;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], f = p.t / p.life;
      if (p.strobe && ((p.t * p.strobe + p.size * 37) % 1) > 0.3) continue;
      const c = p.c2 && f > 0.55 ? p.c2 : p.c;
      let a = f > 0.7 ? (1 - f) / 0.3 : 1;
      const br = p.glow * (1 + Math.max(0, 0.15 - p.t) * 8);
      const o = n * 11;
      d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = c[0] * br; d[o + 4] = c[1] * br; d[o + 5] = c[2] * br; d[o + 6] = a; d[o + 7] = p.size * (1 - f * 0.4 * p.shrink) * 1.9; d[o + 8] = p.vx; d[o + 9] = p.vy; d[o + 10] = p.vz;
      n++;
    }
    for (const h of halos) { // Lichthöfe um Laternen
      const o = n * 11;
      d.set([h.p[0], h.p[1], h.p[2], h.c[0], h.c[1], h.c[2], h.a, h.size, 0, 0, 0], o); n++;
    }
    pts.n = n;
    // Rauch wird von den Lichtern angestrahlt
    let m = 0; const s = smoke.data;
    const near = ls.slice(0, 14);
    const order = SM.map(q => [q, (q.x - cam[0]) ** 2 + (q.y - cam[1]) ** 2 + (q.z - cam[2]) ** 2]).sort((a, b) => b[1] - a[1]);
    for (const [q] of order) {
      const f = q.t / q.life;
      let r = env.amb[0] * 0.6 + 0.015, g = env.amb[1] * 0.6 + 0.015, b = env.amb[2] * 0.6 + 0.02;
      for (const l of near) {
        const dx = l.p[0] - q.x, dy = l.p[1] - q.y, dz = l.p[2] - q.z, att = l.i / (6 + (dx * dx + dy * dy + dz * dz) * 0.8) * 0.5;
        r += l.c[0] * att; g += l.c[1] * att; b += l.c[2] * att;
      }
      const o = m * 11;
      s[o] = q.x; s[o + 1] = q.y; s[o + 2] = q.z; s[o + 3] = q.c[0] * r; s[o + 4] = q.c[1] * g; s[o + 5] = q.c[2] * b;
      s[o + 6] = q.a * Math.min(1, q.t * 5) * (1 - f); s[o + 7] = q.size * (0.6 + f * 2); s[o + 8] = q.seed; s[o + 9] = 0; s[o + 10] = 0;
      m++;
    }
    smoke.n = m;
  }

  function weather(dt, cam) {
    if (SET.weather === 'regen') for (let i = 0; i < 900 * dt; i++) spark({ p: [cam[0] + rnd(-18, 18), cam[1] + rnd(4, 12), cam[2] + rnd(-18, 18)], v: [0, -17, 0], c: [0.25, 0.32, 0.45], life: 0.75, size: 0.045, g: 0, drag: 0, glow: 0.8, shrink: 0 });
    if (SET.weather === 'schnee') for (let i = 0; i < 300 * dt; i++) spark({ p: [cam[0] + rnd(-18, 18), cam[1] + rnd(1, 9), cam[2] + rnd(-18, 18)], v: [rnd(-.3, .3), -1.2, rnd(-.3, .3)], c: [0.55, 0.6, 0.7], life: 6, size: 0.07, g: 0, drag: 0.2, glow: 0.9, wander: 1, shrink: 0 });
  }

  return {
    spark, puff, light, addFlash, update, topLights, pack, weather, pts, smoke,
    clear() { P.length = 0; SM.length = 0; lights = []; flash = 0; },
    get flash() { return flash; }, get flashCol() { return flashCol; }, get count() { return P.length; }
  };
})();

