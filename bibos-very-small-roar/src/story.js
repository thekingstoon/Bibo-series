// The whole film as data: who is where, what the camera sees, what sounds when. Times are film seconds.
import { Track, clamp, lerp, EASE } from './lib.js';
import { path, SPOT, MOUNT } from './world.js';

export const DEF = { vis: 1, x: 0, y: 0, z: 0, ry: 0, s: 1, sx: 1, sy: 1, lean: 0, tilt: 0, spinX: 0, spinZ: 0, fwdL: 0, fwdR: 0, armL: 0, armR: 0,
  eyes: 1, wide: 1, arc: 1, lookX: 0, lookY: 0, pupil: 1, brow: 0, mouth: 0, smile: 0.8, blush: 0, step: 0, walk: 0, wag: 0, tuft: 0, tuftZ: 0,
  red: 0, shiver: 0, bounce: 0, wave: 0, dizzy: 0 };
export const SUN_DEF = { vis: 1, x: 22, y: 17.5, z: -62, s: 1, nod: 0, turn: 0, tilt: 0, squash: 0, eyeL: 1, eyeR: 1, arc: 1, mouth: 0, smile: 1, spin: 0, rays: 1, glow: 0.85, cap: 0, blanket: 0,
  snore: 0, giggle: 0 };

export class Actor {
  constructor(def, init = {}) {
    this.tr = {};
    for (const k in def) this.tr[k] = new Track(k in init ? init[k] : def[k]);
  }
  set(t, o) { for (const k in o) this.tr[k].set(t, o[k]); return this; }
  to(t0, t1, o, e = 'io') { for (const k in o) this.tr[k].to(t0, t1, o[k], e); return this; }
  // there and back again
  pulse(t0, t1, o, up = 0.2, down = 0.25) {
    for (const k in o) {
      const tr = this.tr[k], was = tr.at(t0);
      tr.to(t0, t0 + up, o[k], 'out');
      tr.to(Math.max(t0 + up, t1 - down), t1, was, 'io');
    }
    return this;
  }
  hop(t0, d, [x, y, z], h = 0.8) {
    this.tr.x.to(t0, t0 + d, x, 'lin');
    this.tr.z.to(t0, t0 + d, z, 'lin');
    const peak = Math.max(this.tr.y.at(t0), y) + h;
    this.tr.y.to(t0, t0 + d * 0.5, peak, 'out');
    this.tr.y.to(t0 + d * 0.5, t0 + d, y, 'in');
    this.tr.sy.to(t0 - 0.12, t0, 0.82);
    this.tr.sy.to(t0, t0 + 0.14, 1.12, 'out');
    this.tr.sy.to(t0 + 0.14, t0 + d, 1);
    this.tr.sy.to(t0 + d, t0 + d + 0.09, 0.8, 'out');
    this.tr.sy.to(t0 + d + 0.09, t0 + d + 0.34, 1, 'back');
    return this;
  }
  walk(t0, t1, [x, z], e = 'lin') {
    this.tr.x.to(t0, t1, x, e);
    this.tr.z.to(t0, t1, z, e);
    return this;
  }
  at(t) {
    const o = {};
    for (const k in this.tr) o[k] = this.tr[k].at(t);
    return o;
  }
}

export const NAMES = ['bibo', 'grumbo', 'momo', 'pip', 'blue', 'iris', 'fig', 'rosa'];
export const SIZE = { bibo: 0.62, grumbo: 1.5, momo: 1.05, pip: 0.85, blue: 0.95, iris: 1.0, fig: 0.8, rosa: 0.9 };

export const CHAPTERS = [
  [0, 'Monster Valley'], [31.3, 'Grumbo'], [56.2, 'Practice'], [113.9, 'No Sun'],
  [162.6, 'An Idea'], [177, 'The Climb'], [209, 'Good Morning'], [256.6, 'The Little Roar'],
];
export const DUR = 298;

