// Bibo's Very Small Roar: renderer, posing, camera and player.
// The player runs one clock over three parts: the TheKings Toons card (IDENT seconds), the story (DUR, with its own clock in story.js), and the credits.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, window01, hash } from './lib.js';
import { makeWorld, path, STEP_OUT } from './world.js';
import { makeMonster, makeSun } from './chars.js';
import { buildStory, cameraAt, lookAt, NAMES, CHAPTERS, DUR } from './story.js';
import { makeFx, FONT } from './fx.js';
import { makeAudio } from './audio.js';
import { makeStudio } from './studio.js';
import { IDENT, CREDITS } from './studio-times.js';
const CARD_WARM = 6.4;       // a moment of the card with everything in it

const LINES = window.VOICES;
const $ = (id) => document.getElementById(id);

const SPECS = {
  bibo: { color: '#c795f5', shade: '#a573de', belly: '#ffeede', horn: '#ffd45c', rx: 0.72, ry: 0.74, rz: 0.66, eyeR: 0.235, eyeX: 0.27, eyeY: 0.2 },
  grumbo: { color: '#ff9d4a', shade: '#e87a35', belly: '#ffeac6', horn: '#fff2d2', dark: '#54210e', rx: 0.86, ry: 0.84, rz: 0.74, eyeR: 0.19, eyeX: 0.25, eyeY: 0.27, mouthY: -0.08, mouthW: 0.27, mouthH: 0.21, horns: 'big', teeth: 2, armRad: 0.14, handRad: 0.18, footR: 0.25 },
  momo: { color: '#6fd8b1', shade: '#47b891', dark: '#14463c', horns: 'one', horn: '#ffe58a', teeth: 2 },
  pip: { color: '#ffd15c', shade: '#eeab33', dark: '#5a3a0a', horns: 'antenna', horn: '#ff7ea8', rx: 0.68, ry: 0.82, teeth: 1 },
  blue: { color: '#6fb8ff', shade: '#4a90e2', dark: '#142e62', horns: 'ears', horn: '#ffc2d9', rx: 0.82, ry: 0.74, teeth: 2 },
  iris: { color: '#ff8fb8', shade: '#e5679a', dark: '#5e1638', cyclops: true, horns: 'one', horn: '#fff0c2', teeth: 0 },
  fig: { color: '#a9d84f', shade: '#85b833', dark: '#2c440c', horns: 'tiny', horn: '#b36bff', rx: 0.8, ry: 0.7, teeth: 1 },
  rosa: { color: '#ff7468', shade: '#e0514d', dark: '#551413', horns: 'big', horn: '#fff0d6', teeth: 2 },
};

// ------------------------------------------------------------------ scene
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 900);
const world = makeWorld(scene, renderer);
const monsters = {}, tints = {};
for (const n of NAMES) {
  const m = (monsters[n] = makeMonster(SPECS[n]));
  scene.add(m.root);
}
monsters.bibo.root.traverse((o) => {                 // Bibo can turn red on her own
  if (o.isMesh && o.material.isMeshToonMaterial) {
    o.material = o.material.clone();
    (tints.bibo || (tints.bibo = [])).push([o.material, o.material.color.clone()]);
  }
});
const theSun = makeSun(world.glowTex);
scene.add(theSun.root);
const fx = makeFx(scene, camera, world.glowTex);
const story = buildStory(LINES);
const OUTRO = IDENT + DUR, TOTAL = OUTRO + CREDITS;
const PARTS = [[0, 'TheKings Toons'], ...CHAPTERS.map(([t, name]) => [t + IDENT, name]), [OUTRO, 'Credits']];
const studio = makeStudio(renderer);
const audio = makeAudio(story, LINES, IDENT, OUTRO);
const RED = new THREE.Color('#ff4a3d'), tmp = new THREE.Color();

