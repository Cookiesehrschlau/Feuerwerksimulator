'use strict';
// ---------- Einwohner ----------
const NPCs = [];
function spawnNPCs(id) {
  NPCs.length = 0;
  const spots = id === 'industrie' ? [[-12, 6], [-5, -4], [4, -2], [10, 2], [14, 8], [-18, 12], [2, 15], [9, -4], [-20, 0], [18, -6]] : [[-5, 5], [5, 5], [0, -8], [10, 10], [-10, 10], [14, 2], [-3, 14], [8, -12], [-16, 9], [2, 9]];
  spots.forEach(([x, z], i) => NPCs.push({ x, z, hx: x, hz: z, tx: x, tz: z, a: rnd(TAU), t: rnd(9), wait: rnd(3), work: i % 3 === 0, flee: 0, down: 0,
    shirt: pick([[.8, .2, .2], [.2, .4, .8], [.2, .6, .3], [.9, .7, .1], [.5, .2, .6]]), skin: pick([[.95, .76, .6], [.75, .55, .4], [.5, .34, .24]]) }));
}
function scareNPCs(p, o) {
  for (const n of NPCs) { const d = Math.hypot(n.x - p[0], n.z - p[2]);
    if (d < o.radius * .8 && o.power > 40) n.down = 3;
    if (d < o.radius + 9 && o.power > 10) { n.flee = 3; n.tx = n.x + (n.x - p[0]) / (d + .1) * 10; n.tz = n.z + (n.z - p[2]) / (d + .1) * 10; } }
}
function updateNPCs(dt) {
  for (const n of NPCs) {
    if (n.down > 0) { n.down -= dt; continue; }
    n.t += dt; n.flee -= dt; n.wait -= dt;
    n.moving = false;
    if (n.work) { n.jt = (n.jt ?? 0) - dt;
      if (n.jt < 0) { n.job = ((n.job ?? (Math.random() * 5 | 0)) + 1 + (Math.random() * 4 | 0)) % 5; n.jt = rnd(5, 11); n.wait = 0;
        if (n.job === 2 || n.job === 1) { n.tx = n.hx + rnd(-5, 5); n.tz = n.hz + rnd(-5, 5); } else { n.tx = n.hx; n.tz = n.hz; } } }
    if (n.flee <= 0 && n.work && Math.hypot(n.x - n.tx, n.z - n.tz) < .4) { if (n.job === 2) { const back = Math.hypot(n.tx - n.hx, n.tz - n.hz) > .5; n.tx = back ? n.hx : n.hx + rnd(-6, 6); n.tz = back ? n.hz : n.hz + rnd(-6, 6); } continue; }
    let dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz);
    if (d < .3) { if (n.wait < 0) { n.tx = n.work ? n.hx : n.hx + rnd(-8, 8); n.tz = n.work ? n.hz : n.hz + rnd(-8, 8); n.wait = rnd(5, 10); } continue; }
    const v = (n.flee > 0 ? 3.8 : 1.2) * dt, nx = n.x + dx / d * v, nz = n.z + dz / d * v;
    n.a = Math.atan2(dx, dz);
    if (solidAt(nx, .15, nz).length) { n.tx = n.x + rnd(-5, 5); n.tz = n.z + rnd(-5, 5); } else { n.x = nx; n.z = nz; n.moving = true; }
    const px = n.x - G.pl.p[0], pz = n.z - G.pl.p[2], pd = Math.hypot(px, pz);
    if (pd < .55 && pd > .01) { n.x += px / pd * (.55 - pd); n.z += pz / pd * (.55 - pd); }
  }
}
let smokeT = 0;
function renderLife() {
  const t = performance.now() / 1000, pl = G.pl.p;
  if (t > smokeT) { smokeT = t + .45; for (const c of Chimneys) if (Math.hypot(c[0] - pl[0], c[2] - pl[2]) < 55) FX.puff(c.slice(), [.3, .8, .1], [.72, .72, .75], .3, 1.4, .3); }
  for (let i = 0; i < 16; i++) { const a = t * (.09 + i % 3 * .02) + i * .55, R0 = 24 + i * 3, p = [Math.cos(a) * R0, 17 + i % 5 * 2 + Math.sin(t + i), Math.sin(a) * R0], q = Q.axis(0, 1, 0, -a), f = Math.sin(t * 7 + i) * .7;
    R.box(p, q, .14, .14, .5, [.12, .12, .15], 1, 0, 0, 2); for (const k of [-1, 1]) R.box(V.add(p, Q.rot(q, [k * .3, f * .2, 0])), Q.mul(q, Q.axis(0, 0, 1, k * f)), .6, .03, .2, [.18, .18, .22], 1, 0, 0); }
  for (let i = 0; i < 14; i++) { const p = [Math.cos(i * 2.4) * (6 + i) + Math.sin(t * 1.3 + i) * 2, .8 + Math.sin(t * 3 + i) * .3, Math.sin(i * 2.4) * (6 + i) + Math.cos(t + i) * 2], f = Math.abs(Math.sin(t * 14 + i)), col = [[1, .8, .2], [.95, .4, .6], [.4, .7, 1]][i % 3];
    for (const k of [-1, 1]) R.box(V.add(p, [k * .05 * (1 - f * .6), f * .05, 0]), Q.axis(0, 0, 1, k * f), .11, .012, .09, col, 1, 0, .4, 2); }
}
function renderNPCs() {
  renderLife();
  NPCs.forEach((n, i) => {
    const lie = n.down > 0, q = Q.mul(Q.axis(0, 1, 0, n.a), Q.axis(1, 0, 0, lie ? -1.57 : 0));
    const near = Math.hypot(G.pl.p[0] - n.x, G.pl.p[2] - n.z) < 4, wave = near && !n.moving && !n.work ? -2.7 + Math.sin(n.t * 9) * .35 : 0, blink = (n.t + i) % 3.5 < .12;
    const sw = n.moving ? Math.sin(n.t * (n.flee > 0 ? 14 : 7)) * .7 : 0, job = n.work && n.flee <= 0 ? n.job ?? 0 : -1, still = !n.moving;
    const hit = job === 0 && still ? -1.2 - Math.sin(n.t * 6) * .8 : job === 1 ? -.7 + Math.sin(n.t * 3) * .4 : job === 2 ? -1.35 : job === 3 && still ? -2.1 + Math.sin(n.t * 2.5) * .5 : job === 4 && still ? (Math.sin(n.t * 1.2) > .3 ? -2.2 : -.6) : 0;
    const o = [n.x, lie ? .2 : n.moving ? Math.abs(Math.cos(n.t * 7)) * .04 : 0, n.z];
    const part = (x, y, z, sx, sy, sz, col, shape = 0, rot = 0, py = y) => { const rq = Q.axis(1, 0, 0, rot), l = V.add([x, py, 0], Q.rot(rq, [0, y - py, z])); R.box(V.add(o, Q.rot(q, l)), Q.mul(q, rq), sx, sy, sz, col, 1, 0, .06, shape); };
    const pants = [[.16, .2, .36], [.25, .22, .2], [.12, .12, .14]][i % 3], hair = [[.18, .1, .05], [.75, .55, .2], [.05, .04, .04], [.55, .22, .08]][i % 4], white = [.95, .95, .95], black = [.07, .06, .07];
    for (const k of [-1, 1]) { // Beine, Schuhe
      part(k * .11, .62, 0, .19, .44, .2, pants, 1, sw * k, .84); part(k * .11, .27, -Math.max(0, sw * k) * .12, .16, .4, .17, pants, 1, sw * k, .84); part(k * .11, .48, .01, .17, .12, .18, pants, 2, sw * k, .84); part(k * .11, .06, .05, .18, .12, .3, black, 2, sw * k, .84); }
    part(0, .86, 0, .4, .09, .26, black, 1); part(0, .86, .13, .08, .06, .02, [.9, .75, .2]); // Gürtel
    part(0, 1.14, 0, .44, .5, .27, n.shirt, 1); part(0, 1.34, 0, .5, .26, .28, n.shirt, 2); // Rumpf, Schultern
    part(0, 1.41, .11, .18, .07, .08, white, 2); for (let b = 0; b < 3; b++) part(0, 1.02 + b * .11, .137, .035, .035, .02, white, 2);
    for (const k of [-1, 1]) { const rot = job === 2 ? -1.35 : job === 1 ? hit : k > 0 ? hit || wave || sw : -sw + Math.sin(n.t * 1.7) * .05; // Arme, Hände
      part(k * .3, 1.19, 0, .15, .34, .15, n.shirt, 1, rot, 1.36); part(k * .3, .93, 0, .1, .26, .1, n.skin, 1, rot, 1.36); part(k * .3, .78, 0, .12, .13, .12, n.skin, 2, rot, 1.36); }
    if (job === 1) { part(.05, .6, .55, .04, 1, .04, [.55, .36, .18], 1, -.6); part(.05, .1, .84, .42, .16, .14, [.85, .7, .25]); }
    if (job === 2) { part(0, 1.08, .52, .48, .36, .36, [.66, .48, .26]); part(0, 1.27, .52, .08, .02, .37, [.85, .75, .5]); }
    if (job === 3 && still) { part(.3, .78, .24, .04, .04, .34, [.5, .5, .55], 0, hit, 1.36); part(.3, .78, .46, .2, .09, .09, [.2, .5, .9], 1, hit, 1.36); }
    if (job === 4 && still) part(.3, .76, .08, .09, .2, .09, [.2, .7, .4], 1, hit, 1.36);
    if (job === 0 && still) { part(.3, .78, .2, .05, .05, .36, [.45, .3, .18], 0, hit, 1.36); part(.3, .78, .38, .13, .22, .12, [.55, .57, .6], 0, hit, 1.36); }
    part(0, 1.47, 0, .12, .12, .12, n.skin, 1); part(0, 1.66, 0, .36, .39, .35, n.skin, 2); // Hals, Kopf
    for (const k of [-1, 1]) { part(k * .075, 1.69, .16, .075, blink ? .012 : .06, .03, white, 2); if (!blink) part(k * .075, 1.69, .178, .034, .034, .016, black, 2); part(k * .075, 1.74, .165, .09, .018, .03, hair); part(k * .185, 1.66, 0, .05, .09, .07, n.skin, 2); }
    if (i % 3 === 1) { part(0, 1.15, -.2, .32, .42, .18, [.3, .5, .25], 2); for (const k of [-1, 1]) part(k * .13, 1.2, .14, .05, .4, .02, [.2, .3, .15]); }
    if (i % 5 === 2) part(0, 1.45, .02, .3, .09, .3, [.85, .2, .2], 1);
    part(0, 1.64, .18, .055, .08, .07, n.skin, 2); part(0, 1.565, .155, .11, .025, .03, [.55, .2, .2]); // Nase, Mund
    part(0, 1.76, -.04, .39, .3, .38, hair, 2);
    if (i % 4 === 1) part(0, 1.6, -.14, .3, .42, .14, hair, 2); // lange Haare
    if (n.work) { part(0, 1.85, 0, .4, .2, .4, [1, .8, .05], 2); part(0, 1.81, .04, .46, .035, .48, [1, .8, .05], 1); part(0, 1.14, .02, .46, .34, .28, [1, .5, .05]); part(0, 1.1, .025, .47, .05, .29, [.85, .9, .9]); }
    else if (i % 4 === 2) { part(0, 1.85, 0, .38, .15, .38, n.shirt, 2); part(0, 1.82, .2, .24, .03, .18, n.shirt); }
  });
}
function clearFireworks() {
  for (const it of Items.slice()) G_remove(it);
  Items.length = 0; Fuses.length = 0; Shells.length = 0; G.later = []; Show.stop(); FX.clear();
}

