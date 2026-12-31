'use strict';
// ---------- Handy: eigene Symbole, kein Zoom ----------
for (const t of ['dblclick', 'gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
const ICONS = [
  '<path d="M9 11V5a1.5 1.5 0 013 0v5V4a1.5 1.5 0 013 0v6V6a1.5 1.5 0 013 0v9c0 4-2.5 6-6 6s-5-2-7-6l-2-3c0-2 2-2 4 1z"/>',
  '<path d="M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 3-6 1 2 2 2 2 2s0-4 1-7z"/>',
  '<path d="M5 13l7-7 7 7M5 19l7-7 7 7"/>',
  '<path d="M6 8h12l1 12H5zM9 8a3 3 0 016 0M9 13h6"/>',
  '<circle cx="15" cy="7" r="3"/><path d="M4 20c1-6 4-9 8-10M4 13l1 7 6-2"/>',
  '<path d="M5 5l7 7 7-7M5 11l7 7 7-7"/>',
  '<path d="M3 8c5 0 7 2 9 6 2-4 4-6 9-6-1 6-4 8-7 8l-2 3-2-3c-3 0-6-2-7-8z"/>',
  '<circle cx="12" cy="13" r="8"/><path d="M12 13V8M9 2h6"/>',
  '<path d="M4 6h16M4 12h16M4 18h16"/>',
  '<path d="M3 7h12v10H3zM15 11l6-4v10l-6-4"/>'];
setTimeout(() => document.querySelectorAll('body.touch #pad button').forEach((b, i) => {
  if (ICONS[i]) b.innerHTML = `<svg viewBox="0 0 24 24" width="58%" height="58%" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[i]}</svg>`;
}), 300);