// ------------------------------------------------------------------ posing
const state = {};
const climbing = (t) => t >= 177 && t < 209;
function placeAt(name, t) {
  if (name === 'grumbo' && climbing(t)) { const [x, y, z] = path(story.climbU.at(t)); return [x, y, z + STEP_OUT]; }
  const tr = story.A[name].tr;
  return [tr.x.at(t), tr.y.at(t), tr.z.at(t)];
}
const envAt = (id, a) => (+LINES[id].e[Math.floor(a * 30)] || 0) / 9;

function pose(name, i, t, talking) {
  const s = story.A[name].at(t);
  if (name === 'grumbo' && climbing(t)) {
    const u = story.climbU.at(t);
    [s.x, s.y, s.z] = placeAt(name, t);
    s.ry = 1.15 * Math.tanh((path(u + 0.006)[0] - path(u - 0.006)[0]) / 0.012 / 3);
  }
  // walking shows in the feet
  const a = placeAt(name, t - 0.06), b = placeAt(name, t + 0.06), speed = Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.12;
  if (speed > 0.15 && speed < 9) {
    s.walk = clamp(speed / 1.1);
    s.step = t * 11 + i;
    s.sy *= 1 + Math.abs(Math.sin(t * 11 + i)) * 0.035 * s.walk;
    s.tilt += Math.sin(t * 11 + i) * 0.05 * s.walk;
  }
  // alive even when doing nothing
  s.sy *= 1 + 0.016 * Math.sin(t * 2.5 + i * 1.7);
  s.sx *= 1 - 0.009 * Math.sin(t * 2.5 + i * 1.7);
  s.tilt += 0.018 * Math.sin(t * 1.3 + i * 2.1);
  s.wag += 0.24 * Math.sin(t * 3.1 + i);
  s.tuft += 0.06 * Math.sin(t * 2.2 + i);
  const period = 3.2 + hash(i * 5.3) * 2.2, ph = (t + hash(i * 9.1) * period) % period;
  if (ph < 0.14 && s.eyes > 0.25) s.eyes *= 1 - Math.sin((ph / 0.14) * Math.PI);
  if (s.bounce > 0.01) {
    const c = Math.abs(Math.sin(t * 8.2 + i * 1.3));
    s.y += s.bounce * c * 0.36;
    s.sy *= 1 + s.bounce * (c - 0.5) * 0.14;
    s.armL += s.bounce * (0.65 + 0.2 * Math.sin(t * 9 + i));
    s.armR += s.bounce * (0.65 + 0.2 * Math.cos(t * 9 + i));
  }
  if (s.wave > 0.01) s.armR += s.wave * (0.78 + 0.22 * Math.sin(t * 11 + i));
  if (s.shiver > 0.01) {
    s.x += s.shiver * 0.02 * Math.sin(t * 61 + i * 7);
    s.tilt += s.shiver * 0.022 * Math.sin(t * 47 + i);
  }
  if (s.dizzy > 0.01) {
    s.tilt += s.dizzy * 0.17 * Math.sin(t * 5.4);
    s.lean += s.dizzy * 0.11 * Math.cos(t * 5.4);
    s.lookX += s.dizzy * 0.8 * Math.cos(t * 8);
    s.lookY += s.dizzy * 0.8 * Math.sin(t * 8);
  }
  for (const q of story.squeaks) {
    const d = t - q.t;
    if (q.who !== name || d < -0.03 || d > 0.42) continue;
    const p = window01(d, -0.03, 0.42, 0.07, 0.2);
    s.mouth = Math.max(s.mouth, 0.46 * p);
    s.sy *= 1 + 0.1 * p;
  }
  if (talking !== undefined) {
    s.mouth = Math.max(s.mouth, talking * 0.82);
    s.sy *= 1 + talking * 0.034;
    s.armL += talking * 0.07;
    s.armR += talking * 0.13;
    s.tuft += talking * 0.16;
  }
  return s;
}

