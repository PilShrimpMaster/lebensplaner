// Klänge ohne Audiodateien: alles wird mit der Web Audio API erzeugt (offline, keine fremde Musik).
let ctx = null, enabled = true;
export const setSoundEnabled = on => { enabled = on; };
function ac() {
  if (!enabled || typeof window === 'undefined') return null;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  if (!ctx) ctx = new C();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function noise(a, dur) {
  const b = a.createBuffer(1, Math.max(1, Math.floor(a.sampleRate * dur)), a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(); s.buffer = b; return s;
}
function env(a, t, peak, attack, decay) {
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); g.connect(a.destination); return g;
}
function tone(a, t, freq, dur, type = 'sine', peak = 0.15) {
  const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  o.connect(env(a, t, peak, 0.01, dur)); o.start(t); o.stop(t + dur + 0.05);
}

/** Stempel auf die Akte: dumpfer Schlag plus Papierrascheln */
export function playStamp() {
  const a = ac(); if (!a) return; const t = a.currentTime + 0.02;
  const o = a.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
  o.connect(env(a, t, 0.6, 0.005, 0.22)); o.start(t); o.stop(t + 0.3);
  const n = noise(a, 0.12), f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
  n.connect(f); f.connect(env(a, t, 0.25, 0.002, 0.1)); n.start(t);
}
/** Kurzer Haken für eine erledigte Spur */
export function playTick() {
  const a = ac(); if (!a) return; const t = a.currentTime + 0.01;
  tone(a, t, 880, 0.08, 'triangle', 0.12); tone(a, t + 0.06, 1320, 0.1, 'triangle', 0.1);
}
/** Funkknistern mit Piepton, z. B. zum Briefing */
export function playRadio() {
  const a = ac(); if (!a) return; const t = a.currentTime + 0.02;
  tone(a, t, 1200, 0.07, 'square', 0.05);
  const n = noise(a, 0.5), f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 1.5;
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t + 0.08); g.gain.exponentialRampToValueAtTime(0.12, t + 0.12);
  for (let k = 0; k < 6; k++) g.gain.setValueAtTime(0.03 + Math.random() * 0.1, t + 0.15 + k * 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55); g.connect(a.destination);
  n.connect(f); f.connect(g); n.start(t + 0.08);
  tone(a, t + 0.58, 900, 0.06, 'square', 0.04);
}
/** Beförderung oder neues Level: kleine Synthwave-Fanfare */
export function playPromotion() {
  const a = ac(); if (!a) return; const t = a.currentTime + 0.05;
  [[523.25, 0], [659.25, 0.12], [783.99, 0.24], [1046.5, 0.38]].forEach(([f, d]) => { tone(a, t + d, f, 0.35, 'sawtooth', 0.06); tone(a, t + d, f / 2, 0.4, 'triangle', 0.08); });
  tone(a, t + 0.38, 1318.5, 0.8, 'sine', 0.07);
}
