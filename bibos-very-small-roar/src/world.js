// Monster Valley: sky, light, ground, mountain, village, props.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, clamp, lerp, smooth, rng, hash } from './lib.js';
import { toon, flat, ink, taperTube, smoothBlob } from './chars.js';

const C = (h) => new THREE.Color(h);

export const LOOKS = {
  day: { top: '#4aa9f5', mid: '#a6dbff', low: '#ffeeda', fog: '#d4ebff', near: 45, far: 150, hs: '#e3f3ff', hg: '#88b765', hi: 1.55, sc: '#fff2d6', si: 1.5, sd: [0.45, 0.85, 0.55], stars: 0, lamp: 0, cloud: '#ffffff' },
  golden: { top: '#5b8fe0', mid: '#ffc7a0', low: '#ffe3a8', fog: '#ffd9b8', near: 40, far: 140, hs: '#ffe9cf', hg: '#86a85a', hi: 1.45, sc: '#ffd08a', si: 1.65, sd: [-0.6, 0.55, 0.55], stars: 0, lamp: 0, cloud: '#fff0dd' },
  sunset: { top: '#3c3a8c', mid: '#d86f9c', low: '#ffb36b', fog: '#b9729c', near: 35, far: 130, hs: '#f3bfd0', hg: '#5d6b55', hi: 1.3, sc: '#ff9a62', si: 1.45, sd: [-0.75, 0.35, 0.5], stars: 0.35, lamp: 0.2, cloud: '#ffc6b8' },
  night: { top: '#0b1236', mid: '#1e2c66', low: '#465a9c', fog: '#26356e', near: 30, far: 125, hs: '#9fb0ff', hg: '#263a4a', hi: 1.25, sc: '#b9c6ff', si: 0.75, sd: [0.35, 0.8, 0.5], stars: 1, lamp: 1, cloud: '#46538e' },
  cold: { top: '#060a1d', mid: '#111a42', low: '#2d3a6c', fog: '#19234c', near: 22, far: 105, hs: '#8392e0', hg: '#1c2b40', hi: 1.05, sc: '#98a8ee', si: 0.55, sd: [0.3, 0.8, 0.55], stars: 0.8, lamp: 0.9, cloud: '#2b3563' },
  dawn: { top: '#31458f', mid: '#a979bd', low: '#ffac7e', fog: '#a87aa8', near: 35, far: 135, hs: '#f0c7e0', hg: '#4d6052', hi: 1.3, sc: '#ffbe8c', si: 1.2, sd: [0.2, 0.5, 0.75], stars: 0.25, lamp: 0.3, cloud: '#ffc0c8' },
  sunrise: { top: '#57b4ff', mid: '#ffc59e', low: '#fff2a8', fog: '#ffe1bd', near: 50, far: 170, hs: '#fff0d8', hg: '#93bd62', hi: 1.65, sc: '#ffdc98', si: 1.85, sd: [0.25, 0.6, 0.75], stars: 0, lamp: 0, cloud: '#fff4d8' },
};

export function softDot(size = 128, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (a, b) => hash(a * 57 + b * 131);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}

// ------------------------------------------------------------------ where things are
export const MOUNT = { x: 0, z: -36, base: 20, top: 5.4, h: 14 };
export const mountR = (v) => lerp(MOUNT.base, MOUNT.top, Math.pow(clamp(v), 0.75));
// a ledge that winds up the front of the mountain; u = 0 at the foot, 1 at the summit
// (climbers stand a little in front of this line, see STEP_OUT)
export const STEP_OUT = 0.55;
export function path(u) {
  u = clamp(u);
  const R = mountR(u) + 1.15, x = 3.4 * Math.sin(u * Math.PI * 2.0) * (1 - u * 0.4);
  return [x, MOUNT.h * u, MOUNT.z + Math.sqrt(Math.max(R * R - x * x, 1)) - 0.2];
}
export const SPOT = {
  apple: [5.6, 0, -3.6], pond: [-7.2, 0, 1.6], rock: [-4.6, 0, -6.4], rockTop: 3.9, stump: [0.2, 0, 0.6], stumpTop: 0.55, pepper: [3.6, 0, 1.4],
  sunSleep: [0, 15.6, -40.8], summit: [0, 14, -35.2],
};
export function groundY(x, z) {
  const r = Math.hypot(x, z + 4), k = smooth((r - 15) / 18);
  return k * (noise2(x * 0.09 + 7, z * 0.09 + 3) * 3.4 - 0.6) * (z > -52 ? 1 : 0.4);
}

