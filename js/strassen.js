'use strict';
// ---------- Straßen: nur Straße auf der Straße, saubere Kreuzungen ----------
let roadMap = 'dorf', paving = false, probe = null;
const halfMain = x => roadMap === 'industrie' && Math.abs(x) <= 40 ? 3.5 : 2.2;
// Liste aller Fahrbahnen, die (x,z) mit Radius r berühren
function roadsAt(x, z, r) {
  const d = Math.hypot(x, z), hit = [];
  for (const R0 of [65, 81]) if (Math.abs(d - R0) < 2.2 + r) hit.push('r' + R0);
  for (const q of [-36, 36]) if (Math.abs(x - q) < 2.2 + r && Math.abs(z) < 92 + r) hit.push('a' + q);
  for (const q of mainZ(roadMap)) if (Math.abs(z - q) < halfMain(x) + r && Math.abs(x) < 94 + r) hit.push('m' + q);
  return hit;
}
const onStreet = o => roadsAt(o.p[0], o.p[2], Math.max(o.s[0], o.s[2]) / 2 + .6).length > 0 && o.p[1] - o.s[1] / 2 < 3.2 && Math.max(o.s[0], o.s[2]) < 12;
function installRoadFilter() {
  if (World.filtered) return;
  World.filtered = true;
  const add = World.add, dec = World.addDecor;
  World.add = o => probe ? (probe.hit ||= onStreet(o), { p: o.p, nb: [] }) : add(o);
  World.addDecor = o => {
    if (probe) { if (o.s[1] > .05) probe.hit ||= onStreet(o); return; }
    if (paving || !onStreet(o)) dec(o);
  };
}
// Ganze Bauwerke (Haus, Baum, Auto, Bank …) nur bauen, wenn sie komplett neben der Straße stehen
function frei(fn) {
  if (!fn || fn.frei) return fn;
  const g = (...a) => {
    if (probe) return fn(...a);
    const n = [Doors.length, Chimneys.length, Maps.lamps?.length, Benches.length];
    probe = { hit: false };
    try { fn(...a); } finally {
      var hit = probe.hit; probe = null;
      Doors.length = n[0]; Chimneys.length = n[1]; if (Maps.lamps) Maps.lamps.length = n[2]; Benches.length = n[3];
    }
    if (!hit) return fn(...a);
  };
  g.frei = true; return g;
}
