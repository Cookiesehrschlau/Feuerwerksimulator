'use strict';
// ---------- Synthetischer Sound (keine Dateien nötig) ----------
const Snd = (() => {
  let ctx = null, brown, reverb, master, noise, echo, voices = 0;
  const listener = { p: [0, 0, 0] };
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = SET.volume; master.connect(comp);
    const sr = ctx.sampleRate;
    brown = ctx.createBuffer(1, sr * 2, sr); { const b = brown.getChannelData(0); let l = 0; for (let i = 0; i < b.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = l * 3.5; } }
    const ir = ctx.createBuffer(2, sr * 3, sr);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); let l = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; l += ((Math.random() * 2 - 1) - l) * 0.25; b[i] = l * Math.exp(-t * 2.1) * 0.5; }
      for (const t of [0.09, 0.17, 0.31, 0.52, 0.8]) { const i = (t + c * 0.013) * sr | 0; for (let j = 0; j < 900; j++) b[i + j] += (Math.random() * 2 - 1) * Math.exp(-j / 220) * (0.55 - t * 0.5); } } // Echos der Häuserwände
    reverb = ctx.createConvolver(); reverb.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.8; reverb.connect(rg); rg.connect(master);
    noise = ctx.createBuffer(1, sr * 2, sr);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    echo = ctx.createDelay(1); echo.delayTime.value = 0.31;
    const fb = ctx.createGain(); fb.gain.value = 0.35; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(master);
  }
  const vol = () => { if (master) master.gain.value = SET.volume; };
  function src(dur, delay, buf = noise) {
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    s.start(ctx.currentTime + delay, Math.random()); s.stop(ctx.currentTime + delay + dur);
    voices++; s.onended = () => voices--;
    return s;
  }
  // Entfernung -> Lautstärke, Laufzeit (Schallgeschwindigkeit) und Dumpfheit
  function at(p) {
    const d = p ? V.dist(p, listener.p) : 2;
    return { g: 1 / (1 + d * 0.045), delay: Math.min(d / 340, 1.2) * (G_timeScale() < 1 ? 2 : 1), cut: clamp(9000 - d * 120, 500, 9000) };
  }
  function burst(p, { dur = 0.4, gain = 1, freq = 800, type = 'lowpass', q = 0.7, wet = 0, end = 0, deep = false, attack = 0.002 } = {}, extra = 0) {
    if (!ctx || voices > 90) return;
    const a = at(p), t = ctx.currentTime + a.delay + extra;
    const s = src(dur, a.delay + extra, deep ? brown : noise), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type; f.frequency.value = Math.min(freq, a.cut); f.Q.value = q;
    if (end) { f.frequency.setValueAtTime(Math.min(freq, a.cut), t); f.frequency.exponentialRampToValueAtTime(end, t + dur); }
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(gain * a.g, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    
  }
  function tone(p, f0, f1, dur, gain, type = 'sine') {
    if (!ctx || voices > 90) return;
    const a = at(p), t = ctx.currentTime + a.delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(gain * a.g, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
    voices++; o.onended = () => voices--;
  }
  // Aufnahmeähnliche Klänge: Druckwelle, Verbrennung und Nachprasseln werden vorab berechnet
  const bank = {};
  function make(sec, fn) { const sr = ctx.sampleRate, b = ctx.createBuffer(1, sr * sec | 0, sr), d = b.getChannelData(0); fn(d, sr); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= 0.95 / (m || 1); return b; }
  const R2 = () => Math.random() * 2 - 1;
  function blast(sec, f0, decay, body, debris) {
    return make(sec, (d, sr) => { let a = 0, b = 0;
      for (let i = 0; i < d.length; i++) { const t = i / sr, fc = 90 + f0 * Math.exp(-t * 16), k = 1 - Math.exp(-6.283 * fc / sr), n = R2();
        a += (n - a) * k; b += (a - b) * k;
        const shock = t < 0.012 ? (1 - t / 0.006) * Math.exp(-t * 260) * 2.2 : 0, crack = n * Math.exp(-t * 130) * 1.3;
        const thump = Math.sin(6.283 * (38 * t + 3.2 * (1 - Math.exp(-t * 18)))) * Math.exp(-t * decay * 1.6) * body;
        d[i] = Math.tanh((shock + crack + b * 7 * Math.exp(-t * decay) + thump) * 1.7); }
      for (let j = 0; j < debris; j++) { let i = (0.04 + Math.pow(Math.random(), 1.7) * sec * 0.75) * sr | 0; const g = Math.random() * 0.35 * (1 - i / d.length); for (let s = 0; s < 260 && i < d.length; s++, i++) d[i] += R2() * g * Math.exp(-s / 45); } });
  }
  function sample(kind) {
    const l = bank[kind] ||= Array.from({ length: kind === 'crackle' ? 2 : 3 }, () =>
      kind === 'bang' ? blast(1.6, 5200, 4.2, 0.9, 90) : kind === 'big' ? blast(3, 3600, 1.9, 1.2, 260) : kind === 'pop' ? blast(0.35, 7000, 22, 0.35, 8) : kind === 'thump' ? blast(0.6, 1300, 11, 1.1, 14)
        : make(1.4, (d, sr) => { for (let j = 0; j < 230; j++) { let i = Math.pow(Math.random(), 1.3) * 1.3 * sr | 0; const g = (0.2 + Math.random()) * (1 - i / d.length), len = 20 + Math.random() * 130; let prev = 0; for (let s = 0; s < len * 4 && i < d.length; s++, i++) { const n = R2(); d[i] += (n - prev) * g * Math.exp(-s / len); prev = n; } } }));
    return l[Math.random() * l.length | 0];
  }
  function play(p, kind, gain) {
    if (!ctx || voices > 40) return;
    const a = at(p), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = sample(kind); s.playbackRate.value = rnd(0.88, 1.12); f.type = 'lowpass'; f.frequency.value = a.cut * 1.6; g.gain.value = gain * a.g;
    s.connect(f); f.connect(g); g.connect(master); s.start(ctx.currentTime + a.delay); voices++; s.onended = () => voices--;
  }
  return {
    init, vol, listener,
    get ctx() { return ctx; },
    bang(p, size = 1) { play(p, size > 1.6 ? 'big' : 'bang', Math.min(2.2, 0.8 + size * 0.6)); },
    thump(p) { play(p, 'thump', 1.1); },
    launch(p) { burst(p, { dur: 1.3, gain: 0.6, freq: 900, end: 4200, type: 'bandpass', q: 0.9, attack: 0.06, wet: 0.25 }); burst(p, { dur: 0.5, gain: 0.5, freq: 500, deep: true, wet: 0.3 }); },
    whistle(p, dur = 1.4) { const f = rnd(1700, 2100); tone(p, f, f * 1.8, dur, 0.13, 'sine'); tone(p, f * 1.012, f * 1.83, dur, 0.09, 'triangle'); burst(p, { dur, gain: 0.22, freq: 3000, end: 5500, type: 'bandpass', q: 3, attack: 0.08, wet: 0.2 }); },
    crackle(p) { play(p, 'crackle', 0.9); },
    pop(p) { play(p, 'pop', 0.9); },
    hiss(p, dur, g = 0.28, freq = 3200) { burst(p, { dur, gain: g * 0.8, freq, type: 'bandpass', q: 0.6, attack: 0.03 });
      for (let i = 0; i < Math.min(10, dur * 9); i++) burst(p, { dur: 0.012, gain: g * rnd(0.6, 2), freq: rnd(3000, 7000), type: 'highpass' }, rnd(dur)); }, // Zischen mit Knistern
    glass(p) { for (let i = 0; i < 5; i++) tone(p, rnd(2500, 6000), rnd(1800, 2500), rnd(0.08, 0.25), 0.08); },
    crash(p) { burst(p, { dur: 0.5, gain: 0.55, freq: rnd(300, 900), type: 'bandpass' }); },
    click() { tone(null, 900, 600, 0.06, 0.2); },
    place(p) { tone(p, 330, 220, 0.14, 0.07); }, // leises, weiches Aufstellen
  };
})();

