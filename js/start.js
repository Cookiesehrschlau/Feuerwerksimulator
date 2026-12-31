'use strict';
// ---------- UI ----------
const UI = (() => {
  let toastT = null, tab = 'welt', invCat = 'Böller', hudT = 0, goalT = 0;
  // Eingabeart: erkennt sich selbst und wechselt mit (auch Laptops mit Touchscreen)
  let touch = SET.control === 'touch' || (SET.control === 'auto' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches);
  function setTouch(on) {
    if (SET.control !== 'auto') on = SET.control === 'touch';
    if (on === touch && document.body.classList.contains('touch') === on) return;
    touch = on; document.body.classList.toggle('touch', on); G.joy = null;
    if (on) unlock();
    if (G.running) refreshBar();
  }
  let locked = false, noLock = false, everLocked = false, wantUnlock = false;

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400); }

  function lock() {
    if (touch || noLock) return;
    const c = $('#view');
    if (!c.requestPointerLock) { noLock = true; return; }
    try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(() => { if (!everLocked) noLock = true; }); } catch (e) { noLock = true; }
  }
  function unlock() { if (document.pointerLockElement) { wantUnlock = true; document.exitPointerLock(); } }

  function open(name) {
    G.menu = name; G.keys = {}; unlock();
    $('#overlay').hidden = false;
    build();
  }
  function close(relock = true) {
    G.menu = null; $('#overlay').hidden = true; $('#overlay').replaceChildren();
    if (relock) lock();
    refreshBar();
  }

  function selectItem(id) {
    G.sel = id; G.variant = null; const ft = DEF[id].fuseType; G.tool = DEF[id].toolIndex ?? (ft === undefined ? 0 : 2); if (ft !== undefined) G.fuseType = ft; G.fuseStart = null;
    if (!G.hot.includes(id)) { G.hot.push(id); if (G.hot.length > 10) G.hot.shift(); }
    refreshBar();
  }
  function setTool(i) { if (G.grab) { G.grab.b.held = false; G.grab.b.sleep = false; G.grab = null; } G.tool = i; G.fuseStart = null; refreshBar(); }

  function refreshBar() {
    $('#favs').replaceChildren();
    $('#tools').replaceChildren(...Array.from({ length: Math.max(9, G.hot.length) }, (_, i) => { const id = G.hot[i];
      return el('button', { class: id && id === G.sel ? 'sel' : '', title: id ? DEF[id].name : '', onclick: e => { e.stopPropagation(); e.currentTarget.blur(); if (id) selectItem(id); } }, ...(id ? [itemIcon(DEF[id])] : [])); }));
    $('#tools .sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function hud() {
    const now = performance.now();
    if (now - hudT < 200) return; hudT = now;
    const tool = TOOLS[G.tool].id;
    let extra = tool === 'fuse' ? '🧵 ' + FUSE_TYPES[G.fuseType].name : tool === 'remote' ? '📡 Kanal ' + G.channel : tool === 'place' ? (DEF[G.sel]?.name || '') + (G.variant ? ' (' + G.variant + ')' : '') : '';
    const flags = [G.pl.fly && '🕊 Flugmodus', G.speed > 1 && '⏩ 3× Tempo', G.speed < 1 && '🐢 Zeitlupe', G.pause && '⏸ Pause', Show.rec && '⏺ Aufnahme', Show.playing && '🎵 Show ' + Show.time.toFixed(0) + ' s', G.camMode === 1 && '🎥 Verfolgerkamera', G.camMode === 2 && '🎥 Zuschauerkamera'].filter(Boolean).join(' · ');
    $('#info').textContent = `${G.map.name} · Zerstört ${(World.destroyed * 100).toFixed(0)} % · ${G.fps || 0} FPS`;
    $('#extra').textContent = [extra, flags].filter(Boolean).join('  |  ');
    $('#cross').hidden = G.camMode !== 0;
    // Feuerwerk im Blick anzeigen
    const h = !G.menu && G.camMode === 0 ? aim(G.grab ? G.grab.b : null) : null;
    const it = h && h.b && h.b.item;
    $('#target').textContent = it ? it.d.name + (it.channel ? ` · Kanal ${it.channel}` : '') + (it.state === 'spent' ? ' (abgebrannt)' : '') : '';
    if (now - goalT > 800) {
      goalT = now;
      for (const [id, name, , check] of GOALS) if (!goalsDone.includes(id) && check()) { goalsDone.push(id); store.set('goals', goalsDone); toast('🏆 Aufgabe geschafft: ' + name); }
    }
  }

  // ---- Menüinhalte ----
  const slider = (label, key, min, max, step, fmt, after) => {
    const out = el('span', { class: 'val' }, fmt(SET[key]));
    return el('label', { class: 'row' }, el('span', {}, label), el('input', { type: 'range', min, max, step, value: SET[key], oninput: e => { SET[key] = +e.target.value; out.textContent = fmt(SET[key]); saveSettings(); if (after) after(); } }), out);
  };
  const check = (label, key) => el('label', { class: 'row' }, el('span', {}, label), el('input', { type: 'checkbox', checked: SET[key], onchange: e => { SET[key] = e.target.checked; saveSettings(); } }));
  const btn = (label, fn, cls = '') => el('button', { class: cls, onclick: fn }, label);
  const pct = v => Math.round(v * 100) + ' %';

  const PAGES = {
    welt: () => [
      el('h3', {}, 'Map'),
      el('div', { class: 'maps' }, Maps.list.map(m => el('button', { class: 'card' + (G.map.id === m.id ? ' sel' : ''), onclick: () => { loadMap(m.id); close(); toast(m.name); } }, el('b', {}, m.name), el('small', {}, m.desc)))),
      el('div', { class: 'btns' }, btn('Map neu aufbauen', () => { loadMap(G.map.id); close(); }), btn('Nur Feuerwerk entfernen', () => { clearFireworks(); close(); })),
      el('h3', {}, 'Himmel & Wetter'),
      slider('Tageszeit', 'dayTime', 0, 1, 0.05, v => v < 0.25 ? 'Nacht' : v < 0.75 ? 'Dämmerung' : 'Tag'),
      el('label', { class: 'row' }, el('span', {}, 'Wetter'), el('select', { onchange: e => { SET.weather = e.target.value; saveSettings(); } }, [['klar', 'Klar'], ['wolken', 'Bewölkt'], ['regen', 'Regen'], ['schnee', 'Schnee'], ['nebel', 'Nebel']].map(([v, n]) => el('option', { value: v, selected: SET.weather === v }, n)))),
      slider('Windstärke', 'wind', 0, 8, 0.5, v => v.toFixed(1) + ' m/s'),
      slider('Windrichtung', 'windDir', 0, 6.28, 0.1, v => Math.round(v * 57.3) + '°'),
      slider('Schwerkraft', 'gravity', 0.1, 2, 0.05, pct),
    ],
    opt: () => [
      el('h3', {}, 'Zerstörung'), check('Gebäude gehen kaputt', 'destruction'), check('Holz, Stoff und Laub brennen', 'fire'), check('Explosionen zünden Nachbarn', 'chain'),
      slider('Maximale Trümmer', 'debrisMax', 200, 2000, 100, v => v + ' Teile'),
      el('h3', {}, 'Bild & Ton'),
      el('label', { class: 'row' }, el('span', {}, 'Grafik'), el('select', { onchange: e => { SET.gfx = e.target.value; saveSettings(); } }, [['ultra', 'Ultra (schärfste Schatten, Überabtastung)'], ['hoch', 'Hoch (Schatten, Verdeckung, Glättung)'], ['mittel', 'Mittel'], ['niedrig', 'Niedrig (für schwache PCs)']].map(([v, n]) => el('option', { value: v, selected: SET.gfx === v }, n)))),
      slider('Spiegelungen', 'refl', 0, 2, 0.1, pct), slider('Nasse Straßen', 'nass', 0, 1, 0.05, pct),
      slider('Helligkeit', 'expo', 0.5, 1.8, 0.05, pct), slider('Farbsättigung', 'sat', 0.5, 1.8, 0.05, pct), slider('Kontrast', 'con', 0, 0.6, 0.02, pct),
      slider('Sichtfeld', 'fov', 55, 100, 1, v => v + '°'), slider('Sichtweite Details', 'sicht', 50, 250, 10, v => v + ' m'),
      slider('Leuchten (Bloom)', 'bloom', 0, 2, 0.1, pct), slider('Bildschirmwackeln', 'shake', 0, 2, 0.1, pct), slider('Auflösung', 'scale', 0.4, 1.2, 0.1, pct),
      slider('Lautstärke', 'volume', 0, 1, 0.05, pct, Snd.vol),
      el('h3', {}, 'Steuerung'),
      el('label', { class: 'row' }, el('span', {}, 'Steuerung für'), el('select', { onchange: e => { SET.control = e.target.value; saveSettings(); setTouch(SET.control === 'touch'); } }, [['auto', 'Automatisch'], ['pc', 'PC (Maus + Tastatur)'], ['touch', 'Handy / Tablet']].map(([v, n]) => el('option', { value: v, selected: SET.control === v }, n)))),
      slider('Mausempfindlichkeit', 'sens', 0.3, 2.5, 0.1, pct), slider('Zeitlupen-Tempo', 'slow', 0.05, 0.5, 0.05, pct),
    ],
    show: () => {
      const sel = el('select', {}, CATALOG.filter(d => d.id !== 'knoten').map(d => el('option', { value: d.id }, d.cat + ' · ' + d.name)));
      const time = el('input', { type: 'number', min: 0, step: 0.5, value: Show.cues.length ? (Show.cues[Show.cues.length - 1].t + 2).toFixed(1) : 0 });
      return [
        el('p', {}, 'Plane eine Show auf einer Zeitleiste. Abschussort ist die Stelle, auf die du gerade schaust.'),
        el('div', { class: 'btns' }, btn('▶ Show starten', () => { if (Show.play()) close(); }, 'go'), btn('■ Stopp', () => { Show.stop(); build(); }), btn('🎲 Zufallsshow mit Finale', () => { Show.random(60); build(); }),
          btn(Show.rec ? '⏹ Aufnahme beenden' : '⏺ Live aufnehmen', () => { const on = !Show.rec; Show.record(on); if (on) { close(); toast('Aufnahme läuft: zünde Feuerwerk, dann im Menü beenden'); } else build(); })),
        el('div', { class: 'btns' }, el('span', {}, 'Sekunde'), time, sel, btn('＋ Hinzufügen', () => { Show.add(Math.max(0, +time.value || 0), sel.value); build(); })),
        el('div', { class: 'btns' }, btn('🎵 Musik wählen', () => pickFile('audio/*', f => { Show.setMusic(f); build(); })), el('span', {}, Show.musicName || 'keine Musik')),
        el('div', { class: 'list' }, Show.cues.map((c, i) => el('div', { class: 'li' }, el('span', {}, c.t.toFixed(1) + ' s'), el('span', {}, DEF[c.id] ? DEF[c.id].name : c.id), btn('✕', () => { Show.remove(i); build(); })))),
        el('div', { class: 'btns' }, btn('Liste leeren', () => { Show.reset(); build(); }), btn('Exportieren', () => download('show.json', JSON.stringify(Show.cues))), btn('Importieren', () => pickFile('.json', f => f.text().then(s => { try { Show.set(JSON.parse(s)); build(); } catch (e) { toast('Datei ist kaputt'); } }))))
      ];
    },
    bp: () => {
      const name = el('input', { type: 'text', placeholder: 'Name', maxlength: 30 });
      const all = Blueprints.all();
      return [
        el('p', {}, 'Speichert aufgestellte Feuerwerke samt Zündschnüren und Kanälen. Schnell: K speichern, L laden.'),
        el('div', { class: 'btns' }, name, btn('Speichern', () => { Blueprints.save(name.value.trim() || 'Aufbau ' + (Object.keys(all).length + 1)); build(); }, 'go')),
        el('div', { class: 'list' }, Object.entries(all).map(([n, b]) => el('div', { class: 'li' }, el('span', {}, n), el('small', {}, b.items.length + ' Teile'), btn('Laden', () => { Blueprints.apply(b); close(); }), btn('✕', () => { const a = Blueprints.all(); delete a[n]; store.set('blueprints', a); build(); })))),
        el('div', { class: 'btns' }, btn('Aktuellen Aufbau exportieren', () => download('blaupause.json', JSON.stringify(Blueprints.snapshot()))), btn('Importieren', () => pickFile('.json', f => f.text().then(s => { try { Blueprints.apply(JSON.parse(s)); close(); } catch (e) { toast('Datei ist kaputt'); } }))))
      ];
    },
    werk: () => {
      const name = el('input', { type: 'text', value: 'Meine Bombe', maxlength: 24 });
      const fx = el('select', {}, Object.entries(EFFECTS).map(([v, n]) => el('option', { value: v }, n)));
      const c1 = el('input', { type: 'color', value: '#ff2a6d' }), c2 = el('input', { type: 'color', value: '#2ad4ff' });
      const size = el('input', { type: 'range', min: 0.5, max: 2.6, step: 0.1, value: 1.2 }), time = el('input', { type: 'range', min: 1, max: 3, step: 0.1, value: 1.9 });
      const f = (l, x) => el('label', { class: 'row' }, el('span', {}, l), x);
      return [
        el('p', {}, 'Stelle deine eigene Kugelbombe zusammen. Du bekommst sie als Mörser und als Rakete.'),
        f('Name', name), f('Effekt', fx), f('Farbe 1', c1), f('Farbe 2', c2), f('Größe', size), f('Flugzeit der Rakete', time),
        el('div', { class: 'btns' }, btn('Bauen und in die Hand nehmen', () => {
          const c = { id: 'x' + Date.now(), name: name.value.trim() || 'Eigene', fx: fx.value, c1: c1.value, c2: c2.value, size: +size.value, time: +time.value };
          customs.push(c); store.set('customs', customs); registerCustom(c); selectItem(c.id); close();
        }, 'go')),
        el('div', { class: 'list' }, customs.map(c => el('div', { class: 'li' }, el('span', {}, c.name), el('small', {}, EFFECTS[c.fx]), btn('✕', () => { removeCustom(c.id); build(); }))))
      ];
    },
    ziele: () => [el('p', {}, `${goalsDone.length} von ${GOALS.length} geschafft`), el('div', { class: 'list' }, GOALS.map(([id, n, d]) => el('div', { class: 'li' }, el('span', {}, goalsDone.includes(id) ? '✅' : '⬜'), el('b', {}, n), el('small', {}, d)))), btn('Fortschritt zurücksetzen', () => { goalsDone = []; G.stats = { fired: 0, rocket: 0, shell: 0, cake: 0, fuse: 0, blasts: 0, maxDestroyed: 0 }; store.set('goals', []); build(); })],
    keys: () => [el('p', {}, 'Klick auf eine Belegung, dann die neue Taste oder Maustaste drücken. Umsehen: Maus oder Pfeiltasten. Esc: Menü.'), tastenMenue()],
  };
  const TABS = [['welt', 'Welt'], ['opt', 'Einstellungen'], ['show', 'Show'], ['bp', 'Blaupausen'], ['werk', 'Werkstatt'], ['ziele', 'Aufgaben'], ['keys', 'Steuerung']];

  function inventory() {
    const cats = CATS.filter(c => CATALOG.some(d => d.cat === c));
    if (!cats.includes(invCat)) invCat = cats[0];
    return [
      el('div', { class: 'head' }, el('h2', {}, 'Funkenladen · alles gratis'), btn('Inventar leeren', () => { G.hot = []; G.sel = null; build(); }), btn('Schließen (E)', () => close())),
      el('div', { class: 'btns mine' }, G.hot.map(id => btn(DEF[id].name + ' ✕', () => { G.hot = G.hot.filter(h => h !== id); if (G.sel === id) { G.sel = null; G.tool = 0; G.fuseStart = null; } build(); refreshBar(); }))),
      el('nav', {}, cats.map(c => btn(c, () => { invCat = c; build(); }, c === invCat ? 'sel' : ''))),
      el('div', { class: 'grid' }, CATALOG.filter(d => d.cat === invCat).map(d => el('div', { class: 'card' + (d.id === G.sel ? ' sel' : ''), onclick: () => { selectItem(d.id); build(); refreshBar(); } }, itemIcon(d),
        el('b', {}, d.name), el('small', {}, d.desc),
        d.variants ? el('div', { class: 'chips' }, d.variants.map(v => el('button', { style: `background:rgb(${COL[v].map(x => x * 255 | 0)})`, title: v, 'aria-label': v, onclick: e => { e.stopPropagation(); selectItem(d.id); G.variant = v; close(); } }))) : null)))
    ];
  }
  function build() {
    const o = $('#overlay');
    const old = o.querySelector('.panel'), scroll = old ? old.scrollTop : 0;
    const panel = el('div', { class: 'panel' });
    if (G.menu === 'inv') panel.append(...inventory());
    else panel.append(
      el('div', { class: 'head' }, el('h2', {}, 'Menü'), btn('Weiter spielen', () => close(), 'go')),
      el('nav', {}, TABS.map(([k, n]) => btn(n, () => { tab = k; build(); }, k === tab ? 'sel' : ''))),
      ...PAGES[tab]());
    o.replaceChildren(panel);
    panel.scrollTop = scroll;
  }

  // ---- Aktionen ----
  function action(code) {
    if (code === 'KeyE' || code === 'Tab') { if (G.menu === 'inv') close(); else open('inv'); return; }
    if (code === 'KeyM' || code === 'Escape') { if (G.menu) close(code !== 'Escape'); else open('menu'); return; }
    if (G.menu) return;
    const n = /^Digit([1-9])$/.exec(code);
    if (n) { if (G.hot[n[1] - 1]) selectItem(G.hot[n[1] - 1]); }
    else if (code === 'KeyU') {
      if (G.free) { G.pl.yaw = G.free.yaw; G.pl.pitch = G.free.pitch; G.free = null; }
      else G.free = { p: G.cam.slice(), yaw: G.pl.yaw, pitch: G.pl.pitch };
      toast(G.free ? '🎥 Freecam an' : 'Freecam aus');
    }
    else if (code === 'KeyV') { G.pl.fly = !G.pl.fly; G.pl.v[1] = 0; }
    else if (code === 'KeyN') selectItem(G.hot[(G.hot.indexOf(G.sel) + 1) % G.hot.length]);
    else if (code === 'KeyF') { const door = lookedDoor(); if (door) { toggleDoor(door); return; } const h = aim(); if (h && h.b && h.b.item) zuende(h.b.item); else toast('Kein Feuerwerk im Blick'); }
    else if (code === 'KeyG') throwSelected();
    else if (code === 'KeyR') G.rot += Math.PI / 8;
    else if (code === 'KeyX') { const s = [0, 0.3, 0.6, 0.9, 1.57, -0.5]; G.tilt = s[(s.indexOf(G.tilt) + 1) % s.length]; toast('Neigung ' + Math.round(G.tilt * 57.3) + '°'); }
    else if (code === 'Backspace') { const it = G.placed.filter(i => !i.gone).pop(); if (it) { G_remove(it); G.placed.splice(G.placed.indexOf(it), 1); } }
    else if (code === 'Enter') fireChannel(0);
    else if (code === 'KeyT') { G.speed = G.speed === 1 || !G.speed ? 3 : G.speed > 1 ? SET.slow : 1; toast(G.speed > 1 ? '⏩ Zeit 3× schneller' : G.speed < 1 ? '🐢 Zeitlupe' : '▶ Normale Zeit'); }
    else if (code === 'KeyP') G.pause = !G.pause;
    else if (code === 'KeyB') { G.camMode = (G.camMode + 1) % 3; G.fcam = null; G.follow = null; }
    else if (code === 'KeyH') { G.hideUI = !G.hideUI; document.body.classList.toggle('photo', G.hideUI); }
    else if (code === 'KeyJ') { SET.dayTime = SET.dayTime < 0.5 ? 1 : 0; saveSettings(); }
    else if (code === 'KeyK') Blueprints.quickSave();
    else if (code === 'KeyL') Blueprints.quickLoad();
  }
  function wheel(dir, shift) {
    if (!shift && dir) {
      if (G.hot.length) { const n = G.hot.indexOf(G.sel); selectItem(G.hot[n < 0 ? 0 : (n + dir + G.hot.length) % G.hot.length]); }
      return;
    }
    const t = TOOLS[G.tool].id;
    if (t === 'fuse') G.fuseType = (G.fuseType + dir + FUSE_TYPES.length) % FUSE_TYPES.length;
    else if (t === 'remote') G.channel = (G.channel - 1 + dir + 9) % 9 + 1;
    else G.rot += dir * Math.PI / 12;
  }
  function look(dx, dy, k) {
    G.pl.yaw -= dx * k * SET.sens;
    G.pl.pitch = clamp(G.pl.pitch - dy * k * SET.sens, -1.5, 1.5);
  }

  function input() {
    const c = $('#view');
    addEventListener('keydown', e => {
      if (!G.running) return;
      setTouch(false);
      const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName) && document.activeElement.type !== 'checkbox' && document.activeElement.type !== 'range';
      if (typing && e.code !== 'Escape') return;
      if (['Tab', 'Space', 'Enter', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !G.menu) e.preventDefault();
      if (e.code === 'Tab') e.preventDefault();
      G.keys[e.code] = true;
      if (!e.repeat && !e.ctrlKey && !e.metaKey) action(e.code);
    });
    addEventListener('keyup', e => { G.keys[e.code] = false;
      if (e.code.startsWith('Shift')) for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) G.keys[k] = false; }); // keine hängende Drehung nach dem Rennen
    addEventListener('blur', () => { G.keys = {}; });
    document.addEventListener('pointerlockchange', () => {
      locked = document.pointerLockElement === c;
      if (locked) everLocked = true;
      else if (G.running && !G.menu && !wantUnlock) open('menu'); // Esc gedrückt
      if (!locked) wantUnlock = false;
    });
    document.addEventListener('mousemove', e => { if (locked && !G.menu) look(clamp(e.movementX, -250, 250), clamp(e.movementY, -250, 250), 0.0023); });
    // Browser verweigert den Mausfang (z. B. in einer Vorschau): Umsehen durch Ziehen
    document.addEventListener('pointerlockerror', () => { if (!everLocked) { noLock = true; toast('Maus lässt sich nicht einfangen: gedrückt halten und ziehen zum Umsehen'); } });
    let drag = null; // Ersatz, falls der Browser den Mausfang verweigert: Maus bewegen genügt
    c.addEventListener('mousemove', e => { if (noLock && !locked && !G.menu && !touch) { look(e.movementX, e.movementY, 0.0035); } });
    setInterval(() => { c.style.cursor = G.running && !G.menu && !touch ? 'none' : ''; }, 200);
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => {
      Snd.init();
      setTouch(e.pointerType === 'touch');
      if (G.menu) return;
      if (e.pointerType === 'mouse') {
        if (locked) { useTool(e.button === 2); return; }
        if (!noLock) { lock(); return; }
        useTool(e.button === 2); return;
      }
      if (drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, btn: e.button, t: performance.now() };
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      look(dx, dy, 0.005);
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved < 8 && performance.now() - drag.t < 350 && !G.menu) useTool(drag.btn === 2);
      drag = null;
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', () => drag = null);
    c.addEventListener('wheel', e => { e.preventDefault(); if (!G.menu) wheel(Math.sign(e.deltaY || e.deltaX), e.shiftKey && !['KeyW', 'KeyA', 'KeyS', 'KeyD'].some(k => G.keys[k])); }, { passive: false });

    // Touch-Steuerung (immer vorbereitet, nur im Touch-Modus sichtbar)
    document.body.classList.toggle('touch', touch);
    {
      const joy = $('#joy'), knob = $('#knob'); let jid = null;
      const move = e => {
        const r = joy.getBoundingClientRect();
        let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
        const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
        G.joy = [x, y]; G.keys.ShiftLeft = Math.hypot(x, y) > .95; knob.style.transform = `translate(${x * 34}px,${y * 34}px)`;
      };
      const stop = () => { jid = null; G.joy = null; G.keys.ShiftLeft = false; knob.style.transform = ''; };
      joy.addEventListener('pointerdown', e => { jid = e.pointerId; joy.setPointerCapture(jid); move(e); });
      joy.addEventListener('pointermove', e => { if (e.pointerId === jid) move(e); });
      joy.addEventListener('pointerup', stop); joy.addEventListener('pointercancel', stop);
      const hold = (label, code) => { const b = el('button', {}, label); b.addEventListener('pointerdown', () => { G.keys[code] = true; }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { G.keys[code] = false; }); return b; };
      const tap = (label, fn) => el('button', { onclick: () => { Snd.init(); fn(); } }, label);
      $('#pad').replaceChildren(
        tap('✋', () => useTool(false)), tap('🔥', () => action('KeyF')), hold('⤴', 'Space'),
        tap('🎒', () => action('KeyE')), tap('🤾', () => action('KeyG')), hold('⤵', 'KeyQ'),
        tap('🕊', () => action('KeyV')), tap('⏱', () => action('KeyT')), tap('☰', () => action('KeyM')), tap('🎥', () => action('KeyU')));
      addEventListener('pointerdown', () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.()?.catch(() => {}); }, { once: true });
      addEventListener('contextmenu', e => e.preventDefault());
    }
  }

  function start(mapId) {
    Snd.init();
    loadMap(mapId);
    $('#start').hidden = true; $('#hud').hidden = false;
    G.running = true; refreshBar(); lock();
    toast(touch ? 'Links laufen, rechts wischen zum Umsehen' : 'Klick ins Bild · WASD laufen · M Menü');
  }

  function boot() {
    try { R.init($('#view')); } catch (e) { $('#start .inner').append(el('p', { class: 'err' }, 'Start nicht möglich: ' + e.message)); return; }
    $('#startmaps').replaceChildren(...Maps.list.map(m => el('button', { class: 'card', onclick: () => start(m.id) }, el('b', {}, '▶ ' + m.name), el('small', {}, m.desc))));
    input();
    if (!store.get('gfxChosen', false)) {
      const ask = el('div', { id: 'gfxask' }, el('h2', {}, 'Welche Grafik willst du?'), ...[['ultra', '💎 Ultra'], ['hoch', '✨ Hoch'], ['mittel', '🙂 Mittel'], ['niedrig', '🔋 Niedrig']].map(([v, n]) =>
        el('button', { class: 'card', onclick: () => { SET.gfx = v; saveSettings(); store.set('gfxChosen', true); ask.remove(); } }, el('b', {}, n))), el('small', {}, 'Später änderbar: Menü (M) → Einstellungen'));
      document.body.append(ask);
    }
    requestAnimationFrame(frame);
  }
  return { toast, open, close, hud, boot, start, refreshBar, action, selectItem, setTool, get touch() { return touch; } };
})();
UI.boot();

