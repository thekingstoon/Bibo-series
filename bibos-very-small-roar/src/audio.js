// Sound: recorded voices plus a score and effects synthesised with WebAudio, all on one film clock.
import { rng } from './lib.js';
import { studioKit, studioEvents } from './studio-sound.js';

const NOTE = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const hz = (name) => {
  const [, n, o] = name.match(/^([A-G][#b]?)(-?\d)$/);
  return 440 * Math.pow(2, (NOTE[n] + (+o + 1) * 12 - 69) / 12);
};
const CHORDS = {
  C: ['C', 'E', 'G'], Am: ['A', 'C', 'E'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], Dm: ['D', 'F', 'A'], Em: ['E', 'G', 'B'], Bb: ['Bb', 'D', 'F'], E: ['E', 'Ab', 'B'], D: ['D', 'F#', 'A'],
};
const tone = (chord, i, octave) => {
  const c = CHORDS[chord], n = c[((i % 3) + 3) % 3], o = octave + Math.floor(i / 3) + (NOTE[n] < NOTE[c[0]] ? 1 : 0);
  return hz(n + o);
};

// ------------------------------------------------------------------ the score
export function makeScore() {
  const ev = [];
  const note = (t, inst, f, d, g) => ev.push({ t, type: 'note', inst, f, d, g });
  // bars of `beats` beats; pattern gets (barStart, beatLength, chord, barIndex, progress)
  const bars = (t0, t1, bpm, beats, chords, pattern) => {
    const beat = 60 / bpm, len = beat * beats;
    for (let i = 0, t = t0; t + len * 0.5 < t1; i++, t += len) pattern(t, beat, chords[i % chords.length], i, (t - t0) / (t1 - t0));
  };
  const waltz = (gain, tune) => (t, b, ch, i) => {
    note(t, 'bass', tone(ch, 0, 2), b * 1.6, 0.5 * gain);
    for (const k of [1, 2]) { note(t + k * b, 'pluck', tone(ch, 1, 4), 0.5, 0.16 * gain); note(t + k * b, 'pluck', tone(ch, 2, 4), 0.5, 0.14 * gain); }
    const m = tune[i % tune.length];
    for (const [beat, step, dur] of m) note(t + beat * b, 'box', tone(ch, step, 5), dur * b * 1.3, 0.3 * gain);
    note(t, 'pad', tone(ch, 0, 4), b * 3, 0.1 * gain);
    note(t, 'pad', tone(ch, 2, 3), b * 3, 0.1 * gain);
  };
  const tuneA = [[[0, 0, 1], [1, 1, 1], [2, 2, 1]], [[0, 3, 2], [2, 2, 1]], [[0, 1, 1], [1, 2, 1], [2, 3, 1]], [[0, 2, 3]]];
  const tuneB = [[[0, 2, 1.5], [1.5, 3, 0.5], [2, 4, 1]], [[0, 5, 2], [2, 4, 1]], [[0, 3, 1], [1, 4, 1], [2, 2, 1]], [[0, 1, 3]]];

  bars(0.4, 31.2, 100, 3, ['C', 'Am', 'F', 'G'], (t, b, ch, i) => {
    if (t > 15.2 && t < 25) { note(t, 'bass', tone(ch, 0, 2), b, 0.35); note(t + b * 1.5, 'pluck', tone(ch, 2, 4), 0.3, 0.14); return; }   // room for the roars
    waltz(t > 25 ? 0.6 : 1, tuneA)(t, b, ch, i);
  });
  // Grumbo's swagger
  bars(31.3, 40.0, 104, 4, ['C', 'C', 'F', 'G'], (t, b, ch) => {
    for (let k = 0; k < 4; k++) note(t + k * b, 'tuba', tone(ch, k % 2 ? 2 : 0, k % 2 ? 1 : 2), b * 0.8, 0.55);
    note(t + b * 1, 'brass', tone(ch, 1, 3), b * 0.35, 0.16);
    note(t + b * 3, 'brass', tone(ch, 2, 3), b * 0.35, 0.16);
    note(t + b * 3.5, 'brass', tone(ch, 3, 3), b * 0.3, 0.14);
  });
  [['C5', 43.4], ['E5', 43.55], ['G5', 43.7], ['C6', 43.9]].forEach(([n, t]) => note(t, 'brass', hz(n), 0.7, 0.16));
  // tiptoe while Bibo has her turn
  [45.5, 46.2, 46.9, 49.9, 50.5].forEach((t, i) => note(t, 'pizz', hz(['C3', 'E3', 'G3', 'G3', 'F#3'][i]), 0.4, 0.45));
  [53.8, 54.6, 55.2, 55.8].forEach((t, i) => note(t, 'pizz', hz(['E3', 'D3', 'C3', 'G2'][i]), 0.5, 0.4));
  // practice: bouncy
  const bounce = [[0, 2, 3, 2], [4, 3, 2, 1], [0, 1, 2, 4], [3, 2, 1, 0]];
  const busy = (g) => (t, b, ch, i) => {
    for (let k = 0; k < 4; k++) {
      note(t + k * b, 'bass', tone(ch, k % 2 ? 2 : 0, k % 2 ? 1 : 2), b * 0.6, 0.45 * g);
      note(t + (k + 0.5) * b, 'pluck', tone(ch, 1, 4), 0.25, 0.12 * g);
      note(t + k * b, 'marimba', tone(ch, bounce[i % 4][k], 4), b * 0.8, 0.34 * g);
      note(t + k * b, 'shaker', 0, 0.05, 0.12 * g);
      note(t + (k + 0.5) * b, 'shaker', 0, 0.04, 0.07 * g);
    }
  };
  bars(56.2, 63.6, 124, 4, ['C', 'F', 'G', 'C'], busy(1));
  bars(64.0, 69.6, 72, 4, ['Am', 'F', 'G'], (t, b, ch, i, p) => { for (let k = 0; k < 8; k++) note(t + k * b * 0.5, 'pizz', tone(ch, k + i * 2, 3), 0.25, 0.2 + p * 0.25); });
  bars(73.6, 80.6, 112, 4, ['C', 'Am', 'F', 'G'], busy(0.65));
  bars(82.5, 85.6, 168, 4, ['Am', 'E'], (t, b, ch) => { for (let k = 0; k < 8; k++) note(t + k * b * 0.5, 'marimba', tone(ch, [0, 1, 2, 3, 4, 3, 2, 1][k], 4), 0.2, 0.3); for (let k = 0; k < 4; k++) note(t + k * b, 'bass', tone(ch, 0, 2), 0.2, 0.5); });
  bars(87.6, 94.6, 92, 4, ['F', 'G', 'Am', 'G'], (t, b, ch, i, p) => {
    note(t, 'pad', tone(ch, 0, 3), b * 4, 0.16);
    note(t, 'pad', tone(ch, 2, 3), b * 4, 0.14);
    for (let k = 0; k < 4; k++) note(t + k * b, 'flute', tone(ch, k + i, 4), b * 0.95, 0.12 + p * 0.14);
  });
  // sunset lullaby
  bars(98.6, 113.6, 72, 3, ['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'G', 'C'], (t, b, ch, i) => {
    note(t, 'pad', tone(ch, 0, 3), b * 3.1, 0.2);
    note(t, 'pad', tone(ch, 1, 3), b * 3.1, 0.13);
    note(t, 'bass', tone(ch, 0, 2), b * 2, 0.3);
    note(t, 'box', tone(ch, [2, 1, 0, 2][i % 4] + 3, 4), b * 2, 0.22);
    note(t + b * 2, 'box', tone(ch, [1, 2, 1, 0][i % 4] + 3, 4), b, 0.16);
  });
  // morning that is not a morning
  [115.0, 115.4, 115.8].forEach((t, i) => note(t, 'box', hz(['G5', 'B5', 'D6'][i]), 0.8, 0.2));
  bars(118.4, 130.4, 66, 4, ['Am', 'Dm', 'Am', 'E'], (t, b, ch, i) => {
    note(t, 'pad', tone(ch, 0, 3), b * 4.1, 0.2);
    note(t, 'pad', tone(ch, 2, 3), b * 4.1, 0.13);
    note(t, 'bass', tone(ch, 0, 1), b * 3, 0.35);
    note(t + b * 1.5, 'bell', tone(ch, 2, 5), 1.6, 0.1);
    note(t + b * 3, 'bell', tone(ch, 1, 5), 1.6, 0.08);
  });
  // hero march
  bars(130.6, 137.0, 112, 4, ['D', 'G', 'D'], (t, b, ch) => {
    for (let k = 0; k < 4; k++) { note(t + k * b, 'tuba', tone(ch, k % 2 ? 2 : 0, 2), b * 0.7, 0.45); note(t + k * b, 'drum', 0, 0.2, 0.3); }
    note(t, 'brass', tone(ch, 0, 4), b * 1.4, 0.14);
    note(t + b * 1.5, 'brass', tone(ch, 1, 4), b * 0.4, 0.12);
    note(t + b * 2, 'brass', tone(ch, 2, 4), b * 1.8, 0.14);
  });
  [144.4, 145.3, 146.2].forEach((t) => note(t, 'drum', 0, 0.3, 0.5));
  for (let t = 148.7; t < 149.2; t += 0.07) note(t, 'drum', 0, 0.1, 0.25 + (t - 148.7) * 0.6);
  // sorry
  bars(155.8, 162.5, 60, 4, ['Dm', 'Am'], (t, b, ch) => { note(t, 'pad', tone(ch, 0, 3), b * 4, 0.18); note(t, 'pad', tone(ch, 1, 3), b * 4, 0.12); note(t + b * 2, 'flute', tone(ch, 2, 4), b * 1.8, 0.13); });
  // an idea
  bars(164.2, 176.8, 76, 4, ['C', 'G', 'Am', 'F', 'C'], (t, b, ch, i, p) => {
    for (let k = 0; k < 8; k++) note(t + k * b * 0.5, 'box', tone(ch, [0, 1, 2, 3, 2, 1, 2, 1][k], 4), b * 0.9, 0.1 + p * 0.1);
    note(t, 'pad', tone(ch, 0, 3), b * 4, 0.08 + p * 0.12);
    if (p > 0.5) note(t, 'bass', tone(ch, 0, 2), b * 3, 0.3);
  });
  // the climb
  const theme = [[0, 2, 1.5], [1.5, 3, 0.5], [2, 4, 2]];
  bars(177.0, 195.2, 104, 4, ['Am', 'F', 'C', 'G'], (t, b, ch, i, p) => {
    for (let k = 0; k < 8; k++) note(t + k * b * 0.5, 'pizz', tone(ch, [0, 2, 1, 2, 0, 2, 1, 2][k], 3), 0.3, 0.2 + p * 0.1);
    note(t, 'bass', tone(ch, 0, 2), b * 1.8, 0.45);
    note(t + b * 2, 'bass', tone(ch, 0, 2), b * 1.8, 0.4);
    note(t, 'drum', 0, 0.3, 0.3);
    note(t + b * 2, 'drum', 0, 0.3, 0.2);
    note(t, 'pad', tone(ch, 2, 3), b * 4, 0.09 + p * 0.1);
    if (i % 2 === 0 || p > 0.6) for (const [at, step, d] of theme) note(t + at * b, 'flute', tone(ch, step, 4), d * b, 0.16 + p * 0.08);
  });
  [['E5', 195.5], ['Eb5', 195.75], ['D5', 196.0], ['C#5', 196.25]].forEach(([n, t]) => note(t, 'flute', hz(n), 0.25, 0.22));
  bars(198.2, 209.0, 112, 4, ['F', 'G', 'Em', 'Am', 'F', 'G'], (t, b, ch, i, p) => {
    for (let k = 0; k < 8; k++) note(t + k * b * 0.5, 'pizz', tone(ch, [0, 2, 1, 2, 3, 2, 1, 2][k], 3), 0.3, 0.25);
    for (let k = 0; k < 4; k++) note(t + k * b, 'drum', 0, 0.2, k ? 0.16 : 0.36);
    note(t, 'bass', tone(ch, 0, 2), b * 3.6, 0.5);
    note(t, 'pad', tone(ch, 0, 4), b * 4, 0.14);
    note(t, 'pad', tone(ch, 2, 3), b * 4, 0.14);
    for (const [at, step, d] of theme) note(t + at * b, 'brass', tone(ch, step, 4), d * b, 0.08 + p * 0.06);
  });
  // hush
  bars(209.4, 217.2, 60, 4, ['C', 'Am'], (t, b, ch) => { note(t, 'pad', tone(ch, 0, 3), b * 4, 0.12); note(t, 'pad', tone(ch, 2, 3), b * 4, 0.08); });
  [['E5', 217.6], ['G5', 218.8], ['C6', 220.0], ['D6', 221.2]].forEach(([n, t]) => note(t, 'box', hz(n), 1.6, 0.1));
  [['G5', 224.0], ['A5', 226.2], ['B5', 227.3], ['D6', 228.5], ['E6', 229.6]].forEach(([n, t]) => note(t, 'box', hz(n), 1.4, 0.16));
  // sunrise
  const big = ['C', 'G', 'Am', 'F', 'C', 'F', 'G', 'C'];
  const full = (g) => (t, b, ch, i) => {
    for (const [s, o, gg] of [[0, 3, 0.16], [1, 4, 0.1], [2, 3, 0.14], [0, 4, 0.12]]) note(t, 'pad', tone(ch, s, o), b * 4.05, gg * g);
    note(t, 'bass', tone(ch, 0, 2), b * 1.9, 0.5 * g);
    note(t + b * 2, 'bass', tone(ch, 2, 1), b * 1.9, 0.45 * g);
    for (let k = 0; k < 8; k++) note(t + k * b * 0.5, 'box', tone(ch, [0, 1, 2, 3, 4, 3, 2, 1][k], 4), b * 0.8, 0.13 * g);
    const tune = [[[0, 2, 1.5], [1.5, 3, 0.5], [2, 5, 2]], [[0, 4, 2], [2, 3, 1], [3, 4, 1]], [[0, 5, 1.5], [1.5, 4, 0.5], [2, 3, 2]], [[0, 2, 3], [3, 3, 1]]][i % 4];
    for (const [at, step, d] of tune) { note(t + at * b, 'brass', tone(ch, step, 4), d * b, 0.1 * g); note(t + at * b, 'bell', tone(ch, step, 5), d * b * 1.4, 0.09 * g); }
    note(t, 'drum', 0, 0.3, 0.35 * g);
    note(t + b * 2, 'drum', 0, 0.3, 0.22 * g);
  };
  bars(233.8, 236.6, 90, 4, ['G'], (t, b, ch) => { for (let k = 0; k < 16; k++) note(t + k * b * 0.25, 'box', tone(ch, k < 8 ? k : k - 5, 4), 0.6, 0.08 + k * 0.008); note(t, 'pad', tone(ch, 0, 3), b * 4, 0.2); });
  bars(236.6, 255.8, 96, 4, big, full(1));
  [['C4', 0], ['E4', 0], ['G4', 0], ['C5', 0]].forEach(([n]) => note(255.8, 'pad', hz(n), 2.0, 0.12));
  // home again
  bars(256.9, 277.4, 100, 3, ['C', 'Am', 'F', 'G'], (t, b, ch, i) => { if (t > 267 && t < 275.6) { note(t, 'pizz', tone(ch, 0, 3), 0.4, 0.25); note(t + b * 1.5, 'pizz', tone(ch, 2, 3), 0.3, 0.18); } else waltz(0.55, tuneB)(t, b, ch, i); });
  bars(277.6, 282.6, 110, 4, ['F', 'G'], busy(0.7));
  bars(282.8, 292.4, 92, 4, ['C', 'F', 'G', 'C'], full(0.7));
  // the last chord
  for (const [n, g] of [['C3', 0.3], ['G3', 0.18], ['C4', 0.18], ['E4', 0.14], ['G4', 0.12]]) note(292.9, 'pad', hz(n), 4.4, g);
  ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((n, i) => note(292.9 + i * 0.16, 'bell', hz(n), 2.6, 0.13));
  return ev;
}

// ------------------------------------------------------------------ the synth
function kit(ctx) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0), r = rng(99);
  for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
  const gain = (out, v = 0) => { const g = ctx.createGain(); g.gain.value = v; g.connect(out); return g; };
  // envelope: points are [time offset, value]; starts silent
  const env = (param, at, pts) => {
    param.setValueAtTime(0.0001, at);
    for (const [t, v] of pts) param.linearRampToValueAtTime(Math.max(v, 0.0001), at + t);
  };
  const osc = (type, out, f, at, d) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    o.connect(out);
    o.start(at);
    o.stop(at + d + 0.05);
    return o;
  };
  const hiss = (out, at, d) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    s.connect(out);
    s.start(at, (at * 7.31) % 1.5);
    s.stop(at + d + 0.05);
    return s;
  };
  const filt = (type, out, f, q = 1) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(out); return b; };
  const lfo = (param, rate, depth, at, d) => { const g = ctx.createGain(); g.gain.value = depth; g.connect(param); osc('sine', g, rate, at, d); };
  // one swept tone with an envelope
  const blip = (out, type, at, d, freqs, vol, attack = 0.01) => {
    const g = gain(out);
    env(g.gain, at, [[attack, vol], [d * 0.7, vol * 0.7], [d, 0]]);
    const o = osc(type, g, freqs[0], at, d);
    freqs.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, at + (d * (i + 1)) / (freqs.length - 1)));
    return o;
  };
  const swish = (out, type, at, d, freqs, vol, q = 1, peak = 0.4) => {
    const g = gain(out), f = filt(type, g, freqs[0], q);
    env(g.gain, at, [[d * peak, vol], [d, 0]]);
    f.frequency.setValueAtTime(freqs[0], at);
    freqs.slice(1).forEach((v, i) => f.frequency.exponentialRampToValueAtTime(v, at + (d * (i + 1)) / (freqs.length - 1)));
    hiss(f, at, d);
  };

  const inst = {
    box(out, at, f, d, g) { for (const [m, v, dec] of [[1, 1, 1], [3, 0.18, 0.4], [4.02, 0.08, 0.25]]) { const a = gain(out); env(a.gain, at, [[0.008, g * v], [Math.max(d * dec, 0.1), 0]]); osc('sine', a, f * m, at, d * dec); } },
    bell(out, at, f, d, g) { for (const [m, v] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) { const a = gain(out); env(a.gain, at, [[0.006, g * v], [d / m ** 0.5, 0]]); osc('sine', a, f * m, at, d / m ** 0.5); } },
    pluck(out, at, f, d, g) { const a = gain(out); env(a.gain, at, [[0.008, g], [d * 0.5, g * 0.25], [d, 0]]); osc('triangle', a, f, at, d); },
    pizz(out, at, f, d, g) { const a = gain(out), l = filt('lowpass', a, f * 5, 1); env(a.gain, at, [[0.006, g], [d * 0.4, g * 0.2], [d, 0]]); osc('sawtooth', l, f, at, d); l.frequency.setValueAtTime(f * 7, at); l.frequency.exponentialRampToValueAtTime(f * 1.5, at + d); },
    marimba(out, at, f, d, g) { const a = gain(out); env(a.gain, at, [[0.005, g], [d * 0.35, g * 0.25], [d, 0]]); osc('sine', a, f, at, d); const b = gain(out); env(b.gain, at, [[0.004, g * 0.25], [0.06, 0]]); osc('sine', b, f * 3.9, at, 0.07); },
    bass(out, at, f, d, g) { const a = gain(out); env(a.gain, at, [[0.02, g * 0.8], [d * 0.6, g * 0.5], [d, 0]]); osc('triangle', a, f, at, d); },
    tuba(out, at, f, d, g) { const a = gain(out), l = filt('lowpass', a, 380, 1); env(a.gain, at, [[0.04, g], [d * 0.7, g * 0.7], [d, 0]]); osc('sawtooth', l, f, at, d); },
    brass(out, at, f, d, g) { const a = gain(out), l = filt('lowpass', a, 900, 1.5); env(a.gain, at, [[0.05, g], [d * 0.75, g * 0.75], [d + 0.06, 0]]); for (const det of [-5, 5]) osc('sawtooth', l, f, at, d + 0.06).detune.value = det; l.frequency.setValueAtTime(600, at); l.frequency.linearRampToValueAtTime(2600, at + 0.08); l.frequency.linearRampToValueAtTime(1100, at + d); },
    pad(out, at, f, d, g) { const a = gain(out), l = filt('lowpass', a, 1300, 0.6); env(a.gain, at, [[Math.min(0.7, d * 0.3), g * 0.5], [d * 0.8, g * 0.45], [d + 0.5, 0]]); for (const det of [-9, 8]) osc('sawtooth', l, f, at, d + 0.5).detune.value = det; },
    flute(out, at, f, d, g) { const a = gain(out); env(a.gain, at, [[0.07, g], [d * 0.8, g * 0.8], [d + 0.08, 0]]); const o = osc('sine', a, f, at, d + 0.08); lfo(o.frequency, 5.5, f * 0.008, at, d); const b = gain(out); env(b.gain, at, [[0.08, g * 0.12], [d, 0]]); osc('triangle', b, f * 2, at, d); },
    shaker(out, at, f, d, g) { swish(out, 'highpass', at, d, [6500, 6500], g, 0.7, 0.15); },
    drum(out, at, f, d, g) { blip(out, 'sine', at, d, [130, 55, 45], g, 0.004); swish(out, 'lowpass', at, 0.08, [900, 200], g * 0.35, 1, 0.1); },
  };

  // a monster's voice without words: buzzy throat through two vowel filters
  function roar(out, at, o) {
    const d = o.d, p = o.pitch || 1, vol = 0.5 * (o.gain || 1);
    const g = gain(out);
    env(g.gain, at, [[0.09, vol], [d * 0.6, vol * 0.85], [d + 0.28, 0]]);
    const trem = gain(g, 1);
    trem.gain.value = 0.75;
    lfo(trem.gain, 27 + p * 5, 0.25, at, d + 0.3);
    const f1 = filt('bandpass', trem, 620 * Math.sqrt(p), 2.2), f2 = filt('bandpass', trem, 1150 * Math.sqrt(p), 3), body = filt('lowpass', trem, 360, 1);
    const mix = ctx.createGain();
    mix.connect(f1); mix.connect(f2); mix.connect(body);
    for (const [mult, det, type, v] of [[1, 0, 'sawtooth', 1], [1.005, 12, 'sawtooth', 0.8], [0.5, -6, 'square', 0.5]]) {
      const a = ctx.createGain();
      a.gain.value = v;
      a.connect(mix);
      const os = osc(type, a, 88 * p * mult, at, d + 0.3);
      os.detune.value = det;
      os.frequency.linearRampToValueAtTime(158 * p * mult, at + d * 0.22);
      os.frequency.linearRampToValueAtTime(135 * p * mult, at + d * 0.65);
      os.frequency.linearRampToValueAtTime(72 * p * mult, at + d + 0.28);
      if (o.wob) lfo(os.frequency, 5.2, 34 * p * mult, at, d + 0.3);
    }
    const n = ctx.createGain();
    n.gain.value = 0.7;
    n.connect(mix);
    hiss(n, at, d + 0.3);
    f1.frequency.setValueAtTime(420 * Math.sqrt(p), at);
    f1.frequency.linearRampToValueAtTime(760 * Math.sqrt(p), at + d * 0.3);
    f1.frequency.linearRampToValueAtTime(430 * Math.sqrt(p), at + d);
  }
  function squeak(out, at, o) {
    const p = o.pitch || 1, v = 0.3 * (o.gain ?? 1);
    let to = out;
    if (o.echo) to = filt('lowpass', out, 2600);
    blip(to, 'triangle', at, 0.3, [820 * p, 1850 * p, 1650 * p, 1250 * p], v, 0.02);
    blip(to, 'sine', at, 0.26, [1640 * p, 3700 * p, 2500 * p], v * 0.25, 0.02);
    if (o.echo) blip(to, 'triangle', at + 0.34, 0.24, [820 * p, 1800 * p, 1250 * p], v * 0.3, 0.02);
  }

  const sfx = {
    roar, squeak,
    stomp(out, at, o) { const g = o.gain ?? 1; blip(out, 'sine', at, 0.22, [105, 48], 0.55 * g, 0.004); swish(out, 'lowpass', at, 0.12, [500, 120], 0.25 * g, 1, 0.1); },
    trudge(out, at, o) { const g = o.gain ?? 1; blip(out, 'sine', at, 0.18, [95, 50], 0.34 * g, 0.004); swish(out, 'bandpass', at, 0.2, [1900, 900], 0.12 * g, 0.8, 0.3); },
    thud(out, at) { blip(out, 'sine', at, 0.35, [130, 42], 0.7, 0.004); swish(out, 'lowpass', at, 0.2, [900, 150], 0.4, 1, 0.08); },
    fwump(out, at) { blip(out, 'sine', at, 0.5, [90, 38], 0.45, 0.02); swish(out, 'lowpass', at, 0.55, [1200, 160], 0.45, 0.7, 0.15); },
    bonk(out, at) { blip(out, 'triangle', at, 0.3, [620, 300, 280], 0.45, 0.003); blip(out, 'square', at, 0.09, [900, 420], 0.1, 0.002); },
    boing(out, at, o) { const p = o.pitch || 1; const os = blip(out, 'sine', at, 0.42, [210 * p, 520 * p, 430 * p], 0.3, 0.01); lfo(os.frequency, 22, 40, at, 0.4); },
    pop(out, at) { blip(out, 'sine', at, 0.11, [340, 1300], 0.35, 0.003); },
    plink(out, at, o) { const p = o.pitch || 1; blip(out, 'sine', at, 0.28, [880 * p, 1320 * p], 0.16, 0.003); },
    ting(out, at) { inst.bell(out, at, 2350, 1.1, 0.2); },
    tick(out, at, o) { inst.marimba(out, at, 700 * (o.pitch || 1), 0.25, 0.3); },
    idea(out, at) { [0, 0.08, 0.16].forEach((t, i) => inst.bell(out, at + t, [1320, 1760, 2640][i], 0.9, 0.14)); },
    chime(out, at, o) { [0, 0.12, 0.24, 0.36, 0.5].forEach((t, i) => inst.bell(out, at + t, [1047, 1319, 1568, 2093, 2637][i], 1.8, 0.1 * (o.gain ?? 1))); },
    inhale(out, at, o) { const p = o.pitch || 1; swish(out, 'bandpass', at, o.d, [300 * p, 1700 * p], 0.3, 2, 0.85); blip(out, 'sine', at, o.d, [190 * p, 520 * p], 0.07, o.d * 0.7); },
    whoosh(out, at, o) { const p = o.pitch || 1; swish(out, 'bandpass', at, o.d, [250 * p, 1600 * p, 400 * p], 0.35, 1.2, 0.5); },
    hiss(out, at, o) { swish(out, 'highpass', at, o.d, [3200, 5200], 0.14, 0.6, 0.12); },
    wind(out, at, o) { const g = o.gain ?? 1; swish(out, 'bandpass', at, o.d, [320, 700, 420, 620, 300], 0.22 * g, 1.6, 0.45); },
    rustle(out, at, o) { for (let i = 0; i < 7; i++) swish(out, 'bandpass', at + (i * o.d) / 7, 0.18, [2200, 1300], 0.1, 0.9, 0.3); },
    splash(out, at) { swish(out, 'lowpass', at, 0.9, [5200, 500], 0.6, 0.5, 0.05); for (let i = 0; i < 9; i++) blip(out, 'sine', at + 0.12 + i * 0.075, 0.08, [500 + ((i * 373) % 700), 1300 + ((i * 211) % 600)], 0.09, 0.005); },
    crunch(out, at) { for (let i = 0; i < 4; i++) swish(out, 'bandpass', at + i * 0.045, 0.06, [2600 - i * 300, 900], 0.45, 1.2, 0.1); },
    patter(out, at, o) { blip(out, 'sine', at, 0.07, [260, 120], 0.22 * (o.gain ?? 1), 0.003); },
    tiptoe(out, at, o) { inst.pizz(out, at, 392 * (o.pitch || 1), 0.22, 0.13); },
    cricket(out, at) { for (const k of [0, 0.42]) for (let i = 0; i < 5; i++) blip(out, 'sine', at + k + i * 0.045, 0.028, [4300, 4200], 0.05, 0.004); },
    thunk(out, at) { blip(out, 'sine', at, 0.2, [180, 90], 0.3); },
    cheer(out, at, o) {
      for (let i = 0; i < 46; i++) swish(out, 'bandpass', at + ((i * 0.618) % 1) * o.d, 0.07, [1500 + ((i * 397) % 900), 1100], 0.16, 1.4, 0.15);
      for (let i = 0; i < 7; i++) blip(out, 'triangle', at + ((i * 0.381) % 1) * o.d * 0.7, 0.32, [420 + i * 50, 700 + i * 90, 600 + i * 60], 0.06, 0.04);
    },
    drumroll(out, at, o) { for (let t = 0; t < o.d; t += 0.055) swish(out, 'bandpass', at + t, 0.06, [900, 600], 0.07 + (t / o.d) * 0.2, 0.8, 0.15); },
    sad(out, at, o) { const g = gain(out), l = filt('lowpass', g, 800, 2); env(g.gain, at, [[0.08, 0.17], [o.d * 0.8, 0.12], [o.d, 0]]); const os = osc('sawtooth', l, 233, at, o.d); os.frequency.setValueAtTime(233, at + o.d * 0.35); os.frequency.linearRampToValueAtTime(196, at + o.d * 0.45); os.frequency.linearRampToValueAtTime(165, at + o.d); lfo(os.frequency, 5, 4, at, o.d); },
    alarm(out, at, o) { for (let i = 0; i < 8; i++) blip(out, 'square', at + i * 0.13, 0.1, [500 + i * 90, 700 + i * 110], 0.07, 0.01); },
    whistle(out, at, o) { const os = blip(out, 'sine', at, o.d, [900, 2100, 2300, 1900], 0.18, 0.1); lfo(os.frequency, 17, 60, at, o.d); swish(out, 'highpass', at, o.d, [4000, 5000], 0.1, 0.6, 0.15); },
    balloon(out, at, o) {
      const g = gain(out), l = filt('bandpass', g, 1100, 3);
      env(g.gain, at, [[0.05, 0.4], [o.d * 0.7, 0.3], [o.d, 0]]);
      const os = osc('sawtooth', l, 420, at, o.d);
      [0.12, 0.27, 0.4, 0.55, 0.7, 0.86, 1].forEach((u, i) => os.frequency.linearRampToValueAtTime([760, 380, 690, 340, 560, 260, 120][i], at + o.d * u));
      lfo(os.frequency, 33, 90, at, o.d);
    },
    ahh(out, at) { const g = gain(out), f = filt('bandpass', g, 850, 3); env(g.gain, at, [[0.15, 0.22], [0.6, 0.14], [1.0, 0]]); const os = osc('sawtooth', f, 520, at, 1); os.frequency.linearRampToValueAtTime(370, at + 1); },
    brr(out, at, o) { const g = gain(out), f = filt('lowpass', g, 700, 2); env(g.gain, at, [[0.08, 0.2], [o.d * 0.8, 0.16], [o.d, 0]]); const t = gain(f, 0.5); lfo(t.gain, 17, 0.5, at, o.d); osc('sawtooth', t, 260, at, o.d).frequency.linearRampToValueAtTime(230, at + o.d); },
    rooster(out, at) { [[0, 0.14, 560, 620], [0.18, 0.12, 700, 720], [0.33, 0.5, 880, 700]].forEach(([t, d, a, b]) => { const g = gain(out), f = filt('bandpass', g, 1500, 2); env(g.gain, at + t, [[0.02, 0.4], [d * 0.7, 0.3], [d, 0]]); const os = osc('sawtooth', f, a, at + t, d); os.frequency.linearRampToValueAtTime(b, at + t + d); lfo(os.frequency, 14, 25, at + t, d); }); },
    yawn(out, at, o) { const g = gain(out), f = filt('bandpass', g, 500, 2.5); env(g.gain, at, [[o.d * 0.35, 0.55], [o.d * 0.7, 0.35], [o.d, 0]]); const os = osc('sawtooth', f, 150, at, o.d); os.frequency.linearRampToValueAtTime(230, at + o.d * 0.3); os.frequency.linearRampToValueAtTime(95, at + o.d); f.frequency.setValueAtTime(380, at); f.frequency.linearRampToValueAtTime(900, at + o.d * 0.4); f.frequency.linearRampToValueAtTime(320, at + o.d); },
    snore(out, at, o) { const g = o.gain ?? 1, h = o.d / 2; swish(out, 'lowpass', at, h, [200, 620, 300], 0.32 * g, 3, 0.7); const a = gain(out); env(a.gain, at, [[h * 0.7, 0.13 * g], [h, 0]]); const t = gain(a, 0.5); lfo(t.gain, 24, 0.5, at, h); osc('sawtooth', t, 62, at, h); swish(out, 'bandpass', at + h + 0.1, h - 0.1, [900, 420], 0.12 * g, 2, 0.25); },
    grumble(out, at, o) { const g = gain(out), f = filt('lowpass', g, 420, 4); env(g.gain, at, [[0.1, 0.4], [o.d * 0.7, 0.3], [o.d, 0]]); const os = osc('sawtooth', f, 110, at, o.d); os.frequency.linearRampToValueAtTime(72, at + o.d); lfo(os.frequency, 11, 14, at, o.d); },
    strain(out, at, o) { const g = gain(out), f = filt('lowpass', g, 900, 2); env(g.gain, at, [[o.d * 0.8, 0.14], [o.d, 0]]); const os = osc('sawtooth', f, 130, at, o.d); os.frequency.linearRampToValueAtTime(250, at + o.d); lfo(os.frequency, 12, 5, at, o.d); },
    shrink(out, at, o) { const os = blip(out, 'sine', at, o.d, [700, 180], 0.16, 0.05); lfo(os.frequency, 9, 30, at, o.d); },
    slip(out, at, o) { blip(out, 'sine', at, o.d, [1400, 320], 0.22, 0.03); swish(out, 'bandpass', at, o.d, [1600, 500], 0.25, 1, 0.3); },
    giggle(out, at, o) { const v = o.gain ?? 1, n = Math.floor(o.d / 0.17); for (let i = 0; i < n; i++) blip(out, 'triangle', at + i * 0.17, 0.12, [480 + (i % 4) * 90, 760 + (i % 4) * 110, 600 + (i % 4) * 90], 0.2 * v * (1 - (i / n) * 0.4), 0.02); },
    sunrise(out, at, o) { swish(out, 'highpass', at, o.d, [900, 7000, 9000], 0.07, 0.6, 0.6); ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach((n, i) => inst.bell(out, at + i * 0.42, hz(n), 2.2, 0.09)); blip(out, 'sine', at, o.d * 0.6, [110, 440], 0.1, o.d * 0.4); },
    bloom(out, at, o) { ['C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7', 'E7'].forEach((n, i) => inst.bell(out, at + (i * o.d) / 8, hz(n), 0.8, 0.055)); },
    birds(out, at, o) { for (let i = 0; i < 12; i++) blip(out, 'sine', at + ((i * 0.618) % 1) * o.d, 0.1, [2400 + ((i * 331) % 900), 3800 + ((i * 173) % 600), 3000], 0.05, 0.01); },
  };
  return { inst, sfx };
}