// a point on a monster in world space: 'head' is just above it, 'mouth' is in front of its face
function anchor(name, kind) {
  const m = monsters[name], o = m.spec, s = state[name];
  if (!m.root.visible) return new THREE.Vector3(s.x, s.y + m.height * s.s, s.z);
  const p = kind === 'head' ? new THREE.Vector3(0, m.height + 0.08, 0) : new THREE.Vector3(0, o.footR * 0.5 + o.ry * 0.84 + o.mouthY, o.rz * 1.02);
  return m.core.parent.localToWorld(p);
}

function poseSun(t) {
  const s = story.sun.at(t);
  if (s.snore > 0.5) {
    const br = Math.sin(t * 2.1);
    s.mouth = Math.max(s.mouth, 0.22 + 0.15 * br);
    s.squash += 0.022 * br;
  } else if (s.blanket < 0.3) {
    s.y += Math.sin(t * 0.9) * 0.22;
    s.tilt += Math.sin(t * 0.55) * 0.04;
    const ph = (t + 1.7) % 4.3;
    if (ph < 0.15) { s.eyeL *= 1 - Math.sin((ph / 0.15) * Math.PI); s.eyeR *= 1 - Math.sin((ph / 0.15) * Math.PI); }
  }
  if (s.giggle > 0.5) {
    s.squash += 0.055 * Math.sin(t * 17);
    s.y += 0.3 * Math.abs(Math.sin(t * 8.5));
    s.tilt += 0.07 * Math.sin(t * 8.5);
    s.mouth = Math.max(s.mouth * (0.6 + 0.4 * Math.abs(Math.sin(t * 11))), 0);
  }
  s.spin = t * 0.13;
  return s;
}

// ------------------------------------------------------------------ props
const lerp3 = (v, a, b, u) => v.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u));
function poseApples(t) {
  for (const a of world.apples) {
    let ev = null, next = null;
    for (const e of story.apples) {
      if (!e.reset && e.i !== a.i) continue;
      if (e.t <= t) { if (!ev || e.t >= ev.t) ev = e; }
      else if (!e.reset && (!next || e.t < next.t)) next = e;
    }
    const h = a.home, m = a.m;
    m.position.copy(h);
    m.rotation.set(0, 0, 0);
    if (next && next.t - t < 0.6) m.position.x += Math.sin(t * 48 + a.i) * 0.035;
    if (!ev || ev.reset) continue;
    const age = t - ev.t, floor = ev.floor ?? 0.2, hit = Math.sqrt((2 * (h.y - floor)) / 9);
    if (age < hit) m.position.y = h.y - 4.5 * age * age;
    else if (ev.bonk) {
      const u = clamp((age - hit) / 0.75);
      m.position.set(h.x + u * 1.0, lerp(floor, 0.2, u * u) + Math.sin(u * Math.PI) * 0.55, h.z + u * 0.6);
      m.rotation.z = -u * 5;
    } else {
      const b = age - hit, side = (a.i % 3) - 1;
      m.position.set(h.x + side * 0.22 * (1 - Math.exp(-b * 2)), floor + Math.abs(Math.sin(b * 8)) * 0.3 * Math.exp(-b * 3.2), h.z + 0.18 * (1 - Math.exp(-b * 2)));
      m.rotation.z = -side * (1 - Math.exp(-b * 2)) * 2;
    }
  }
}
function poseLanterns(t, lamp) {
  let n = 0, key = null;
  for (const l of story.lanterns) {
    if (t < l.t0 || t > l.t1 || n >= world.lanterns.length) continue;
    const m = monsters[l.who];
    if (!m.root.visible) continue;
    const g = world.lanterns[n++], o = m.spec;
    const p = m.core.parent.localToWorld(new THREE.Vector3(o.rx * 1.06, o.footR * 0.5 + o.ry * 0.62, o.rz * 0.58));
    g.visible = true;
    g.position.copy(p);
    g.rotation.z = Math.sin(t * 3.1 + n) * 0.12;
    g.scale.setScalar(Math.max(0.72, state[l.who].s * 0.9));
    g.children[2].material.opacity = 0.2 + 0.5 * lamp;
    if (l.who === 'bibo' || !key) key = p;
  }
  while (n < world.lanterns.length) world.lanterns[n++].visible = false;
  world.lampLight.intensity = key ? lamp * 2.6 : 0;
  if (key) world.lampLight.position.set(key.x + 0.3, key.y + 0.6, key.z + 1.1);
}

