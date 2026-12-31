'use strict';
// ---------- Tastenbelegung wie in Minecraft ----------
const AKTIONEN = [['Bewegung'], ['KeyW', 'Vorwärts'], ['KeyS', 'Rückwärts'], ['KeyA', 'Links'], ['KeyD', 'Rechts'], ['Space', 'Springen / hoch'], ['ShiftLeft', 'Rennen'], ['KeyQ', 'Runter (Flug)'], ['KeyV', 'Fliegen'],
  ['Benutzen'], ['Mouse0', 'Benutzen'], ['Mouse2', 'Zweitfunktion'], ['KeyF', 'Anzünden / Tür'], ['KeyG', 'Werfen'], ['KeyE', 'Inventar'], ['KeyR', 'Drehen'], ['KeyX', 'Neigen'], ['Backspace', 'Letztes entfernen'], ['Enter', 'Fernzünder'],
  ['Kamera und Welt'], ['KeyT', 'Zeit-Tempo'], ['KeyP', 'Pause'], ['KeyB', 'Kamera wechseln'], ['KeyU', 'Freecam'], ['KeyH', 'Oberfläche aus'], ['KeyJ', 'Tag / Nacht'], ['KeyK', 'Speichern'], ['KeyL', 'Laden'], ['KeyM', 'Menü'],
  ['Hotbar (Mausrad geht immer)'], ...Array.from({ length: 9 }, (_, i) => ['Digit' + (i + 1), 'Slot ' + (i + 1)]), ['KeyN', 'Nächster Slot']];
const IDS = AKTIONEN.filter(a => a[1]).map(a => a[0]);
let belegung = { ...Object.fromEntries(IDS.map(i => [i, i])), ...store.get('tasten', {}) }, wartet = null, liste = null;
const tastenName = c => !c ? '—' : ({ Mouse0: 'Linksklick', Mouse1: 'Mausrad-Klick', Mouse2: 'Rechtsklick', Mouse3: 'Maustaste 4', Mouse4: 'Maustaste 5', Space: 'Leertaste', ShiftLeft: 'Shift links', ShiftRight: 'Shift rechts', ControlLeft: 'Strg links', Backspace: 'Rücktaste', Enter: 'Enter',
  KeyY: 'Z', KeyZ: 'Y' })[c] || c.replace(/^Key|^Digit/, '').replace('Arrow', 'Pfeil ');
const aktionFuer = code => IDS.find(i => belegung[i] === code);
function belege(id, code) {
  const alt = aktionFuer(code); if (alt && alt !== id) belegung[alt] = belegung[id]; // belegte Taste: tauschen
  belegung[id] = code; wartet = null; G.keys = {}; store.set('tasten', belegung); zeigeTasten();
}
function zeigeTasten() {
  if (!liste) return;
  liste.replaceChildren(...AKTIONEN.map(([id, name]) => name ? el('div', { class: 'taste' }, el('span', {}, name),
    el('button', { class: wartet === id ? 'sel' : '', onclick: e => { e.stopPropagation(); wartet = id; zeigeTasten(); } }, wartet === id ? '> Taste drücken <' : tastenName(belegung[id]))) : el('h3', {}, id)),
    el('button', { onclick: () => { belegung = Object.fromEntries(IDS.map(i => [i, i])); wartet = null; store.set('tasten', belegung); zeigeTasten(); } }, 'Alles zurücksetzen'));
}
function tastenMenue() { liste = el('div', { class: 'tasten' }); wartet = null; zeigeTasten(); return liste; }
const imSpiel = () => G.running && !G.menu;
for (const type of ['keydown', 'keyup']) addEventListener(type, e => {
  if (!e.isTrusted) return;
  const stop = () => { e.stopImmediatePropagation(); e.preventDefault(); };
  if (wartet && liste?.isConnected) { stop(); if (type === 'keydown') { if (e.code === 'Escape') { wartet = null; zeigeTasten(); } else belege(wartet, e.code); } return; }
  if (e.ctrlKey && e.code !== 'ControlLeft' || e.metaKey || /INPUT|TEXTAREA/.test(document.activeElement?.tagName) && document.activeElement.type === 'text') return;
  const ziel = aktionFuer(e.code);
  if (ziel === e.code) { if (ziel.startsWith('Mouse')) stop(); return; }
  if (!ziel) { if (IDS.includes(e.code)) stop(); return; } // alte Taste ist nicht mehr belegt
  stop();
  if (ziel === 'Mouse0' || ziel === 'Mouse2') { if (type === 'keydown' && !e.repeat && imSpiel()) useTool(ziel === 'Mouse2'); return; }
  dispatchEvent(new KeyboardEvent(type, { code: ziel, repeat: e.repeat, bubbles: true }));
}, true);
for (const type of ['pointerdown', 'pointerup']) addEventListener(type, e => {
  if (e.pointerType !== 'mouse') return;
  const code = 'Mouse' + e.button, stop = () => { e.stopImmediatePropagation(); e.preventDefault(); };
  if (wartet && liste?.isConnected) { stop(); if (type === 'pointerdown') { belege(wartet, code); addEventListener('click', k => { k.stopImmediatePropagation(); k.preventDefault(); }, { capture: true, once: true }); } return; }
  if (!imSpiel() || e.target.tagName !== 'CANVAS') return;
  const ziel = aktionFuer(code);
  if ((code === 'Mouse0' && ziel === 'Mouse0') || (code === 'Mouse2' && ziel === 'Mouse2') || (!document.pointerLockElement && code === 'Mouse0')) return;
  stop();
  if (!ziel) return;
  if (ziel === 'Mouse0' || ziel === 'Mouse2') { if (type === 'pointerdown') useTool(ziel === 'Mouse2'); return; }
  const t = type === 'pointerdown' ? 'keydown' : 'keyup';
  dispatchEvent(new KeyboardEvent(t, { code: ziel, bubbles: true }));
}, true);