export function makeWorld(scene, renderer) {
  const glowTex = softDot();
  const r = rng(7);

  // ---- sky
  const skyU = { top: { value: C('#4aa9f5') }, mid: { value: C('#a6dbff') }, low: { value: C('#ffeeda') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, mid, low; varying vec3 vDir;
      void main(){ float h = vDir.y; vec3 c = mix(low, mid, smoothstep(-0.02, 0.16, h)); c = mix(c, top, smoothstep(0.14, 0.62, h)); gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -10;
  scene.add(sky);
  const starPos = [], starR = rng(23);
  for (let i = 0; i < 900; i++) {
    const a = starR() * TAU, h = 0.04 + starR() * starR() * 0.95, c = Math.sqrt(1 - h * h);
    starPos.push(Math.cos(a) * c * 300, h * 300, Math.sin(a) * c * 300);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ map: glowTex, color: '#fff6d8', size: 4.2, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
  scene.add(stars);

  // ---- light
  const hemi = new THREE.HemisphereLight('#ffffff', '#88aa66', 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff2d6', 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 80 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const lampLight = new THREE.PointLight('#ffb45e', 0, 16, 1.6);
  scene.add(lampLight);
  scene.fog = new THREE.Fog('#d4ebff', 45, 150);

  // ---- ground
  const gGeo = new THREE.PlaneGeometry(260, 260, 170, 170);
  gGeo.rotateX(-Math.PI / 2);
  const gp = gGeo.attributes.position, gc = new Float32Array(gp.count * 3);
  const grassA = C('#7fca5c'), grassB = C('#62b55a'), sand = C('#e9d39a'), col = C('#000');
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i) - 4;
    gp.setZ(i, z);
    gp.setY(i, groundY(x, z));
    col.copy(grassA).lerp(grassB, smooth((noise2(x * 0.22, z * 0.22) - 0.35) / 0.3));
    const onPath = 1 - smooth((Math.abs(x - Math.sin(z * 0.23) * 1.5) - 1.1) / 0.8);
    if (z < -3 && z > -17) col.lerp(sand, onPath * smooth((-3 - z) / 3));
    const plaza = 1 - smooth((Math.hypot(x * 0.8, z - 0.5) - 3.2) / 1.6);
    col.lerp(sand, plaza * 0.55);
    col.toArray(gc, i * 3);
  }
  gGeo.setAttribute('color', new THREE.BufferAttribute(gc, 3));
  gGeo.computeVertexNormals();
  const ground = new THREE.Mesh(gGeo, toon('#ffffff', { vertexColors: true }));
  ground.receiveShadow = true;
  scene.add(ground);

  // ---- mountain
  const mSeg = 96, mRows = 48, mPos = [], mCol = [], mIdx = [];
  const rockA = C('#8a86c9'), rockB = C('#6f6fb4'), foot = C('#5fae62'), snow = C('#f3f4ff');
  for (let j = 0; j <= mRows; j++) {
    const v = j / mRows;
    for (let i = 0; i <= mSeg; i++) {
      const a = (i / mSeg) * TAU, n = noise2(Math.cos(a) * 3.1 + v * 5, Math.sin(a) * 3.1 + v * 9) - 0.5;
      const front = smooth((Math.cos(a) - 0.55) / 0.3);                       // the side with the path is kept tidy
      const R = mountR(v) + n * (3.2 - 2.6 * v) * (1 - front * 0.9) - front * 0.25;
      mPos.push(Math.sin(a) * R, v * MOUNT.h - (j === 0 ? 0.6 : 0.02), MOUNT.z + Math.cos(a) * R);
      col.copy(rockA).lerp(rockB, smooth((noise2(Math.cos(a) * 4.6 + v * 4, Math.sin(a) * 4.6 + v * 11) - 0.4) / 0.25));
      col.lerp(foot, 1 - smooth((v - 0.1 - n * 0.14) / 0.12));
      col.lerp(snow, smooth((v - 0.78 - n * 0.2) / 0.05));
      mCol.push(col.r, col.g, col.b);
    }
  }
  for (let j = 0; j < mRows; j++) for (let i = 0; i < mSeg; i++) {
    const a = j * (mSeg + 1) + i, b = a + mSeg + 1;
    mIdx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.Float32BufferAttribute(mPos, 3));
  mGeo.setAttribute('color', new THREE.Float32BufferAttribute(mCol, 3));
  mGeo.setIndex(mIdx);
  mGeo.computeVertexNormals();
  const mN = mGeo.attributes.normal, n0 = new THREE.Vector3(), n1 = new THREE.Vector3();
  for (let j = 0; j <= mRows; j++) {                    // no shading seam where the ring closes
    const a = j * (mSeg + 1), b = a + mSeg;
    n0.fromBufferAttribute(mN, a).add(n1.fromBufferAttribute(mN, b)).normalize();
    mN.setXYZ(a, n0.x, n0.y, n0.z);
    mN.setXYZ(b, n0.x, n0.y, n0.z);
  }
  const mountain = new THREE.Mesh(mGeo, toon('#ffffff', { vertexColors: true }));
  mountain.receiveShadow = true;
  scene.add(mountain);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(MOUNT.top + 0.15, MOUNT.top, 0.5, 48), toon('#e6e3fa'));
  cap.position.set(0, MOUNT.h - 0.25, MOUNT.z);
  cap.receiveShadow = true;
  scene.add(cap);

  // the ledge path
  const pPos = [], pIdx = [], N = 140;
  for (let i = 0; i <= N; i++) {
    const [x, y, z] = path(i / N), inner = z - 2.6, outer = z + 0.8;
    pPos.push(x - 0.2, y - 0.02, outer, x + 0.2, y - 0.02, inner, x - 0.2, y - 0.55, outer - 0.15);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 3, b = a + 3;
    pIdx.push(a, b, a + 1, a + 1, b, b + 1, a + 2, b + 2, a, a, b + 2, b);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  pGeo.setIndex(pIdx);
  pGeo.computeVertexNormals();
  const ledge = new THREE.Mesh(pGeo, toon('#e8d9b4', { side: THREE.DoubleSide }));
  ledge.receiveShadow = true;
  scene.add(ledge);

  // ---- static scenery, merged by colour
  const bins = new Map();
  const put = (color, geo, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    const g = geo.clone().applyMatrix4(m);
    g.deleteAttribute('uv');
    if (!bins.has(color)) bins.set(color, []);
    bins.get(color).push(g.index ? g.toNonIndexed() : g);
  };
  const ball = new THREE.SphereGeometry(1, 20, 14), cyl = new THREE.CylinderGeometry(0.8, 1, 1, 12), dome = new THREE.SphereGeometry(1, 28, 14, 0, TAU, 0, Math.PI / 2), rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const tree = (x, z, s, leaf, leaf2) => {
    const y = groundY(x, z) - 0.05;
    put('#9a6248', cyl, x, y + 0.9 * s, z, 0.22 * s, 1.8 * s, 0.22 * s);
    put(leaf, ball, x, y + 2.35 * s, z, 1.05 * s, 1.0 * s, 1.0 * s);
    put(leaf2, ball, x - 0.55 * s, y + 1.95 * s, z + 0.3 * s, 0.62 * s, 0.6 * s, 0.6 * s);
    put(leaf2, ball, x + 0.6 * s, y + 2.05 * s, z + 0.1 * s, 0.56 * s, 0.56 * s, 0.56 * s);
    put(leaf, ball, x + 0.1 * s, y + 3.05 * s, z, 0.62 * s, 0.6 * s, 0.6 * s);
  };
  const greens = [['#49a45e', '#5cbb6a'], ['#3f9c7a', '#56b890'], ['#6cae45', '#8ac957'], ['#e784b0', '#f4a3c4'], ['#4ea1a8', '#66bcc0']];
  const houseSpots = [[-8.6, -5.4, 1.1, '#e8566b'], [9.2, -7.4, 1.25, '#f28c38'], [-11.6, 0.6, 0.85, '#8d6fe0'], [11.4, -1.2, 0.95, '#3fa9c9'], [-6.4, -12.8, 0.9, '#f2b938'], [6.8, -13.6, 1.0, '#e8566b'], [15.5, -13, 1.2, '#8d6fe0'], [-15.8, -10, 1.15, '#f28c38']];
  const windows = new THREE.MeshBasicMaterial({ color: '#8a5a3a' });
  for (const [x, z, s, capCol] of houseSpots) {
    const face = Math.atan2(-x, 6 - z);
    const fx = Math.sin(face), fz = Math.cos(face), sx = Math.cos(face), sz = -Math.sin(face);
    put('#fff1d8', cyl, x, 0.85 * s, z, 1.0 * s, 1.7 * s, 1.0 * s);
    put(capCol, dome, x, 1.55 * s, z, 1.75 * s, 1.3 * s, 1.75 * s);
    put('#ffe2c4', cyl, x, 1.55 * s, z, 1.6 * s, 0.08, 1.6 * s);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + s, e = 0.35 + (i % 3) * 0.3;
      put('#fff6e8', ball, x + Math.cos(a) * Math.cos(e) * 1.7 * s, 1.55 * s + Math.sin(e) * 1.27 * s, z + Math.sin(a) * Math.cos(e) * 1.7 * s, 0.2 * s, 0.14 * s, 0.2 * s);
    }
    put('#8a4f3c', ball, x + fx * 0.86 * s, 0.45 * s, z + fz * 0.86 * s, 0.36 * s, 0.66 * s, 0.16 * s, face);
    for (const off of [-0.58, 0.58]) {
      const w = new THREE.Mesh(new THREE.CircleGeometry(0.17 * s, 16), windows);
      const a = face + off;
      w.position.set(x + Math.sin(a) * 0.93 * s, 1.05 * s, z + Math.cos(a) * 0.93 * s);
      w.rotation.y = a;
      scene.add(w);
    }
    void sx; void sz;
  }
  const treeSpots = [[-13, -7], [-9.5, -10.5], [12.6, -5], [10.4, -11.5], [-14, 3.8], [13.8, 3.6], [-17, -3], [17, -4], [-12, -16], [12, -17], [-19, -15], [19, -16], [-22, 2], [22, -1], [-3.4, -17.5], [3.6, -18.5], [-10, -21], [10.5, -22], [-20, -24], [20, -25], [-27, -12], [27, -11], [-16, 10], [17, 11], [-24, 14], [25, 16]];
  treeSpots.forEach(([x, z], i) => { const g = greens[i % greens.length]; tree(x, z, 0.85 + hash(i * 3) * 0.55, g[0], g[1]); });
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU, d = 24 + r() * 30, x = Math.cos(a) * d, z = Math.sin(a) * d - 4;
    if (Math.hypot(x, z - MOUNT.z) < 22) continue;
    const g = greens[Math.floor(r() * greens.length)];
    tree(x, z, 0.9 + r() * 0.9, g[0], g[1]);
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, d = 7 + r() * 14, x = Math.cos(a) * d, z = Math.sin(a) * d - 3;
    if (Math.hypot(x - SPOT.pond[0], z - SPOT.pond[2]) < 3.4 || (Math.abs(x) < 4 && z > -3)) continue;
    put(i % 2 ? '#b9b3d6' : '#cfc3b0', rockGeo, x, 0.08, z, 0.25 + r() * 0.4, 0.2 + r() * 0.25, 0.25 + r() * 0.35, r() * 3);
  }
  // the summit's edge stones
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    if (Math.cos(a) > 0.86 || Math.cos(a) < -0.55) continue;
    put('#b7b3df', rockGeo, Math.sin(a) * (MOUNT.top - 0.25), MOUNT.h + 0.1, MOUNT.z + Math.cos(a) * (MOUNT.top - 0.25), 0.45 + hash(i) * 0.3, 0.3 + hash(i + 9) * 0.35, 0.45, i);
  }

  // apple tree
  const [ax, , az] = SPOT.apple;
  put('#8e5a40', cyl, ax, 1.35, az, 0.45, 2.7, 0.45);
  for (const [dx, dy, dz, s] of [[0, 3.55, 0, 1.6], [-1.15, 3.0, 0.25, 1.05], [1.2, 3.1, 0.1, 1.1], [0.15, 4.55, -0.15, 0.95], [-0.45, 3.0, -0.8, 1.0]]) put(dy > 4 ? '#5cbb6a' : '#46a05a', ball, ax + dx, dy, az + dz, s, s * 0.92, s);
  const apples = [];
  const appleGeo = new THREE.SphereGeometry(0.2, 18, 14);
  for (const [i, [dx, dy, dz]] of [[-1.55, 2.55, 0.95], [-0.7, 2.6, 1.45], [0.35, 2.45, 1.4], [1.35, 2.5, 1.0], [-1.0, 3.55, 1.35], [0.75, 3.6, 1.45], [1.85, 3.15, 0.65], [-2.0, 3.2, 0.55], [-0.05, 3.15, 1.62], [0.55, 4.6, 0.72]].entries()) {
    const m = ink(new THREE.Mesh(appleGeo, toon('#ff4d5e')), '#6b1230', 0.018);
    m.castShadow = true;
    m.position.set(ax + dx, dy, az + dz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14), flat('#5a3a20'));
    stem.position.y = 0.23;
    m.add(stem);
    scene.add(m);
    apples.push({ m, home: m.position.clone(), i });
  }

  // stump
  const [ux, , uz] = SPOT.stump;
  const stump = new THREE.Group();
  const s1 = ink(new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.8, SPOT.stumpTop, 24), toon('#a26a45')), '#4a2a18', 0.02);
  s1.position.y = SPOT.stumpTop / 2;
  const s2 = new THREE.Mesh(new THREE.CircleGeometry(0.66, 32), toon('#e4bd86'));
  s2.rotation.x = -Math.PI / 2;
  s2.position.y = SPOT.stumpTop + 0.004;
  stump.add(s1, s2);
  for (const rr of [0.18, 0.36, 0.52]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(rr, rr + 0.035, 40), flat('#b9895a'));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = SPOT.stumpTop + 0.008;
    stump.add(ring);
  }
  s1.castShadow = s1.receiveShadow = s2.receiveShadow = true;
  stump.position.set(ux, 0, uz);
  scene.add(stump);

  // the very tall rock
  const [kx, , kz] = SPOT.rock;
  const tall = smoothBlob(1.15, SPOT.rockTop / 2 + 0.05, 1.1, (x, y, z) => {
    const n = 1 + (noise2(x * 2.3 + 5, y * 2.3 + z * 1.7) - 0.5) * 0.35;
    const yy = y > 0.82 ? 0.93 : y;
    const k = 1.25 - 0.3 * (y + 1) * 0.5;
    const side = Math.sqrt(Math.max(1 - yy * yy, 0.001)), was = Math.sqrt(Math.max(1 - y * y, 0.001));
    const widen = y > 0.45 || y < -0.6 ? Math.max(side, 0.72) / was : 1;
    return [x * widen * n * k, yy * 1.02, z * widen * n * k];
  }, null, 30);
  const rockMesh = ink(new THREE.Mesh(tall, toon('#a79fce')), '#3f3a68', 0.03);
  rockMesh.position.set(kx, SPOT.rockTop / 2 - 0.05, kz);
  rockMesh.castShadow = rockMesh.receiveShadow = true;
  scene.add(rockMesh);

  // two ledges to hop up
  put('#b4add9', rockGeo, -3.2, 0.55, -4.75, 0.72, 0.62, 0.7, 0.7);
  put('#b4add9', rockGeo, -3.8, 1.55, -5.4, 0.68, 0.78, 0.66, 2.1);
  put('#9b93c6', rockGeo, -3.6, 0.6, -5.3, 0.6, 0.9, 0.6, 1.2);

  // pond
  const [px, , pz] = SPOT.pond;
  const rim = new THREE.Mesh(new THREE.CircleGeometry(2.75, 48), toon('#e9d39a'));
  rim.rotation.x = -Math.PI / 2;
  rim.position.set(px, 0.012, pz);
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.45, 48), toon('#4bb8e6', { emissive: '#0b3a66', emissiveIntensity: 0.6 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(px, 0.025, pz);
  rim.receiveShadow = water.receiveShadow = true;
  scene.add(rim, water);
  for (const [dx, dz, s] of [[-1.3, -0.6, 0.45], [0.9, 1.3, 0.35], [1.4, -0.9, 0.3]]) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(s, 24, 0.4, TAU - 0.8), toon('#57b766', { side: THREE.DoubleSide }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(px + dx, 0.05, pz + dz);
    scene.add(pad);
  }

  for (const [color, list] of bins) {
    const m = new THREE.Mesh(mergeGeometries(list), toon(color));
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }

  // ---- grass tufts and flowers (instanced)
  const blade = [];
  for (const [dx, lean, h] of [[-0.07, 0.35, 0.22], [0, 0, 0.32], [0.08, -0.35, 0.24]]) {
    const g = new THREE.ConeGeometry(0.035, h, 5);
    g.translate(0, h / 2, 0);
    g.rotateZ(lean);
    g.translate(dx, 0, 0);
    blade.push(g);
  }
  const tufts = new THREE.InstancedMesh(mergeGeometries(blade), toon('#58aa4e'), 900);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  while (n < 900) {
    const a = r() * TAU, d = Math.sqrt(r()) * 27, x = Math.cos(a) * d, z = Math.sin(a) * d - 3;
    if (Math.hypot(x - px, z - pz) < 2.9 || Math.hypot(x - ux, z - uz) < 0.9 || Math.hypot(x, z - MOUNT.z) < 20.5) continue;
    const s = 0.6 + r() * 0.9;
    m4.compose(v3.set(x, groundY(x, z) - 0.02, z), q.setFromAxisAngle(up, r() * TAU), s3.set(s, s, s));
    tufts.setMatrixAt(n++, m4);
  }
  scene.add(tufts);

  const petalParts = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.SphereGeometry(0.085, 10, 8);
    g.scale(1, 0.45, 1);
    g.translate(Math.cos((i / 5) * TAU) * 0.1, 0, Math.sin((i / 5) * TAU) * 0.1);
    petalParts.push(g);
  }
  const NF = 170;
  const petals = new THREE.InstancedMesh(mergeGeometries(petalParts), toon('#ffffff'), NF);
  const hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.066, 10, 8), toon('#ffd23f'), NF);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.3, 5), toon('#3f9a48'), NF);
  const petalColors = ['#ff7fb0', '#ffffff', '#b58cff', '#ff9a5c', '#6fd0ff'].map(C);
  const flowerAt = [];
  n = 0;
  const posy = [[1.75, 4.55], [2.25, 4.2], [2.75, 4.6], [2.05, 5.0], [2.55, 3.9], [1.5, 4.0], [3.1, 4.15], [2.45, 5.3]];      // the close-up bunch
  while (n < NF) {
    const front = n < 46, fixed = posy[n];
    const x = fixed ? fixed[0] : front ? (r() - 0.5) * 17 : (r() - 0.5) * 40, z = fixed ? fixed[1] : front ? 0.5 + r() * 6.5 : -16 + r() * 22;
    if (!fixed && (Math.hypot(x - px, z - pz) < 3 || Math.hypot(x - ux, z - uz) < 1.1 || (Math.abs(x) < 2.4 && z > -2 && z < 3.4))) continue;
    const s = 0.75 + r() * 0.6, h = 0.24 * s;
    flowerAt.push([x, groundY(x, z) + h, z, s]);
    stems.setMatrixAt(n, m4.compose(v3.set(x, groundY(x, z) + h / 2, z), q.identity(), s3.set(s, s * 0.8, s)));
    petals.setColorAt(n, petalColors[Math.floor(r() * petalColors.length)]);
    n++;
  }
  scene.add(stems, petals, hearts);
  let lastBloom = -1;
  const bloom = (b) => {
    if (Math.abs(b - lastBloom) < 0.002) return;
    lastBloom = b;
    flowerAt.forEach(([x, y, z, s], i) => {
      const own = clamp(b * 1.6 - hash(i * 7.3) * 0.6);
      const k = s * (0.34 + 0.66 * own);
      q.setFromEuler(new THREE.Euler(0.45, 0, 0));
      petals.setMatrixAt(i, m4.compose(v3.set(x, y - (1 - own) * 0.06, z), q, s3.set(k, k * (1 + (1 - own) * 3.4), k)));
      hearts.setMatrixAt(i, m4.compose(v3.set(x, y + 0.03 * own, z), q, s3.setScalar(s * own)));
    });
    petals.instanceMatrix.needsUpdate = hearts.instanceMatrix.needsUpdate = true;
  };

  // ---- jelly hills and clouds
  const jellies = [[-44, -58, 15, '#ff9ecb'], [-70, -30, 20, '#8fe3c8'], [46, -60, 17, '#ffd36e'], [72, -34, 21, '#9fc6ff'], [-30, -82, 24, '#c9a6ff'], [32, -86, 26, '#9be88f'], [-78, 14, 18, '#ffd36e'], [80, 18, 19, '#ff9ecb'], [0, -100, 30, '#9fc6ff']].map(([x, z, s, color]) => {
    const m = new THREE.Mesh(dome, toon(color, { transparent: true, opacity: 0.9, emissive: color, emissiveIntensity: 0.06 }));
    m.position.set(x, -1, z);
    m.scale.set(s, s * 0.82, s);
    const shine = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }));
    shine.position.set(-0.42, 0.72, 0.5);
    shine.scale.set(0.12, 0.09, 0.06);
    m.add(shine);
    scene.add(m);
    return { m, s };
  });
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, transparent: true, opacity: 0.92 });
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const parts = [[0, 0, 0, 3.2], [3.2, -0.4, 0, 2.4], [-3.1, -0.6, 0, 2.2], [1.3, 1.5, -0.3, 2.3], [-1.5, 0.9, 0.2, 2.0]];
    const geos = parts.map(([x, y, z, rad]) => { const s = new THREE.SphereGeometry(rad, 16, 12); s.scale(1, 0.72, 0.6); s.translate(x, y, z); return s; });
    g.add(new THREE.Mesh(mergeGeometries(geos), cloudMat));
    const a = -Math.PI / 2 + (i - 4) * 0.55 + r() * 0.2;
    g.position.set(Math.cos(a) * 120, 30 + r() * 26, Math.sin(a) * 120);
    g.lookAt(0, 30, 0);
    g.scale.setScalar(0.8 + r() * 0.8);
    scene.add(g);
    clouds.push({ g, x: g.position.x, sp: 0.15 + r() * 0.25 });
  }

  // ---- lanterns the villagers carry
  const lanternBody = new THREE.CylinderGeometry(0.13, 0.13, 0.24, 10);
  const lanterns = Array.from({ length: 7 }, () => {
    const g = new THREE.Group();
    g.add(ink(new THREE.Mesh(lanternBody, flat('#ffcf6a')), '#5b3a14', 0.016));
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 10), toon('#7a5230'));
    top.position.y = 0.18;
    g.add(top);
    // the halo ignores depth, so it never gets sliced off by the ground
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffb64d', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    glow.scale.setScalar(1.5);
    g.add(glow);
    g.visible = false;
    scene.add(g);
    return g;
  });

  const cur = { top: C('#000'), mid: C('#000'), low: C('#000'), fog: C('#000'), hs: C('#000'), hg: C('#000'), sc: C('#000'), cloud: C('#000') };
  function setLook(a, b, u) {
    const A = LOOKS[a], B = LOOKS[b];
    for (const k in cur) cur[k].set(A[k]).lerp(new THREE.Color(B[k]), u);
    skyU.top.value.copy(cur.top);
    skyU.mid.value.copy(cur.mid);
    skyU.low.value.copy(cur.low);
    scene.fog.color.copy(cur.fog);
    scene.fog.near = lerp(A.near, B.near, u);
    scene.fog.far = lerp(A.far, B.far, u);
    hemi.color.copy(cur.hs);
    hemi.groundColor.copy(cur.hg);
    hemi.intensity = lerp(A.hi, B.hi, u);
    sun.color.copy(cur.sc);
    sun.intensity = lerp(A.si, B.si, u);
    cloudMat.color.copy(cur.cloud);
    stars.material.opacity = lerp(A.stars, B.stars, u);
    stars.visible = stars.material.opacity > 0.01;
    const lamp = lerp(A.lamp, B.lamp, u);
    windows.color.set('#8a5a3a').lerp(new THREE.Color('#ffd978'), lamp);
    return { lamp, sd: A.sd.map((v, i) => lerp(v, B.sd[i], u)) };
  }
  function update(t, focus, sd) {
    sun.target.position.set(focus[0], focus[1], focus[2]);
    sun.position.set(focus[0] + sd[0] * 30, focus[1] + sd[1] * 30, focus[2] + sd[2] * 30);
    for (const c of clouds) c.g.position.x = c.x + Math.sin(t * 0.01 * c.sp * 4 + c.sp * 20) * 9;
    for (const [i, j] of jellies.entries()) j.m.scale.y = j.s * 0.82 * (1 + Math.sin(t * 1.3 + i * 1.7) * 0.012);
  }
  return { setLook, update, bloom, apples, stump, lanterns, lampLight, glowTex, sky, stars };
}
