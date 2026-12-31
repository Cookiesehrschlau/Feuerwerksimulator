'use strict';
// ---------- Die zwei Maps ----------
const Maps = (() => {
  const C = hexRGB;
  const shade = (c, k = 0.08) => { const f = rnd(1 - k, 1 + k); return [c[0] * f, c[1] * f, c[2] * f]; };
  const TONE = { plaster: 0.012, stone: 0.03, metal: 0.02, brick: 0.04, glass: 0 };
  const box = (x, y, z, sx, sy, sz, mat, col, extra) => World.add(Object.assign({ p: [x, y, z], s: [sx, sy, sz], mat, col: shade(col, TONE[mat] ?? 0.07) }, extra));
  const CYL = 1, BALL = 2, CONE = 3;
  const cyl = (x, y, z, d, h, mat, col, extra) => box(x, y, z, d, h, d, mat, col, Object.assign({ shape: CYL }, extra));
  const ball = (x, y, z, s, mat, col, extra) => box(x, y, z, s, s, s, mat, col, Object.assign({ shape: BALL }, extra));
  const deco = (x, y, z, sx, sy, sz, col, pat = 0, emis = 0, shape = 0) => World.addDecor({ p: [x, y, z], s: [sx, sy, sz], col, pat, emis, shape });
  function grass(count, area, free) {
    for (let i = 0; i < count; i++) {
      const x = rnd(-area, area), z = rnd(-area, area);
      if (!free(x, z)) continue;
      for (let k = 0; k < 3; k++) {
        const h = rnd(0.1, 0.27);
        World.addDecor({ p: [x + rnd(-.18, .18), h / 2, z + rnd(-.18, .18)], q: Q.axis(0, 1, 0, rnd(TAU)), s: [rnd(.05, .09), h, rnd(.02, .04)], col: shade(C(pick(['#4f8f3a', '#5f9c3f', '#3f7a34', '#7a9a3e'])), 0.15), pat: 10, shape: 5, thin: k > 0 });
      }
      if (Math.random() < 0.06) deco(x, 0.22, z, 0.08, 0.06, 0.08, C(pick(['#fff3f0', '#ffd23f', '#e8577a', '#9a7bff'])), 0, 0, BALL);
      if (Math.random() < 0.02) deco(x + 0.3, 0.03, z, rnd(.1, .3), rnd(.06, .14), rnd(.1, .25), C('#8b877f'), 4, 0, BALL);
    }
  }
  function backdrop() { // Kulisse außerhalb des Spielfelds
    for (let i = 0; i < 200; i++) {
      const a = i / 200 * TAU + rnd(-.03, .03), r = rnd(108, 130), x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = rnd(3, 6);
      deco(x, h * 0.15, z, 0.5, h * 0.3, 0.5, C('#3c2a1c'), 3, 0, CYL);
      deco(x, h * 0.62, z, h * 0.5, h * 0.8, h * 0.5, shade(C('#23472a'), 0.2), 7, 0, Math.random() < 0.5 ? CONE : BALL);
    }
  }

  // Wand aus einzelnen Steinen. axis 'x' oder 'z'; holes: [u0,u1,y0,y1,typ]
  function wall(axis, x, z, len, height, th, mat, col, holes = [], bw = 0.62, bh = 0.34, y0 = 0) {
    const rows = Math.round(height / bh); bh = height / rows;
    const put = (u, v, w, h, t, m, c, extra) => axis === 'x'
      ? box(x + u, y0 + v, z, w, h, t, m, c, extra) : box(x, y0 + v, z + u, t, h, w, m, c, extra);
    for (let r = 0; r < rows; r++) {
      const ya = r * bh, yb = ya + bh;
      let segs = [[0, len]];
      for (const [u0, u1, h0, h1] of holes) {
        if (h1 <= ya + 0.02 || h0 >= yb - 0.02) continue;
        segs = segs.flatMap(([a, b]) => { const out = []; if (u0 > a) out.push([a, Math.min(b, u0)]); if (u1 < b) out.push([Math.max(a, u1), b]); return out; }).filter(s => s[1] - s[0] > 0.04);
      }
      for (const [a, b] of segs) {
        const cuts = [a];
        let u = (r % 2 ? bw / 2 : bw);
        for (; u < len; u += bw) if (u > a + 0.18 && u < b - 0.18) cuts.push(u);
        cuts.push(b);
        for (let i = 0; i < cuts.length - 1; i++) { const w = cuts[i + 1] - cuts[i]; put(cuts[i] + w / 2, ya + bh / 2, w, bh, th, mat, col); }
      }
    }
    for (const [u0, u1, h0, h1, type] of holes) {
      const w = u1 - u0, h = h1 - h0, mid = (u0 + u1) / 2;
      if (type === 'window') {
        const lit = Math.random() < 0.6 ? 0.9 : 0;
        const wood = C('#e8e4da');
        put(mid, h0 + 0.04, w, 0.08, th + 0.06, 'wood', wood);
        put(mid, h1 - 0.04, w, 0.08, th + 0.06, 'wood', wood);
        put(u0 + 0.04, h0 + h / 2, 0.08, h - 0.16, th, 'wood', wood);
        put(u1 - 0.04, h0 + h / 2, 0.08, h - 0.16, th, 'wood', wood);
        const pw = (w - 0.16) / 2;
        for (const s of [-1, 1]) put(mid + s * pw / 2, h0 + h / 2, pw, h - 0.16, 0.05, 'glass', lit ? C('#ffc870') : C('#6f97b8'), { emis: lit });
        put(mid, h0 + h / 2, 0.045, h - 0.16, 0.09, 'wood', wood);
        for (const s of [-1, 1]) put(mid + s * pw / 2, h0 + h * 0.62, pw - 0.03, 0.04, 0.09, 'wood', wood);
      } else if (type === 'door') {
        Doors.push({ hx: axis === 'x' ? x + u0 : x, hz: axis === 'x' ? z : z + u0, y: y0 + h0, w, h, base: axis === 'x' ? 0 : -Math.PI / 2, swing: 1, open: 0, target: 0 });
      }
    }
  }

  // Satteldach mit einzelnen Ziegeln, First entlang X
  function roof(cx, cz, w, d, y, rise, col, gableMat, gableCol, th) {
    const half = d / 2 + 0.3, ang = Math.atan2(rise, d / 2), slope = half / Math.cos(ang);
    const rows = Math.ceil(slope / 0.42), cols = Math.ceil((w + 0.4) / 0.58);
    const rl = slope / rows, tw = (w + 0.4) / cols;
    for (const s of [-1, 1]) {
      const q = Q.axis(1, 0, 0, s * ang);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const t = (r + 0.5) * rl; // vom First nach unten
        const z = cz + s * t * Math.cos(ang), yy = y + rise - t * Math.sin(ang) + 0.09;
        World.add({ p: [cx - (w + 0.4) / 2 + tw * (c + 0.5), yy + (r % 2) * 0.012, z], q, s: [tw * 0.97, 0.09, rl * 1.04], mat: 'tile', col: shade(col, 0.16) });
      }
    }
    box(cx, y + rise - 0.05, cz, w, 0.16, 0.16, 'wood', C('#6b4a2e'));
    // Giebel
    const gh = 0.34, n = Math.floor((rise - 0.1) / gh);
    for (let i = 0; i < n; i++) {
      const len = d * (1 - (i + 1) * gh / rise);
      if (len < 0.3) break;
      for (const sx of [-1, 1]) {
        const parts = Math.max(1, Math.round(len / 0.62));
        for (let k = 0; k < parts; k++) box(cx + sx * (w / 2 - th / 2), y + gh * (i + 0.5), cz - len / 2 + len * (k + 0.5) / parts, th, gh, len / parts, gableMat, gableCol);
      }
    }
  }

  function house(cx, cz, o = {}) {
    const w = o.w || 6, d = o.d || 5, floors = o.floors || 1, fh = 2.72, th = 0.24;
    const mat = o.mat || 'brick', col = C(o.col || '#b0553b'), rc = C(o.roof || '#8e2f24');
    const dir = o.front || 1; // 1 = Tür nach +Z
    const x0 = cx - w / 2, z0 = cz - d / 2;
    for (let i = 0; i < 10; i++) deco(x0 + w * (i + .5) / 10, .012, cz, w / 10 - .02, .02, d - .3, shade(C('#9a6b40'), .12), 3);
    if (floors > 1) for (let i = 0; i < 9; i++) { const h = (fh + .14) * (i + 1) / 9; box(x0 + w - th - .5, h / 2, cz + dir * (d / 2 - th - .75 - i * .36), .8, h, .36, 'wood', C('#8a5c34')); }
    for (let f = 0; f < floors; f++) {
      const y = f * (fh + 0.14);
      const win = (u, ww = 1.1) => [u - ww / 2, u + ww / 2, 1.02, 2.38, 'window'];
      const front = f === 0 ? [[w / 2 - 0.55, w / 2 + 0.55, 0, 2.38, 'door'], win(1.2), win(w - 1.2)] : [win(1.2), win(w / 2), win(w - 1.2)];
      const back = [win(w * 0.28), win(w * 0.72)];
      wall('x', x0, cz + dir * (d / 2 - th / 2), w, fh, th, mat, col, front, 0.62, 0.34, y);
      wall('x', x0, cz - dir * (d / 2 - th / 2), w, fh, th, mat, col, back, 0.62, 0.34, y);
      for (const sx of [x0 + th / 2, x0 + w - th / 2]) wall('z', sx, z0 + th, d - 2 * th, fh, th, mat, col, [win((d - 2 * th) / 2, 1)], 0.62, 0.34, y);
      // Deckenbretter
      const n = Math.round(w / 0.55);
      for (let i = 0; i < (f < floors - 1 ? n - 2 : n); i++) for (const k of [-1, 1]) box(x0 + w * (i + 0.5) / n, y + fh + 0.07, cz + k * d / 4, w / n, 0.14, d / 2, 'wood', C('#a77b4f'));
      // Möbel
      table(cx - w / 4, y, cz - d / 8);
      box(cx, y + fh - .08, cz, .35, .16, .35, 'glass', C('#ffe2a0'), { emis: 2, tag: 'lamp' });
      box(cx - w / 4, y + .25, cz + dir * d / 4, .5, .5, .5, 'wood', C('#7b5533'));
      if (floors === 1) box(cx + w / 3.2, y + 0.3, cz - dir * d / 4, 1.3, 0.6, 0.6, 'cloth', C(pick(['#3a6ea8', '#a83a5b', '#4f8a4b'])));
      if (floors === 1) box(cx + w / 3.2, y + 0.82, cz - dir * (d / 4 + 0.22), 1.3, 0.44, 0.16, 'cloth', C('#3a6ea8'));
      box(x0 + 0.55, y + 0.9, cz + d / 6, 0.45, 1.8, 0.9, 'wood', C('#5c3b22'));
      if (f === 0) { box(cx, y + 0.45, cz - dir * (d / 2 - 0.55), 0.6, 0.9, 0.55, 'metal', C('#cfd4d8')); }
    }
    const top = floors * (fh + 0.14);
    details(cx, cz, w, d, dir, floors, fh, top);
    roof(cx, cz, w, d, top, o.rise || 1.7, rc, mat, col, th);
    // Schornstein
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) box(cx + w / 4 + s * 0.15, top + 0.17 + i * 0.3, cz, 0.3, 0.3, 0.5, 'brick', C('#94452f'));
    // Stufe
    box(cx, 0.06, cz + dir * (d / 2 + 0.35), 1.5, 0.12, 0.6, 'stone', C('#9a968f'));
  }
  // Fensterläden, Simse, Blumenkästen, Sockel, Vordach, Regenrinnen
  function details(cx, cz, w, d, dir, floors, fh, top) {
    const fz = cz + dir * (d / 2), trim = C('#e9e4d8');
    const shutter = C(pick(['#2f5d46', '#7b2d26', '#2d4a73', '#6a4a2f']));
    for (let f = 0; f < floors; f++) {
      const y = f * (fh + 0.14);
      const wins = f === 0 ? [1.2, w - 1.2] : [1.2, w / 2, w - 1.2];
      for (const u of wins) {
        const x = cx - w / 2 + u;
        box(x, y + 0.97, fz + dir * 0.06, 1.3, 0.09, 0.14, 'stone', C('#c9c2b4'));
        box(x, y + 2.45, fz + dir * 0.03, 1.28, 0.1, 0.08, 'stone', C('#c9c2b4'));
        for (const s of [-1, 1]) {
          if (w < 6 && f > 0) continue;
          const sx = x + s * 0.76;
          for (let i = 0; i < 4; i++) box(sx, y + 1.19 + i * 0.34, fz + dir * 0.03, 0.36, 0.33, 0.06, 'wood', shutter);
        }
        box(x, y + 0.83, fz + dir * 0.13, 1.1, 0.18, 0.22, 'wood', C('#7a5030'));
        for (let i = 0; i < 6; i++) {
          ball(x - 0.45 + i * 0.18, y + 0.98, fz + dir * 0.2, 0.17, 'leaf', C('#3d7a2c'));
          ball(x - 0.42 + i * 0.17, y + 1.06, fz + dir * 0.23, 0.09, 'leaf', C(pick(['#e23b4e', '#f26fa0', '#ffd23f', '#ffffff'])));
        }
      }
      // Gesims zwischen den Etagen
      const n = Math.round(w / 0.75);
      for (let i = 0; i < n; i++) box(cx - w / 2 + w * (i + 0.5) / n, y + fh + 0.07, fz + dir * 0.05, w / n, 0.12, 0.12, 'stone', trim);
    }
    // Sockel
    const n = Math.round(w / 0.55);
    for (let i = 0; i < n; i++) {
      const x = cx - w / 2 + w * (i + 0.5) / n;
      if (Math.abs(x - cx) > 0.75) box(x, 0.17, fz + dir * 0.05, w / n * 0.98, 0.34, 0.12, 'stone', C('#77726a'));
      box(x, 0.17, cz - dir * (d / 2 + 0.05), w / n * 0.98, 0.34, 0.12, 'stone', C('#77726a'));
    }
    // Ecksteine, Türrahmen, Rundfenster, Briefkasten
    for (let f = 0; f < floors; f++) for (let i = 0; i < 7; i++) for (const s of [-1, 1]) box(cx + s * (w / 2 - (i % 2 ? .13 : .19)), f * (fh + .14) + .5 + i * .34, fz + dir * .025, i % 2 ? .26 : .38, .3, .05, 'stone', C('#d9d2c2'));
    for (const s of [-.62, .62]) box(cx + s, 1.21, fz + dir * .03, .13, 2.42, .08, 'wood', trim);
    box(cx, 2.45, fz + dir * .03, 1.37, .13, .08, 'wood', trim);
    cyl(cx, top + .62, fz - dir * .1, .66, .1, 'wood', trim, { q: Q.axis(1, 0, 0, Math.PI / 2) });
    cyl(cx, top + .62, fz - dir * .06, .5, .1, 'glass', C('#ffd58a'), { q: Q.axis(1, 0, 0, Math.PI / 2), emis: 1 });
    box(cx + 1.45, .5, fz + dir * .75, .09, 1, .09, 'wood', C('#5c3b22')); box(cx + 1.45, 1.12, fz + dir * .75, .36, .26, .24, 'metal', C(pick(['#c8322a', '#2d5fb0', '#2f6d3a'])));
    deco(cx, .03, fz + dir * .55, .8, .02, .4, C('#7a3b2a'), 6);
    for (let i = 0; i < 6; i++) deco(cx + rnd(-.1, .1), .02, fz + dir * (1.15 + i * .55), rnd(.6, .8), .03, .42, shade(C('#a8a296'), .12), 5);
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const x = cx + s * (1 + i * .28); deco(x, .3, fz + dir * 1.55, .07, .6, .05, C('#e9e4d8')); deco(x, .63, fz + dir * 1.55, .09, .09, .07, C('#e9e4d8'), 0, 0, CONE); deco(x, .42, fz + dir * 1.55, .28, .05, .03, C('#e9e4d8')); }
    // Vordach + Türlampe
    for (let i = 0; i < 4; i++) box(cx - 0.6 + i * 0.4, 2.56, fz + dir * 0.34, 0.4, 0.08, 0.68, 'tile', C('#4a3a34'));
    for (const s of [-0.72, 0.72]) box(cx + s, 2.3, fz + dir * 0.18, 0.08, 0.44, 0.34, 'wood', C('#5c3b22'));
    box(cx + 0.78, 1.95, fz + dir * 0.09, 0.14, 0.2, 0.16, 'glass', C('#ffcf80'), { emis: 2.2, tag: 'lamp' });
    // Regenrinnen und Fallrohre
    for (const s of [-1, 1]) {
      const n2 = Math.round(w / 1.2);
      for (let i = 0; i < n2; i++) box(cx - w / 2 + w * (i + 0.5) / n2, top - 0.02, cz + s * (d / 2 + 0.09), w / n2, 0.1, 0.18, 'metal', C('#8b939a'));
      for (let i = 0; i < floors * 3; i++) cyl(cx + s * (w / 2 - 0.12), 0.45 + i * 0.9, cz + dir * (d / 2 + 0.09), 0.11, 0.9, 'metal', C('#8b939a'));
    }
    // Büsche am Haus
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) ball(cx + s * (w / 2 - 0.35 - i * 0.45), 0.3, fz + dir * (0.45 + i * 0.06), rnd(0.5, 0.65), 'leaf', C('#356b2b'));
  }
  function table(x, y, z) {
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(x + a * 0.45, y + 0.36, z + b * 0.3, 0.09, 0.72, 0.09, 'wood', C('#7b5533'));
    box(x, y + 0.76, z, 1.1, 0.08, 0.75, 'wood', C('#9c6d43'));
    box(x, y + 0.9, z, 0.18, 0.2, 0.18, 'glass', C('#8fd0ff'));
  }
  function tree(x, z, s = 1) {
    for (let i = 0; i < 6; i++) cyl(x, 0.22 + i * 0.44, z, (0.46 - i * 0.035) * s, 0.44, 'wood', C('#5b3c24'));
    const g = pick(['#2f6b30', '#3d7a2c', '#27593a', '#4c7f2a']);
    const top = 2.64;
    const bloom = pick(['#d8332c', '#ffb7d0', '#ffd23f', '#ffffff']);
    for (let i = 0; i < 4; i++) deco(x + Math.cos(i * 1.57) * .3 * s, .1, z + Math.sin(i * 1.57) * .3 * s, .3 * s, .2, .3 * s, C('#4c3220'), 0, 0, BALL);
    for (let i = 0; i < 9; i++) { const a = i * 2.4; box(x + Math.cos(a) * 1.05 * s, top + (i % 3) * .38 - .1, z + Math.sin(a) * 1.05 * s, .14, .14, .14, 'leaf', C(bloom), { shape: BALL }); }
    for (let a = -2; a <= 2; a++) for (let b = 0; b <= 3; b++) for (let c = -2; c <= 2; c++) {
      const r = Math.hypot(a, (b - 1.2) * 1.3, c);
      if (r > 2.5 || (r > 1.6 && Math.random() < 0.3)) continue;
      const d = rnd(0.66, 0.92) * s;
      box(x + a * 0.46 * s, top + b * 0.46 * s + 0.23, z + c * 0.46 * s, d, d, d, 'leaf', shade(C(g), 0.16), { shape: BALL, q: Q.axis(0.6, 0.8, 0, rnd(TAU)) });
    }
  }
  function lamp(x, z) {
    cyl(x, 0.15, z, 0.4, 0.3, 'stone', C('#55524e'));
    for (let i = 0; i < 4; i++) cyl(x, 0.3 + 0.7 * i + 0.35, z, 0.13, 0.7, 'metal', C('#2c2f33'));
    box(x, 3.28, z, 0.36, 0.36, 0.36, 'glass', C('#ffd28a'), { emis: 2.4, tag: 'lamp' });
    box(x, 3.56, z, 0.54, 0.2, 0.54, 'metal', C('#2c2f33'), { shape: CONE });
    Maps.lamps.push([x, 3.25, z]);
  }
  function fence(x, z, len, axis) {
    const n = Math.floor(len / 0.3);
    for (let i = 0; i < n; i++) {
      const u = i * 0.3 + 0.15;
      if (axis === 'x') box(x + u, 0.45, z, 0.1, 0.9, 0.06, 'wood', C('#d8cdb4'));
      else box(x, 0.45, z + u, 0.06, 0.9, 0.1, 'wood', C('#d8cdb4'));
    }
    const rails = Math.ceil(len / 1.8), rl = len / rails;
    for (let i = 0; i < rails; i++) for (const y of [0.3, 0.68]) {
      if (axis === 'x') box(x + rl * (i + 0.5), y, z + 0.06, rl, 0.09, 0.06, 'wood', C('#c9bc9f'));
      else box(x + 0.06, y, z + rl * (i + 0.5), 0.06, 0.09, rl, 'wood', C('#c9bc9f'));
    }
  }
  // Leichtbau-Haus: wenige große Teile, trotzdem betretbar und zerstörbar
  function lightHouse(x, z, dir) {
    const wall = C(pick(['#e8d5b0', '#c96f52', '#9fb7c9', '#d9c2d6', '#b9cf9e', '#efe9df', '#e6b65c'])), roof = C(pick(['#8e2f24', '#333a42', '#5b3a28', '#2f5d50'])), white = C('#f4f1e8');
    const W = 6, D = 5, H = 2.8, fz = z + dir * D / 2, bz = z - dir * D / 2;
    deco(x, .015, z, W - .3, .03, D - .3, C('#9a6b40'), 3);
    for (const s of [-1, 1]) {
      box(x + s * (W / 2 - .15), H / 2, z, .3, H, D - .6, 'stone', wall);
      box(x + s * 1.775, H / 2, fz - dir * .15, 2.45, H, .3, 'stone', wall);
      box(x + s * 1.8, 1.5, fz + dir * .03, 1.1, 1.05, .06, 'glass', C('#a9d4ea'), { emis: .15 });
      for (const [ox, oy, sx, sy] of [[0, .57, 1.3, .1], [0, -.57, 1.34, .14], [0, 0, .06, 1.05], [0, 0, 1.1, .06]]) box(x + s * 1.8 + ox, 1.5 + oy, fz + dir * .07, sx, sy, .06, 'wood', white);
      box(x + s * 1.8, .8, fz + dir * .17, 1.2, .16, .2, 'wood', C('#6b4428'));
      for (let i = 0; i < 4; i++) box(x + s * 1.8 - .42 + i * .28, .95, fz + dir * .17, .17, .17, .17, 'leaf', C(pick(['#e23b4e', '#ffd23f', '#f26fa0'])), { shape: BALL });
      for (const t of [-.78, .78]) { box(x + s * 1.8 + t, 1.5, fz + dir * .06, .28, 1.12, .07, 'wood', shade(roof, .2)); for (let j = -2; j <= 2; j++) box(x + s * 1.8 + t, 1.5 + j * .19, fz + dir * .11, .22, .04, .03, 'wood', white); }
      for (let j = 0; j < 5; j++) box(x + s * (W / 2 - .1), .2 + j * .55, fz + dir * .02, j % 2 ? .24 : .34, .4, .05, 'stone', C('#d9d2c2'));
      box(x + s * (W / 2 + .03), 1.5, z, .06, 1, 1.1, 'glass', C('#a9d4ea'));
    }
    box(x, H / 2, bz + dir * .15, W, H, .3, 'stone', wall);
    box(x, 2.59, fz - dir * .15, 1.1, .42, .3, 'stone', wall);
    Doors.push({ hx: x - .55, hz: fz - dir * .15, y: .02, w: 1.1, h: 2.36, base: 0, swing: 1, open: 0, target: 0 });
    box(x, H + .09, z, W + .2, .18, D + .2, 'wood', C('#7a5434'));
    for (let i = 0; i < 6; i++) box(x, H + .34 + i * .3, z, W + .4, .32, (D + .7) * (1 - i / 6.6), 'wood', shade(roof, .1));
    for (let i = -5; i <= 5; i++) box(x + i * .58, H + 2.04, z, .5, .2, .28, 'wood', shade(roof, .25), { shape: BALL });
    box(x + .8, 2.1, fz + dir * .1, .16, .24, .16, 'glass', C('#ffd28a'), { emis: 2, tag: 'lamp' });
    Chimneys.push([x + 1.8, H + 2.6, z]);
    box(x + 1.8, H + 1.7, z, .5, 1.4, .5, 'stone', C('#8d4a38')); box(x + 1.8, H + 2.45, z, .66, .14, .66, 'stone', C('#55524e'));
    box(x, H - .09, z, .35, .18, .35, 'glass', C('#ffe2a0'), { emis: 2, tag: 'lamp' });
    box(x - 1.9, .3, z - dir * 1.1, 1.3, .6, 1.8, 'cloth', C('#3f6fae')); box(x - 1.9, .68, z - dir * 1.75, 1.1, .18, .4, 'cloth', white);
    box(x + 1.7, .35, z - dir * 1.2, .12, .7, .12, 'wood', C('#7b5533')); box(x + 1.7, .75, z - dir * 1.2, 1.2, .1, .8, 'wood', C('#9a6b40'));
    deco(x, .03, fz + dir * 1.4, 1, .03, 2.6, C('#a8a296'), 5);
  }
  function car(x, z, col, rot) {
    const c = C(col);
    const put = (lx, y, lz, sx, sy, sz, mat, cc, ex) => (mat === 'metal' || mat === 'glass') && !ex?.shape && (ex = { ...ex, shape: 7 }) && false || rot ? box(x + lz, y, z + lx, sz, sy, sx, mat, cc, ex) : box(x + lx, y, z + lz, sx, sy, sz, mat, cc, ex);
    for (const a of [-1.15, 1.15]) for (const b of [-0.68, 0.68]) {
      const px = rot ? x + b : x + a, pz = rot ? z + a : z + b, q = rot ? Q.axis(0, 0, 1, Math.PI / 2) : Q.axis(1, 0, 0, Math.PI / 2);
      World.add({ p: [px, 0.31, pz], q, s: [0.62, 0.24, 0.62], mat: 'paint', col: C('#141518'), shape: CYL });
    }
    put(0, 0.68, 0, 3.5, 0.26, 1.6, 'metal', c); put(1.3, 0.93, 0, 1.05, 0.34, 1.54, 'metal', c); put(-1.4, 0.95, 0, 0.85, 0.36, 1.54, 'metal', c);
    for (const s of [-1, 1]) { put(-0.1, 0.95, s * 0.72, 1.9, 0.4, 0.14, 'metal', c); put(s * 1.6, 0.95, 0, 0.1, 0.38, 1.36, 'metal', c); }
    for (const a of [-0.75, 0.55]) for (const b of [-0.68, 0.68]) put(a, 1.38, b, 0.08, 0.48, 0.08, 'metal', c);
    for (const b of [-0.71, 0.71]) put(-0.1, 1.38, b, 1.22, 0.46, 0.04, 'glass', C('#8fb6cc'));
    put(0.55, 1.38, 0, 0.05, 0.46, 1.28, 'glass', C('#8fb6cc')); put(-0.75, 1.38, 0, 0.05, 0.46, 1.28, 'glass', C('#8fb6cc'));
    put(-0.1, 1.67, 0, 1.45, 0.1, 1.5, 'metal', c);
    for (const b of [-0.5, 0.5]) { put(1.68, 0.92, b, 0.06, 0.16, 0.26, 'glass', C('#fff4c0'), { emis: 0.8 }); put(-1.68, 0.92, b, 0.06, 0.14, 0.24, 'glass', C('#ff4030'), { emis: 0.5 }); }
    const cr = (lx, y, lz, d, len, mat, cc, ex) => put(lx, y, lz, d, d, len, mat, cc, ex); // Rundung quer zum Auto
    for (const a of [-1.15, 1.15]) for (const b of [-0.815, 0.815]) { put(a, 0.31, b, .3, .3, .06, 'metal', C('#d5d9dd'), { shape: BALL }); for (let k = -1; k <= 1; k++) put(a + k * .26, k ? .66 : .73, b * .95, .3, .09, .1, 'metal', C('#202226')); }
    for (const b of [-0.86, 0.86]) { put(0.72, 1.2, b, .12, .12, .2, 'metal', c, { shape: BALL }); put(-0.1, 1.02, b * .9, .2, .04, .03, 'metal', C('#e8ebee')); put(-0.55, 0.92, b * .895, .025, .36, .02, 'metal', C('#25272b')); }
    for (let k = -2; k <= 2; k++) put(1.73, 0.84 + k * .045, 0, .03, .02, .5, 'metal', C('#25272b'));
    for (const e of [-1.87, 1.87]) put(e, 0.66, 0, .02, .11, .46, 'metal', C('#f2f2ea'));
    for (const b of [-0.34, 0.34]) { put(-0.3, 1.08, b, .14, .52, .42, 'cloth', C('#3b3038')); }
    put(0, 0.45, 0, 0.9, 0.3, 0.9, 'metal', C('#444a50'), { boom: { power: 70, radius: 3.6 } });
  }
  function stall(x, z, col) {
    for (const [a, b] of [[-1.1, -0.7], [1.1, -0.7], [-1.1, 0.7], [1.1, 0.7]]) for (let i = 0; i < 2; i++) box(x + a, 0.55 + i * 1.1, z + b, 0.11, 1.1, 0.11, 'wood', C('#7d5a38'));
    for (let i = 0; i < 8; i++) box(x - 1.05 + i * 0.3, 2.26, z, 0.3, 0.12, 1.8, 'cloth', C(i % 2 ? '#f1ede2' : col));
    for (let i = 0; i < 4; i++) box(x - 0.82 + i * 0.55, 0.92, z + 0.55, 0.55, 0.1, 0.5, 'wood', C('#a9814f'));
    for (const a of [-1, 1]) box(x + a * 0.9, 0.44, z + 0.55, 0.14, 0.86, 0.3, 'wood', C('#7d5a38'));
    for (let i = 0; i < 10; i++) box(x - 0.85 + (i % 5) * 0.42, 1.06, z + 0.45 + (i > 4 ? 0.2 : 0), 0.18, 0.18, 0.18, 'paint', C(pick(['#e0452b', '#f2a71b', '#7fb83d', '#d93a6a'])));
  }
  function barrel(x, y, z, explosive) {
    cyl(x, y + 0.45, z, 0.62, 0.9, 'metal', C(explosive ? '#c4321f' : '#2c6e8f'), explosive ? { boom: { power: 190, radius: 5.5 }, hp: 22 } : null);
  }
  function crate(x, y, z, s = 0.7) { box(x, y + s / 2, z, s, s, s, 'wood', C('#b08750')); }
  function bench(x, z) {
    for (const s of [-0.7, 0.7]) box(x + s, 0.22, z, 0.12, 0.44, 0.45, 'metal', C('#33363a'));
    for (let i = 0; i < 3; i++) box(x, 0.47, z - 0.15 + i * 0.15, 1.7, 0.06, 0.13, 'wood', C('#8a5c34'));
    for (const s of [-0.7, 0.7]) box(x + s, 0.72, z - 0.19, 0.08, 0.44, 0.06, 'metal', C('#33363a'));
    box(x, 0.86, z - 0.19, 1.7, 0.16, 0.05, 'wood', C('#8a5c34'));
  }

  function church(cx, cz) {
    const stone = C('#b9b0a0'), win = u => [u - 0.45, u + 0.45, 1.3, 3.4, 'window'];
    deco(cx, .012, cz, 7.8, .02, 5.4, C('#8d857a'), 5); deco(cx - 5.4, .013, cz, 2.6, .02, 2.4, C('#8d857a'), 5);
    // Schiff
    wall('x', cx - 4, cz + 2.8, 8, 4.08, 0.3, 'stone', stone, [win(1.6), win(4), win(6.4)], 0.7, 0.34);
    wall('x', cx - 4, cz - 2.8, 8, 4.08, 0.3, 'stone', stone, [win(1.6), win(4), win(6.4)], 0.7, 0.34);
    wall('z', cx + 3.85, cz - 2.65, 5.3, 4.08, 0.3, 'stone', stone, [win(2.65)], 0.7, 0.34);
    for (let i = 0; i < 14; i++) for (const k of [-1, 1]) box(cx - 4 + 8 * (i + 0.5) / 14, 4.15, cz + k * 1.475, 8 / 14, 0.14, 2.95, 'wood', C('#8a6238'));
    roof(cx, cz, 8, 5.9, 4.22, 2.4, C('#3d4a57'), 'stone', stone, 0.3);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(cx - 1.8 + i * 1.3, 0.45, cz + s * 1.2, 0.5, 0.9, 1.6, 'wood', C('#6e4a2a'));
    // Turm
    const tx = cx - 5.4;
    for (const s of [-1, 1]) {
      wall('x', tx - 1.4, cz + s * 1.25, 2.8, 9.52, 0.3, 'stone', stone, s > 0 ? [[0.85, 1.95, 0, 2.38, 'door'], [0.9, 1.9, 7.14, 8.5, 'window']] : [[0.9, 1.9, 7.14, 8.5, 'window']], 0.7, 0.34);
      wall('z', tx + s * 1.25, cz - 1.1, 2.2, 9.52, 0.3, 'stone', stone, [[0.6, 1.6, 7.14, 8.5, 'window']], 0.7, 0.34);
    }
    for (let i = 0; i < 6; i++) box(tx - 1.4 + 2.8 * (i + 0.5) / 6, 9.6, cz, 2.8 / 6, 0.16, 2.8, 'wood', C('#7a5531'));
    let y = 9.68;
    for (let s = 2.8; s > 0.3; s -= 0.36) {
      const n = Math.max(1, Math.round(s / 0.7));
      for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) if (i === 0 || k === 0 || i === n - 1 || k === n - 1) box(tx - s / 2 + s * (i + 0.5) / n, y + 0.2, cz - s / 2 + s * (k + 0.5) / n, s / n, 0.4, s / n, 'tile', C('#3d4a57'));
      y += 0.4;
    }
    box(tx, y + 0.35, cz, 0.12, 0.7, 0.12, 'metal', C('#d8b23c'));
    box(tx, y + 0.45, cz, 0.45, 0.1, 0.1, 'metal', C('#d8b23c'));
    // Glocke am Balken
    box(tx, 9.41, cz, 2.2, 0.22, 0.24, 'wood', C('#5c3f26'));
    box(tx, 8.9, cz, 0.7, 0.8, 0.7, 'metal', C('#b38b3a'));
  }

  function village() {
    deco(0, -0.5, 0, 420, 1, 420, C('#3c6b34'), 7);
    deco(0, 0.002, 0, 22, 0.008, 18, C('#8b857b'), 6);
    for (let i = -16; i <= 16; i++) { deco(i * 2, 0.012, 13, 0.9, 0.004, 0.14, C('#d8d5c8')); deco(i * 2, 0.012, -13, 0.9, 0.004, 0.14, C('#d8d5c8')); }
    for (const z of [10.75, 15.25, -10.75, -15.25]) for (let i = -35; i < 35; i++) deco(i + 0.5, 0.045, z, 0.98, 0.09, 0.14, shade(C('#a8a49b'), 0.08), 4);
    const inHouse = (x, z) => [[-13, -20.5], [-3.5, -20.5], [6.5, -20.5], [-10, 20], [4, 20], [18.5, -3]].some(([a, b]) => Math.abs(x - a) < 3.9 && Math.abs(z - b) < 3.3);
    grass(2300, 34, (x, z) => !(Math.abs(x) < 11.2 && Math.abs(z) < 9.2) && !(Math.abs(Math.abs(z) - 13) < 2.6) && !inHouse(x, z) && !(x > -22 && x < -10.5 && Math.abs(z) < 3.2));
    backdrop();
    house(-13, -20.5, { col: '#b0553b', roof: '#6f2a22' });
    house(-3.5, -20.5, { col: '#e3d3a8', mat: 'plaster', roof: '#8e2f24', floors: 2 });
    house(6.5, -20.5, { col: '#9fb8c8', mat: 'plaster', roof: '#374050', w: 7 });
    house(-10, 20, { col: '#d9a066', mat: 'plaster', roof: '#5a2b23', front: -1, w: 6.5 });
    house(4, 20, { col: '#a4483a', roof: '#2f3640', front: -1, floors: 2 });
    house(18.5, -3, { col: '#c7cbb0', mat: 'plaster', roof: '#8e3a24', d: 5.5 });
    church(-15, 0);
    // Brunnen
    for (let k = 0; k < 2; k++) for (let i = 0; i < 16; i++) {
      const a = (i + k * 0.5) / 16 * TAU;
      World.add({ p: [Math.cos(a) * 1.7, 0.17 + k * 0.34, Math.sin(a) * 1.7], q: Q.axis(0, 1, 0, -a), s: [0.34, 0.34, 0.66], mat: 'stone', col: shade(C('#a39d92')) });
    }
    deco(0, 0.45, 0, 2.6, 0.05, 2.6, C('#2a6a93'), 0, 0.15);
    for (let i = 0; i < 4; i++) box(0, 0.25 + i * 0.5, 0, 0.5 - i * 0.06, 0.5, 0.5 - i * 0.06, 'stone', C('#b4ada0'));
    box(0, 2.12, 0, 0.9, 0.22, 0.9, 'stone', C('#b4ada0'));
    stall(6, -4.5, '#c8372d'); stall(9.5, 2, '#2d6bc8'); stall(5.5, 5.5, '#2f9150');
    car(-6, 13, '#c5332b'); car(10, -13, '#2d5fb0'); car(14, 8, '#e6b417', true);
    for (const [x, z] of [[-22, -10], [-20, 9], [-22, 20], [15, -21], [22, -18], [23, 8], [21, 20], [14, 21], [-22, -22]]) tree(x, z, rnd(0.9, 1.15));
    for (const [x, z] of [[-7, -7], [7.5, -8], [-7, 7.5], [8, 8], [-18, 10.2], [18, 10.2], [-18, -10.2], [18, -10.2]]) lamp(x, z);
    bench(-3.5, -5); bench(3, -6); bench(-3, 6);
    fence(12, -7, 9, 'x'); fence(21, -6.5, 8, 'z'); fence(-19, 16, 5.5, 'x'); fence(8.5, 17, 8, 'x');
    crate(8.3, 0, -3.2); crate(8.3, 0.7, -3.2, 0.55); crate(9.1, 0, -3.5);
    barrel(-9, 0, 9.5, false); barrel(-8.3, 0, 9.5, false); barrel(14.5, 0, -9, true);
    return { spawn: [1, 0, 9.5], yaw: 0.05 };
  }

  function industry() {
    deco(0, -0.5, 0, 420, 1, 420, C('#55534f'), 5);
    deco(0, 0.003, 12, 80, 0.008, 7, C('#34363a'), 5);
    for (let i = -18; i <= 18; i++) deco(i * 2, 0.012, 12, 1, 0.004, 0.16, C('#e0c84a'));
    grass(1100, 36, (x, z) => (Math.abs(x) > 27 || z < -26 || z > 27) );
    backdrop();
    // Rohre und Silos
    for (let i = 0; i < 9; i++) box(17 + i * 1.0, 0.55, -13, 1.0, 0.42, 0.42, 'metal', C('#8d979e'), { shape: CYL, q: Q.axis(0, 0, 1, Math.PI / 2) });
    for (let i = 0; i < 9; i++) if (i % 2 === 0) box(17 + i * 1.0, 0.17, -13, 0.2, 0.34, 0.5, 'concrete', C('#8d8a84'));
    for (const sx of [-6, -3]) { for (let y = 0; y < 5; y++) cyl(sx, 0.5 + y, -20, 2.2, 1, 'metal', C('#b9c0c4')); box(sx, 5.45, -20, 2.3, 0.9, 2.3, 'metal', C('#9aa3a8'), { shape: CONE }); }
    // Tankstelle
    deco(-12, 0.006, 1, 14, 0.01, 11, C('#8f8c86'), 6);
    for (const [x, z] of [[-16.5, -2], [-7.5, -2], [-16.5, 4], [-7.5, 4]]) for (let i = 0; i < 6; i++) box(x, 0.35 + i * 0.7, z, 0.34, 0.7, 0.34, 'metal', C('#d9dde0'));
    for (let i = 0; i < 8; i++) for (let k = 0; k < 5; k++) {
      const x = -17.6 + i * 1.6, z = -3.2 + k * 1.64;
      box(x, 4.35, z, 1.6, 0.3, 1.64, 'metal', C(i === 0 || i === 7 || k === 0 || k === 4 ? '#c8322a' : '#eceae4'));
    }
    for (const x of [-14.5, -9.5]) {
      box(x, 0.1, 1, 0.9, 0.2, 2, 'concrete', C('#a5a29c'));
      for (const z of [0.5, 1.5]) box(x, 0.95, z, 0.55, 1.5, 0.45, 'metal', C('#c8322a'), { boom: { power: 210, radius: 6 }, hp: 34 });
    }
    // Shop
    wall('x', -17, -9, 8, 3.06, 0.24, 'plaster', C('#e6e2d8'), [[0.6, 3.4, 0.34, 2.38, 'window'], [3.8, 4.9, 0, 2.38, 'door'], [5.3, 7.4, 0.68, 2.38, 'window']]);
    wall('x', -17, -14, 8, 3.06, 0.24, 'plaster', C('#e6e2d8'));
    for (const x of [-16.88, -9.12]) wall('z', x, -13.88, 4.76, 3.06, 0.24, 'plaster', C('#e6e2d8'));
    for (let i = 0; i < 10; i++) box(-17 + i * 0.8 + 0.4, 3.14, -11.5, 0.8, 0.16, 5.24, 'concrete', C('#8d8a84'));
    for (let s = 0; s < 3; s++) { box(-15 + s * 2.2, 0.7, -12.4, 1.6, 1.4, 0.45, 'wood', C('#7c6a52')); for (let i = 0; i < 4; i++) box(-15.6 + s * 2.2 + i * 0.4, 1.55, -12.4, 0.22, 0.3, 0.22, 'glass', C(pick(['#6fd06f', '#ff9a40', '#7fc0ff']))); }
    // Lagerhalle
    const hx = 9, hz = -10, red = C('#8d5a4a');
    wall('x', hx - 7, hz + 4, 14, 4.2, 0.26, 'brick', red, [[1, 3, 1.4, 2.8, 'window'], [5, 9, 0, 3.4, 'none'], [11, 13, 1.4, 2.8, 'window']], 0.75, 0.42);
    wall('x', hx - 7, hz - 4, 14, 4.2, 0.26, 'brick', red, [[2, 4, 1.4, 2.8, 'window'], [10, 12, 1.4, 2.8, 'window']], 0.75, 0.42);
    for (const x of [hx - 6.87, hx + 6.87]) wall('z', x, hz - 3.87, 7.74, 4.2, 0.26, 'brick', red, [[2.9, 4.9, 1.4, 2.8, 'window']], 0.75, 0.42);
    for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) box(hx - 7 + (i + 0.5) * 0.875, 4.26, hz - 4 + k * 2 + 1, 0.875, 0.12, 2, 'metal', C('#70787f'));
    for (const [dx, dz] of [[-5, -2], [-4.2, -2], [-4.6, -1.2], [4, -2.2], [5, -2], [4.5, 1], [-5, 2]]) { crate(hx + dx, 0, hz + dz); if (Math.random() < 0.7) crate(hx + dx, 0.7, hz + dz, 0.6); }
    for (const [dx, dz] of [[0, -2.8], [0.7, -2.8], [1.4, -2.8]]) barrel(hx + dx, 0, hz + dz, true);
    // Container
    const container = (x, y, z, col) => {
      const c = C(col);
      for (let i = 0; i < 6; i++) {
        box(x - 2.5 + i + 0.0, y + 0.07, z, 1, 0.14, 2.3, 'metal', c);
        for (const s of [-1, 1]) box(x - 2.5 + i, y + 1.19, z + s * 1.1, 1, 2.1, 0.1, 'metal', c);
        box(x - 2.5 + i, y + 2.31, z, 1, 0.14, 2.3, 'metal', c);
      }
      for (const s of [-1, 1]) box(x + s * 2.95, y + 1.19, z, 0.1, 2.1, 2.1, 'metal', c);
    };
    container(14, 0, 3, '#1f6f78'); container(14, 2.39, 3, '#b0452c'); container(14.5, 0, 6.3, '#c99a2e'); container(21.5, 0, -1, '#4a5f9e');
    // Wasserturm
    const wx = -22, wz = -20;
    for (const [a, b] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) for (let i = 0; i < 7; i++) box(wx + a, 0.5 + i, wz + b, 0.3, 1, 0.3, 'metal', C('#5d6368'));
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) box(wx - 1.5 + i, 7.12, wz - 1.5 + k, 1, 0.24, 1, 'metal', C('#70767b'));
    for (let y = 0; y < 4; y++) for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU;
      World.add({ p: [wx + Math.cos(a) * 1.85, 7.54 + y * 0.6, wz + Math.sin(a) * 1.85], q: Q.axis(0, 1, 0, -a), s: [0.16, 0.6, 0.73], mat: 'metal', col: shade(C('#9aa3a8')) });
    }
    // Schornstein
    for (let y = 0; y < 26; y++) for (let i = 0; i < 10; i++) {
      const a = (i + (y % 2) * 0.5) / 10 * TAU;
      World.add({ p: [24 + Math.cos(a) * 1.05, 0.2 + y * 0.4, -18 + Math.sin(a) * 1.05], q: Q.axis(0, 1, 0, -a), s: [0.34, 0.4, 0.66], mat: 'brick', col: shade(y > 22 ? C('#e8e4dc') : C('#9c4a36')) });
    }
    // Wohnwagen-Büro, Holzhaus, Autos
    house(-2, 23, { col: '#8a6a48', mat: 'wood', roof: '#444b52', front: -1, w: 7 });
    house(12, 23, { col: '#c9b79a', mat: 'plaster', roof: '#7a3128', front: -1 });
    house(-17, 22, { col: '#9c5a46', roof: '#333a42', front: -1, w: 5.5 });
    car(-12, 1, '#dfe3e6', true); car(2, 12, '#3b8c4a'); car(9, 1, '#7a2f8c');
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3 - (i % 2); k++) crate(2 + i * 0.75, k * 0.7, -1.5);
    barrel(3, 0, 3, false); barrel(3.7, 0, 3.2, true); barrel(-4, 0, -12, false); barrel(19, 0, 5, true);
    fence(-26, -25, 24, 'x'); fence(2, -25, 20, 'x'); fence(-26, -25, 30, 'z'); fence(27, -15, 22, 'z');
    for (const [x, z] of [[-20, 8], [-5, 8], [8, 8], [21, 8], [-4, -5], [18, -8]]) lamp(x, z);
    for (const [x, z] of [[-24, 3], [-24, 17], [23, 18], [20, 23], [-10, 24]]) tree(x, z, rnd(0.9, 1.1));
    return { spawn: [-2, 0, 8], yaw: 0.25 };
  }

  return {
    lamps: [],
    list: [
      { id: 'dorf', name: 'Dorfplatz Lindental', desc: 'Kirche, Wohnhäuser, Marktstände, Brunnen, Autos und Bäume', build: village },
      { id: 'industrie', name: 'Industriehof Nord', desc: 'Tankstelle, Lagerhalle, Container, Wasserturm, Schornstein', build: industry },
    ],
    load(id) {
      roadMap = id; installRoadFilter(); house = frei(house); tree = frei(tree); lamp = frei(lamp); fence = frei(fence); lightHouse = frei(lightHouse); car = frei(car); stall = frei(stall); bench = frei(bench); barrel = frei(barrel); crate = frei(crate);
      World.clear(); Doors.length = 0; Chimneys.length = 0; this.lamps = [];
      const m = this.list.find(x => x.id === id) || this.list[0];
      const info = m.build();
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, d = i % 2 ? 46 : 58; if (!onRoad(id, Math.cos(a) * d, Math.sin(a) * d, 3.6)) house(Math.cos(a) * d, Math.sin(a) * d, { col: pick(['#b0553b', '#c9b79a', '#8a6a48', '#7d8b99']), roof: pick(['#8e2f24', '#333a42']), floors: i % 3 ? 1 : 2, front: Math.sin(a) > 0 ? -1 : 1 }); }
      for (const [R0, n, h0, h1] of [[205, 36, 22, 40], [238, 28, 60, 90], [272, 26, 90, 135]]) for (let i = 0; i < n; i++) {
        const a = (i + rnd(.3)) / n * TAU, h = rnd(h0, h1), wd = rnd(80, 112);
        World.addDecor({ p: [Math.cos(a) * R0, h / 2 - 1, Math.sin(a) * R0], q: Q.axis(0, 1, 0, rnd(TAU)), s: [wd, h, wd], col: [.3, .3, .28], pat: 14, emis: 0, shape: 6 });
      }
      for (let i = 0; i < 420; i++) { const a = rnd(TAU), d = rnd(130, 142), x = Math.cos(a) * d, z = Math.sin(a) * d, h = rnd(4, 8); deco(x, h / 2 + .6, z, h * .45, h, h * .45, shade(C('#25492a'), .2), 7, 0, CONE); deco(x, .5, z, .4, 1, .4, C('#4a3322')); }
      for (let i = 0; i < 500; i++) { const a = rnd(TAU), d = rnd(119, 130), x = Math.cos(a) * d, z = Math.sin(a) * d, t = i % 5;
        if (t === 0) deco(x, .25, z, rnd(.6, 2), rnd(.4, 1), rnd(.6, 2), shade(C('#8b877f'), .2), 5, 0, BALL);
        else if (t === 1) deco(x, .35, z, rnd(.7, 1.4), rnd(.6, 1), rnd(.7, 1.4), shade(C('#356b2b'), .2), 7, 0, BALL);
        else { deco(x, .2, z, .05, .4, .05, C('#3d7a2c')); deco(x, .42, z, .18, .12, .18, C(pick(['#e23b4e', '#ffd23f', '#f26fa0', '#ffffff'])), 0, 0, BALL); } }
      for (let i = 0; i < 40; i++) { const a = (i + .5) / 40 * TAU, d = rnd(121, 128); tree(Math.cos(a) * d, Math.sin(a) * d, rnd(1, 1.4)); }
      const flower = () => C(pick(['#e23b4e', '#ffd23f', '#f26fa0', '#ffffff', '#9a6bff']));
      for (let i = 0; i < 2600; i++) { const a = rnd(TAU), d = rnd(29, 62), x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (!onRoad(id, x, z, .6)) deco(x, .14, z, rnd(.18, .4), rnd(.2, .4), rnd(.18, .4), shade(C('#4f8a35'), .25), 7, 0, CONE); }
      for (let k = 0; k < 14; k++) { const a = k / 14 * TAU + .2, x = Math.cos(a) * 36, z = Math.sin(a) * 36;
        if (roadsAt(x, z, 2.2).length) continue;
        deco(x, .06, z, 2.6, .12, 2.6, C('#6b4a30'), 3, 0, CYL);
        for (let i = 0; i < 16; i++) { const px = x + rnd(-1, 1), pz = z + rnd(-1, 1); deco(px, .28, pz, .04, .34, .04, C('#3d7a2c')); deco(px, .48, pz, .17, .13, .17, flower(), 0, .2, BALL); } }
      const PX = -23, PZ = id === 'dorf' ? 29 : 46;
      deco(PX, .02, PZ, 15, .04, 11, C('#b9ab84'), 5, 0, CYL); deco(PX, .03, PZ, 13, .05, 9.4, C('#2a6a93'), 0, .15, CYL);
      for (let i = 0; i < 16; i++) deco(PX + rnd(-5, 5), .065, PZ + rnd(-3, 3), .5, .02, .5, C('#3d8a3a'), 0, 0, CYL);
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, x = Math.cos(a) * 29.5, z = Math.sin(a) * 29.5; if (i % 2) lamp(x, z); else tree(x, z, rnd(.8, 1.2)); }
      for (let i = 0; i < 30; i++) { const x = rnd(-90, 90), z = rnd(-90, 90), y = rnd(48, 70);
        for (let k = 0; k < 4; k++) deco(x * 1.7 + k * 4, y + rnd(-1, 1), z * 1.7 + rnd(-3, 3), rnd(7, 11), rnd(2.5, 4), rnd(5, 8), [.86, .88, .93], 0, .05, BALL); }
      for (const [R0, n] of [[72, 20], [90, 26]]) for (let i = 0; i < n; i++) { const a = (i + (R0 > 80 ? .5 : 0)) / n * TAU; if (!onRoad(id, Math.cos(a) * R0, Math.sin(a) * R0, 3.2)) lightHouse(Math.cos(a) * R0, Math.sin(a) * R0, Math.sin(a) > 0 ? -1 : 1); }
      { const asphalt = C('#35373b'), walk = C('#9d998f'), line = C('#e8e4d2');
        const seg = (x, z, len, yaw, self) => { const q = Q.axis(0, 1, 0, yaw), dx = Math.cos(yaw), dz = -Math.sin(yaw), nx = Math.sin(yaw), nz = Math.cos(yaw);
          const add = (px, pz, y, sx, h, sz, col, pat = 0) => World.addDecor({ p: [px, y, pz], q, s: [sx, h, sz], col, pat, emis: 0, shape: 0 });
          const cross = (px, pz, r) => roadsAt(px, pz, r).some(k => k !== self);
          add(x, z, y0, len, .016, 4.4, asphalt, 5); if (!cross(x, z, 1)) add(x, z, y0 + .014, len * .45, .004, .14, line);
          const m = Math.ceil(len);
          for (const o of [-2.5, 2.5]) for (let i = 0; i < m; i++) { const t = (i + .5) / m * len - len / 2, px = x + dx * t + nx * o, pz = z + dz * t + nz * o;
            if (!cross(px, pz, .55)) add(px, pz, y0 + .025, len / m + .02, .05, .6, walk, 5); } };
        paving = true;
        let y0 = .012;
        for (const R0 of [65, 81]) { const n = Math.round(TAU * R0 / 4); for (let i = 0; i < n; i++) { const a = i / n * TAU; seg(Math.cos(a) * R0, Math.sin(a) * R0, TAU * R0 / n + .15, -a - Math.PI / 2, 'r' + R0); } y0 += .003; }
        y0 = .022; for (const q of mainZ(id)) for (let x = -92; x < 92; x += 4) if (id !== 'industrie' || Math.abs(x + 2) > 40) seg(x + 2, q, 4.05, 0, 'm' + q);
        y0 = .026; for (const q of [-36, 36]) for (let z = -88; z < 88; z += 4) seg(q, z + 2, 4.05, Math.PI / 2, 'a' + q);
        paving = false;
        for (let i = 0; i < 28; i++) { const a = (i + .5) / 28 * TAU; lamp(Math.cos(a) * 68.6, Math.sin(a) * 68.6); }
      }
      addProps({ box, deco, tree, car, lamp, stall: typeof stall === 'function' ? stall : null, lightHouse }, id);
      World.finalize();
      return Object.assign({ id: m.id, name: m.name }, info);
    }
  };
})();

