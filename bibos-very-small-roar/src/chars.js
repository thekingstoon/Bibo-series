// Monsters and the Sun, built from code.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, clamp, lerp, smooth } from './lib.js';

const ramp = new THREE.DataTexture(new Uint8Array([140, 140, 140, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

const cache = new Map();
export function toon(color, extra) {
  const key = color + JSON.stringify(extra || {});
  if (!cache.has(key)) cache.set(key, new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra }));
  return cache.get(key);
}
export function flat(color, extra) {
  const key = 'f' + color + JSON.stringify(extra || {});
  if (!cache.has(key)) cache.set(key, new THREE.MeshBasicMaterial({ color, ...extra }));
  return cache.get(key);
}

// inked edge: the back faces pushed out along their normals
const inkCache = new Map();
function inkMat(color, width) {
  const key = color + width;
  if (!inkCache.has(key)) {
    inkCache.set(key, new THREE.ShaderMaterial({
      side: THREE.BackSide, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { w: { value: width }, c: { value: new THREE.Color(color) } }]),
      vertexShader: `uniform float w;
        #include <fog_pars_vertex>
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          mvPosition.xyz += normalize(normalMatrix * normal) * w;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform vec3 c;
        #include <fog_pars_fragment>
        void main() {
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    }));
  }
  return inkCache.get(key);
}
export function ink(mesh, color = '#2a1c3f', width = 0.022) {
  const o = new THREE.Mesh(mesh.geometry, inkMat(color, width));
  o.userData.ink = true;
  mesh.add(o);
  return mesh;
}
function part(geo, mat, parent, inkColor, inkW, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  if (inkColor) ink(m, inkColor, inkW);
  if (parent) parent.add(m);
  return m;
}

export function taperTube(points, r0, r1, seg = 24, radial = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const c = curve.getPointAt(i / seg), r = lerp(r0, r1, i / seg);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function smoothBlob(rx, ry, rz, shape, colorAt, seg = 56) {
  let geo = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo = mergeVertices(geo);
  const p = geo.attributes.position, colors = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const v = shape(p.getX(i), p.getY(i), p.getZ(i));
    p.setXYZ(i, v[0] * rx, v[1] * ry, v[2] * rz);
    if (colorAt) { colorAt(c, v[0] * rx, v[1] * ry, v[2] * rz); c.toArray(colors, i * 3); }
  }
  if (colorAt) geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeEye(er, dark) {
  const g = new THREE.Group(), ball = new THREE.Group(), pupil = new THREE.Group();
  g.add(ball);
  const white = part(new THREE.SphereGeometry(er, 32, 24), toon('#ffffff', { emissive: '#3a3a40' }), ball, dark, 0.018, false);
  white.scale.z = 0.66;
  ball.add(pupil);
  const iris = part(new THREE.SphereGeometry(er * 0.64, 24, 18), flat('#241440'), pupil, null, 0, false);
  iris.scale.z = 0.4;
  part(new THREE.SphereGeometry(er * 0.21, 12, 10), flat('#ffffff'), pupil, null, 0, false).position.set(er * 0.22, er * 0.24, er * 0.24);
  part(new THREE.SphereGeometry(er * 0.09, 8, 6), flat('#ffffff'), pupil, null, 0, false).position.set(-er * 0.22, -er * 0.22, er * 0.26);
  pupil.position.z = er * 0.6;
  const arc = new THREE.TorusGeometry(er * 0.78, er * 0.13, 8, 24, Math.PI);
  const happy = part(arc, flat(dark), g, null, 0, false), sleepy = part(arc, flat(dark), g, null, 0, false);
  happy.position.set(0, -er * 0.2, er * 0.55);
  sleepy.rotation.z = Math.PI;
  sleepy.position.set(0, er * 0.25, er * 0.55);
  return { g, ball, pupil, happy, sleepy, er };
}

export function makeMonster(spec) {
  const o = Object.assign({
    color: '#b891ea', belly: '#fff0da', shade: '#9b73d4', dark: '#3b2560', horn: '#ffd66b',
    rx: 0.74, ry: 0.78, rz: 0.68, eyeR: 0.22, eyeX: 0.27, eyeY: 0.2, mouthY: -0.14, mouthW: 0.19, mouthH: 0.15,
    horns: 'tiny', armLen: 0.3, armRad: 0.11, handRad: 0.14, footR: 0.21, teeth: 1, tail: true, cyclops: false, blushColor: '#ff6f9c',
  }, spec);
  const root = new THREE.Group(), body = new THREE.Group(), core = new THREE.Group();
  root.add(body);
  body.add(core);
  const footH = o.footR * 0.5;
  core.position.y = footH + o.ry * 0.84;

  const main = new THREE.Color(o.color), belly = new THREE.Color(o.belly), low = new THREE.Color(o.shade);
  const geo = smoothBlob(o.rx, o.ry, o.rz, (x, y, z) => {
    const k = 1 - 0.11 * y;
    let yy = y;
    if (yy < -0.7) yy = -0.7 + (yy + 0.7) * 0.55;
    return [x * k, yy, z * k];
  }, (c, x, y, z) => {
    c.copy(main).lerp(low, smooth((-y / o.ry - 0.2) / 0.8) * 0.75);
    const d = Math.hypot(x / (o.rx * 0.66), (y + o.ry * 0.43) / (o.ry * 0.49));
    if (z > o.rz * 0.3) c.lerp(belly, 1 - smooth((d - 0.93) / 0.14));
  });
  const skin = toon('#ffffff', { vertexColors: true });
  part(geo, skin, core, o.dark, 0.028);

  const surf = (x, y) => {
    const yy = y / o.ry, k = 1 - 0.11 * yy;
    return Math.sqrt(Math.max(1 - (x / (o.rx * k)) ** 2 - yy * yy, 0.02)) * o.rz * k;
  };
  const facing = (obj, x, y, lift) => {
    const e = 0.01, n = new THREE.Vector3(-(surf(x + e, y) - surf(x - e, y)) / (2 * e), -(surf(x, y + e) - surf(x, y - e)) / (2 * e), 1).normalize();
    obj.position.set(x, y, surf(x, y)).addScaledVector(n, lift);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    return obj;
  };

  // eyes and brows
  const eyes = [], brows = [];
  const xs = o.cyclops ? [0] : [-o.eyeX, o.eyeX];
  for (const x of xs) {
    const eye = makeEye(o.cyclops ? o.eyeR * 1.45 : o.eyeR, o.dark), holder = new THREE.Group();
    facing(holder, x, o.eyeY, eye.er * 0.08);
    holder.quaternion.slerp(new THREE.Quaternion(), 0.45);
    holder.add(eye.g);
    core.add(holder);
    eyes.push(eye);
    const brow = new THREE.Group(), bar = part(new THREE.CapsuleGeometry(eye.er * 0.13, eye.er * 0.95, 4, 8), flat(o.dark), brow, null, 0, false);
    bar.rotation.z = Math.PI / 2;
    const by = o.eyeY + eye.er * 1.32;
    brow.position.set(x, by, surf(x, by) + eye.er * 0.32);
    brow.userData = { base: by, side: o.cyclops ? 0 : Math.sign(x), er: eye.er };
    core.add(brow);
    brows.push(brow);
  }

  // mouth: an inked smile when shut, a dark round opening with a tongue when not
  const mouth = new THREE.Group(), mz = surf(0, o.mouthY);
  mouth.position.set(0, o.mouthY, mz - 0.015);
  core.add(mouth);
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12, x = lerp(-o.mouthW, o.mouthW, u), y = -o.mouthW * 0.5 * (1 - (2 * u - 1) ** 2);
    pts.push(new THREE.Vector3(x, y, surf(x, o.mouthY + y) - mz + 0.04));
  }
  const lineGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.026, 8, false);
  const line = part(lineGeo, flat(o.dark), mouth, null, 0, false);
  const open = part(new THREE.SphereGeometry(1, 32, 20), flat('#4b1437'), mouth, null, 0, false);
  const tongue = part(new THREE.SphereGeometry(1, 20, 14), flat('#ff7f98'), mouth, null, 0, false);
  const teeth = [];
  const toothXs = o.teeth === 2 ? [-0.55, 0.55] : o.teeth === 1 ? [-0.4] : [];
  for (const tx of toothXs) {
    const t = part(new THREE.ConeGeometry(o.mouthW * 0.19, o.mouthW * 0.42, 10), toon('#ffffff'), mouth, null, 0, false);
    t.rotation.x = Math.PI;
    t.userData.x = tx * o.mouthW;
    teeth.push(t);
  }

  // cheeks
  const cheeks = [];
  for (const side of [-1, 1]) {
    const m = new THREE.MeshBasicMaterial({ color: o.blushColor, transparent: true, opacity: 0.4, depthWrite: false });
    const c = new THREE.Mesh(new THREE.CircleGeometry(o.eyeR * 0.52, 24), m);
    c.scale.y = 0.7;
    facing(c, side * o.rx * 0.62, o.eyeY - o.eyeR * 1.35, 0.012);
    core.add(c);
    cheeks.push(c);
  }

  // on top
  const hornMat = toon(o.horn);
  const horn = (points, r0, r1) => {
    part(taperTube(points, r0, r1), hornMat, core, o.dark, 0.02);
    part(new THREE.SphereGeometry(r1, 10, 8), hornMat, core, o.dark, 0.02).position.set(...points[points.length - 1]);
  };
  const { rx, ry } = o;
  if (o.horns === 'tiny') for (const s of [-1, 1]) horn([[s * rx * 0.42, ry * 0.82, 0], [s * rx * 0.57, ry * 1.08, 0], [s * rx * 0.54, ry * 1.32, 0.04]], rx * 0.14, rx * 0.035);
  if (o.horns === 'big') for (const s of [-1, 1]) horn([[s * rx * 0.55, ry * 0.7, 0], [s * rx * 1.14, ry * 0.95, 0], [s * rx * 1.22, ry * 1.32, 0.05], [s * rx * 0.98, ry * 1.58, 0.12]], rx * 0.19, rx * 0.028);
  if (o.horns === 'one') horn([[0, ry * 0.92, 0], [0, ry * 1.2, 0.02], [rx * 0.06, ry * 1.48, 0.08]], rx * 0.17, rx * 0.03);
  if (o.horns === 'antenna') for (const s of [-1, 1]) {
    part(taperTube([[s * rx * 0.25, ry * 0.9, 0], [s * rx * 0.45, ry * 1.3, 0], [s * rx * 0.66, ry * 1.42, 0.05]], 0.035, 0.03, 16, 8), toon(o.shade), core, o.dark, 0.015);
    part(new THREE.SphereGeometry(rx * 0.15, 20, 14), hornMat, core, o.dark, 0.02).position.set(s * rx * 0.66, ry * 1.42, 0.05);
  }
  if (o.horns === 'ears') for (const s of [-1, 1]) {
    const ear = part(new THREE.SphereGeometry(rx * 0.3, 24, 18), toon(o.color), core, o.dark, 0.022);
    ear.position.set(s * rx * 0.7, ry * 0.86, 0);
    ear.scale.z = 0.45;
    const inner = part(new THREE.SphereGeometry(rx * 0.17, 16, 12), toon(o.horn), ear, null, 0, false);
    inner.position.z = rx * 0.24;
    inner.scale.z = 0.3;
  }
  // a little tuft
  const tuft = new THREE.Group();
  for (const [dx, h, lean] of [[-0.09, 0.2, -0.2], [0.02, 0.3, 0.05], [0.11, 0.18, 0.22]]) {
    part(taperTube([[dx * rx, ry * 0.94, 0.05], [(dx + lean * 0.4) * rx, ry * (1 + h * 0.7), 0.1], [(dx + lean) * rx, ry * (1 + h), 0.16]], 0.05 * rx, 0.012, 12, 8), toon(o.shade), tuft, o.dark, 0.012);
  }
  core.add(tuft);

  // arms, feet, tail
  const arms = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * rx * 0.94, -ry * 0.06, o.rz * 0.1);
    part(new THREE.CapsuleGeometry(o.armRad, o.armLen, 6, 14), toon(o.color), pivot, o.dark, 0.022).position.y = -o.armLen * 0.55;
    part(new THREE.SphereGeometry(o.handRad, 24, 18), toon(o.shade), pivot, o.dark, 0.022).position.y = -o.armLen - o.handRad * 0.55;
    core.add(pivot);
    return pivot;
  });
  const feet = [-1, 1].map((s) => {
    const f = part(new THREE.SphereGeometry(o.footR, 24, 16), toon(o.shade), root, o.dark, 0.024);
    f.scale.set(1.1, 0.62, 1.32);
    f.position.set(s * rx * 0.47, o.footR * 0.55, o.rz * 0.3);
    f.userData = { y: f.position.y, z: f.position.z };
    return f;
  });
  let tail = null;
  if (o.tail) {
    tail = new THREE.Group();
    tail.position.set(0, -ry * 0.45, -o.rz * 0.8);
    const tip = [rx * 0.45, ry * 0.42, -o.rz * 0.85];
    part(taperTube([[0, 0, 0], [rx * 0.1, -ry * 0.18, -o.rz * 0.6], [rx * 0.35, ry * 0.02, -o.rz * 0.98], tip], 0.09 * rx + 0.02, 0.04), toon(o.color), tail, o.dark, 0.018);
    part(new THREE.SphereGeometry(0.2 * rx + 0.03, 20, 14), toon(o.horn), tail, o.dark, 0.022).position.set(...tip);
    core.add(tail);
  }

  const height = footH + o.ry * 1.84;
  function apply(s) {
    root.visible = s.vis > 0.5;
    if (!root.visible) return;
    root.position.set(s.x, s.y, s.z);
    root.rotation.y = s.ry;
    root.scale.setScalar(s.s);
    body.scale.set(s.sx, s.sy, s.sx);
    body.rotation.set(s.lean, 0, s.tilt);
    core.rotation.set(s.spinX, 0, s.spinZ);
    arms[0].rotation.set(-s.fwdL * 1.55, 0, -(0.36 + s.armL * 2.45));
    arms[1].rotation.set(-s.fwdR * 1.55, 0, 0.36 + s.armR * 2.45);
    const openness = clamp(s.eyes, 0, 1.2);
    for (const e of eyes) {
      e.g.scale.setScalar(s.wide);
      const shut = openness < 0.2;
      e.ball.visible = !shut;
      e.happy.visible = shut && s.arc > 0.5;
      e.sleepy.visible = shut && s.arc <= 0.5;
      e.ball.scale.y = clamp(openness, 0.2, 1);
      e.pupil.position.x = s.lookX * e.er * 0.3;
      e.pupil.position.y = s.lookY * e.er * 0.28;
      e.pupil.scale.setScalar(s.pupil);
    }
    for (const b of brows) {
      const { base, side, er } = b.userData;
      b.position.y = base + (s.wide - 1) * er * 1.6 + Math.max(0, s.brow) * er * 0.12 - Math.max(0, -s.brow) * er * 0.22;
      b.rotation.z = -side * s.brow * 0.42;
    }
    const m = clamp(s.mouth, 0, 1.25);
    const isOpen = m > 0.09;
    line.visible = !isOpen;
    open.visible = tongue.visible = isOpen;
    line.scale.y = Math.abs(s.smile) < 0.12 ? 0.12 : clamp(s.smile, -0.8, 1.25);
    line.position.y = s.smile < 0 ? -o.mouthW * 0.35 * -s.smile : 0;
    if (isOpen) {
      const w = o.mouthW * (0.6 + 0.35 * Math.min(m, 1)) * (1 + Math.max(0, s.smile) * 0.14), h = o.mouthH * (0.18 + 0.95 * m);
      const cy = -o.mouthH * m * 0.42 - 0.02;
      open.scale.set(w, h, 0.085);
      open.position.set(0, cy, 0.005 * m);
      tongue.scale.set(w * 0.64, h * 0.38, 0.07);
      tongue.position.set(0, cy - h * 0.55, 0.036 + 0.012 * m);
      for (const t of teeth) { t.visible = m > 0.25; t.position.set(t.userData.x * (w / o.mouthW), cy + h * 0.72, 0.1); }
    } else {
      for (const t of teeth) {
        t.visible = s.smile > 0.4;
        t.position.set(t.userData.x, -o.mouthW * 0.5 * s.smile * (1 - (t.userData.x / o.mouthW) ** 2) - o.mouthW * 0.16, 0.055);
      }
    }
    for (const c of cheeks) c.material.opacity = clamp(0.3 + s.blush * 0.55, 0, 0.92);
    feet.forEach((f, i) => {
      const ph = s.step + i * Math.PI;
      f.position.y = f.userData.y + Math.max(0, Math.sin(ph)) * 0.2 * s.walk;
      f.position.z = f.userData.z + Math.cos(ph) * 0.2 * s.walk;
    });
    if (tail) tail.rotation.set(0, s.wag, s.wag * 0.5);
    tuft.rotation.set(s.tuft, 0, s.tuftZ);
  }
  return { root, core, apply, height, spec: o };
}

// ---------------------------------------------------------------------------------------------- the Sun
export function makeSun(glowTex) {
  const root = new THREE.Group(), head = new THREE.Group();
  root.add(head);
  const R = 3;
  const top = new THREE.Color('#ffe25a'), bottom = new THREE.Color('#ff9a2e');
  const warm = new THREE.Color('#ff7a1f'), shine = new THREE.Color('#fff6b0'), lit = new THREE.Vector3(-0.35, 0.55, 0.76).normalize(), nn = new THREE.Vector3();
  part(smoothBlob(R, R, R, (x, y, z) => [x, y, z], (c, x, y, z) => {
    const d = nn.set(x, y, z).normalize().dot(lit);
    c.copy(bottom).lerp(top, smooth((y / R + 0.8) / 1.5)).lerp(warm, 0.55 * smooth((0.25 - d) / 0.5)).lerp(shine, 0.5 * smooth((d - 0.9) / 0.09));
  }, 96), flat('#ffffff', { vertexColors: true, fog: false }), head, '#b8650e', 0.09, false);
  const front = (x, y) => Math.sqrt(Math.max(R * R - x * x - y * y, 0.1));
  const dark = '#6a2c05';
  const eyes = [-1, 1].map((s) => {
    const g = new THREE.Group(), x = s * 1.0, y = 0.45;
    g.position.set(x, y, front(x, y) + 0.02);
    g.rotation.set(-0.12, s * 0.3, 0);
    const openG = new THREE.Group();
    const e = part(new THREE.SphereGeometry(0.42, 24, 18), flat('#3b1600', { fog: false }), openG, null, 0, false);
    e.scale.set(0.85, 1.05, 0.35);
    part(new THREE.SphereGeometry(0.13, 10, 8), flat('#ffffff', { fog: false }), openG, null, 0, false).position.set(0.1, 0.16, 0.15);
    const arc = new THREE.TorusGeometry(0.38, 0.075, 10, 24, Math.PI);
    const shut = part(arc, flat(dark, { fog: false }), g, null, 0, false), happy = part(arc, flat(dark, { fog: false }), g, null, 0, false);
    shut.rotation.z = Math.PI;
    shut.position.set(0, 0.1, 0.08);
    happy.position.set(0, -0.12, 0.08);
    g.add(openG);
    head.add(g);
    return { openG, shut, happy };
  });
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), new THREE.MeshBasicMaterial({ color: '#ff5d4a', transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
    const x = s * 1.75, y = -0.35;
    c.position.set(x, y, front(x, y) + 0.05);
    c.lookAt(x * 2, y * 2, front(x, y) * 2);
    c.scale.y = 0.68;
    head.add(c);
  }
  const pts = [];
  for (let i = 0; i <= 12; i++) { const u = i / 12, x = lerp(-0.8, 0.8, u), y = -0.55 - 0.42 * (1 - (2 * u - 1) ** 2); pts.push(new THREE.Vector3(x, y, front(x, y) + 0.06)); }
  const smile = part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.085, 8), flat(dark, { fog: false }), head, null, 0, false);
  const mouth = part(new THREE.SphereGeometry(1, 28, 18), flat('#7a1d10', { fog: false }), head, null, 0, false);
  mouth.position.set(0, -0.95, front(0, -0.95) - 0.05);
  mouth.rotation.x = 0.28;

  const rays = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU, len = i % 2 ? 0.9 : 1.35;
    const ray = part(new THREE.ConeGeometry(0.34, len, 12), flat(i % 2 ? '#ffb22e' : '#ffd23f', { fog: false }), rays, null, 0, false);
    ray.position.set(Math.cos(a) * (R + 0.55 + len / 2), Math.sin(a) * (R + 0.55 + len / 2), -0.6);
    ray.rotation.z = a - Math.PI / 2;
  }
  head.add(rays);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffc44d', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.position.z = -2.5;
  root.add(glow);

  // night cap
  const cap = new THREE.Group();
  const capCurve = [[0, 0, 0], [0.25, 1.1, 0], [1.1, 1.75, 0.1], [2.25, 1.35, 0.25]];
  part(taperTube(capCurve, 1.45, 0.12, 40, 24), toon('#5b7be0', { fog: false }), cap, '#24357a', 0.07, false);
  part(new THREE.TorusGeometry(1.45, 0.26, 12, 40), toon('#f4f0ff', { fog: false }), cap, '#24357a', 0.05, false).rotation.x = Math.PI / 2;
  part(new THREE.SphereGeometry(0.45, 20, 14), toon('#fff6d8', { fog: false }), cap, '#7c5b2a', 0.06, false).position.set(2.35, 1.3, 0.25);
  cap.position.set(0.25, 2.55, 0.3);
  cap.rotation.set(0.1, 0, -0.18);
  head.add(cap);

  // cloud blanket, pulled up over the face
  const blanket = new THREE.Group();
  const puffs = [[-3.0, -0.3, 0.9, 1.35], [-1.6, 0.25, 1.9, 1.55], [0, 0.45, 2.3, 1.7], [1.6, 0.2, 1.95, 1.55], [3.0, -0.35, 0.95, 1.35], [-2.3, -1.3, 1.6, 1.4], [-0.8, -1.2, 2.5, 1.6], [0.9, -1.25, 2.45, 1.55], [2.35, -1.35, 1.55, 1.4]];
  for (const [x, y, z, r] of puffs) part(new THREE.SphereGeometry(r, 28, 20), toon('#eef0ff', { emissive: '#20244a', fog: false }), blanket, '#6a70ab', 0.07, false).position.set(x, y, z);
  head.add(blanket);

  function apply(s) {
    root.visible = s.vis > 0.5;
    if (!root.visible) return;
    root.position.set(s.x, s.y, s.z);
    root.scale.setScalar(s.s);
    head.rotation.set(s.nod, s.turn, s.tilt);
    head.scale.set(1 + s.squash, 1 - s.squash, 1);
    eyes.forEach((e, i) => {
      const o = i ? s.eyeR : s.eyeL;
      e.openG.visible = o > 0.2;
      e.openG.scale.y = clamp(o, 0.2, 1);
      e.shut.visible = o <= 0.2 && s.arc <= 0.5;
      e.happy.visible = o <= 0.2 && s.arc > 0.5;
    });
    const m = clamp(s.mouth, 0, 1.2);
    mouth.visible = m > 0.08;
    smile.visible = !mouth.visible;
    mouth.scale.set(0.5 + 0.35 * m, 0.1 + 0.62 * m, 0.22);
    smile.scale.y = clamp(s.smile, -0.6, 1.3) || 0.1;
    smile.position.y = s.smile < 0 ? (1 - s.smile) * -0.55 : 0;
    rays.rotation.z = s.spin;
    rays.scale.setScalar(s.rays);
    rays.visible = s.rays > 0.05;
    glow.scale.setScalar(16 * (0.4 + 0.6 * s.glow));
    glow.material.opacity = clamp(s.glow);
    cap.visible = s.cap > 0.5;
    blanket.visible = s.blanket > 0.02;
    blanket.position.set(0, lerp(-6.2, -0.35, s.blanket), lerp(-0.8, 0.55, s.blanket));
  }
  return { root, apply };
}
