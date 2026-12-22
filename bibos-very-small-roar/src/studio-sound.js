// The studio's tune, as TheKings Toons plays it over its card and credits in MANTHER: a small brass section, kettledrums, bells, a spring for the crown, and a hall to
// hear them in. Instruments and notes are copied from thekingstoon/manther (src/75-sound.js and src/69-studio.js); only the wrapper round them is new.
import { rng } from './studio-card.js';
import { CARD, SLOT } from './studio-times.js';

export function studioKit(ctx, bus) {
  const nb = (() => { const n = Math.floor(ctx.sampleRate * 2), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), r = rng(77); for (let i = 0; i < n; i++) d[i] = r() * 2 - 1; return b; })(), Z = 0.0001;
  const hall = (ctx) => { const n = Math.floor(ctx.sampleRate * 2.6), b = ctx.createBuffer(2, n, ctx.sampleRate), r = rng(5); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; lp += ((r() * 2 - 1) - lp) * 0.35; d[i] = lp * Math.exp(-t * 2.6) * (t < 0.012 ? t / 0.012 : 1); } } const cv = ctx.createConvolver(); cv.buffer = b; return cv; };
  let ROOM = false, MB = null;
  const mus = () => { if (!MB) { const inp = ctx.createGain(), cv = hall(ctx), wg = ctx.createGain(); wg.gain.value = 1.0; inp.connect(bus); inp.connect(cv); cv.connect(wg); wg.connect(bus); MB = inp; } return MB; };
  const dst = () => (ROOM ? mus() : bus);
    const env = (g, at, a, d, peak) => { g.gain.value = Z; g.gain.setValueAtTime(Z, at); g.gain.exponentialRampToValueAtTime(Math.max(peak, Z * 2), at + a); g.gain.exponentialRampToValueAtTime(Z, at + a + d); };
    const thump = (at, f0, f1, dur, peak) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur); env(g, at, 0.004, dur, peak); o.connect(g); g.connect(dst()); o.start(at); o.stop(at + dur + 0.06); };
    const noise = (at, type, f0, f1, q, a, dur, peak) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + a + dur); env(g, at, a, dur, peak); s.connect(f); f.connect(g); g.connect(dst()); s.start(at, ((at + (ctx.t00 || 0)) * 0.371) % 1.5); s.stop(at + a + dur + 0.06); };
    const ring = (at, freqs, dur, peak, type = 'triangle') => { freqs.forEach((fq, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = fq; env(g, at, 0.002, dur * (1 - i * 0.12), peak / (1 + i * 0.6)); o.connect(g); g.connect(dst()); o.start(at); o.stop(at + dur + 0.06); }); };
  return {
    room(on) { ROOM = !!on; },
      bell(at, f, dur = 3, peak = 0.07) { [[1, 1], [2.005, 0.32], [3.01, 0.12], [4.2, 0.05]].forEach(([m, a], i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m; env(g, at, 0.006, dur / (1 + i * 0.7), peak * a); o.connect(g); g.connect(dst()); o.start(at); o.stop(at + dur + 0.1); }); },
      mar(at, f, peak = 0.14) { [[1, 1, 0.42], [4, 0.28, 0.09], [9.2, 0.07, 0.04]].forEach(([m, a, d]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m; env(g, at, 0.003, d, peak * a); o.connect(g); g.connect(dst()); o.start(at); o.stop(at + d + 0.08); }); },
      bass(at, f, dur, peak = 0.2) { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 0.5; env(g, at, 0.01, dur, peak); o.connect(g); o2.connect(g); g.connect(dst()); o.start(at); o2.start(at); o.stop(at + dur + 0.1); o2.stop(at + dur + 0.1); },
      horn(at, f, dur, peak = 0.05, bright = 1.25) { const fl = ctx.createBiquadFilter(), g = ctx.createGain(), hold = Math.max(0.09, dur); fl.type = 'lowpass'; fl.Q.value = 0.9;
        fl.frequency.setValueAtTime(f * 1.4, at); fl.frequency.exponentialRampToValueAtTime(Math.min(9000, f * 6 * bright), at + 0.06); fl.frequency.exponentialRampToValueAtTime(Math.min(8000, f * 3.4 * bright), at + 0.06 + hold * 0.7);
        g.gain.value = Z; g.gain.setValueAtTime(Z, at); g.gain.exponentialRampToValueAtTime(peak, at + 0.03); g.gain.exponentialRampToValueAtTime(peak * 0.78, at + 0.03 + hold * 0.5); g.gain.setValueAtTime(peak * 0.78, at + hold); g.gain.exponentialRampToValueAtTime(Z, at + hold + 0.14);
        for (const [det, a] of [[0, 1], [0.0042, 0.62], [-0.0042, 0.62]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * (1 + det) * 0.985, at); o.frequency.exponentialRampToValueAtTime(f * (1 + det), at + 0.035); og.gain.value = a; o.connect(og); og.connect(fl); o.start(at); o.stop(at + hold + 0.2); }
        fl.connect(g); g.connect(mus()); },
      timp(at, f, k = 1, len = 1) { for (const [m, pk, d] of [[1, 0.5, 1.1 * len], [1.5, 0.17, 0.5 * len], [2, 0.08, 0.3 * len]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * m * 1.2, at); o.frequency.exponentialRampToValueAtTime(f * m, at + 0.05); env(g, at, 0.004, d, pk * k); o.connect(g); g.connect(mus()); o.start(at); o.stop(at + d + 0.1); }
        noise(at, 'lowpass', 1100, 240, 0.7, 0.003, 0.08, 0.26 * k); },
      cymbal(at, k = 1, rise = 0) { if (rise > 0) { noise(at, 'highpass', 3400, 8200, 0.7, rise, 0.4, 0.17 * k); return; } noise(at, 'highpass', 5200, 7200, 0.7, 0.004, 1.5, 0.26 * k); noise(at, 'bandpass', 3300, 2500, 0.9, 0.004, 0.7, 0.2 * k); },
      whistle(at, dur, f0, f1, k = 1) { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain();
        o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur); o2.frequency.setValueAtTime(f0 * 2, at); o2.frequency.exponentialRampToValueAtTime(f1 * 2, at + dur); v.frequency.value = 6.5; vg.gain.value = f1 * 0.014; v.connect(vg); vg.connect(o.frequency);
        g.gain.value = Z; g.gain.setValueAtTime(Z, at); g.gain.exponentialRampToValueAtTime(0.085 * k, at + 0.03); g.gain.setValueAtTime(0.085 * k, at + dur - 0.02); g.gain.exponentialRampToValueAtTime(Z, at + dur + 0.04); g2.gain.value = 0.2;
        o.connect(g); o2.connect(g2); g2.connect(g); g.connect(mus()); for (const q of [o, o2, v]) { q.start(at); q.stop(at + dur + 0.1); } noise(at, 'bandpass', f0, f1, 2.5, 0.03, dur, 0.02 * k); },
      boing(at, k = 1) { const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), vg = ctx.createGain(), dur = 1.3;
        o.type = 'square'; o.frequency.value = 95; fl.type = 'bandpass'; fl.Q.value = 14; fl.frequency.value = 1400; l.frequency.value = 6;
        lg.gain.value = 1000; lg.gain.setValueAtTime(1000, at); lg.gain.linearRampToValueAtTime(300, at + dur); vg.gain.value = 15.2; vg.gain.setValueAtTime(15.2, at); vg.gain.linearRampToValueAtTime(3, at + dur); l.connect(lg); lg.connect(fl.frequency); l.connect(vg); vg.connect(o.frequency);
        env(g, at, 0.008, dur, 3.3 * k); o.connect(fl); fl.connect(g); g.connect(mus()); o.start(at); l.start(at); o.stop(at + dur + 0.1); l.stop(at + dur + 0.1); },
      pop(at, f, k = 1) { this.mar(at, f, 0.15 * k); thump(at, 560, 250, 0.045, 0.13 * k); },
      ting(at) { ring(at, [2093, 3136], 0.55, 0.1, 'sine'); },
      thud(at, k = 1) { thump(at, 96, 38, 0.3, 0.62 * k); thump(at, 55, 30, 0.2, 0.3 * k); noise(at, 'lowpass', 700, 150, 0.7, 0.004, 0.24, 0.42 * k); noise(at + 0.03, 'bandpass', 2400, 1500, 0.8, 0.02, 0.4, 0.2 * k); },
    // a soft wind over the cloud
    air(at, dur) { noise(at, 'bandpass', 520, 420, 0.7, dur * 0.35, dur * 0.65, 0.05); noise(at, 'highpass', 4200, 5200, 0.7, dur * 0.4, dur * 0.6, 0.012); },
  };
}