// ------------------------------------------------------------------ camera
const orbit = { az: 0, el: 0, zoom: 1, idle: 0 };
const turned = () => Math.abs(orbit.az) > 0.01 || Math.abs(orbit.el) > 0.01 || Math.abs(orbit.zoom - 1) > 0.01;
let size = { w: 16, h: 9 };
function placeCamera(t) {
  const c = cameraAt(story, t);
  const L = new THREE.Vector3(...c.l), v = new THREE.Vector3(...c.p).sub(L);
  const sph = new THREE.Spherical().setFromVector3(v);
  sph.theta += orbit.az;
  sph.phi = clamp(sph.phi + orbit.el, 0.22, Math.max(sph.phi, 1.66));
  sph.radius *= orbit.zoom;
  camera.position.setFromSpherical(sph).add(L);
  camera.position.y = Math.max(camera.position.y, 0.35);
  // a breath of handheld, and shakes for roars
  const d = v.length();
  camera.position.x += Math.sin(t * 0.47) * 0.004 * d;
  camera.position.y += Math.sin(t * 0.61 + 2) * 0.0028 * d;
  let amp = 0;
  for (const q of story.shake) if (t >= q.t0 && t <= q.t1) amp += q.amp * window01(t, q.t0, q.t1, 0.04, Math.min(0.3, (q.t1 - q.t0) / 2));
  const k = amp * Math.min(1.6, d / 8);
  camera.position.x += (Math.sin(t * 71) + Math.sin(t * 43)) * 0.5 * k;
  camera.position.y += (Math.sin(t * 59 + 1) + Math.sin(t * 37)) * 0.5 * k;
  camera.up.set(0, 1, 0);
  camera.lookAt(L);
  const aspect = size.w / size.h, widen = clamp(16 / 9 / aspect, 1, 1.85);
  camera.fov = (2 * Math.atan(Math.tan((c.f * Math.PI) / 360) * widen) * 180) / Math.PI;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return c.l;
}

// ------------------------------------------------------------------ one frame
const ctx = {
  state, focus: [0, 1, 0],
  head: (n) => anchor(n, 'head'),
  mouth: (n) => anchor(n, 'mouth'),
  forward: (n) => new THREE.Vector3(Math.sin(state[n].ry), 0, Math.cos(state[n].ry)),
  trackPos: (n, t) => { const [x, y, z] = placeAt(n, t); return { x, y, z }; },
  sunPos: () => theSun.root.position,
};
const fadeEl = $('fade'), titleEl = $('title'), subsEl = $('subs');
let lastSub = null, lastTitle = null;