// ------------------------------------------------------------------ the player side
const STAGE = 1;
// `lead`: where the story starts on the player's clock (after the studio's card); `outro`: where the credits start
export function makeAudio(story, LINES, lead = 0, outro = 0) {
  let ctx = null, master, synth, session = null, timer = 0, events = [], idx = 0, t0 = 0, at0 = 0, muted = false, ready = null;
  const voices = {};
  const score = makeScore();
  const said = story.lines.map((l) => ({ ...l, t: l.t + lead }));      // the lines, on the player's clock

  function build() {
    events = [
      ...said.map((l) => ({ t: l.t, type: 'voice', id: l.id, d: l.d, who: l.who })),
      ...story.sfx.map((s) => ({ ...s, t: s.t + lead, type: 'sfx' })),
      ...score.map((n) => ({ ...n, t: n.t + lead })),
      ...studioEvents(outro),
    ].sort((a, b) => a.t - b.t);
  }
  function decode(c) {
    return Promise.all(Object.entries(LINES).map(([id, l]) => {
      const bin = atob(l.a), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Promise((res) => c.decodeAudioData(bytes.buffer, (b) => { voices[id] = b; res(); }, () => res()));
    }));
  }
  function output(c) {
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.2;
    const trim = c.createGain();   // headroom: the compressor adds make-up gain of its own
    trim.gain.value = 0.78;
    comp.connect(trim);
    trim.connect(c.destination);
    const g = c.createGain();
    g.connect(comp);
    return g;
  }
  // music, effects and voices for one run of playback starting at film time `from`
  function buses(c, to, from, when) {
    const out = c.createGain(), music = c.createGain(), fx = c.createGain(), voice = c.createGain();
    out.connect(to);
    music.connect(out); fx.connect(out); voice.connect(out);
    const stage = c.createGain();                                      // the studio's own tune, over its card and the credits
    stage.gain.value = STAGE;
    stage.connect(out);
    // music and effects step back while someone is talking
    const talking = said.some((l) => from >= l.t - 0.25 && from < l.t + l.d);
    for (const [bus, hi, lo] of [[music, 0.55, 0.2], [fx, 0.75, 0.45]]) {
      bus.gain.setValueAtTime(talking ? lo : hi, c.currentTime);
      for (const l of said) {
        if (l.t + l.d <= from) continue;
        bus.gain.setTargetAtTime(lo, when + Math.max(0, l.t - 0.25 - from), 0.09);
        bus.gain.setTargetAtTime(hi, when + (l.t + l.d + 0.05 - from), 0.3);
      }
    }
    return { out, music, fx, voice, stage, kit: null };
  }
  function play(c, k, s, e, when, into) {
    try {
      if (e.type === 'note') k.inst[e.inst](s.music, when, e.f, e.d, e.g);
      else if (e.type === 'sfx') k.sfx[e.name](s.fx, when, e);
      else if (e.type === 'studio') e.fn(s.kit || (s.kit = studioKit(c, s.stage)), when);
      else if (voices[e.id]) {
        const src = c.createBufferSource(), g = c.createGain();
        g.gain.value = e.who === 'narr' ? 1.2 : 1.35;
        src.buffer = voices[e.id];
        src.connect(g);
        g.connect(s.voice);
        src.start(when, into);
      }
    } catch (err) {
      console.warn('sound', e.name || e.inst || e.id, err.message);
    }
  }

  async function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = output(ctx);
      master.gain.value = muted ? 0 : 1;
      synth = kit(ctx);
      build();
      ready = decode(ctx);
    }
    ctx.resume();
    await ready;
  }

  function stop() {
    clearInterval(timer);
    timer = 0;
    if (session) {
      const s = session;
      s.out.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
      setTimeout(() => s.out.disconnect(), 120);
      session = null;
    }
  }

  function tick() {
    const now = time(), ahead = 0.6;
    while (idx < events.length && events[idx].t < now + ahead) {
      const e = events[idx++];
      play(ctx, synth, session, e, Math.max(ctx.currentTime, at0 + (e.t - t0)), Math.max(0, now - e.t));
    }
  }

  function start(t) {
    if (!ctx) return;
    stop();
    t0 = t;
    at0 = ctx.currentTime + 0.06;
    session = buses(ctx, master, t, at0);
    // anything already sounding at t
    idx = 0;
    while (idx < events.length && events[idx].t < t) {
      const e = events[idx++];
      if (e.type === 'voice' && t < e.t + e.d - 0.15) play(ctx, synth, session, e, at0, t - e.t);
      else if (e.type === 'note' && e.inst === 'pad' && t < e.t + e.d - 0.4) play(ctx, synth, session, { ...e, d: e.t + e.d - t }, at0, 0);
    }
    tick();
    timer = setInterval(tick, 120);
  }

  const time = () => t0 + Math.max(0, ctx.currentTime - at0);
  return {
    unlock, start, stop, time,
    get live() { return !!session && ctx.state === 'running'; },
    setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.02); },
    get context() { return ctx; },
    // for tests: render a slice of the finished mix offline and report its level.
    // `only` = 'voice' | 'rest' splits speech from everything else.
    async probe(from, len, only, raw) {
      const off = new OfflineAudioContext(1, Math.ceil(44100 * len), 44100), k = kit(off);
      if (!events.length) build();
      if (Object.keys(voices).length === 0) await decode(off);
      const s = buses(off, output(off), from, 0);
      let n = 0;
      for (const e of events) {
        if (e.t < from || e.t >= from + len) continue;
        if (only && (e.type === 'voice') !== (only === 'voice')) continue;
        if (e.type === 'sfx' && !k.sfx[e.name]) throw new Error('no sound called ' + e.name);
        play(off, k, s, e, e.t - from, 0);
        n++;
      }
      const data = (await off.startRendering()).getChannelData(0);
      let peak = 0, sum = 0, bad = 0;
      for (const v of data) { if (!Number.isFinite(v)) bad++; else { peak = Math.max(peak, Math.abs(v)); sum += v * v; } }
      const per = said.filter((l) => l.t >= from && l.t + l.d <= from + len).map((l) => {
        let q = 0;
        const i0 = Math.floor((l.t - from) * 44100), i1 = Math.floor((l.t - from + l.d) * 44100);
        for (let i = i0; i < i1; i++) q += data[i] * data[i];
        return [l.id, +(10 * Math.log10(q / (i1 - i0) + 1e-12)).toFixed(1)];
      });
      let pcm;
      if (raw) {
        const i16 = Int16Array.from(data, (v) => Math.max(-1, Math.min(1, v)) * 32767), u8 = new Uint8Array(i16.buffer);
        let bin = '';
        for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
        pcm = btoa(bin);
      }
      return { n, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / data.length).toFixed(4), bad, lines: per, pcm };
    },
  };
}