const STN = { Bb1: 58.27, Eb2: 77.78, F2: 87.31, Bb2: 116.54, Eb3: 155.56, F3: 174.61, G3: 196, Bb3: 233.08, C4: 261.63, D4: 293.66, Eb4: 311.13, F4: 349.23, G4: 392, A4: 440, Bb4: 466.16, C5: 523.25, D5: 587.33, Eb5: 622.25, F5: 698.46, G5: 783.99, A5: 880, Bb5: 932.33, C6: 1046.5, D6: 1174.66, Eb6: 1244.51, F6: 1396.91, Bb6: 1864.66 };

function identCues() {
  const T_ = CARD;
  const cues = [], dry = (t, fn) => cues.push([t, fn]), cue = (t, fn) => cues.push([t, (k, a) => { k.room(true); try { fn(k, a); } finally { k.room(false); } }]), N = STN;      /* (cue: heard in the hall, as a band is; dry: not, as a bass should not be) */
  const brass = (t, notes, dur, pk = 0.045) => cue(t, (k, a) => { for (const n of notes) k.horn(a, N[n], dur, pk); });
  /* a roll on the kettledrum and the cymbal coming up under it; three short chords and a long one as the word comes up; up a step, and a chord left hanging while the i looks for its dot */
  cue(0.08, (k, a) => { k.cymbal(a, 0.8, 0.86); for (let i = 0; i < 12; i++) k.timp(a + 0.1 + i * 0.066, N.F2, 0.05 + 0.02 * i, 0.4); });
  brass(T_.tIn, ['Bb3', 'D4', 'F4', 'Bb4'], 0.15); brass(T_.tIn + 0.25, ['Bb3', 'D4', 'F4', 'Bb4'], 0.07); brass(T_.tIn + 0.38, ['Bb3', 'D4', 'F4', 'Bb4'], 0.07); brass(T_.tIn + 0.52, ['Bb3', 'D4', 'F4', 'Bb4', 'D5'], 0.42);
  cue(T_.tIn, (k, a) => { k.timp(a, N.Bb2, 0.8); k.timp(a + 0.52, N.Bb2, 0.6); }); dry(T_.tIn, (k, a) => k.bass(a, N.Bb1, 1.2, 0.2));
  brass(T_.tIn + 1.05, ['Eb4', 'G4', 'Bb4', 'Eb5'], 0.27); cue(T_.tIn + 1.05, (k, a) => k.timp(a, N.Eb3, 0.5)); dry(T_.tIn + 1.05, (k, a) => k.bass(a, N.Eb2, 0.5, 0.18));
  brass(T_.tIn + 1.4, ['F3', 'C4', 'F4', 'Bb4', 'C5', 'F5'], T_.tLand - T_.tIn - 2.0, 0.034); cue(T_.tIn + 1.4, (k, a) => k.timp(a, N.F2, 0.7)); dry(T_.tIn + 1.4, (k, a) => k.bass(a, N.F2, 1.4, 0.16));
  cue(T_.tLook + 0.12, (k, a) => { k.mar(a, N.C6, 0.13); k.mar(a + 0.2, N.F6, 0.13); });      /* (the i: "where is it?") */
  /* the crown: whistling down, the drum rolling up under it; and where the chord that was left hanging should resolve, a spring */
  cue(T_.tLand - 0.56, (k, a) => { k.whistle(a, 0.54, 2050, 500, 1.3); for (let i = 0; i < 8; i++) k.timp(a + i * 0.062, N.F2, 0.05 + 0.022 * i, 0.3); });
  dry(T_.tLand, (k, a) => { k.boing(a, 1.5); k.thud(a, 0.4); });      /* (and nothing else: the band stops for it. The spring is the joke) */
  /* the second word, a note to a letter; and "ta-daa" */
  ['F5', 'Bb5', 'D6', 'F6', 'Bb6'].forEach((n, i) => cue(T_.tPop + i * 0.11 + 0.03, (k, a) => k.pop(a, N[n], 1)));
  brass(T_.tDaa - 0.26, ['F4', 'A4', 'C5', 'F5'], 0.1); cue(T_.tDaa - 0.26, (k, a) => k.timp(a, N.F2, 0.7));
  brass(T_.tDaa, ['Bb3', 'D4', 'F4', 'Bb4', 'D5', 'F5', 'Bb5'], 1.9, 0.04); cue(T_.tDaa, (k, a) => { k.timp(a, N.Bb2, 1.0); k.cymbal(a, 0.9); k.bell(a, N.Bb5, 3.2, 0.045); k.bell(a + 0.03, N.D6, 3, 0.04); k.bell(a + 0.06, N.F6, 2.8, 0.035); }); dry(T_.tDaa, (k, a) => k.bass(a, N.Bb1, 3.6, 0.24));
  cue(T_.tGlint, (k, a) => { k.ting(a); k.bell(a, N.Bb6, 2.4, 0.04); });
  cue(0.02, (k, a) => k.air(a, 8.6));
  return cues;
}