function drawStory(t) {
  const [a, b, u] = lookAt(story, t);
  const { lamp, sd } = world.setLook(a, b, u);

  const talking = {};
  for (const l of story.lines) if (t >= l.t && t < l.t + l.d) talking[l.who] = envAt(l.id, t - l.t);
  NAMES.forEach((n, i) => (state[n] = pose(n, i, t, talking[n])));
  monsters.grumbo.apply(state.grumbo);
  if (story.riding.at(t) > 0.5) {                                     // Bibo sits on her cousin's head
    const g = monsters.grumbo, gs = state.grumbo, s = state.bibo;
    g.root.updateMatrixWorld(true);
    const p = g.core.parent.localToWorld(new THREE.Vector3(0, 1.57, 0.02));
    Object.assign(s, { vis: 1, x: p.x, y: p.y + (gs.walk ? Math.abs(Math.sin(gs.step)) * 0.08 : 0), z: p.z, ry: gs.ry * 0.82 + s.tilt * 0.3, walk: 0 });
    s.lean += gs.lean * 0.5;
  }
  for (const n of NAMES) if (n !== 'grumbo') monsters[n].apply(state[n]);
  const red = state.bibo.red;
  for (const [mat, base] of tints.bibo) mat.color.copy(base).lerp(tmp.copy(RED), clamp(red) * 0.72);
  for (const n of NAMES) if (monsters[n].root.visible) monsters[n].root.updateMatrixWorld(true);
  theSun.apply(poseSun(t));

  poseApples(t);
  world.bloom(story.bloom.at(t));
  const focus = placeCamera(t);
  poseLanterns(t, Math.max(lamp, 0));
  ctx.focus = focus;
  world.update(t, focus, sd);
  world.sky.position.copy(camera.position);
  world.stars.position.copy(camera.position);
  fx.update(t, story, ctx);
  renderer.render(scene, camera);

  // words on top
  fadeEl.style.opacity = story.fade.at(t);
  const T = story.title.find((q) => t >= q.t0 && t <= q.t1);
  if (T !== lastTitle) {
    lastTitle = T;
    titleEl.className = T ? (T.end ? 'show end' : 'show') : '';
    if (T) { titleEl.firstElementChild.textContent = T.big; titleEl.lastElementChild.textContent = T.small; }
  }
  if (T) titleEl.style.opacity = window01(t, T.t0, T.t1, 0.7, 0.8);
  const L = [...story.lines].reverse().find((l) => t >= l.t && t < l.t + l.d + 0.3);
  if (L !== lastSub) {
    lastSub = L;
    subsEl.className = L ? L.who : '';
    subsEl.textContent = L ? L.text : '';
  }
}

// one frame of the whole show: the card, the story, or the credits
function draw(t) {
  if (t >= IDENT && t < OUTRO) return drawStory(t - IDENT);
  fadeEl.style.opacity = 0;
  if (lastTitle) { lastTitle = null; titleEl.className = ''; }
  if (lastSub) { lastSub = null; subsEl.className = ''; subsEl.textContent = ''; }
  if (t < IDENT) studio.ident(t, orbit);
  else studio.credits(t - OUTRO, orbit);
}

// ------------------------------------------------------------------ player
let T = 0, playing = false, last = performance.now(), dirty = true, started = false, scrubbing = false, quality = 1, slow = 0, uiT = 0;
const ui = { bar: $('bar'), play: $('play'), time: $('time'), line: $('line'), fill: $('fill'), knob: $('knob'), tip: $('tip'), cc: $('cc'), mute: $('mute'), full: $('full'), reset: $('reset'), poster: $('poster'), big: $('big'), again: $('again'), chapters: $('chapters'), menu: $('menu') };
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const chapterAt = (t) => [...PARTS].reverse().find((c) => t >= c[0])[1];

