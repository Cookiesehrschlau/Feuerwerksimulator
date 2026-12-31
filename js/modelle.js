'use strict';
// ---------- Stadtmöbel: macht die Maps voll ----------
const Benches = [];
function addProps(K, id) {
  Benches.length = 0;
  const { box, deco, car, lamp, lightHouse } = K, C = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const wood = C('#8a5c34'), iron = C('#2c2f33'), white = C('#eeeae0'), free = (x, z, m) => !onRoad(id, x, z, m);
  for (let i = 0; i < 30; i++) { const a = (i + .5) / 30 * TAU, x = Math.cos(a) * 112, z = Math.sin(a) * 112; if (free(x, z, 3.2)) lightHouse(x, z, Math.sin(a) > 0 ? -1 : 1); }
  const bench = (x, z) => { for (const s of [-.7, .7]) box(x + s, .22, z, .1, .44, .45, 'metal', iron); for (let i = 0; i < 3; i++) box(x, .48, z - .15 + i * .15, 1.7, .07, .13, 'wood', wood);
    for (let i = 0; i < 2; i++) box(x, .68 + i * .19, z - .24, 1.7, .14, .07, 'wood', wood); for (const s of [-.7, .7]) box(x + s, .7, z - .24, .08, .4, .06, 'metal', iron); Benches.push([x, z + .08]); };
  const bin = (x, z) => { box(x, .45, z, .5, .9, .5, 'metal', C('#2f6d3a'), { shape: 1 }); box(x, .95, z, .58, .12, .58, 'metal', iron, { shape: 1 }); };
  const hydrant = (x, z) => { box(x, .35, z, .3, .7, .3, 'metal', C('#c8322a'), { shape: 1 }); box(x, .76, z, .34, .2, .34, 'metal', C('#c8322a'), { shape: 2 }); box(x, .45, z, .52, .14, .14, 'metal', C('#d8d8d8')); };
  const crates = (x, z) => { for (const [ox, y, oz] of [[0, .3, 0], [.65, .3, .05], [.3, .9, 0]]) { box(x + ox, y, z + oz, .6, .6, .6, 'wood', wood); for (const e of [-.24, .24]) box(x + ox, y + e, z + oz + .31, .6, .07, .03, 'wood', C('#5c3b22')); }
    box(x - .7, .45, z, .6, .9, .6, 'wood', C('#7a4a28'), { shape: 1 }); for (const y of [.2, .7]) box(x - .7, y, z, .63, .06, .63, 'metal', iron, { shape: 1 }); };
  const table = (x, z) => { box(x, .37, z, .14, .74, .14, 'metal', iron); box(x, .77, z, 1.1, .07, 1.1, 'wood', white, { shape: 1 }); box(x, 1.45, z, .07, 1.3, .07, 'metal', iron); box(x, 2.2, z, 2, .45, 2, 'cloth', C(pick(['#d8332c', '#2d6fd0', '#f2b21a'])), { shape: 3 });
    for (const s of [-.85, .85]) { box(x + s, .24, z, .4, .48, .4, 'wood', wood); box(x + s * 1.22, .72, z, .07, .5, .4, 'wood', wood); } };
  const sign = (x, z) => { box(x, 1.1, z, .08, 2.2, .08, 'metal', C('#9aa0a6'), { shape: 1 }); box(x, 2.35, z, .6, .6, .06, 'metal', C('#2d5fb0')); box(x, 2.35, z + .04, .42, .1, .02, 'metal', white); };
  const kinds = [bench, bin, hydrant, crates, table, sign, bench, bin].map(frei);
  let n = 0;
  for (let i = 0; i < 110; i++) { const a = i * 2.39996, d = i % 2 ? rnd(55, 61) : rnd(29, 33), x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z, 1.4)) kinds[n++ % kinds.length](x, z); }
  for (const [x, z] of [[-6, 8.6], [6, 8.6], [-6, -8.6], [6, -8.6]]) bench(x, z);
  const cols = ['#c5332b', '#2d5fb0', '#e6b417', '#2f8a55', '#e9e9ee', '#7a3fa0'];
  for (let i = 0; i < 10; i++) car(i < 5 ? -40.6 : 40.6, -70 + (i % 5) * 33 + (i < 5 ? 0 : 9), cols[i % 6], true);
  // Spielplatz
  const px = 24, pz = -28; deco(px, .02, pz, 13, .04, 10, C('#d9c089'), 5);
  for (const s of [-1.6, 1.6]) box(px + s, 1.2, pz, .14, 2.4, .14, 'metal', C('#d8332c')); box(px, 2.45, pz, 3.5, .14, .14, 'metal', C('#d8332c'));
  for (const s of [-.7, .7]) { for (const t of [-.24, .24]) box(px + s + t, 1.5, pz, .03, 1.8, .03, 'metal', iron); box(px + s, .58, pz, .6, .07, .3, 'wood', wood); }
  for (let i = 0; i < 5; i++) box(px + 4, .15 + i * .3, pz - 1.4 + i * .28, .8, .3, .28, 'wood', C('#2d6fd0'));
  for (let i = 0; i < 6; i++) box(px + 4, 1.42 - i * .25, pz + .15 + i * .42, .8, .1, .46, 'metal', C('#f2b21a'));
  // Brunnen
  const bx = -24, bz = -27; box(bx, .25, bz, 4.6, .5, 4.6, 'stone', C('#b8b2a6'), { shape: 1 }); deco(bx, .52, bz, 4, .05, 4, C('#2a7aa8'), 0, .3, 1);
  box(bx, 1, bz, .6, 1, .6, 'stone', C('#b8b2a6'), { shape: 1 }); box(bx, 1.6, bz, 1.8, .25, 1.8, 'stone', C('#cfc9bc'), { shape: 1 }); box(bx, 2, bz, .5, .6, .5, 'stone', C('#cfc9bc'), { shape: 2 });
}
// ---------- Feuerwerk mit mehr Details ----------
function itemDetails(it) {
  const b = it.b, [w, h, d] = it.d.s;
  if (!it.d.vis.length || V.dist(b.p, G.pl.p) > 18) return;
  const at = (x, y, z) => V.add(b.p, Q.rot(b.q, [x, y, z])), put = (x, y, z, sx, sy, sz, col, shape = 0, e = .1) => R.box(at(x, y, z), b.q, sx, sy, sz, col, 1, 0, e, shape);
  put(0, -h * .05, d / 2 + .004, w * .62, h * .3, .008, [.96, .93, .82]); // Etikett mit Warnzeichen
  put(0, -h * .05, d / 2 + .01, w * .5, h * .07, .006, [.85, .12, .1]); put(-w * .2, h * .05, d / 2 + .01, w * .1, h * .08, .006, [1, .75, .05], 3);
  for (let i = 0; i < 5; i++) put(-w * .2 + i * w * .1, -h * .15, d / 2 + .01, w * .04, h * .045, .006, [.12, .12, .12]);
  if (h > w * 2.2) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x * w * .62, -h * .36, z * d * .62, x ? w * .34 : .012, h * .2, z ? d * .34 : .012, [.9, .15, .12]); // Leitflossen
  else if (w > h * 1.2) for (let x = -2; x <= 2; x++) for (let z = -1; z <= 1; z++) { put(x * w * .18, h / 2 + .012, z * d * .27, w * .12, .025, w * .12, [.75, .65, .45], 1); put(x * w * .18, h / 2 + .027, z * d * .27, w * .07, .008, w * .07, [.05, .04, .04], 1); }
}
// ---------- Einwohner 2.0 (ersetzt die alten) ----------
function spawnNPCs(id) {
  NPCs.length = 0;
  for (let i = 0; i < 34; i++) {
    const kind = ['walk', 'walk', 'work', 'chat', 'sit', 'walk'][i % 6], a = i * 2.39996, d = 7 + (i % 9) * 3.2;
    let x = Math.cos(a) * d, z = Math.sin(a) * d, face = null;
    if (kind === 'sit' && Benches.length) [x, z] = Benches[(i * 7) % Benches.length], face = 0;
    if (kind === 'chat') { const prev = NPCs[i - 1]; x = prev.x + 1.1; z = prev.z; prev.kind = 'chat'; prev.face = Math.PI / 2; prev.tx = prev.x; prev.tz = prev.z; face = -Math.PI / 2; }
    NPCs.push({ kind, x, z, hx: x, hz: z, tx: x, tz: z, a: face ?? rnd(TAU), face, t: rnd(20), wait: rnd(4), flee: 0, down: 0, watch: 0, job: i % 5, jt: rnd(4, 9), size: i % 11 === 5 ? .7 : rnd(.93, 1.08), dog: i % 13 === 0,
      shirt: pick([[.75, .18, .18], [.18, .35, .7], [.15, .5, .35], [.85, .65, .15], [.45, .22, .55], [.85, .85, .82], [.2, .22, .26]]), skin: pick([[.95, .76, .62], [.8, .6, .45], [.62, .43, .3], [.45, .3, .22]]),
      pants: pick([[.15, .2, .34], [.3, .26, .2], [.1, .1, .12], [.35, .38, .42]]), hair: pick([[.16, .09, .05], [.72, .52, .2], [.04, .03, .03], [.5, .2, .08], [.7, .7, .72]]) });
  }
}
function scareNPCs(p, o) {
  for (const n of NPCs) { const d = Math.hypot(n.x - p[0], n.z - p[2]);
    if (d < o.radius * .8 && o.power > 40) n.down = 3;
    else if (d < o.radius + 8 && o.power > 10) { n.flee = 4; n.tx = n.x + (n.x - p[0]) / (d + .1) * 12; n.tz = n.z + (n.z - p[2]) / (d + .1) * 12; }
    else if (d < 90) { n.watch = 3.5; n.look = Math.atan2(p[0] - n.x, p[2] - n.z); } }
}
function updateNPCs(dt) {
  for (const n of NPCs) {
    if (n.down > 0) { n.down -= dt; continue; }
    n.t += dt; n.flee -= dt; n.watch -= dt; n.wait -= dt; n.moving = false;
    const calm = n.flee <= 0;
    if (calm && n.watch > 0) { n.a = n.look; continue; }
    if (n.kind === 'work' && (n.jt -= dt) < 0) { n.job = (n.job + 1 + (Math.random() * 4 | 0)) % 5; n.jt = rnd(5, 11); n.tx = n.hx + (n.job === 1 || n.job === 2 ? rnd(-5, 5) : 0); n.tz = n.hz + (n.job === 1 || n.job === 2 ? rnd(-5, 5) : 0); }
    const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz);
    if (d < .3) {
      if (calm && n.face !== null) n.a = n.face;
      if (n.kind === 'walk' && n.wait < 0) { n.tx = n.hx + rnd(-14, 14); n.tz = n.hz + rnd(-14, 14); n.wait = rnd(6, 14); }
      continue;
    }
    const v = (n.flee > 0 ? 4 : n.kind === 'walk' ? 1.3 : 1) * dt, nx = n.x + dx / d * v, nz = n.z + dz / d * v;
    n.a = Math.atan2(dx, dz);
    if (n.kind !== 'sit' && n.kind !== 'chat' && solidAt(nx, .15, nz).length) { n.tx = n.x + rnd(-6, 6); n.tz = n.z + rnd(-6, 6); } else { n.x = nx; n.z = nz; n.moving = true; }
    const px = n.x - G.pl.p[0], pz = n.z - G.pl.p[2], pd = Math.hypot(px, pz);
    if (pd < .55 && pd > .01) { n.x += px / pd * (.55 - pd); n.z += pz / pd * (.55 - pd); }
  }
}
function renderNPCs() {
  renderLife();
  for (const n of NPCs) {
    if (Math.hypot(n.x - G.pl.p[0], n.z - G.pl.p[2]) > 75) continue;
    const k = n.size, lie = n.down > 0, home = !n.moving && n.flee <= 0, sit = n.kind === 'sit' && home, cheer = n.watch > 0 && home, job = n.kind === 'work' && n.flee <= 0 ? n.job : -1, chat = n.kind === 'chat' && home;
    const q = Q.mul(Q.axis(0, 1, 0, n.a), Q.axis(1, 0, 0, lie ? -1.57 : 0)), o = [n.x, lie ? .2 : sit ? -.34 * k : 0, n.z];
    const part = (x, y, z, sx, sy, sz, col, shape = 0, rx = 0) => R.box(V.add(o, Q.rot(q, [x * k, y * k, z * k])), rx ? Q.mul(q, Q.axis(1, 0, 0, rx)) : q, sx * k, sy * k, sz * k, col, 1, 0, .06, shape);
    const limb = (x, y, a1, a2, l1, l2, w, c1, c2) => { // zwei Gelenke: a<0 = nach vorn
      const y1 = y - Math.cos(a1) * l1, z1 = -Math.sin(a1) * l1, y2 = y1 - Math.cos(a2) * l2, z2 = z1 - Math.sin(a2) * l2;
      part(x, (y + y1) / 2, z1 / 2, w, l1 + .05, w, c1, 1, a1); part(x, y1, z1, w * 1.02, w, w, c1, 2); part(x, (y1 + y2) / 2, (z1 + z2) / 2, w * .84, l2 + .03, w * .84, c2, 1, a2); return [y2, z2]; };
    const ph = n.t * (n.flee > 0 ? 13 : 6.5), black = [.07, .06, .07], white = [.95, .95, .95];
    for (const s of [-1, 1]) {
      const sw = n.moving ? Math.sin(ph) * .65 * s : 0, [fy, fz] = limb(s * .11, .9, sit ? -1.5 : sw, sit ? 0 : sw + (n.moving ? Math.max(0, Math.cos(ph) * s) * .9 : 0), .41, .41, .18, n.pants, n.pants);
      part(s * .11, fy, fz + .05, .17, .11, .29, black, 2); part(s * .11, fy - .05, fz + .05, .18, .03, .3, white);
      let up = n.moving ? -sw : Math.sin(n.t * 1.4) * .05 * s, low = up - .15;
      if (cheer) { up = -2.7 + Math.sin(n.t * 9 + s) * .25; low = up - .2; }
      else if (job === 2) { up = -.5; low = -1.6; } else if (job === 1) { up = -.7 + Math.sin(n.t * 3) * .35; low = up - .3; }
      else if (s > 0 && home && job === 0) { up = -1.1 - Math.sin(n.t * 6) * .6; low = up - .6; } else if (s > 0 && home && job === 3) { up = -1.9 + Math.sin(n.t * 2.5) * .4; low = up - .3; }
      else if (s > 0 && chat && Math.sin(n.t * .9 + n.x) > 0) { up = -.5; low = -1.7 + Math.sin(n.t * 5) * .35; } else if (sit) { up = -.3; low = -1.3; }
      const ax = NPCs.indexOf(n) % 2 ? .22 : .255; // Arme direkt an der Schulter
      const [hy, hz] = limb(s * ax, 1.38, up, low, .29, .27, .11, n.shirt, n.skin);
      part(s * ax, hy - .025, hz, .075, .09, .05, n.skin, 7); for (let f = 0; f < 4; f++) part(s * ax + (f - 1.5) * .019, hy - .09, hz + .004, .017, f % 3 ? .065 : .052, .022, n.skin, 7); part(s * ax - s * .048, hy - .035, hz + .022, .022, .06, .024, n.skin, 7); part(s * ax, hy + .025, hz, .085, .025, .085, n.shirt, 1);
      if (s > 0 && job === 0 && home) { part(.3, hy + .1, hz + .14, .045, .045, .34, [.45, .3, .18]); part(.3, hy + .1, hz + .31, .12, .2, .11, [.55, .57, .6]); }
    }
    // Körperbau: jede zweite Person weiblich (schmalere Schultern, Hüfte, andere Frisuren)
    const i = NPCs.indexOf(n), w = i % 2 === 1, sh = w ? .38 : .45, iris = [[.25, .14, .07], [.2, .35, .55], [.2, .4, .22]][i % 3];
    const dunkel = n.shirt.map(c => c * .65), lippe = w ? [.72, .24, .28] : [n.skin[0] * .85, n.skin[1] * .62, n.skin[2] * .62], schatten = n.skin.map(c => c * .86);
    const talk = chat ? Math.abs(Math.sin(n.t * 8)) * .02 : cheer ? .025 : 0, blink = n.t % 3.3 < .13, hy = (cheer ? .02 : 0) + Math.sin(n.t * 1.8) * .004;
    part(0, .94, 0, w ? .38 : .34, .17, .23, n.pants, 7); part(0, 1.02, 0, w ? .31 : .35, .05, .235, black, 7); part(0, 1.02, .12, .05, .04, .012, [.8, .7, .3], 7); // Hüfte, Gürtel
    part(0, 1.13, 0, w ? .29 : .35, .24, .2, n.shirt, 7); part(0, 1.31, 0, sh - .05, .26, .235, n.shirt, 7); // Taille, Brustkorb
    for (const s of [-1, 1]) { part(s * (sh / 2 - .015), 1.38, 0, .14, .13, .16, n.shirt, 2); part(s * .05, 1.435, .095, .075, .03, .05, white, 7); part(s * .1, 1.13, .108, .08, .012, .012, dunkel); }
    part(0, 1.24, .121, .014, .3, .008, dunkel); for (let k = 0; k < 4; k++) part(0, 1.14 + k * .075, .126, .018, .018, .01, white, 2); // Knopfleiste
    if (w && i % 4 === 1 && job < 0 && !sit) { part(0, .86, 0, .42, .22, .27, n.shirt, 1); part(0, .72, 0, .46, .12, .3, dunkel, 1); }
    part(0, 1.47, 0, .095, .11, .095, schatten, 1);
    const Y = 1.62 + hy; // Kopf in menschlichen Proportionen
    part(0, Y + .015, -.005, .235, .27, .245, n.skin, 2); part(0, Y - .06, .02, .19, .14, .2, n.skin, 2); part(0, Y - .105, .07, .09, .055, .08, n.skin, 2); // Schädel, Kiefer, Kinn
    for (const s of [-1, 1]) {
      part(s * .05, Y + .02, .105, .048, blink ? .008 : .026, .022, white, 2);
      if (!blink) { part(s * .05, Y + .02, .117, .022, .022, .008, iris, 2); part(s * .05, Y + .02, .122, .01, .01, .004, black, 2); }
      part(s * .05, Y + .036, .112, .056, .009, .018, n.skin, 2); part(s * .052, Y + .054, .11, .062, .011, .018, n.hair, 7); // Lid, Braue
      part(s * .117, Y, -.012, .028, .065, .045, n.skin, 2); part(s * .122, Y, -.008, .012, .033, .022, schatten, 2); // Ohr
    }
    part(0, Y - .005, .122, .022, .065, .028, n.skin, 7); part(0, Y - .032, .132, .038, .028, .03, n.skin, 2); // Nase
    part(0, Y - .062, .114, .065, .012, .018, lippe, 2); part(0, Y - .078 - talk, .11, .055, .015, .018, lippe, 2); if (talk > .006) part(0, Y - .069 - talk / 2, .108, .045, talk, .012, [.2, .05, .05], 2);
    part(0, Y + .1, -.02, .255, .14, .265, n.hair, 2); part(0, Y + .025, -.07, .245, .2, .14, n.hair, 2); part(.04, Y + .115, .07, .17, .06, .09, n.hair, 2); // Frisur
    if (w) { if (i % 6 === 3) part(0, Y + .04, -.17, .09, .26, .09, n.hair, 2); else { part(0, Y - .11, -.075, .26, .3, .11, n.hair, 7); for (const s of [-1, 1]) part(s * .115, Y - .08, -.02, .05, .25, .1, n.hair, 7); } }
    else if (i % 8 === 4) { part(0, Y - .085, .08, .15, .085, .09, n.hair, 2); part(0, Y - .05, .12, .085, .018, .02, n.hair, 7); } // Bart
    if (i % 5 === 3) { for (const s of [-1, 1]) { for (const dy of [-.022, .022]) part(s * .05, Y + .02 + dy, .132, .064, .006, .006, black); for (const dx of [-.031, .031]) part(s * .05 + dx, Y + .02, .132, .006, .044, .006, black); part(s * .1, Y + .025, .06, .006, .006, .14, black); } part(0, Y + .03, .132, .035, .006, .006, black); } // Brille
    if (job >= 0) { part(0, 1.77, 0, .29, .16, .3, [1, .8, .05], 2); part(0, 1.735, .025, .32, .028, .35, [1, .8, .05], 1); part(0, 1.2, 0, .47, .34, .29, [1, .5, .05], 1); part(0, 1.13, 0, .48, .045, .3, [.85, .92, .92], 1); }
    if (job === 1) { part(.05, .68, .52, .04, 1.05, .04, [.55, .36, .18], 1, -.55); part(.05, .12, .82, .42, .17, .14, [.85, .7, .25]); }
    if (job === 2) { part(0, 1.07, .5, .48, .34, .34, [.66, .48, .26]); part(0, 1.25, .5, .08, .02, .35, [.85, .75, .5]); }
    if (n.dog) { const dx = .8, wag = Math.sin(n.t * 12) * .06, fur = [.55, .35, .18];
      part(dx, .36, .05, .22, .22, .48, fur, 2); part(dx, .52, .32, .2, .2, .2, fur, 2); part(dx, .49, .44, .09, .08, .12, fur, 2); part(dx, .5, .5, .04, .04, .03, black, 2); part(dx + wag, .5, -.24, .05, .2, .05, fur, 1, -.6);
      for (const s of [-.07, .07]) { part(dx + s, .6, .3, .06, .11, .04, [.35, .2, .1], 2); for (const z of [-.12, .2]) part(dx + s, .13, z + (n.moving ? Math.sin(ph * 1.5 + z * 9 + s * 20) * .08 : 0), .065, .28, .065, fur, 1); } }
  }
}