export function buildStory(LINES) {
  const A = {};
  for (const n of NAMES) A[n] = new Actor(DEF, { s: SIZE[n], vis: 0 });
  const sun = new Actor(SUN_DEF);
  const fade = new Track(1), title = [], lines = [], shots = [], looks = [], words = [], fx = [], sfx = [], shake = [], lanterns = [];
  const bloom = new Track(1), apples = [], pepper = new Actor({ vis: 0, x: 0, y: 0, z: 0, held: 0, bite: 0 });
  const butterfly = new Actor({ vis: 0, x: 0, y: 0, z: 0 });
  const climbU = new Track(0);                 // how far up the path Grumbo is
  const riding = new Track(0);                 // 1 while Bibo sits on Grumbo's head

  const say = (id, t) => {
    const L = LINES[id];
    lines.push({ id, t, d: L.d, who: L.who, text: L.t });
    return t + L.d;
  };
  // camera: from -> to over the shot; p and l may be functions of t
  const cam = (t0, t1, a, b = a, ease = 'io') => shots.push({ t0, t1, a, b, ease });
  const C = (p, l, f = 34) => ({ p, l, f });
  const look = (t0, t1, name) => looks.push({ t0, t1, name });
  const word = (t, text, at, o = {}) => words.push({ t, text, at, dur: 1.2, size: 1, color: '#fff', ...o });
  const snd = (t, name, o = {}) => sfx.push({ t, name, ...o });
  const effect = (type, t, dur, o = {}) => fx.push({ type, t, dur, ...o });
  const quake = (t0, t1, amp) => shake.push({ t0, t1, amp });

  const plaza = { momo: [-3.3, -1.4, 0.35], pip: [-1.9, -3.1, 0.2], blue: [1.9, -3.2, -0.2], iris: [3.4, -1.3, -0.4], fig: [-4.9, 0.9, 0.6], rosa: [4.9, 0.7, -0.6] };
  const gather = (t, spots, extra = {}) => {
    for (const [n, [x, z, ry]] of Object.entries(spots)) A[n].set(t, { vis: 1, x, y: 0, z, ry, ...extra });
  };
  const everyone = (fn) => Object.keys(plaza).forEach((n, i) => fn(A[n], n, i));
  const roar = (who, t, d, o = {}) => {
    const a = A[who];
    a.to(t - 0.55, t, { sy: 1.2, sx: 1.08, lean: -0.22 }, 'out');
    a.to(t, t + 0.14, { mouth: 1.22, wide: 1.12, armL: 0.45, armR: 0.45, lean: 0.14, sy: 0.96, sx: 1.04, smile: 0 }, 'out');
    a.set(t + 0.02, { eyes: o.open ? 1 : 0, arc: 0 });
    a.set(t + d, { eyes: 1, arc: 1 });
    a.to(t + d, t + d + 0.3, { mouth: 0, wide: 1, armL: 0, armR: 0, lean: 0, sy: 1, sx: 1, smile: 0.9 });
    snd(t, 'roar', { d, pitch: o.pitch || 1, wob: o.wob || 0, gain: o.gain || 1 });
    effect('rings', t + 0.05, d - 0.1, { who, color: o.color || '#ffffff', big: o.big || 1 });
    if (o.shake) quake(t, t + d, o.shake);
  };
  const squeaks = [];
  const squeak = (who, t, o = {}) => {
    squeaks.push({ who, t });
    snd(t, 'squeak', { pitch: o.pitch || 1, gain: o.gain || 1 });
    if (o.word !== false) word(t, o.word || 'squeak!', { who }, { size: o.size || 0.62, color: o.color || '#fff3a8', dur: 1.1 });
  };

  // ================================================================ 1. Monster Valley
  look(0, 0, 'day');
  fade.to(0, 1.6, 0);
  title.push({ t0: 0.7, t1: 5.6, big: "Bibo's Very Small Roar", small: 'a TheKings Toons short' });
  cam(0, 11.4, C([-34, 21, 46], [-4, 8, -30], 44), C([-8, 8.5, 25], [0, 4, -16], 40), 'io');
  gather(0, plaza);
  A.bibo.set(0, { vis: 0 });
  say('N1', 3.6);
  everyone((a, n, i) => { a.to(10.8 + i * 0.2, 11.2 + i * 0.2, { wave: 1 }); a.to(14.6, 15.0, { wave: 0 }); });
  cam(11.4, 15.55, C([0.5, 3.9, 13.5], [0, 1.1, -1.5], 36), C([-0.3, 3.0, 11.2], [0, 1.1, -1.5], 36));
  say('N2', 11.7);
  const N3 = 15.75;
  say('N3', N3);
  // big roar
  cam(15.55, N3 + 1.35, C([-1.9, 1.5, 3.9], [-3.25, 0.85, -1.4], 33), C([-2.1, 1.45, 3.3], [-3.3, 0.9, -1.4], 33));
  roar('momo', N3 + 0.12, 1.05, { pitch: 0.85, shake: 0.09, gain: 0.5 });
  word(N3 + 0.15, 'ROAR!', { who: 'momo' }, { size: 1.15, color: '#ffe066' });
  // wobbly roar
  cam(N3 + 1.35, N3 + 2.85, C([0.3, 1.7, 2.3], [1.9, 0.75, -3.2], 29));
  A.blue.set(N3 + 1.35, { ry: -0.05 });
  roar('blue', N3 + 1.5, 1.15, { pitch: 1.2, wob: 1, color: '#bfe4ff', gain: 0.5 });
  for (let i = 0; i < 6; i++) A.blue.to(N3 + 1.5 + i * 0.19, N3 + 1.69 + i * 0.19, { tilt: i % 2 ? -0.22 : 0.22 });
  A.blue.to(N3 + 2.65, N3 + 2.85, { tilt: 0 });
  word(N3 + 1.55, 'wo-o-obble', { who: 'blue' }, { size: 0.8, color: '#bfe4ff', wob: 1 });
  // the apples
  const tA = N3 + 2.85;
  cam(tA, tA + 3.4, C([2.3, 2.3, 8.2], [4.7, 1.9, -3.0], 36), C([2.5, 2.2, 7.4], [4.5, 1.75, -2.9], 36));
  cam(tA + 3.4, 25.2, C([3.3, 1.9, 3.9], [4.15, 1.2, -2.45], 31), C([3.5, 1.75, 3.0], [4.15, 1.1, -2.45], 31));
  A.rosa.set(tA, { x: 3.95, z: -2.42, ry: 1.0, lookX: 0.5, lookY: 0.7 });
  A.iris.set(tA, { x: 0.9, z: -1.4, ry: 0.75, lookX: 0.6, lookY: 0.3 });
  roar('rosa', tA + 1.35, 1.6, { pitch: 0.95, shake: 0.07, big: 1.1, gain: 0.5 });
  word(tA + 1.4, 'RAAAWR!', { who: 'rosa' }, { size: 0.95, color: '#ffb3a8' });
  const fall = (i, t, o = {}) => apples.push({ i, t, ...o });
  fall(0, tA + 3.55, { floor: 1.52, bonk: true });
  fall(1, tA + 2.5); fall(2, tA + 2.9); fall(3, tA + 2.2); fall(5, tA + 3.2); fall(8, tA + 2.7);
  const bonkT = tA + 3.55 + Math.sqrt((2 * (2.55 - 1.52)) / 9);
  snd(bonkT, 'bonk');
  word(bonkT, 'bonk!', { pos: [4.05, 2.1, -2.3] }, { size: 0.8, color: '#fff' });
  A.rosa.set(bonkT, { eyes: 0, arc: 0 }).to(bonkT, bonkT + 0.08, { sy: 0.72 }, 'out').to(bonkT + 0.08, bonkT + 0.45, { sy: 1 }, 'back');
  A.rosa.set(bonkT + 0.5, { eyes: 1, lookX: 0, lookY: 0 }).to(bonkT + 0.5, bonkT + 0.8, { dizzy: 1, smile: -0.3 });
  effect('dizzy', bonkT, 2.4, { who: 'rosa' });

  // and then there was Bibo
  const tB = 25.2;
  A.rosa.set(tB, { x: 4.9, z: 0.7, ry: -0.6, dizzy: 0, smile: 0.8 });
  A.iris.set(tB, { x: plaza.iris[0], z: plaza.iris[1], ry: plaza.iris[2], lookX: 0, lookY: 0 });
  everyone((a) => a.set(tB, { vis: 0 }));
  A.bibo.set(tB - 0.01, { vis: 1, x: 0.2, y: SPOT.stumpTop, z: 0.6, smile: 1 });
  cam(tB, 31.3, C([0.35, 1.8, 6.2], [0.2, 1.05, 0.6], 30), C([0.2, 1.55, 4.5], [0.2, 1.08, 0.6], 30));
  say('N4', 25.55);
  A.bibo.to(26.4, 26.7, { wave: 1 }).to(27.5, 27.8, { wave: 0 });
  butterfly.set(tB, { vis: 1, x: 1.9, y: 1.9, z: 0.9 });
  butterfly.to(tB, 27.2, { x: 0.95, y: 1.45, z: 1.0 }).to(27.2, 28.6, { x: 0.8, y: 1.65, z: 0.95 });
  A.bibo.to(25.9, 26.3, { lookX: 0.6 }).to(27.6, 27.9, { lookX: 0 });
  A.bibo.to(27.9, 28.65, { sy: 1.2, sx: 1.08, lean: -0.15 }, 'out').set(28.45, { eyes: 0, arc: 0 }).to(28.66, 28.8, { sy: 1, sx: 1, lean: 0.08 });
  squeak('bibo', 28.75);
  butterfly.to(28.75, 29.1, { x: 1.25, y: 1.92 }, 'out').to(29.1, 31.3, { x: 3.2, y: 2.9, z: 0.2 });
  A.bibo.set(29.35, { eyes: 1, arc: 1 }).to(29.35, 29.7, { lean: 0, blush: 0.7, smile: 0.5, lookY: -0.3 });
  snd(29.9, 'cricket');

  // ================================================================ 2. Grumbo shows how it is done
  A.bibo.to(31.3, 31.7, { blush: 0, smile: 0.8, lookY: 0 });
  butterfly.set(31.3, { vis: 0 });
  everyone((a) => a.set(31.3, { vis: 1 }));
  cam(31.3, 40.15, C([1.5, 2.5, 10.4], [0.9, 1.35, 0.4], 34), C([1.1, 2.3, 8.8], [0.8, 1.3, 0.5], 34));
  A.grumbo.set(31.3, { vis: 1, x: 7.6, y: 0, z: 1.2, ry: -1.15, lookX: -0.4 });
  A.grumbo.walk(31.4, 34.5, [2.45, 0.95], 'lin');
  for (let t = 31.6; t < 34.5; t += 0.44) { snd(t, 'stomp'); quake(t, t + 0.2, 0.035); }
  A.bibo.to(32.3, 32.8, { ry: 0.75, lookX: 0.5, lookY: 0.6, wide: 1.1 });
  A.grumbo.to(34.5, 34.9, { ry: -0.75, sy: 1.08, smile: 1 });
  say('G1', 35.15);
  A.grumbo.pulse(35.3, 36.6, { armL: 0.45, fwdL: 0.3 }).to(35.2, 35.7, { brow: -0.5, lookY: -0.6 }).to(36.9, 37.4, { sy: 1, brow: 0, lookY: 0 });
  A.bibo.hop(37.3, 0.6, [-1.7, 0, 1.1], 0.55).to(37.9, 38.2, { ry: 0.85, wide: 1 });
  A.grumbo.walk(38.0, 38.8, [0.75, 0.9]).to(38.3, 38.9, { ry: -0.25, lookX: 0 });
  A.grumbo.to(39.1, 40.3, { sy: 1.28, sx: 1.14, lean: -0.26 }, 'io').set(39.3, { eyes: 0, arc: 0 });
  snd(39.0, 'inhale', { d: 1.4, pitch: 0.7 });
  A.bibo.to(39.4, 39.9, { wide: 1.2, smile: -0.2, brow: 0.5 });
  cam(40.15, 43.4, C([-2.2, 1.9, 9.3], [-0.9, 1.35, 0.8], 40), C([-2.6, 1.7, 8.4], [-1.1, 1.3, 0.8], 40));
  A.grumbo.to(40.3, 40.45, { mouth: 1.25, lean: 0.2, sy: 0.94, sx: 1.06, armL: 0.55, armR: 0.55, ry: -0.6, smile: 0 }, 'out');
  A.grumbo.to(43.0, 43.35, { mouth: 0, lean: 0, sy: 1, sx: 1, armL: 0, armR: 0, ry: -0.2, smile: 1.1 }).set(43.1, { eyes: 1, arc: 1 });
  snd(40.35, 'roar', { d: 2.8, pitch: 0.68, gain: 1.35 });
  effect('rings', 40.4, 2.5, { who: 'grumbo', color: '#ffe9c4', big: 1.7 });
  effect('leaves', 40.5, 3.2, { pos: [-0.5, 2.2, 1.0], wind: -4 });
  quake(40.35, 43.0, 0.17);
  word(40.45, 'GRRRAAAH!', { pos: [0.9, 3.5, 0.9] }, { size: 2.0, color: '#ffb347', dur: 2.4 });
  fall(6, 40.9); fall(7, 41.3); fall(4, 41.8);
  everyone((a, n, i) => { a.to(40.5 + i * 0.05, 40.9 + i * 0.05, { lean: -0.35, tuft: -1.1, wide: 1.2, smile: -0.2 }, 'out'); a.to(42.9, 43.3, { lean: 0, tuft: 0, wide: 1, smile: 1 }); });
  A.bibo.set(40.45, { eyes: 0, arc: 0 }).to(40.45, 40.8, { tuft: -1.2, lean: -0.5 });
  A.bibo.hop(40.85, 0.9, [-2.9, 0, 2.7], 1.0);
  A.bibo.to(40.85, 41.75, { spinX: -Math.PI * 2 }, 'io').set(41.76, { spinX: 0, lean: 0, tuft: 0 });
  snd(41.75, 'thud');
  effect('poof', 41.75, 0.8, { pos: [-2.9, 0.15, 2.7] });
  A.bibo.set(41.8, { dizzy: 1, smile: -0.4, wide: 1, brow: 0 }).set(42.4, { eyes: 1, arc: 1 });
  effect('dizzy', 41.8, 2.6, { who: 'bibo' });
  everyone((a, n, i) => { a.to(43.4 + i * 0.07, 43.7 + i * 0.07, { bounce: 1 }); a.to(45.0, 45.4, { bounce: 0 }); });
  snd(43.35, 'cheer', { d: 1.9 });
  A.grumbo.pulse(43.4, 45.0, { armL: 1, armR: 1 });
  cam(43.4, 45.3, C([0.4, 2.5, 10.2], [-0.3, 1.25, 0.3], 36), C([0.2, 2.3, 9.2], [-0.3, 1.2, 0.4], 36));
  A.grumbo.walk(43.9, 45.3, [3.35, -0.35]).to(43.9, 44.4, { ry: -0.75 });
  A.bibo.to(44.3, 44.6, { dizzy: 0, smile: 0.9, brow: -0.5, ry: 0.2, lookX: 0, lookY: 0 });
  A.bibo.hop(44.65, 0.7, [0.2, SPOT.stumpTop, 0.6], 0.9);
  cam(45.3, 50.9, C([0.3, 1.75, 5.6], [0.25, 1.15, 0.6], 30), C([0.25, 1.55, 4.3], [0.2, 1.15, 0.6], 28));
  say('B1', 45.6);
  A.bibo.pulse(45.65, 46.9, { armR: 0.8 }).to(46.9, 47.1, { ry: 0 });
  A.bibo.to(47.1, 48.65, { sy: 1.36, sx: 1.18, lean: -0.22, blush: 0.9 }, 'out').set(47.6, { eyes: 0, arc: 0 });
  snd(47.05, 'inhale', { d: 1.6, pitch: 1.4 });
  snd(47.3, 'drumroll', { d: 1.45 });
  A.bibo.to(48.8, 48.95, { sy: 1, sx: 1, lean: 0.08 });
  squeak('bibo', 48.95, { size: 0.5 });
  A.bibo.to(49.4, 49.8, { lean: 0, blush: 0.3, brow: 0 }).set(49.9, { eyes: 1, arc: 1 });
  effect('leaf', 49.4, 2.4, { pos: [1.0, 2.6, 0.9] });
  snd(49.8, 'cricket');
  cam(50.9, 52.2, C([1.5, 2.4, 5.6], [3.05, 1.65, -0.35], 31), C([1.65, 2.35, 5.2], [3.1, 1.65, -0.35], 31));
  A.grumbo.to(50.9, 51.3, { tilt: 0.16, brow: 0.6, smile: 0.1, lookX: -0.6, lookY: -0.5, ry: -0.6 });
  say('G2', 51.25);
  cam(52.2, 56.2, C([0.15, 1.55, 4.1], [0.2, 1.12, 0.6], 30), C([0.2, 1.6, 4.5], [0.2, 1.1, 0.6], 30));
  A.bibo.to(52.1, 52.4, { blush: 1, ry: 0.35, lookX: -0.5, smile: 0.4 });
  say('B2', 52.55);
  A.bibo.to(52.6, 52.9, { lookX: 0, brow: -0.35, smile: 0.9 });
  squeak('bibo', 54.15, { pitch: 1.35, word: 'eep!', size: 0.42, gain: 0.6 });
  A.bibo.to(54.6, 55.0, { brow: 0, blush: 1, lookY: -0.5, smile: -0.2 });
  A.grumbo.set(52.2, { tilt: 0, brow: 0, lookX: 0, lookY: 0, smile: 0.9, ry: 1.4 }).walk(52.3, 56.2, [10, 1.5]);
  snd(55.1, 'sad', { d: 1.0 });

  // ================================================================ 3. Practice
  const tP = 56.2;
  look(58.2, 63.5, 'golden');
  everyone((a) => a.set(tP, { vis: 0 }));
  A.grumbo.set(tP, { vis: 0 });
  say('N5', 56.5);
  // jumping jacks
  cam(tP, 58.6, C([0.2, 1.55, 6.0], [0.2, 0.68, 1.7], 31), C([0.6, 1.45, 5.5], [0.2, 0.68, 1.7], 31));
  A.bibo.set(tP, { x: 0.2, y: 0, z: 1.9, ry: 0, blush: 0.2, smile: 0.9, lookX: 0, lookY: 0, brow: -0.45 });
  for (let i = 0; i < 4; i++) {
    const t = tP + 0.15 + i * 0.6;
    A.bibo.to(t, t + 0.25, { y: 0.55, armL: 0.95, armR: 0.95 }, 'out').to(t + 0.25, t + 0.5, { y: 0, armL: 0, armR: 0 }, 'in');
    snd(t + 0.05, 'squeak', { pitch: 1 + i * 0.07, gain: 0.55 });
    effect('poof', t + 0.5, 0.45, { pos: [0.2, 0.05, 1.9], small: true });
  }
  // at the pond
  cam(58.6, 60.9, C([-2.6, 1.9, 7.2], [-5.6, 0.7, 2.0], 32), C([-3.1, 1.7, 6.6], [-5.7, 0.7, 2.0], 32));
  A.bibo.set(58.6, { x: -4.75, y: 0, z: 2.55, ry: -1.1, brow: -0.6, armL: 0, armR: 0 });
  A.bibo.to(58.8, 59.4, { sy: 1.18, lean: -0.15 }).to(59.45, 59.55, { sy: 1, lean: 0.3 });
  squeak('bibo', 59.55, { size: 0.5 });
  effect('ripple', 59.65, 1.8, { pos: [-6.0, 0.06, 2.1] });
  snd(59.75, 'plink');
  A.bibo.to(60.2, 60.6, { lean: 0 });
  // the butterfly is not impressed
  cam(60.9, 63.8, C([0.5, 1.15, 5.1], [-0.1, 0.62, 1.9], 28), C([0.2, 1.05, 4.6], [-0.15, 0.64, 1.9], 28));
  A.bibo.set(60.9, { x: -0.2, y: 0, z: 1.9, ry: 0.1, brow: -0.6, sy: 1 });
  butterfly.set(60.9, { vis: 1, x: 1.4, y: 1.7, z: 2.3 }).to(60.9, 61.8, { x: -0.18, y: 0.98, z: 2.33 });
  A.bibo.to(61.5, 62.0, { lookX: 0, lookY: 0.2, wide: 0.92, brow: -0.8 });
  A.bibo.to(62.1, 62.5, { sy: 1.15, sx: 1.06 }).to(62.55, 62.65, { sy: 1, sx: 1 });
  squeak('bibo', 62.65, { size: 0.5, pitch: 1.1 });
  butterfly.to(62.75, 63.0, { y: 1.06 }).to(63.0, 63.3, { y: 0.98 });
  A.bibo.to(63.0, 63.4, { brow: 0.4, smile: -0.35, lookY: 0.5 });
  butterfly.set(63.8, { vis: 0 });

  // a very big breath
  cam(63.8, 68.4, C([-0.9, 1.45, 5.6], [-1.2, 0.72, 1.6], 33), C([-0.7, 2.0, 7.4], [-1.15, 1.5, 1.5], 35));
  A.bibo.set(63.8, { x: -1.2, z: 1.6, y: 0, ry: 0, brow: -0.5, smile: 0.8, lookY: 0, wide: 1 });
  say('N6', 64.1);
  snd(64.5, 'inhale', { d: 3.6, pitch: 1.0 });
  A.bibo.to(64.5, 68.0, { sx: 2.2, sy: 1.7, blush: 1, mouth: 0 }, 'io');
  A.bibo.to(64.5, 65.0, { armL: 0.35, armR: 0.35 });
  A.bibo.set(65.4, { eyes: 0, arc: 0 }).set(67.4, { eyes: 1, wide: 1.3, brow: 0.5, smile: -0.1 });
  A.bibo.to(67.6, 69.3, { y: 2.3 }, 'io');
  cam(68.4, 73.4, C([0, 2.6, 11.5], [-0.4, 1.9, 1.2], 38));
  A.bibo.to(69.3, 69.75, { y: 2.45, tilt: 0.12 });
  A.bibo.set(69.8, { eyes: 0, arc: 1, mouth: 0.5 });
  snd(69.8, 'balloon', { d: 3.1 });
  word(69.85, 'pfffff!', { who: 'bibo' }, { size: 0.9, color: '#fff', dur: 1.3 });
  const loop = [[2.6, 3.0, 0.6], [-3.4, 2.4, 0.2], [2.4, 0.9, 2.6], [-2.6, 0.8, 1.6], [0.6, 3.6, 0.4], [0.3, 0, 2.2]];
  loop.forEach(([x, y, z], i) => A.bibo.to(69.8 + i * 0.52, 69.8 + (i + 1) * 0.52, { x, y, z }, i === 5 ? 'in' : 'io'));
  A.bibo.to(69.8, 72.92, { spinZ: Math.PI * 8, sx: 1, sy: 1 }, 'out');
  A.bibo.to(69.8, 70.2, { armL: 0.9, armR: 0.9, tilt: 0 });
  effect('trail', 69.8, 3.1, { who: 'bibo' });
  snd(72.95, 'thud');
  effect('poof', 72.95, 1.0, { pos: [0.3, 0.2, 2.2] });
  A.bibo.set(72.95, { spinZ: 0, mouth: 0, eyes: 0, arc: 0, dizzy: 1, blush: 0.3, armL: 0, armR: 0 });
  A.bibo.to(72.95, 73.05, { sy: 0.62, sx: 1.25 }, 'out').to(73.05, 73.6, { sy: 1, sx: 1 }, 'back');
  cam(73.4, 76.2, C([0.6, 1.6, 6.0], [0.3, 0.75, 2.2], 30), C([0.5, 1.45, 5.4], [0.3, 0.75, 2.2], 30));
  effect('dizzy', 72.95, 2.6, { who: 'bibo' });
  A.bibo.set(73.8, { eyes: 1, arc: 1, wide: 1, brow: 0, smile: -0.2 });
  squeak('bibo', 74.7, { pitch: 1.3, word: 'hic!', size: 0.45, gain: 0.7 });
  A.bibo.to(75.3, 75.7, { dizzy: 0, smile: 0.8 });

  // a very spicy pepper
  const tS = 76.2;
  cam(tS, 80.0, C([2.6, 1.9, 7.6], [3.0, 0.85, 1.4], 32), C([2.9, 1.6, 6.4], [3.1, 0.85, 1.4], 30));
  A.bibo.set(tS, { x: 0.9, y: 0, z: 1.6, ry: 1.2, brow: -0.3, lookX: 0.4, dizzy: 0 });
  pepper.set(tS, { vis: 1, x: SPOT.pepper[0], y: 0.3, z: SPOT.pepper[2] });
  say('N7', 76.4);
  A.bibo.walk(tS + 0.1, 77.9, [2.82, 1.45]);
  A.bibo.to(77.9, 78.2, { ry: 0.75, lookX: 0.6, lookY: -0.4 });
  A.bibo.to(78.7, 79.2, { brow: -0.7, smile: 1.1, lookX: 0.2, lookY: -0.2 });
  A.bibo.to(79.0, 79.4, { fwdL: 0.75, fwdR: 0.75, ry: 0.45 });
  pepper.to(79.2, 79.75, { held: 1 });
  A.bibo.to(79.5, 79.75, { mouth: 0.95 }).to(79.75, 79.86, { mouth: 0 }, 'out');
  pepper.set(79.82, { bite: 1 });
  snd(79.8, 'crunch');
  word(79.8, 'chomp!', { who: 'bibo' }, { size: 0.65 });
  cam(80.0, 82.6, C([2.75, 1.2, 5.3], [2.82, 0.6, 1.45], 28), C([2.8, 1.05, 4.5], [2.82, 0.62, 1.45], 29));
  A.bibo.to(80.0, 80.3, { fwdL: 0, fwdR: 0, ry: 0, lookX: 0, lookY: 0, smile: 1, brow: 0 });
  pepper.set(80.15, { vis: 0 });
  A.bibo.set(80.9, { wide: 1.35, pupil: 0.5, smile: -0.1, brow: 0.6 });
  snd(80.9, 'alarm', { d: 1.2 });
  A.bibo.to(81.0, 82.1, { red: 1, sy: 1.12 }, 'in').to(82.1, 82.25, { mouth: 1.15, sy: 0.95 }, 'out');
  effect('steam', 81.5, 5.2, { who: 'bibo' });
  snd(82.1, 'whistle', { d: 1.4 });
  word(82.2, 'HOT!', { who: 'bibo' }, { size: 1.0, color: '#ff8a65' });
  cam(82.6, 85.4, C([1.5, 2.7, 8.2], [1.3, 0.55, 2.1], 36));
  A.bibo.set(82.6, { armL: 0.95, armR: 0.95 });
  const ring = [[1.0, 3.2], [-0.4, 2.3], [0.6, 1.0], [2.6, 1.3], [2.8, 3.0], [1.0, 3.4], [-1.2, 2.6]];
  ring.forEach(([x, z], i) => A.bibo.to(82.6 + i * 0.4, 83.0 + i * 0.4, { x, z }, 'lin'));
  [-0.8, -2.14, -3.79, -4.86, -6.16, -7.63, -8.2].forEach((r, i) => A.bibo.to(82.55 + i * 0.4, 82.75 + i * 0.4, { ry: r }));
  for (let t = 82.6; t < 85.3; t += 0.2) snd(t, 'patter', { gain: 0.7 });
  cam(85.4, 89.6, C([-3.0, 2.5, 8.6], [-6.3, 0.55, 2.0], 32), C([-3.8, 1.9, 6.8], [-6.55, 0.45, 1.9], 30));
  A.bibo.set(85.4, { x: -3.6, z: 2.7, ry: -1.3 });
  A.bibo.walk(85.4, 85.75, [-4.4, 2.5]);
  A.bibo.hop(85.8, 0.75, [-6.45, -0.95, 1.9], 1.5);
  snd(86.5, 'splash');
  effect('splash', 86.5, 1.6, { pos: [-6.45, 0.08, 1.9] });
  word(86.5, 'SPLASH!', { pos: [-6.4, 1.7, 1.9] }, { size: 1.0, color: '#bfe9ff' });
  effect('ripple', 86.6, 2.6, { pos: [-6.45, 0.06, 1.9] });
  A.bibo.set(86.6, { armL: 0, armR: 0, mouth: 0, ry: 0.55, eyes: 0, arc: 1, wide: 1, pupil: 1, brow: 0 });
  effect('steam', 86.6, 1.4, { pos: [-6.45, 0.3, 1.9] });
  snd(86.7, 'hiss', { d: 1.3 });
  A.bibo.to(87.5, 88.1, { y: -0.42 }, 'back').to(87.5, 88.6, { red: 0 });
  A.bibo.set(87.9, { smile: 1.2, blush: 0.8 });
  snd(88.2, 'ahh');
  word(88.25, 'ahhhh', { who: 'bibo' }, { size: 0.65, color: '#d8f4ff' });

  // the very tall rock
  const tR = 89.6;
  look(89.6, 98.5, 'sunset');
  cam(tR, 94.9, C([-0.6, 1.5, 3.6], [-4.2, 1.8, -5.8], 36), C([-1.5, 2.6, 2.4], [-4.5, 3.6, -6.3], 36));
  A.bibo.set(tR, { x: -2.3, y: 0, z: -3.4, ry: -0.6, eyes: 1, smile: 0.8, blush: 0.2, brow: -0.4, red: 0 });
  say('N8', 89.85);
  A.bibo.hop(90.2, 0.55, [-3.2, 1.15, -4.75], 0.6);
  snd(90.2, 'boing', { pitch: 1.0 });
  A.bibo.hop(91.15, 0.55, [-3.85, 2.3, -5.35], 0.6);
  snd(91.15, 'boing', { pitch: 1.18 });
  A.bibo.hop(92.1, 0.65, [-4.55, SPOT.rockTop, -6.3], 0.7);
  snd(92.1, 'boing', { pitch: 1.36 });
  A.bibo.to(92.9, 93.3, { ry: 0.25, armL: 0.22, armR: 0.22, smile: 1, brow: -0.6 });
  effect('leaves', 92.6, 3.6, { pos: [-2.0, 5.2, -5.0], wind: -2.5 });
  snd(92.7, 'wind', { d: 3.2, gain: 0.7 });
  A.bibo.to(93.5, 94.75, { sy: 1.35, sx: 1.18, lean: -0.2 }, 'out').set(94.2, { eyes: 0, arc: 0 });
  snd(93.5, 'inhale', { d: 1.3, pitch: 1.4 });
  A.bibo.to(94.9, 95.05, { sy: 1, sx: 1, lean: 0.1, armL: 0.5, armR: 0.5 });
  cam(94.9, 98.7, C([1.0, 6.2, 8.5], [-3.6, 5.2, -10], 40), C([1.4, 6.8, 9.5], [-3.0, 6.4, -12], 40));
  squeak('bibo', 95.1, { word: 'SQUEAK!', size: 1.0 });
  [[96.0, 0.5, [-2.2, 7.4, -13], 0.9], [96.9, 0.28, [0.6, 9.2, -16], 0.85], [97.8, 0.14, [3.0, 10.8, -18], 0.8]].forEach(([t, g, pos, size]) => {
    snd(t, 'squeak', { gain: g, pitch: 1, echo: true });
    word(t, 'squeak…', { pos }, { size: size * (1 + (t - 96) * 0.35), color: '#fff3d0', dur: 1.1 });
  });
  A.bibo.set(96.4, { eyes: 1, arc: 1 }).to(96.4, 96.8, { lookX: 0.6, lookY: 0.4, lean: 0, armL: 0, armR: 0 });
  A.bibo.to(98.0, 98.6, { sy: 0.82, sx: 1.08, lean: 0.14, brow: 0.8, smile: -0.55, lookX: -0.2, lookY: -0.7, blush: 0 });
  cam(98.7, 102.6, C([-3.0, 5.0, -2.2], [-4.55, 4.35, -6.3], 29), C([-3.3, 4.85, -2.9], [-4.55, 4.35, -6.3], 29));
  say('B3', 99.3);
  A.bibo.pulse(99.4, 101.6, { lookY: 0 }, 0.4, 0.5);

  // the Sun goes to bed
  sun.to(96, 102.6, { x: -15, y: 23, z: -50 });
  look(103.0, 112.0, 'night');
  cam(102.6, 106.6, C([-2.0, 5.0, 8.0], [-3.5, 13.5, -38], 40), C([0, 12.5, -6], [0, 16.4, -40], 36));
  cam(106.6, 111.6, C([0.9, 16.0, -17], [0, 16.6, -40], 30), C([0.4, 15.6, -19], [0, 16.0, -40], 29));
  sun.to(102.6, 106.4, { x: 0, y: 17.6, z: -41.6, rays: 0.8 });
  sun.to(106.5, 107.0, { eyeL: 0.0, eyeR: 0.0, arc: 0, mouth: 1.15, nod: -0.22, squash: -0.07, smile: 0.2 }).to(108.1, 108.6, { mouth: 0, nod: 0.05, squash: 0, smile: 0.8 });
  snd(106.6, 'yawn', { d: 1.7 });
  word(106.8, 'yaaawn', { pos: [4.2, 19.4, -38] }, { size: 2.6, color: '#ffd9a0', dur: 1.7 });
  sun.set(108.9, { cap: 1 });
  snd(108.9, 'pop');
  effect('sparkle', 108.9, 0.9, { pos: [1.2, 20.4, -38.5], big: 3 });
  sun.to(109.4, 111.4, { blanket: 0.55, y: SPOT.sunSleep[1], z: SPOT.sunSleep[2], glow: 0.28, rays: 0 });
  snd(109.5, 'whoosh', { d: 1.4, pitch: 0.6 });
  sun.set(111.0, { snore: 1 });
  bloom.to(103, 111, 0);
  apples.push({ reset: true, t: 112 });
  cam(111.6, 114.3, C([0.9, 2.0, 6.2], [0.1, 0.9, 0.6], 30), C([0.6, 1.7, 5.4], [0.15, 0.9, 0.6], 30));
  A.bibo.set(111.6, { x: 0.2, y: SPOT.stumpTop, z: 0.6, ry: 0.15, sy: 0.8, sx: 1.1, lean: 0.06, eyes: 0, arc: 0, brow: 0, smile: 0.4, lookX: 0, lookY: 0 });
  effect('zzz', 111.8, 2.4, { who: 'bibo', size: 0.35 });
  effect('fireflies', 108, 8.0, {});

  // ================================================================ 4. The Sun does not get up
  fade.to(113.4, 114.2, 1).to(114.5, 115.6, 0);
  const tN = 114.3;
  A.bibo.set(tN, { vis: 0, sy: 1, sx: 1, lean: 0 });
  gather(tN, plaza);
  A.pip.set(tN, { x: 0.2, y: SPOT.stumpTop, z: 0.6, ry: 0.15 });
  gather(tN, { momo: [-30, -30, 0], blue: [-30, -30, 0], iris: [-30, -30, 0], fig: [-30, -30, 0], rosa: [-30, -30, 0] }, { vis: 0 });
  everyone((a) => a.set(tN, { eyes: 1, arc: 1, mouth: 0, smile: 0.6, lean: 0, tuft: 0, wide: 1, bounce: 0, wave: 0, dizzy: 0 }));
  cam(tN, 118.5, C([0.5, 2.1, 7.6], [0.2, 1.4, 0.2], 32), C([0.4, 1.9, 6.6], [0.2, 1.4, 0.2], 32));
  say('N9', 115.6);
  A.pip.to(115.9, 116.2, { sy: 1.2, lean: -0.15 }).set(116.2, { eyes: 0, arc: 0 });
  A.pip.to(116.2, 116.35, { mouth: 0.9, armL: 0.6, armR: 0.6 }).to(117.0, 117.25, { mouth: 0, armL: 0, armR: 0, sy: 1, lean: 0 });
  snd(116.2, 'rooster');
  word(116.25, 'cock-a-doodle…?', { who: 'pip' }, { size: 0.6, color: '#fff3a8', dur: 1.6 });
  A.pip.set(117.35, { eyes: 1, arc: 1, smile: -0.2, brow: 0.5 }).to(117.35, 117.6, { lookX: -0.8 }).to(117.9, 118.15, { lookX: 0.8 });
  cam(118.5, 121.6, C([3.4, 17.8, -24.5], [0.2, 15.4, -40], 33), C([2.2, 17.2, -27], [0, 15.3, -40], 31));
  effect('zzz', 118.4, 3.4, { sun: true });
  snd(118.6, 'snore', { d: 2.8 });
  look(120.5, 124.5, 'cold');
  effect('snow', 122, 112, {});
  // lanterns
  say('N10', 122.1);
  const tL = 121.6;
  gather(tL, { momo: [-2.9, -0.9, 0.3], pip: [-1.2, -2.3, 0.1], blue: [1.3, -2.4, -0.15], iris: [3.0, -0.8, -0.35], fig: [-4.4, 1.0, 0.5], rosa: [4.4, 0.9, -0.5] });
  A.pip.set(tL, { brow: 0.6, lookX: 0 });
  everyone((a, n, i) => a.set(tL, { brow: 0.55, smile: -0.35, lookY: 0.5, eyes: 0.6 + (i % 3) * 0.15, fwdR: 0.45 }));
  for (const n of ['momo', 'pip', 'blue', 'iris', 'fig', 'rosa']) lanterns.push({ who: n, t0: tL, t1: 240 });
  cam(tL, 123.8, C([0.4, 3.4, 12.4], [0, 1.5, -3], 38), C([-0.2, 3.0, 11.2], [0, 1.5, -3], 38));
  cam(123.8, 125.7, C([-1.3, 1.45, 3.2], [-3.4, 0.95, -0.2], 31), C([-1.7, 1.35, 2.8], [-3.4, 0.95, -0.2], 31));
  A.fig.set(123.8, { x: -4.3, z: -0.2, ry: 0.55 });
  for (const n of ['momo', 'fig']) { A[n].set(123.8, { shiver: 1, fwdL: 0.55 }); effect('breath', 124.0, 1.8, { who: n }); }
  snd(123.9, 'brr', { d: 1.3 });
  cam(125.7, 128.1, C([2.3, 0.75, 7.6], [2.2, 0.2, 4.4], 30), C([2.2, 0.62, 6.7], [2.2, 0.2, 4.4], 30));
  snd(126.4, 'sad', { d: 1.2 });
  everyone((a) => a.set(125.7, { shiver: 0.5, fwdL: 0.35 }));
  // Bibo looks up
  A.bibo.set(128.1, { vis: 1, x: 0.2, y: SPOT.stumpTop, z: 0.6, ry: 0, eyes: 1, arc: 1, smile: -0.2, brow: 0.5, shiver: 1, fwdL: 0.5, fwdR: 0.5, lookX: 0, lookY: 0, blush: 0.3 });
  cam(128.1, 130.6, C([0.7, 1.7, 4.8], [0.2, 1.1, 0.6], 30), C([0.5, 1.55, 4.1], [0.2, 1.1, 0.6], 30));
  effect('breath', 128.3, 2.2, { who: 'bibo' });
  A.bibo.to(128.9, 129.4, { ry: 0.3, lookY: 0.95, lookX: 0.35, lean: -0.14 });
  lanterns.push({ who: 'bibo', t0: 128.1, t1: 240 });

  // Grumbo will fix it
  cam(130.6, 135.9, C([0.2, 2.3, 9.6], [0.1, 1.55, 0.2], 34), C([0.0, 2.1, 8.4], [0.1, 1.65, 0.2], 34));
  A.grumbo.set(130.6, { vis: 1, x: 0.5, y: 0, z: 0.7, ry: 0, shiver: 0, smile: 1, brow: -0.6, tilt: 0 });
  A.bibo.set(130.6, { x: -2.0, y: 0, z: 1.3, ry: 0.7, lean: 0, shiver: 0.4, lookX: 0.6, lookY: 0.6, fwdL: 0 });
  everyone((a) => a.set(130.6, { eyes: 1, lookY: 0.2, shiver: 0.3, smile: 0.2 }));
  A.momo.set(130.6, { x: -3.6, z: -1.2 });
  A.fig.set(130.6, { x: -4.6, z: 0.6 });
  say('G3', 130.9);
  A.grumbo.pulse(131.0, 132.3, { armL: 0.75, armR: 0.75 }).pulse(132.5, 134.2, { armR: 0.95 }).to(132.5, 133.0, { sy: 1.1, lean: -0.12 }).to(134.1, 134.5, { sy: 1, lean: 0 });
  A.grumbo.to(134.4, 134.8, { ry: 3.0 }).walk(134.6, 135.85, [0.2, -4]);
  for (let t = 134.7; t < 136; t += 0.42) snd(t, 'stomp', { gain: 0.8 });

  // at the foot of the mountain
  const tF = 135.9;
  A.grumbo.set(tF, { x: 0, z: -12.4, ry: 2.2, smile: 0.9 });
  gather(tF, { momo: [-3.6, -10.8, 2.6], pip: [-2.0, -9.4, 2.9], blue: [-2.9, -7.9, 2.9], iris: [-4.4, -8.9, 2.7], fig: [-5.5, -7.6, 2.6], rosa: [-5.7, -10.6, 2.4] }, { fwdL: 0, shiver: 0.3, eyes: 1, lookY: 0.7 });
  A.bibo.set(tF, { x: -1.9, z: -10.6, ry: 2.75, fwdL: 0, shiver: 0.3, lookY: 0.9, lookX: 0 });
  cam(tF, 140.7, C([4.4, 1.9, -7.9], [-0.4, 3.0, -16.5], 48), C([3.9, 1.8, -8.7], [-0.4, 3.9, -17.5], 48));
  A.grumbo.walk(tF, 136.6, [0, -13.4]);
  roar('grumbo', 138.0, 2.4, { pitch: 0.66, gain: 1.3, shake: 0.16, big: 2.0, color: '#ffe9c4' });
  snd(137.1, 'inhale', { d: 0.9, pitch: 0.7 });
  word(138.1, 'WAKE UUUP!', { pos: [0.5, 5.2, -15] }, { size: 2.2, color: '#ffb347', dur: 2.2 });
  // the sun pulls up his blanket
  cam(140.7, 144.3, C([2.8, 17.6, -25], [0, 15.4, -40], 32), C([2.0, 17.2, -27], [0, 15.4, -40], 31));
  say('N11', 141.0);
  effect('zzz', 140.8, 1.4, { sun: true });
  snd(140.8, 'snore', { d: 1.4 });
  sun.set(141.5, { snore: 0 }).to(141.5, 141.8, { smile: -0.45, tilt: 0.06 });
  sun.to(142.0, 143.1, { blanket: 0.88 }, 'out');
  snd(142.0, 'whoosh', { d: 1.0, pitch: 0.7 });
  word(142.2, 'hmmph.', { pos: [4.0, 18.6, -38] }, { size: 2.0, color: '#cfd6ff', dur: 1.5 });
  sun.to(143.3, 143.8, { tilt: 0 }).set(143.8, { snore: 1 });

  // all together
  const tG = 144.3;
  cam(tG, 149.0, C([0.2, 2.9, -3.0], [0, 2.3, -13], 40), C([0, 2.6, -4.2], [0, 2.3, -13], 40));
  A.grumbo.set(tG, { x: 0, z: -11.6, ry: 0, brow: -0.7, smile: 0.9, lean: 0 });
  gather(tG, { momo: [-2.9, -12.6, 0], pip: [-1.8, -13.6, 0], blue: [1.8, -13.6, 0], iris: [2.9, -12.6, 0], fig: [-4.2, -11.8, 0.15], rosa: [4.2, -11.8, -0.15] }, { shiver: 0.2, lookY: 0 });
  A.bibo.set(tG, { x: -3.3, z: -9.8, ry: 0.5, lookX: 0.6, lookY: 0.4, brow: 0.6 });
  say('G4', 144.6);
  A.grumbo.pulse(144.65, 145.2, { armL: 0.9, armR: 0.9 }, 0.12, 0.2).pulse(145.2, 146.3, { armL: 0.6, armR: 0.6 });
  [146.67, 147.67, 148.67].forEach((t, i) => {
    A.grumbo.pulse(t - 0.05, t + 0.55, { armR: 1.0 }, 0.1, 0.25);
    word(t, String(i + 1), { pos: [1.7, 4.1, -11] }, { size: 1.3, color: '#ffe066', dur: 0.8 });
    snd(t, 'tick', { pitch: 1 + i * 0.12 });
  });
  const tALL = 149.25;
  A.grumbo.to(148.95, tALL, { ry: Math.PI - 0.5 });
  everyone((a, n) => a.to(148.95, tALL, { ry: (a.tr.x.at(tG) < 0 ? Math.PI - 0.35 : -Math.PI + 0.35) }));
  cam(149.0, 152.3, C([0.5, 4.6, -1.5], [0, 3.4, -18], 46), C([0.3, 5.2, -0.5], [0, 4.4, -19], 46));
  roar('grumbo', tALL + 0.05, 2.55, { pitch: 0.66, gain: 1.2, big: 2.0, color: '#ffe9c4' });
  ['momo', 'blue', 'iris', 'fig', 'pip', 'rosa'].forEach((n, i) => roar(n, tALL + 0.1 + i * 0.04, 2.35, { pitch: 0.85 + i * 0.1, gain: 0.55, wob: n === 'blue' ? 1 : 0, big: 1.0 }));
  quake(tALL, tALL + 2.6, 0.24);
  word(tALL + 0.1, 'ROOOAAARRR!', { pos: [0, 6.0, -15] }, { size: 3.0, color: '#ff9f43', dur: 2.5 });

  // the sun did not like that
  cam(152.3, 156.4, C([2.4, 17.4, -25.5], [0, 15.3, -40], 31), C([2.6, 17.8, -24.5], [0, 14.6, -40], 33));
  sun.set(152.3, { snore: 0, eyeL: 0.55, eyeR: 0.55, smile: -0.7, tilt: -0.05 });
  snd(152.4, 'grumble', { d: 1.2 });
  say('N12', 152.6);
  sun.set(153.7, { eyeL: 0, eyeR: 0, arc: 0 }).to(153.5, 154.1, { blanket: 1.27 }, 'out').to(154.0, 155.7, { y: 13.0, glow: 0.05, tilt: 0 }, 'io');
  snd(153.5, 'whoosh', { d: 0.8, pitch: 0.9 });
  snd(154.6, 'fwump');
  word(154.6, 'fwump.', { pos: [3.4, 17.4, -37] }, { size: 2.0, color: '#cfd6ff', dur: 1.5 });
  sun.set(156.0, { snore: 1 });
  // oh dear
  cam(156.4, 162.6, C([1.6, 2.9, -5.8], [0, 1.8, -12.2], 32), C([1.3, 2.7, -6.8], [0, 1.75, -12.2], 30));
  A.grumbo.set(156.4, { x: 0, z: -12.2, ry: 0.25, brow: 0.8, smile: -0.5, eyes: 1, mouth: 0, armL: 0, armR: 0, sy: 1, sx: 1, lean: 0 });
  gather(156.4, { momo: [-3.0, -12.9, 0.2], pip: [-2.0, -14.0, 0.15], blue: [2.0, -14.0, -0.15], iris: [3.0, -12.9, -0.2], fig: [-4.3, -11.8, 0.3], rosa: [4.3, -11.8, -0.3] }, { shiver: 0.7, smile: -0.5, brow: 0.7, eyes: 1, lookY: 0.2, mouth: 0, armL: 0, armR: 0, sy: 1, sx: 1, lean: 0 });
  A.grumbo.to(156.8, 157.6, { sy: 0.88, lean: 0.1, lookY: -0.4 });
  say('G5', 157.6);
  A.grumbo.to(159.7, 160.4, { sy: 0.8, sx: 1.1, lean: 0.18, lookY: -0.8 });
  snd(159.9, 'sad', { d: 1.4 });
  snd(160.6, 'wind', { d: 2.6 });
  everyone((a, n, i) => effect('breath', 160.0 + i * 0.3, 2.4, { who: n }));

  // ================================================================ 5. Bibo has an idea
  const tI = 162.6;
  cam(tI, 171.2, C([-1.0, 1.35, -5.4], [-2.1, 0.55, -9.6], 30), C([-1.4, 1.2, -6.1], [-2.15, 0.52, -9.6], 29));
  A.bibo.set(tI, { x: -2.2, z: -9.6, ry: 0.2, shiver: 0.15, brow: 0.2, smile: 0.1, lookX: 0.5, lookY: 0.8 });
  A.bibo.to(163.2, 163.8, { lookX: -0.6, lookY: 0.6 }).to(164.0, 164.3, { lookX: 0, lookY: 0.1, wide: 1.2, smile: 0.8 });
  word(164.0, '!', { who: 'bibo' }, { size: 1.0, color: '#ffe066', dur: 0.9 });
  snd(164.0, 'idea');
  effect('sparkle', 164.0, 1.0, { who: 'bibo' });
  say('B4', 164.95);
  A.bibo.to(164.9, 165.3, { wide: 1, ry: 0.35 }).pulse(165.0, 166.4, { armR: 0.55 }).to(166.3, 166.8, { eyes: 0.35, tilt: 0.14, brow: 0 }).to(167.8, 168.2, { eyes: 1, tilt: 0 });
  say('B5', 168.45);
  A.bibo.to(168.4, 168.9, { fwdL: 0.45, fwdR: 0.45, smile: 1, blush: 0.7 }).to(170.2, 170.6, { fwdL: 0, fwdR: 0 });
  cam(171.2, 177.0, C([0.2, 2.2, -3.4], [-0.9, 1.25, -11], 35), C([-0.2, 2.6, -4.0], [-0.8, 1.7, -11], 35));
  A.grumbo.set(171.2, { x: 0.3, z: -10.6, ry: -0.95, sy: 1, sx: 1, lean: 0, lookX: -0.6, lookY: -0.6, brow: 0.2, smile: 0.2, shiver: 0 });
  A.bibo.set(171.2, { x: -2.2, z: -9.6, ry: 0.85, lookX: 0.6, lookY: 0.7, shiver: 0.15 });
  A.momo.set(171.2, { x: -4.6, z: -12.4 });
  A.grumbo.to(171.3, 171.8, { smile: 1.1, brow: 0, tilt: -0.1 });
  say('G6', 171.75);
  A.grumbo.to(173.4, 174.0, { sy: 0.66, sx: 1.16, tilt: 0, ry: -0.6, lookX: 0, lookY: 0 });
  const headY = (sy) => 1.58 * SIZE.grumbo * sy;   // top of Grumbo's head, roughly
  A.bibo.to(174.3, 174.5, { ry: 1.2, wide: 1 });
  A.bibo.hop(174.55, 0.7, [0.3, headY(0.66), -10.6], 1.0);
  snd(174.55, 'boing', { pitch: 1.1 });
  riding.set(175.25, 1);
  snd(175.25, 'pop');
  A.bibo.set(175.25, { shiver: 0, smile: 1.1, brow: -0.2, fwdR: 0.35 });
  A.grumbo.to(175.5, 176.2, { sy: 1, sx: 1 }, 'back').to(176.0, 176.5, { ry: 2.6, brow: -0.6, smile: 0.8 });

  // ================================================================ 6. Up the mountain
  const tC = 177.0;
  say('N15', 178.0);
  climbU.set(tC, 0.0);
  climbU.to(tC, 186, 0.3, 'lin').to(186, 193.5, 0.52, 'lin').to(193.5, 195.4, 0.585, 'lin').to(195.4, 196.3, 0.525, 'in').to(198.0, 207.5, 0.985, 'io').to(207.5, 208.9, 1.0, 'out');
  A.grumbo.set(tC, { sy: 1, sx: 1, lean: 0.08, tilt: 0, lookX: 0, lookY: 0, shiver: 0, smile: 0.7, brow: -0.5 });
  const onG = (dx, dy, dz) => (t) => { const [x, y, z] = path(climbU.at(t)); return [x + dx, y + dy, z + dz]; };
  cam(tC, 185.4, C(onG(7.5, 6.0, 15.5), onG(-0.5, 2.4, 0), 34), C(onG(4.0, 5.4, 12.0), onG(-0.3, 2.0, 0), 34));
  cam(185.4, 193.4, C(onG(-6.0, 3.4, 8.4), onG(-0.3, 1.5, 0), 32), C(onG(-3.6, 3.0, 8.4), onG(-0.3, 1.5, 0), 32));
  cam(193.4, 199.8, C(onG(-4.2, 3.6, 7.8), onG(0, 1.8, 0), 32), C(onG(-3.0, 3.8, 7.2), onG(0, 1.85, 0), 32));
  cam(199.8, 209.0, C([-19, 14, 3], [0, 9.0, -27], 38), C([-12, 20.5, -6], [0, 13.5, -31], 36));
  for (let t = 177.3; t < 208; t += 0.56) if (t < 195.3 || t > 198) snd(t, 'trudge', { gain: 0.6 });
  snd(179, 'wind', { d: 6 }); snd(190, 'wind', { d: 8 }); snd(201, 'wind', { d: 7 });
  A.grumbo.to(190.5, 191.0, { eyes: 0.5, smile: -0.2 });
  effect('sweat', 188, 6.5, { who: 'grumbo' });
  // a slip
  A.grumbo.set(195.4, { eyes: 1 }).to(195.4, 195.55, { wide: 1.3, pupil: 0.6, mouth: 0.8, lean: -0.35, armL: 0.9, armR: 0.9, smile: -0.4 });
  A.bibo.set(195.45, { wide: 1.3, mouth: 0.6, smile: -0.3, fwdL: 0.7, fwdR: 0.7 });
  snd(195.45, 'slip', { d: 0.9 });
  word(195.55, 'whoa!', { who: 'grumbo' }, { size: 0.9, color: '#fff', dur: 1.2 });
  effect('pebbles', 195.6, 1.8, { at: 0.55 });
  quake(195.5, 196.4, 0.07);
  A.grumbo.to(196.4, 196.8, { lean: 0.22, armL: 0, armR: 0, mouth: 0, wide: 1, pupil: 1, sy: 0.9 }).to(197.6, 198.1, { lean: 0.1, sy: 1, smile: 0.9 });
  A.bibo.to(196.5, 196.9, { mouth: 0, wide: 1, smile: 0.6 });
  A.bibo.pulse(197.0, 198.6, { armL: 0.6, mouth: 0.35, smile: 1.1 });
  snd(197.2, 'squeak', { gain: 0.45, pitch: 0.9 });
  word(197.2, 'you can do it!', { who: 'bibo' }, { size: 0.55, color: '#fff3a8', dur: 1.3 });
  A.bibo.to(199, 199.4, { fwdL: 0, fwdR: 0.35, smile: 1 });

  // ================================================================ 7. Good morning
  const tT = 209.0, summitY = MOUNT.h;
  A.grumbo.set(tT, { x: 0, z: -29.1, ry: -3.72, lean: 0.05 }).walk(tT, 210.6, [1.9, -32.0], 'out');
  A.grumbo.tr.y.set(tT, summitY);
  cam(tT, 213.6, C([-6.2, 17.2, -22.5], [0, 15.2, -36], 38), C([-5.2, 16.6, -24.5], [0.1, 15.0, -37], 36));
  sun.set(tT - 1, { snore: 1 });
  effect('zzz', 209.2, 8.2, { sun: true });
  snd(209.6, 'snore', { d: 2.8 }); snd(213.0, 'snore', { d: 2.8, gain: 0.7 });
  A.grumbo.to(210.7, 211.2, { sy: 0.68, sx: 1.15, ry: -2.2, smile: 0.6, brow: 0.2 });
  riding.set(211.4, 0);
  A.bibo.set(211.4, { x: 1.9, y: summitY + headY(0.68), z: -32.0, ry: -1.8, fwdL: 0, fwdR: 0 }).to(211.45, 212.15, { ry: -2.6 });
  A.bibo.hop(211.45, 0.7, [0.15, summitY, -32.6], 0.5);
  A.grumbo.to(212.4, 213.0, { sy: 1, sx: 1, ry: -2.75 });
  A.bibo.to(212.3, 212.7, { ry: -3.0, lookY: 0.6, wide: 1.15, mouth: 0.3 }).to(213.4, 213.8, { wide: 1, mouth: 0, lookY: 0.3 });
  cam(213.6, 217.2, C([-4.4, 15.7, -29.2], [0.4, 14.85, -34.4], 34), C([-4.2, 15.5, -30.2], [0.3, 14.8, -34.8], 33));
  A.bibo.walk(213.7, 216.8, [0.1, -34.85], 'io');
  for (let t = 213.9, i = 0; t < 216.7; t += 0.45, i++) snd(t, 'tiptoe', { pitch: 1 + (i % 2) * 0.2 });
  A.grumbo.set(213.6, { sx: 1.1, blush: 1, mouth: 0, smile: -0.1, wide: 1.15, fwdR: 0.95 });
  effect('breath', 209.5, 3.5, { who: 'grumbo' });
  cam(217.2, 221.6, C([-4.6, 15.6, -36.9], [0.1, 14.72, -34.8], 30), C([-3.9, 15.45, -36.7], [0.1, 14.7, -34.8], 28));
  A.bibo.to(216.9, 217.4, { ry: -2.35, lookY: 0.5, lookX: 0, smile: 0.9, brow: 0.1, blush: 0.5 });
  say('B6', 217.55);
  A.bibo.to(217.7, 218.2, { fwdR: 0.4, fwdL: 0.2 }).to(220.9, 221.4, { fwdR: 0, fwdL: 0 });
  // the very small roar
  cam(221.6, 225.6, C([-3.3, 15.2, -36.4], [0.1, 14.68, -34.85], 27), C([-2.7, 15.05, -36.3], [0.1, 14.68, -34.85], 25));
  A.bibo.to(221.6, 222.1, { sy: 1.14, sx: 1.05, eyes: 0, arc: 1 });
  A.bibo.set(221.65, { eyes: 0, arc: 1 }).to(222.2, 222.35, { sy: 1, sx: 1 });
  squeak('bibo', 222.3, { color: '#ffe066', size: 0.42, gain: 0.8 });
  effect('sparkle', 222.4, 2.2, { who: 'bibo' });
  effect('float', 222.35, 3.2, { from: [0.1, 14.75, -34.9], to: [0, 15.2, -37.4] });
  snd(222.4, 'chime', { gain: 0.6 });
  A.bibo.set(223.2, { eyes: 1, arc: 1 }).to(223.2, 223.6, { lookY: 0.6, smile: 0.5, brow: 0.3 });
  // one eye, then the other
  sun.to(224.6, 225.0, { tilt: 0.05 }).set(224.6, { snore: 0 });
  snd(224.6, 'rustle', { d: 1.2 });
  cam(225.6, 231.3, C([-2.4, 16.6, -29.0], [0.1, 15.35, -39.5], 33), C([-1.5, 16.2, -30.2], [0, 15.4, -40], 31));
  sun.to(224.8, 226.4, { y: 15.5, blanket: 0.78, glow: 0.28, smile: 0.3 }).to(226.5, 227.0, { blanket: 0.42, tilt: 0 });
  say('N13', 226.0);
  sun.to(227.25, 227.55, { eyeL: 1 }).to(228.45, 228.75, { eyeR: 1 });
  sun.set(227.2, { arc: 1 });
  snd(227.3, 'plink', { pitch: 1.0 }); snd(228.5, 'plink', { pitch: 1.25 });
  sun.to(228.9, 229.4, { smile: 0.9 });
  cam(231.3, 234.0, C([-1.7, 16.2, -29.8], [0, 15.6, -40], 32), C([-2.8, 16.6, -28.2], [0, 15.9, -40], 34));
  sun.set(230.55, { eyeL: 0, eyeR: 0, arc: 1, giggle: 1 }).to(230.55, 230.8, { mouth: 0.75, smile: 1.25 }).to(233.2, 233.6, { mouth: 0, giggle: 0 });
  snd(230.6, 'giggle', { d: 2.6 });
  word(230.7, 'hee hee!', { pos: [3.6, 19.0, -37] }, { size: 2.0, color: '#fff3a8', dur: 2.0 });
  sun.to(231.3, 232.6, { blanket: 0 });
  snd(231.3, 'whoosh', { d: 1.2, pitch: 1.2 });
  sun.set(232.7, { cap: 0 });
  snd(232.7, 'pop');
  effect('cap', 232.7, 2.6, { pos: [0.3, 18.2, -40] });
  sun.set(233.4, { eyeL: 1, eyeR: 1 });
  A.bibo.set(230.9, { eyes: 0, arc: 1, smile: 1.2, lookY: 0 }).to(231.0, 231.4, { bounce: 0.7 }).set(233.8, { eyes: 1 }).to(233.8, 234.2, { bounce: 0 });
  A.grumbo.set(230.9, { sx: 1, blush: 0.3, smile: 1.2, wide: 1.1, fwdR: 0, mouth: 0.5, ry: -2.9 });

  // ================================================================ sunrise
  look(232.6, 236.0, 'dawn');
  look(236.0, 241.5, 'sunrise');
  snd(233.6, 'sunrise', { d: 9 });
  sun.to(233.6, 236.0, { rays: 1.12, glow: 1 });
  cam(234.0, 240.2, C([6.5, 16.8, -23], [0, 16.5, -40], 40), C([13, 16.5, -6], [0, 20, -44], 44));
  sun.to(235.0, 240.0, { y: 25.5, z: -48 });
  effect('confetti', 236, 22, {});
  A.grumbo.walk(234.0, 234.8, [-0.9, -32.4], 'io').to(234.0, 234.6, { ry: -0.1, brow: -0.15, armL: 0.8, armR: 0.8, mouth: 0.6 }).to(239.0, 239.6, { armL: 0, armR: 0, mouth: 0 });
  A.bibo.hop(234.45, 0.7, [1.9, summitY, -31.7], 0.9);
  snd(234.45, 'boing', { pitch: 1.3, gain: 0.7 });
  A.grumbo.set(234.5, { eyes: 0, arc: 1 }).set(239.2, { eyes: 1 });
  A.bibo.to(234.1, 234.6, { ry: 0.3 }).set(234.4, { eyes: 1, smile: 1.2 }).to(234.4, 234.9, { armL: 0.9, armR: 0.9 }).to(238.5, 239.0, { armL: 0, armR: 0 });
  // the valley wakes up
  cam(240.2, 243.2, C([2.9, 1.5, 9.2], [2.0, 0.45, 3.4], 32), C([2.2, 1.15, 7.8], [2.1, 0.45, 3.4], 32));
  bloom.to(240.4, 243.0, 1);
  snd(240.5, 'bloom', { d: 2.4 });
  apples.push({ reset: true, t: 240 });
  butterfly.set(240.2, { vis: 1, x: 0.6, y: 1.2, z: 5 }).to(240.2, 243.2, { x: 3.4, y: 0.7, z: 3.8 });
  gather(240.2, plaza, { shiver: 0, brow: 0, smile: 1.2, lookY: 0.3, eyes: 1, fwdL: 0, fwdR: 0, sy: 1, sx: 1, lean: 0 });
  cam(243.2, 246.4, C([0.6, 3.2, 11.6], [0, 1.4, -2], 38), C([-0.4, 3.0, 10.4], [0, 1.5, -2], 38));
  butterfly.set(243.2, { vis: 0 });
  everyone((a, n, i) => a.set(243.2, { bounce: 1 }));
  snd(243.3, 'cheer', { d: 2.8 });
  cam(246.4, 249.6, C([-30, 15, 34], [0, 9, -24], 42), C([-20, 12, 30], [0, 10, -26], 40));
  effect('birds', 244.5, 8.0, {});
  snd(246.6, 'birds', { d: 3 });
  // on top of the world
  const tW = 249.6;
  A.grumbo.set(tW, { x: 0, y: summitY, z: -31.8, ry: 0.1, sy: 1, sx: 1, smile: 1.2, wide: 1, blush: 0.3, eyes: 1, lookX: 0, lookY: 0, brow: 0 });
  riding.set(tW, 1);
  sun.set(tW, { y: 22.5, z: -47 });
  A.bibo.set(tW, { ry: 0.1, smile: 1.2, eyes: 1, bounce: 0, blush: 0.5, lookY: 0, lookX: 0, brow: 0 });
  cam(tW, 256.6, C([1.9, 16.6, -23.6], [0, 16.6, -36], 36), C([3.4, 17.6, -18.5], [0, 17.6, -38], 40));
  say('N14', 250.1);
  A.bibo.to(250.4, 250.8, { wave: 1 }).to(253.8, 254.2, { wave: 0 });
  sun.set(253.6, { eyeR: 0 }).set(254.3, { eyeR: 1 });
  snd(253.6, 'ting');
  lanterns.forEach((l) => (l.t1 = Math.min(l.t1, 236)));

  // ================================================================ 8. The little roar
  fade.to(255.8, 256.6, 1).to(256.8, 257.8, 0);
  const tE = 256.6;
  look(256.6, 256.6, 'sunrise');
  riding.set(tE, 0);
  sun.set(tE, { x: -5, y: 24, z: -50 });
  gather(tE, { momo: [-3.9, -1.8, 0.5], pip: [-2.4, -3.0, 0.3], blue: [2.6, -3.2, -0.3], iris: [4.1, -1.9, -0.5], fig: [-4.6, 1.0, 0.8], rosa: [5.2, 0.9, -0.8] }, { bounce: 0, smile: 1 });
  A.bibo.set(tE, { x: -0.55, y: 0, z: 1.4, ry: 0.65, lookX: 0, lookY: 0.4, smile: 1, blush: 0.3 });
  A.grumbo.set(tE, { x: 4.6, y: 0, z: 1.1, ry: -1.1, sy: 1, sx: 1, lean: 0, armL: 0, armR: 0, mouth: 0, smile: 0.4, brow: 0.3, blush: 0.6 });
  cam(tE, 264.0, C([0.8, 2.6, 10.6], [0.5, 1.35, 0.6], 34), C([0.5, 2.2, 8.4], [0.5, 1.3, 0.8], 34));
  A.grumbo.walk(257.4, 260.3, [1.7, 1.1], 'out');
  for (let t = 257.6; t < 260; t += 0.6) snd(t, 'stomp', { gain: 0.4 });
  A.grumbo.to(260.3, 260.8, { ry: -0.85, fwdL: 0.6, fwdR: 0.6, lean: 0.08, lookY: -0.5, lookX: -0.3 });
  A.bibo.to(260.4, 260.9, { lookY: 0.7, lookX: 0.4, wide: 1.1 });
  say('G7', 260.9);
  cam(264.0, 267.3, C([0.1, 1.4, 5.6], [-0.5, 0.58, 1.4], 30), C([-0.1, 1.3, 5.0], [-0.5, 0.56, 1.4], 30));
  A.bibo.set(264.0, { wide: 1 }).to(264.0, 264.3, { bounce: 0.6, smile: 1.2, ry: 0.4 }).to(265.0, 265.3, { bounce: 0 });
  say('B7', 264.3);
  A.bibo.to(265.9, 266.6, { sy: 0.7, sx: 1.14, fwdL: 0.5, fwdR: 0.5 });
  cam(267.3, 272.0, C([1.4, 2.2, 8.0], [0.9, 1.25, 1.1], 34), C([1.3, 2.0, 7.2], [0.9, 1.2, 1.1], 34));
  A.grumbo.to(267.3, 268.6, { sy: 0.56, sx: 1.2, fwdL: 0.5, fwdR: 0.5, lean: 0.12, lookY: 0, lookX: 0, brow: -0.7 }).set(268.3, { eyes: 0, arc: 0 });
  A.bibo.to(267.6, 268.2, { sy: 1, sx: 1, fwdL: 0, fwdR: 0, lookY: 0.2 });
  snd(267.5, 'strain', { d: 1.9 });
  // oops
  A.grumbo.to(269.6, 269.75, { sy: 1.12, sx: 1, mouth: 1.2, fwdL: 0, fwdR: 0, lean: 0, armL: 0.6, armR: 0.6 }, 'out');
  snd(269.65, 'roar', { d: 0.95, pitch: 0.75, gain: 1.0 });
  effect('rings', 269.7, 0.8, { who: 'grumbo', color: '#ffe9c4', big: 1.2 });
  quake(269.65, 270.5, 0.13);
  word(269.7, 'ROAR!', { who: 'grumbo' }, { size: 1.4, color: '#ffb347', dur: 1.0 });
  A.bibo.to(269.7, 269.9, { lean: -0.4, tuft: -1.1, wide: 1.2 }, 'out').to(270.6, 271.0, { lean: 0, tuft: 0, wide: 1 });
  A.grumbo.set(270.6, { eyes: 1, arc: 1 }).to(270.6, 270.9, { mouth: 0, armL: 0, armR: 0, sy: 0.94, fwdL: 0.95, fwdR: 0.95, blush: 1, smile: -0.4, brow: 0.7 });
  word(270.95, 'oops.', { who: 'grumbo' }, { size: 0.65, dur: 0.9 });
  cam(272.0, 275.4, C([0.6, 1.9, 6.8], [0.55, 1.1, 1.2], 33), C([0.6, 1.7, 6.0], [0.6, 1.05, 1.2], 33));
  A.bibo.to(272.0, 272.4, { tilt: 0.12, smile: 1 }).to(272.4, 272.7, { tilt: 0, sy: 0.86 }).to(273.1, 273.4, { sy: 1 });
  snd(272.75, 'squeak', { gain: 0.6, pitch: 1.05 });
  word(272.75, 'squeak', { who: 'bibo' }, { size: 0.4, color: '#fff3a8', dur: 0.9 });
  A.bibo.pulse(272.65, 273.1, { mouth: 0.35 }, 0.08, 0.2);
  A.grumbo.to(273.1, 274.6, { sy: 0.52, sx: 1.16, fwdL: 0.3, fwdR: 0.3, smile: 0.2, brow: 0, blush: 0.4, lean: 0.14 }).set(274.3, { eyes: 0, arc: 0 });
  snd(273.3, 'shrink', { d: 1.3 });
  A.grumbo.pulse(275.0, 275.5, { mouth: 0.28 }, 0.08, 0.2);
  snd(275.05, 'squeak', { pitch: 0.8, gain: 1 });
  word(275.05, 'squeak!', { who: 'grumbo' }, { size: 0.65, color: '#ffcf8a', dur: 1.3 });
  cam(275.4, 277.6, C([0.4, 1.9, 6.6], [0.5, 1.1, 1.2], 32));
  A.grumbo.set(275.7, { eyes: 1, arc: 1 }).to(275.7, 276.0, { wide: 1.2, smile: 1, mouth: 0.3, sy: 0.7 });
  say('B8', 275.95);
  A.bibo.set(275.9, { wide: 1.15 }).hop(276.3, 0.5, [-0.55, 0, 1.4], 0.7).hop(276.95, 0.45, [-0.55, 0, 1.4], 0.5);
  A.grumbo.to(277.0, 277.6, { sy: 1, sx: 1, mouth: 0, wide: 1, fwdL: 0, fwdR: 0, lean: 0, smile: 1.2, ry: -0.35 }, 'back');
  // everyone tries it
  cam(277.6, 282.4, C([0.3, 3.0, 11.0], [0.4, 1.15, -0.5], 36), C([0.0, 3.4, 12.4], [0.4, 1.2, -0.8], 36));
  A.bibo.set(277.6, { wide: 1, ry: 0.15, lookX: 0, lookY: 0 });
  [['momo', 277.8, 0.9], ['pip', 278.35, 1.3], ['blue', 278.85, 1.1], ['iris', 279.3, 1.2], ['fig', 279.7, 1.5], ['rosa', 280.05, 1.0]].forEach(([n, t, p]) => squeak(n, t, { pitch: p, size: 0.45, word: 'squeak' }));
  squeak('grumbo', 280.55, { pitch: 0.82, size: 0.5, word: 'squeak', color: '#ffcf8a' });
  squeak('bibo', 280.95, { size: 0.5 });
  everyone((a, n, i) => a.to(281.0 + i * 0.06, 281.3 + i * 0.06, { bounce: 0.8 }));
  A.bibo.to(281.1, 281.4, { bounce: 0.8 }); A.grumbo.to(281.2, 281.5, { bounce: 0.35 });
  sun.set(280.6, { eyeL: 0, eyeR: 0, giggle: 1 }).to(280.6, 280.9, { mouth: 0.6 }).to(282.6, 283.0, { mouth: 0, giggle: 0 }).set(283.0, { eyeL: 1, eyeR: 1 });
  snd(281.2, 'giggle', { d: 1.6, gain: 0.7 });
  // pull away
  cam(282.4, 298, C([0.0, 3.4, 12.4], [0.4, 1.3, -0.8], 36), C([-12, 17, 42], [0, 9.5, -24], 42), 'io');
  say('N16', 282.8);
  everyone((a, n, i) => a.to(284 + i * 0.1, 284.5 + i * 0.1, { wave: 1 }));
  A.bibo.to(284, 284.5, { bounce: 0, wave: 1 }); A.grumbo.to(284, 284.5, { bounce: 0, wave: 1 });
  sun.set(289.2, { eyeR: 0 }).set(290.0, { eyeR: 1 });
  snd(289.2, 'ting');
  title.push({ t0: 289.4, t1: 298, big: 'The End', small: 'roar softly', end: true });
  snd(294.6, 'squeak', { pitch: 1.15, gain: 0.7 });
  word(294.6, 'squeak!', { who: 'bibo' }, { size: 2.6, color: '#fff3a8', dur: 1.6 });
  fade.to(295.4, 298, 1);                                 // to black: the credits follow

  lines.sort((a, b) => a.t - b.t);
  shots.sort((a, b) => a.t0 - b.t0);
  looks.sort((a, b) => a.t0 - b.t0);
  sfx.sort((a, b) => a.t - b.t);
  return { A, sun, squeaks, fade, title, lines, shots, looks, words, fx, sfx, shake, lanterns, bloom, apples, pepper, butterfly, climbU, riding };
}

export function cameraAt(story, t) {
  const S = story.shots;
  let lo = 0, hi = S.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S[m].t0 <= t) lo = m; else hi = m - 1; }
  const s = S[lo], u = EASE[s.ease](clamp((t - s.t0) / (s.t1 - s.t0 || 1)));
  const v = (x) => (typeof x === 'function' ? x(t) : x);
  const p0 = v(s.a.p), p1 = v(s.b.p), l0 = v(s.a.l), l1 = v(s.b.l);
  return { p: p0.map((n, i) => lerp(n, p1[i], u)), l: l0.map((n, i) => lerp(n, l1[i], u)), f: lerp(s.a.f, s.b.f, u), shot: lo };
}

export function lookAt(story, t) {
  const L = story.looks;
  let i = 0;
  while (i + 1 < L.length && L[i + 1].t0 <= t) i++;
  const cur = L[i], prev = L[Math.max(i - 1, 0)];
  const u = cur.t1 > cur.t0 ? clamp((t - cur.t0) / (cur.t1 - cur.t0)) : 1;
  return [prev.name, cur.name, u * u * (3 - 2 * u)];
}