function resize() {
  const w = window.innerWidth || 960, h = window.innerHeight || 540;
  size = { w, h };
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cap = Math.sqrt(2400000 / (w * h * dpr * dpr));               // never draw more than about 2.4 MP
  renderer.setPixelRatio(dpr * Math.min(1, cap) * quality);
  renderer.setSize(w, h, false);
  dirty = true;
}
function refreshUI() {
  const p = T / TOTAL;
  ui.fill.style.width = ui.knob.style.left = `${p * 100}%`;
  ui.time.textContent = `${fmt(T)} / ${fmt(TOTAL)}`;
  ui.line.setAttribute('aria-valuenow', Math.round(T));
  ui.line.setAttribute('aria-valuetext', `${fmt(T)}, ${chapterAt(T)}`);
  ui.reset.hidden = !turned() || !started;
  document.body.classList.toggle('playing', playing);
}
async function play() {
  if (T >= TOTAL - 0.05) T = 0;
  started = true;
  ui.poster.hidden = true;
  ui.again.hidden = true;
  playing = true;
  refreshUI();
  poke();
  try { await audio.unlock(); } catch (e) { console.warn('no audio', e); }
  if (playing) audio.start(T);
  last = performance.now();
}
function pause() {
  playing = false;
  audio.stop();
  dirty = true;
  refreshUI();
  poke();
}
const toggle = () => (playing ? pause() : play());
function seek(t, resume = playing) {
  T = clamp(t, 0, TOTAL - 0.001);
  ui.again.hidden = true;
  if (!started) { started = true; ui.poster.hidden = true; }
  if (resume && !scrubbing) audio.start(T);
  else audio.stop();
  dirty = true;
  refreshUI();
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (playing && !scrubbing) {
    T = audio.live ? audio.time() : T + dt;
    if (T >= TOTAL) { T = TOTAL - 0.001; pause(); ui.again.hidden = false; }
    // drift back to the director's view a few seconds after the last drag
    if (turned() && now - orbit.idle > 5000) {
      const k = Math.exp(-dt * 2);
      orbit.az *= k; orbit.el *= k; orbit.zoom = 1 + (orbit.zoom - 1) * k;
    }
    // lighten the picture on slow devices
    slow = dt > 0.045 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 40 && quality > 0.55) { quality -= 0.15; slow = 0; resize(); }
    dirty = true;
  }
  if (dirty) {
    draw(T);
    if (now - uiT > 90 || !playing) { refreshUI(); uiT = now; }
    dirty = false;
  }
}

// controls fade away while watching
let hideTimer = 0;
function poke() {
  document.body.classList.remove('idle');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { if (playing && ui.menu.hidden) document.body.classList.add('idle'); }, 2600);
}

// drag to turn, pinch or scroll to zoom, tap to pause
const fingers = new Map();
let moved = 0, pinch = 0;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 1) moved = 0;
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; }
});
canvas.addEventListener('pointermove', (e) => {
  poke();
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f[0], dy = e.clientY - f[1];
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch > 0 && d > 0) orbit.zoom = clamp(orbit.zoom * (pinch / d), 0.5, 2);
    pinch = d;
  } else {
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved < 7) return;
    orbit.az = clamp(orbit.az - dx * 0.006, -2.6, 2.6);
    orbit.el = clamp(orbit.el - dy * 0.004, -0.75, 0.55);
  }
  orbit.idle = performance.now();
  dirty = true;
});
const lift = (e) => {
  if (fingers.has(e.pointerId) && fingers.size === 1 && moved < 7 && e.type === 'pointerup' && started) {
    // on a touch screen the first tap only brings the hidden controls back
    if (e.pointerType === 'touch' && document.body.classList.contains('idle')) poke();
    else toggle();
  }
  fingers.delete(e.pointerId);
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  orbit.zoom = clamp(orbit.zoom * Math.exp(e.deltaY * 0.001), 0.5, 2);
  orbit.idle = performance.now();
  dirty = true;
}, { passive: false });

