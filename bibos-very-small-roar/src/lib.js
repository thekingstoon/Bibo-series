// Small shared helpers. Everything in the film is a pure function of film time t, so it can be scrubbed and orbited.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
// 0 outside [a, b]; fades in over fi seconds and out over fo seconds
export const window01 = (t, a, b, fi = 0.3, fo = 0.3) => (t < a || t > b ? 0 : Math.min(smooth((t - a) / fi), smooth((b - t) / fo)));

export const EASE = {
  lin: (u) => u,
  io: (u) => u * u * (3 - 2 * u),
  in: (u) => u * u,
  out: (u) => 1 - (1 - u) * (1 - u),
  back: (u) => 1 + 2.70158 * Math.pow(u - 1, 3) + 1.70158 * Math.pow(u - 1, 2),
  hold: () => 0,
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// keyframed number (or step value): set(t, v) jumps, to(t0, t1, v) eases from wherever it is
export class Track {
  constructor(v) { this.k = [{ t: -1e9, v, e: 'hold' }]; }
  index(t) {
    let lo = 0, hi = this.k.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.k[m].t <= t) lo = m; else hi = m - 1; }
    return lo;
  }
  at(t) {
    const i = this.index(t), a = this.k[i], b = this.k[i + 1];
    if (!b || b.e === 'hold' || typeof a.v !== 'number') return a.v;
    return lerp(a.v, b.v, EASE[b.e](clamp((t - a.t) / (b.t - a.t || 1e-6))));
  }
  insert(key) { this.k.splice(this.index(key.t) + 1, 0, key); }
  set(t, v) { this.insert({ t, v, e: 'hold' }); return this; }
  to(t0, t1, v, e = 'io') {
    const from = this.at(t0);
    this.insert({ t: t0, v: from, e: 'lin' });
    this.insert({ t: Math.max(t1, t0 + 1e-3), v, e });
    return this;
  }
}
