'use strict';
// ---------- Türen ----------
const Doors = [];
const doorAngle = d => d.base + d.swing * d.open * d.open * (3 - 2 * d.open) * 1.6;
function doorBox(d) { const x = d.hx + Math.cos(d.base) * d.w, z = d.hz - Math.sin(d.base) * d.w; return [Math.min(d.hx, x) - .06, d.y, Math.min(d.hz, z) - .06, Math.max(d.hx, x) + .06, d.y + d.h, Math.max(d.hz, z) + .06]; }
function lookedDoor() {
  const eye = [G.pl.p[0], G.pl.p[1] + 1.62, G.pl.p[2]], dir = lookDir(G.pl.yaw, G.pl.pitch);
  for (let t = .2; t < 2.8; t += .15) { const p = V.add(eye, V.mul(dir, t));
    for (const d of Doors) { const b = doorBox(d); if (p[0] > b[0] - .15 && p[0] < b[3] + .15 && p[1] > b[1] && p[1] < b[4] && p[2] > b[2] - .15 && p[2] < b[5] + .15) return d; } }
  return null;
}
function toggleDoor(d) {
  if (!d.target) { // vom Spieler weg öffnen
    const nx = -Math.sin(d.base), nz = -Math.cos(d.base);
    d.swing = (G.pl.p[0] - d.hx) * nx + (G.pl.p[2] - d.hz) * nz > 0 ? -1 : 1;
  }
  d.target = d.target ? 0 : 1; Snd.click(); Snd.thump([d.hx, d.y + 1, d.hz]);
}
function renderDoors() {
  for (const d of Doors) {
    d.open += clamp(d.target - d.open, -.035, .035);
    const a = doorAngle(d), q = Q.axis(0, 1, 0, a), at = (u, v, n) => V.add([d.hx, d.y + v, d.hz], Q.rot(q, [u, 0, n]));
    R.box(at(d.w / 2, d.h / 2, 0), q, d.w - .03, d.h - .02, .08, [.45, .27, .13], 1, 0, .04);
    for (const k of [.27, .73]) R.box(at(d.w / 2, d.h * k, 0), q, d.w * .66, d.h * .3, .11, [.36, .2, .09], 1, 0, .04);
    for (const n of [-.09, .09]) R.box(at(d.w - .16, d.h * .46, n), q, .09, .09, .09, [.9, .75, .25], 1, 0, .3, 2);
  }
}

const Chimneys = [];
const mainZ = id => id === 'industrie' ? [12] : [13, -13];
function onRoad(id, x, z, m = 0) {
  const d = Math.hypot(x, z);
  return Math.abs(d - 65) < 2.6 + m || Math.abs(d - 81) < 2.6 + m || (d < 100 && (Math.abs(Math.abs(x) - 36) < 2.4 + m || mainZ(id).some(q => Math.abs(z - q) < 2.4 + m)));
}