function creditCues() {
  const cues = [], dry = (t, fn) => cues.push([t, fn]), cue = (t, fn) => cues.push([t, (k, a) => { k.room(true); try { fn(k, a); } finally { k.room(false); } }]), N = STN;
  /* under the names: the card's tune again, on bells, very quietly; and under the studio's mark its last two chords */
  cue(SLOT[0][0], (k, a) => { ['Bb4', 'D5', 'F5', 'Bb5'].forEach((n, i) => k.bell(a + 0.1 + i * 0.42, N[n], 3.4, 0.045)); k.bell(a + 2.3, N.D6, 3, 0.03); }); dry(SLOT[0][0], (k, a) => k.bass(a, N.Bb2, 4.5, 0.11));
  cue(SLOT[1][0], (k, a) => { ['G4', 'Bb4', 'Eb5', 'G5'].forEach((n, i) => k.bell(a + 0.1 + i * 0.42, N[n], 3.4, 0.045)); k.bell(a + 2.3, N.Bb5, 3, 0.03); }); dry(SLOT[1][0], (k, a) => k.bass(a, N.Eb3, 4.5, 0.1));
  cue(SLOT[2][0] + 0.02, (k, a) => { for (const n of ['F4', 'A4', 'C5']) k.horn(a, N[n], 0.1, 0.026); k.timp(a, N.F2, 0.35); for (const n of ['Bb3', 'D4', 'F4', 'Bb4', 'D5']) k.horn(a + 0.26, N[n], 1.5, 0.028); k.timp(a + 0.26, N.Bb2, 0.6);
    k.bell(a + 0.26, N.Bb5, 3.2, 0.04); k.bell(a + 0.3, N.D6, 3, 0.035); k.bell(a + 0.34, N.F6, 2.8, 0.03); k.ting(a + 0.9); k.bell(a + 0.9, N.Bb6, 2.4, 0.03); }); dry(SLOT[2][0] + 0.28, (k, a) => k.bass(a, N.Bb1, 3.4, 0.2));
  return cues;
}

// as events for the film's sound clock: the card at the start, the credits from `outro`
export function studioEvents(outro) {
  return [...identCues().map(([t, fn]) => ({ t, type: 'studio', fn })), ...creditCues().map(([t, fn]) => ({ t: outro + t, type: 'studio', fn }))];
}
