// Effects. Each one is a pure function of its age, drawn with pooled sprites and meshes.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, window01, hash, rng, EASE } from './lib.js';
import { toon, flat, ink, taperTube } from './chars.js';
import { path } from './world.js';

export const FONT = "'Fredoka One', 'Fredoka', 'Baloo 2', 'Comic Sans MS', sans-serif";

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const wordCache = new Map();
export function wordTexture(text, color) {
  const key = text + color;
  if (!wordCache.has(key)) {
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `120px ${FONT}`;
    const w = Math.ceil(probe.measureText(text).width) + 70, h = 180;
    const tex = canvasTex(w, h, (g) => {
      g.font = `120px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.strokeStyle = '#3b2560';
      g.lineWidth = 26;
      g.strokeText(text, w / 2, h / 2 + 6);
      g.fillStyle = color;
      g.fillText(text, w / 2, h / 2 + 2);
    });
    tex.userData.aspect = w / h;
    wordCache.set(key, tex);
  }
  return wordCache.get(key);
}

export function makeFx(scene, camera, glowTex) {
  const starTex = canvasTex(96, 96, (g) => {
    g.translate(48, 50);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? 18 : 42;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 8;
    g.strokeStyle = '#8a5a12';
    g.stroke();
    g.fillStyle = '#ffe566';
    g.fill();
  });
  const puffTex = canvasTex(96, 96, (g) => {
    const gr = g.createRadialGradient(48, 48, 0, 48, 48, 46);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.65, 'rgba(255,255,255,0.75)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 96, 96);
  });
  const dropTex = canvasTex(64, 64, (g) => {
    g.beginPath();
    g.moveTo(32, 4);
    g.bezierCurveTo(40, 22, 54, 32, 54, 42);
    g.arc(32, 42, 22, 0, Math.PI);
    g.bezierCurveTo(10, 32, 24, 22, 32, 4);
    g.fillStyle = '#bfe8ff';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = '#3d86c6';
    g.stroke();
  });

  // ---- pools
  const pool = (make) => {
    const list = [];
    let n = 0;
    return {
      next() {
        if (n >= list.length) { const o = make(); scene.add(o); list.push(o); }
        const o = list[n++];
        o.visible = true;
        return o;
      },
      reset() { for (let i = 0; i < n; i++) list[i].visible = false; n = 0; },
    };
  };
  const sprites = pool(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    s.renderOrder = 5;
    return s;
  });
  const wordsPool = pool(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
    s.renderOrder = 20;
    return s;
  });
  const sprite = (tex, x, y, z, size, opacity = 1, color = '#ffffff', additive = false, rot = 0) => {
    const s = sprites.next(), m = s.material;
    if (m.map !== tex) { m.map = tex; m.needsUpdate = true; }
    m.color.set(color);
    m.opacity = clamp(opacity);
    m.rotation = rot;
    const blend = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    if (m.blending !== blend) { m.blending = blend; m.needsUpdate = true; }
    s.position.set(x, y, z);
    s.scale.set(size, size, 1);
    return s;
  };
  const torus = new THREE.TorusGeometry(1, 0.055, 8, 48);
  const rings = pool(() => new THREE.Mesh(torus, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })));
  const flatRing = new THREE.RingGeometry(0.9, 1, 48);
  flatRing.rotateX(-Math.PI / 2);
  const ripples = pool(() => new THREE.Mesh(flatRing, new THREE.MeshBasicMaterial({ color: '#eafaff', transparent: true, depthWrite: false, side: THREE.DoubleSide })));
  const leafGeo = new THREE.SphereGeometry(0.11, 8, 6);
  leafGeo.scale(1, 0.18, 0.6);
  const leaves = pool(() => new THREE.Mesh(leafGeo, toon('#7ecb55')));
  const pebbleGeo = new THREE.IcosahedronGeometry(0.16, 0);
  const pebbles = pool(() => new THREE.Mesh(pebbleGeo, toon('#b7b3df')));
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, -0.6, 0.16, -0.1, 0, 0, -0.08], 3));
  const birds = pool(() => {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: '#4a3a6e', side: THREE.DoubleSide });
    for (const s of [1, -1]) { const w = new THREE.Mesh(birdGeo, mat); w.scale.x = s; g.add(w); }
    return g;
  });

  // ---- snow and confetti
  const NS = 1500, snowSeed = rng(5), flakes = Array.from({ length: NS }, () => [snowSeed(), snowSeed(), snowSeed(), snowSeed()]);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: puffTex, size: 0.11, transparent: true, depthWrite: false, color: '#dfe8ff' }));
  snow.frustumCulled = false;
  scene.add(snow);
  const NC = 500, confettiGeo = new THREE.PlaneGeometry(0.14, 0.09);
  const confetti = new THREE.InstancedMesh(confettiGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), NC);
  const cc = ['#ff6f9c', '#ffd23f', '#6fd0ff', '#9be88f', '#c9a6ff', '#ff9a5c'].map((h) => new THREE.Color(h));
  for (let i = 0; i < NC; i++) confetti.setColorAt(i, cc[i % cc.length]);
  confetti.frustumCulled = false;
  scene.add(confetti);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1);

  // ---- butterfly, pepper, flying night cap
  const butterfly = new THREE.Group();
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(0.05, 0.22, 0.26, 0.24, 0.22, 0.07);
  wingShape.bezierCurveTo(0.28, -0.03, 0.18, -0.16, 0, -0.04);
  const wingGeo = new THREE.ShapeGeometry(wingShape);
  wingGeo.rotateX(-Math.PI / 2);
  const wings = [1, -1].map((s) => {
    const w = new THREE.Group(), m = new THREE.Mesh(wingGeo, new THREE.MeshBasicMaterial({ color: '#ffb02e', side: THREE.DoubleSide }));
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12), flat('#ffffff', { side: THREE.DoubleSide }));
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(0.14, 0.004, -0.08);
    w.add(m, dot);
    w.scale.x = s;
    butterfly.add(w);
    return w;
  });
  const bodyB = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.13, 4, 8), flat('#3b2560'));
  bodyB.rotation.x = Math.PI / 2;
  butterfly.add(bodyB);
  butterfly.scale.setScalar(1.15);
  scene.add(butterfly);

  const pepper = new THREE.Group();
  const chili = ink(new THREE.Mesh(taperTube([[-0.3, 0.06, 0], [-0.08, -0.04, 0], [0.14, -0.02, 0], [0.34, 0.14, 0]], 0.03, 0.14, 24, 14), toon('#f0303f')), '#6b1020', 0.016);
  const capEnd = ink(new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), toon('#f0303f')), '#6b1020', 0.016);
  capEnd.position.set(0.34, 0.14, 0);
  const stem = new THREE.Mesh(taperTube([[0.4, 0.22, 0], [0.45, 0.33, 0], [0.55, 0.36, 0]], 0.04, 0.025, 10, 8), toon('#3f9a48'));
  pepper.add(chili, capEnd, stem);
  const plate = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 10), toon('#57b766'));
  plate.scale.set(1, 0.12, 0.7);
  scene.add(pepper, plate);

  const flyCap = new THREE.Group();
  flyCap.add(new THREE.Mesh(taperTube([[0, 0, 0], [0.25, 1.1, 0], [1.1, 1.75, 0.1], [2.25, 1.35, 0.25]], 1.45, 0.12, 30, 20), toon('#5b7be0', { fog: false })));
  const brim = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.26, 10, 32), toon('#f4f0ff', { fog: false }));
  brim.rotation.x = Math.PI / 2;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), toon('#fff6d8', { fog: false }));
  pom.position.set(2.35, 1.3, 0.25);
  flyCap.add(brim, pom);
  scene.add(flyCap);

  function update(t, story, ctx) {
    sprites.reset(); rings.reset(); ripples.reset(); leaves.reset(); pebbles.reset(); birds.reset(); wordsPool.reset();
    snow.visible = false;
    confetti.visible = false;
    flyCap.visible = false;

    // butterfly
    const b = story.butterfly.at(t);
    butterfly.visible = b.vis > 0.5;
    if (butterfly.visible) {
      butterfly.position.set(b.x + Math.sin(t * 5.3) * 0.05, b.y + Math.sin(t * 7.7) * 0.05, b.z);
      butterfly.rotation.set(0.5, Math.sin(t * 1.3) * 0.6, 0);
      wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (0.25 + 0.8 * Math.abs(Math.sin(t * 13)))));
    }
    // pepper
    const p = story.pepper.at(t);
    pepper.visible = p.vis > 0.5;
    plate.visible = t > 76 && t < 85.4;
    plate.position.set(p.x, 0.08, p.z);
    if (pepper.visible) {
      const m = ctx.mouth('bibo'), f = ctx.forward('bibo'), h = p.held;
      pepper.position.set(lerp(p.x, m.x + f.x * 0.14, h), lerp(p.y, m.y - 0.03, h) + Math.sin(Math.PI * h) * 0.25, lerp(p.z, m.z + f.z * 0.14, h));
      pepper.rotation.set(0, lerp(-0.3, ctx.state.bibo.ry + Math.PI * 0.5, h), lerp(0.1, 0, h));
      pepper.scale.setScalar(lerp(1.25, 0.8, h) * (1 - 0.45 * p.bite));
    }

    for (const fx of story.fx) {
      const a = t - fx.t;
      if (a < 0 || a > fx.dur) continue;
      const u = a / fx.dur;
      switch (fx.type) {
        case 'rings': {
          for (let k = 0; k * 0.17 <= a; k++) {
            const age = a - k * 0.17;
            if (age > 0.7) continue;
            const m = ctx.mouth(fx.who, fx.t + k * 0.17), f = ctx.forward(fx.who, fx.t + k * 0.17);
            const r = rings.next(), d = 0.35 + age * 5 * (0.6 + fx.big * 0.4);
            r.position.set(m.x + f.x * d, m.y + d * 0.05, m.z + f.z * d);
            r.lookAt(r.position.x + f.x, r.position.y, r.position.z + f.z);
            r.scale.setScalar((0.22 + age * 2.1) * fx.big);
            r.material.color.set(fx.color);
            r.material.opacity = (1 - age / 0.7) * 0.75;
          }
          break;
        }
        case 'dizzy': {
          const h = ctx.head(fx.who);
          for (let i = 0; i < 4; i++) {
            const ang = t * 4.2 + (i / 4) * TAU, r = 0.42;
            sprite(starTex, h.x + Math.cos(ang) * r, h.y + 0.08 + Math.sin(ang * 2) * 0.05, h.z + Math.sin(ang) * r, 0.2, window01(a, 0, fx.dur, 0.2, 0.4));
          }
          break;
        }
        case 'zzz': {
          const size = fx.size || 1;
          for (let k = 0; k * 0.85 < a; k++) {
            const age = a - k * 0.85;
            if (age > 2.4) continue;
            const base = fx.sun ? ctx.sunPos() : ctx.head(fx.who);
            const s = fx.sun ? 1 : 0.22;
            const x = base.x + (fx.sun ? 2.6 : 0.3) * (1 + age * 0.4) + Math.sin(age * 3) * 0.2 * s, y = base.y + (fx.sun ? 2.6 : 0.05) + age * 1.1 * s, z = base.z + (fx.sun ? 2 : 0.3);
            sprite(wordTexture('z', '#dfe6ff'), x, y, z, (0.5 + age * 0.45) * (fx.sun ? 1.6 : size), window01(age, 0, 2.4, 0.3, 0.8));
          }
          break;
        }
        case 'sparkle': {
          const c = fx.who ? ctx.head(fx.who) : { x: fx.pos[0], y: fx.pos[1], z: fx.pos[2] };
          const big = fx.big || 1;
          for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * TAU + hash(i) * 0.6, d = EASE.out(u) * (0.3 + hash(i + 3) * 0.5) * big;
            sprite(starTex, c.x + Math.cos(ang) * d, c.y - 0.15 + Math.sin(ang) * d, c.z + 0.15, 0.14 * big * (1 - u * 0.6), 1 - u * u);
          }
          break;
        }
        case 'steam': {
          for (let k = 0; k * 0.14 < a; k++) {
            const age = a - k * 0.14;
            if (age > 0.9) continue;
            const h = fx.who ? ctx.head(fx.who) : { x: fx.pos[0], y: fx.pos[1], z: fx.pos[2] };
            const side = k % 2 ? 1 : -1;
            sprite(puffTex, h.x + side * (0.22 + age * 0.35) + (hash(k) - 0.5) * 0.2, h.y - 0.18 + age * 0.8, h.z + (hash(k + 9) - 0.5) * 0.3, 0.16 + age * 0.45, (1 - age / 0.9) * 0.85);
          }
          break;
        }
        case 'breath': {
          for (let k = 0; k * 0.9 < a; k++) {
            const age = a - k * 0.9;
            if (age > 0.8) continue;
            const m = ctx.mouth(fx.who), f = ctx.forward(fx.who);
            sprite(puffTex, m.x + f.x * (0.2 + age * 0.45), m.y + age * 0.12, m.z + f.z * (0.2 + age * 0.45), 0.14 + age * 0.4, (1 - age / 0.8) * 0.5);
          }
          break;
        }
        case 'poof': {
          const s = fx.small ? 0.5 : 1;
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * TAU, d = EASE.out(u) * (0.5 + hash(i) * 0.4) * s;
            sprite(puffTex, fx.pos[0] + Math.cos(ang) * d, fx.pos[1] + hash(i + 1) * 0.3 * u, fx.pos[2] + Math.sin(ang) * d * 0.6, (0.2 + u * 0.35) * s, (1 - u) * 0.8, '#f4ecd8');
          }
          break;
        }
        case 'trail': {
          for (let k = 1; k < 16; k++) {
            const tk = t - k * 0.035;
            if (tk < fx.t) break;
            const q2 = ctx.trackPos(fx.who, tk);
            sprite(puffTex, q2.x, q2.y + 0.45, q2.z - 0.1, 0.34 * (1 - k / 16), 0.55 * (1 - k / 16));
          }
          break;
        }
        case 'splash': {
          for (let i = 0; i < 46; i++) {
            const ang = hash(i) * TAU, sp = 0.6 + hash(i + 7) * 1.9, vy = 2.4 + hash(i + 13) * 3.4;
            const y = fx.pos[1] + vy * a - 5.5 * a * a;
            if (y < 0) continue;
            sprite(dropTex, fx.pos[0] + Math.cos(ang) * sp * a, y, fx.pos[2] + Math.sin(ang) * sp * a, 0.1 + hash(i + 2) * 0.14, 1);
          }
          break;
        }
        case 'ripple': {
          for (let k = 0; k < 3; k++) {
            const age = a - k * 0.3;
            if (age < 0 || age > 1.4) continue;
            const r = ripples.next();
            r.position.set(fx.pos[0], fx.pos[1] + 0.01, fx.pos[2]);
            r.scale.setScalar(0.2 + age * 1.1);
            r.material.opacity = (1 - age / 1.4) * 0.8;
          }
          break;
        }
        case 'leaves': {
          for (let i = 0; i < 26; i++) {
            const age = a - hash(i) * 0.8;
            if (age < 0) continue;
            const l = leaves.next();
            l.position.set(fx.pos[0] + 3 * (hash(i + 1) - 0.3) + fx.wind * age * (0.6 + hash(i + 2)) * 0.6, fx.pos[1] + (hash(i + 3) - 0.5) * 2 - age * age * 0.25 + Math.sin(age * 5 + i) * 0.2, fx.pos[2] + (hash(i + 4) - 0.5) * 3);
            l.rotation.set(age * 6 + i, age * 4, Math.sin(age * 7 + i));
          }
          break;
        }
        case 'leaf': {
          const l = leaves.next();
          l.position.set(fx.pos[0] - a * 0.25 + Math.sin(a * 4) * 0.35, Math.max(0.05, fx.pos[1] - a * 0.85), fx.pos[2]);
          l.rotation.set(0.6, a * 2, Math.sin(a * 4) * 0.9);
          break;
        }
        case 'pebbles': {
          for (let i = 0; i < 9; i++) {
            const age = a - hash(i) * 0.5;
            if (age < 0) continue;
            const [x, y, z] = path(fx.at);
            const s = pebbles.next();
            s.position.set(x - 0.8 + hash(i + 1) * 1.6 + age * (hash(i + 2) - 0.5), y + 0.15 - age * age * 4.5 + age * 0.8, z + 0.9 + age * (0.5 + hash(i + 3)));
            s.rotation.set(age * 7 + i, age * 5, i);
            s.scale.setScalar(0.5 + hash(i + 4) * 0.9);
          }
          break;
        }
        case 'sweat': {
          for (let k = 0; k * 0.7 < a; k++) {
            const age = a - k * 0.7;
            if (age > 0.6) continue;
            const h = ctx.head(fx.who), side = k % 2 ? 1 : -1;
            sprite(dropTex, h.x + side * (0.85 + age * 0.7), h.y - 0.45 + age * 0.7 - age * age * 2.6, h.z + 0.6, 0.26, 1 - age / 0.6, '#ffffff', false, side * -0.6);
          }
          break;
        }
        case 'float': {
          for (let k = 0; k < 14; k++) {
            const uu = clamp((a - k * 0.05) / (fx.dur - 0.9));
            if (uu <= 0 || (k > 0 && uu >= 1)) continue;
            const e = smooth(uu), x = lerp(fx.from[0], fx.to[0], e) + Math.sin(uu * 9) * 0.18 * (1 - uu), y = lerp(fx.from[1], fx.to[1], e) + Math.sin(uu * Math.PI) * 0.6, z = lerp(fx.from[2], fx.to[2], e);
            if (k === 0) {
              sprite(glowTex, x, y, z, 0.85, 1 - smooth((uu - 0.85) / 0.15), '#ffd766', true);
              sprite(starTex, x, y, z, 0.2, 1 - smooth((uu - 0.9) / 0.1), '#ffffff', false, t * 2);
            } else sprite(glowTex, x, y - 0.02, z, 0.3 * (1 - k / 14), 0.8 * (1 - k / 14), '#ffe9a8', true);
          }
          break;
        }
        case 'snow': {
          snow.visible = true;
          snow.material.opacity = window01(a, 0, fx.dur, 3, 3) * 0.9;
          const pos = snowGeo.attributes.position, fc = ctx.focus;
          for (let i = 0; i < NS; i++) {
            const [r1, r2, r3, r4] = flakes[i];
            const wrap = (v, c, w) => c + ((((v - c) % w) + w * 1.5) % w) - w / 2;
            const x = wrap(r1 * 26 + Math.sin(t * (0.4 + r4) + r2 * 9) * 0.5 + t * 0.35, fc[0], 26);
            const y = wrap(r2 * 12 - t * (0.55 + r4 * 0.5), fc[1] + 1.5, 12);
            const z = wrap(r3 * 26 + Math.cos(t * (0.3 + r1) + r4 * 9) * 0.4, fc[2], 26);
            pos.setXYZ(i, x, y, z);
          }
          pos.needsUpdate = true;
          break;
        }
        case 'fireflies': {
          for (let i = 0; i < 36; i++) {
            const x = (hash(i) - 0.5) * 16 + Math.sin(t * 0.6 + i) * 0.6, y = 0.3 + hash(i + 1) * 2.4 + Math.sin(t * 0.9 + i * 2) * 0.3, z = -3 + (hash(i + 2) - 0.5) * 12 + Math.cos(t * 0.5 + i) * 0.6;
            sprite(glowTex, x, y, z, 0.22, window01(a, 0, fx.dur, 2, 2) * (0.45 + 0.55 * Math.sin(t * 2.6 + i * 1.9)), '#e8ff8a', true);
          }
          break;
        }
        case 'confetti': {
          confetti.visible = true;
          const fc = ctx.focus;
          for (let i = 0; i < NC; i++) {
            const delay = hash(i + 0.5) * 3, age = a - delay;
            const span = 11, fall = (Math.max(age, 0) * (0.9 + hash(i + 4) * 0.8)) % span;
            const x = fc[0] + (hash(i) - 0.5) * 20 + Math.sin(age * 2 + i) * 0.35, z = fc[2] + (hash(i + 1) - 0.5) * 16;
            const y = fc[1] + 6.5 - fall;
            const k = age < 0 ? 0 : window01(a, 0, fx.dur, 0.5, 3);
            e3.set(age * 3 + i, age * 2.3 + i * 2, i);
            confetti.setMatrixAt(i, m4.compose(v3.set(x, y, z), q.setFromEuler(e3), s3.setScalar(k)));
          }
          confetti.instanceMatrix.needsUpdate = true;
          break;
        }
        case 'birds': {
          for (let i = 0; i < 9; i++) {
            const bd = birds.next(), row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
            bd.position.set(-32 + a * 6.5 - row * 1.5, 20 + Math.sin(a * 1.7 + i) * 0.3 - row * 0.15, -18 + side * row * 1.3);
            bd.rotation.y = Math.PI / 2;
            bd.scale.setScalar(1.3);
            const flap = Math.sin(t * 9 + i * 0.7) * 0.6;
            bd.children[0].rotation.z = -flap;
            bd.children[1].rotation.z = flap;
          }
          break;
        }
        case 'cap': {
          flyCap.visible = true;
          flyCap.position.set(fx.pos[0] + a * 4.2, fx.pos[1] + a * 6.5 - a * a * 3.6, fx.pos[2] + a * 2.5);
          flyCap.rotation.set(a * 2, a * 3.5, -a * 4);
          flyCap.scale.setScalar(1 - smooth((a - 1.8) / 0.8));
          break;
        }
      }
    }

    // comic sound words: a steady size on screen, and always inside the frame
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    for (const w of story.words) {
      const a = t - w.t;
      if (a < 0 || a > w.dur) continue;
      const tex = wordTexture(w.text, w.color);
      let x, y, z;
      if (w.at.who) { const h = ctx.head(w.at.who, w.t + 0.2); x = h.x; y = h.y; z = h.z; }
      else [x, y, z] = w.at.pos;
      v3.set(x, y, z);
      const dist = camera.position.distanceTo(v3), frac = clamp(0.05 + 0.04 * w.size, 0.062, 0.17);
      const pop = a < 0.25 ? EASE.back(a / 0.25) : 1;
      let h = frac * 2 * dist * tan * pop * 1.15;
      let wide = h * tex.userData.aspect;
      const maxW = 2 * dist * tan * camera.aspect * 0.72;
      if (wide > maxW) { h *= maxW / wide; wide = maxW; }
      y += h * (w.at.who ? 0.52 : 0) + a * h * 0.18;
      v3.set(x, y, z).project(camera);
      if (v3.z > 1) continue;
      const mx = Math.max(0.05, 0.97 - wide / (2 * dist * tan * camera.aspect));
      v3.x = clamp(v3.x, -mx, mx);
      v3.y = clamp(v3.y, -0.52, 0.8);
      v3.unproject(camera);
      const s = wordsPool.next(), m = s.material;
      if (m.map !== tex) { m.map = tex; m.needsUpdate = true; }
      m.opacity = window01(a, 0, w.dur, 0.06, 0.25);
      m.rotation = w.wob ? Math.sin(t * 14) * 0.12 : (hash(w.t) - 0.5) * 0.16;
      s.position.copy(v3);
      s.scale.set(wide, h, 1);
    }
  }
  return { update };
}