// timeline
const at = (e) => clamp((e.clientX - ui.line.getBoundingClientRect().left) / ui.line.getBoundingClientRect().width) * TOTAL;
function tip(e) {
  const t = at(e);
  ui.tip.textContent = `${chapterAt(t)} · ${fmt(t)}`;
  ui.tip.style.left = `${clamp(t / TOTAL, 0.08, 0.92) * 100}%`;
}
ui.line.addEventListener('pointerdown', (e) => {
  ui.line.setPointerCapture(e.pointerId);
  scrubbing = true;
  ui.line.classList.add('drag');
  tip(e);
  seek(at(e));
  poke();
});
ui.line.addEventListener('pointermove', (e) => { tip(e); if (scrubbing) { seek(at(e)); poke(); } });
const release = () => { if (!scrubbing) return; scrubbing = false; ui.line.classList.remove('drag'); if (playing) audio.start(T); };
ui.line.addEventListener('pointerup', release);
ui.line.addEventListener('pointercancel', release);
for (const [t, name] of PARTS) {
  if (t > 0) { const m = document.createElement('i'); m.style.left = `${(t / TOTAL) * 100}%`; ui.line.appendChild(m); }
  const b = document.createElement('button');
  b.innerHTML = `<span>${fmt(t)}</span>${name}`;
  b.onclick = () => { ui.menu.hidden = true; seek(t + 0.01, true); if (!playing) play(); };
  ui.menu.appendChild(b);
}
ui.line.setAttribute('aria-valuemax', TOTAL);

const setCC = (on) => { document.body.classList.toggle('nocc', !on); ui.cc.setAttribute('aria-pressed', on); };
let muted = false;
const setMute = (m) => { muted = m; audio.setMuted(m); document.body.classList.toggle('muted', m); ui.mute.setAttribute('aria-pressed', m); };
const resetView = () => { orbit.az = orbit.el = 0; orbit.zoom = 1; dirty = true; };
const fullscreen = () => {
  const d = document, el = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch?.(() => {});
};
if (!document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen) ui.full.hidden = true;
ui.play.onclick = toggle;
ui.big.onclick = play;
ui.again.onclick = () => { T = 0; resetView(); play(); };
ui.cc.onclick = () => setCC(document.body.classList.contains('nocc'));
ui.mute.onclick = () => setMute(!muted);
ui.full.onclick = fullscreen;
ui.reset.onclick = () => { resetView(); refreshUI(); };
ui.chapters.onclick = () => { ui.menu.hidden = !ui.menu.hidden; poke(); };
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), onButton = e.target.tagName === 'BUTTON';
  if ((k === ' ' && !onButton) || k === 'k') toggle();
  else if (k === 'arrowleft') seek(T - 5);
  else if (k === 'arrowright') seek(T + 5);
  else if (k === 'c') setCC(document.body.classList.contains('nocc'));
  else if (k === 'm') setMute(!muted);
  else if (k === 'f') fullscreen();
  else if (k === 'r') resetView();
  else if (k === 'escape') ui.menu.hidden = true;
  else return;
  e.preventDefault();
  poke();
});
document.addEventListener('pointerdown', (e) => { if (!ui.menu.hidden && !ui.menu.contains(e.target) && !ui.chapters.contains(e.target)) ui.menu.hidden = true; });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
window.addEventListener('resize', resize);

async function boot() {
  try { await document.fonts.load(`80px ${FONT}`); } catch (e) { /* fall back to a system face */ }
  resize();
  const q = parseFloat(new URLSearchParams(location.search).get('t'));
  T = Number.isFinite(q) ? clamp(q, 0, TOTAL - 1) : 0;
  studio.ident(CARD_WARM, orbit);                      // draw the card and the credits once now, so neither stalls when its turn comes
  studio.credits(1, orbit);
  draw(Number.isFinite(q) ? T : IDENT + 28.2);         // poster frame
  dirty = false;
  subsEl.textContent = ''; lastSub = null;
  document.body.classList.add('ready');
  ui.big.disabled = false;
  refreshUI();
  requestAnimationFrame(loop);
}
window.__film = {
  DUR: TOTAL, lead: IDENT, storyDur: DUR, parts: PARTS, story, camera, orbit, audio,
  draw: (t) => { T = t; started = true; ui.poster.hidden = true; draw(t); refreshUI(); },
  play, pause, seek,
  get t() { return T; }, get playing() { return playing; },
  info: () => ({ ...renderer.info.render, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
};
boot().catch((e) => { document.body.classList.add('broken'); $('err').textContent = `This film needs WebGL, which did not start here. (${e.message})`; console.error(e); });
