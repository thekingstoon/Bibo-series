// The screens round the film, the way TheKings Toons opens and closes MANTHER: the studio's card before it, the credits after it.
// The card itself is in studio-card.js. This is its stage: the sunrise sky, the lights, what the gold reflects, the grade, and the two running orders.
import {
  BackSide, CircleGeometry, Color, DirectionalLight, Group, HalfFloatType, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, PMREMGenerator, Scene, ShaderMaterial,
  SphereGeometry, UnsignedByteType, Vector2, Vector3, WebGLRenderTarget,
} from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { TXT, LOOKS, buildStudio, makeBloom, G, SUN, HAZE, sstep, lerp, sat } from './studio-card.js';
import { IDENT, CARD, SLOT } from './studio-times.js';

const DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pulse = (t, t0, dur) => (t < t0 || t > t0 + dur ? 0 : Math.pow(1 - (t - t0) / dur, 2));

const SKY_VS = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKY_FS = `uniform vec3 uSun, uZen, uHor, uHaze, uGnd, uSunC; uniform float uS, uDisc, uStars, uT, uBg; varying vec3 vD;
float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
void main(){ vec3 d = normalize(vD); float h = d.y, up = clamp(h, 0.0, 1.0), sd = max(dot(d, uSun), 0.0);
  vec3 c = mix(uHor, uZen, pow(up, 0.55));
  c = mix(c, uHaze, pow(1.0 - up, 7.0));
  c += uSunC * (pow(sd, 5.0) * 0.3 + pow(sd, 60.0) * 0.6 + smoothstep(0.99925, 0.9997, sd) * uDisc * 29.0);
  if (uStars > 0.0 && h > -0.02) {
    vec3 p = d * 190.0, ip = floor(p), fp = fract(p) - 0.5; float n = h31(ip), on = step(0.9925, n), r = length(fp + (vec3(h31(ip + 7.0), h31(ip + 13.0), h31(ip + 19.0)) - 0.5) * 0.5);
    float tw = 0.72 + 0.28 * sin(uT * (1.5 + 5.0 * fract(n * 91.7)) + n * 50.0), mag = 0.25 + 2.6 * pow(fract(n * 331.3), 3.0);
    c += mix(vec3(0.75, 0.85, 1.25), vec3(1.25, 1.05, 0.8), fract(n * 57.1)) * (on * (1.0 - smoothstep(0.03, 0.2, r)) * tw * mag * uStars * smoothstep(-0.02, 0.22, h));
  }
  if (h < 0.0) c = mix(uHaze, uGnd, clamp(-h * 2.5 - 0.1, 0.0, 1.0));
  gl_FragColor = vec4(c * uS * uBg, 1.0); }`;

// exposure and tint, film curve, flash, vignette, grain and fade (MANTHER's grade, without the fight effects)
const GRADE_FS = `uniform sampler2D tDiffuse, tBloom; uniform float uTime, uExp, uAspect, uBloom, uFlash, uSat, uVig, uFade, uGrain; uniform vec2 uRes; varying vec2 vUv;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 sane(vec3 c){ if (any(isnan(c))) return vec3(0.0); return clamp(c, 0.0, 6.0e4); }
vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec3 c = (sane(texture2D(tDiffuse, vUv).rgb) + sane(texture2D(tBloom, vUv).rgb) * uBloom) * uExp;
  vec3 col = film(c);
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.3);
  float l = dot(col, vec3(0.30, 0.56, 0.14));
  col = max(mix(vec3(l), col, uSat), 0.0);
  col *= mix(vec3(0.95, 0.98, 1.07), vec3(1.04, 1.0, 0.95), l);
  col = mix(col, vec3(1.0, 0.96, 1.0), uFlash);
  col = pow(col, vec3(1.0 / 2.2));
  vec2 q = vUv - 0.5; q.x *= mix(1.0, uAspect, 0.6);
  col *= mix(uVig, 1.0, 1.0 - smoothstep(0.3, 1.05, length(q)));
  col += (hash(floor(vUv * uRes / 1.5) + floor(uTime * 24.0) * 7.13) - 0.5) * uGrain;
  col *= 1.0 - uFade;
  gl_FragColor = vec4(col, 1.0);
}`;

export function makeStudio(renderer) {
  const small = navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 700;      // a phone: rounder numbers, same picture
  const hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  G.uS.value = hdr ? 1 : 0.4;
  G.detail = small ? 0.7 : 1;
  const S = G.uS.value;

  const scene = new Scene(), camera = new PerspectiveCamera(34, 16 / 9, 0.1, 900);
  const U = { uSun: { value: SUN }, uS: G.uS, uZen: { value: new Color() }, uHor: { value: new Color() }, uHaze: { value: HAZE }, uGnd: { value: new Color() }, uSunC: { value: new Color() }, uDisc: { value: 1 }, uStars: { value: 0 }, uT: { value: 0 }, uBg: { value: 1 } };
  const sky = new Mesh(new SphereGeometry(520, 40, 20), new ShaderMaterial({ uniforms: U, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: BackSide, depthWrite: false, fog: false }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  // what the gold reflects: a bright room with a darker floor (never seen itself)
  let room = null;
  if (hdr) {
    const L = LOOKS.goldRoom, eU = {};
    for (const k in U) eU[k] = { value: U[k].value && U[k].value.clone ? U[k].value.clone() : U[k].value };
    eU.uS = { value: 1 }; eU.uBg = { value: 1 }; eU.uDisc = { value: 0 }; eU.uStars = { value: 0 };
    for (const [u, k] of [[eU.uZen, 'zen'], [eU.uHor, 'hor'], [eU.uHaze, 'haze'], [eU.uGnd, 'gnd'], [eU.uSunC, 'sunC']]) u.value.setRGB(...L[k]);
    eU.uSun.value.set(...L.dir).normalize();
    const es = new Scene(), floor = new Mesh(new CircleGeometry(49, 32).rotateX(-Math.PI / 2), new MeshBasicMaterial());
    floor.material.color.setRGB(...L.gnd);
    floor.position.y = -1.2;
    es.add(new Mesh(new SphereGeometry(50, 32, 16), new ShaderMaterial({ uniforms: eU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: BackSide })), floor);
    const pm = new PMREMGenerator(renderer);
    room = pm.fromScene(es, 0.02, 0.1, 100, { size: 128 }).texture;      // (small is enough: the gold is not a mirror)
    pm.dispose();
    scene.environment = room;
  }

  const sun = new DirectionalLight(), fill = new DirectionalLight(), hemi = new HemisphereLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.014;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 130 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target, fill, hemi);

  const grp = new Group();
  scene.add(grp);
  const St = buildStudio(grp, room);
  St.sparks(CARD.tLand, CARD.tDaa, 0.18 + St.stemTop * 0.6);

  // ---- the credit cards
  const cards = new Group();
  grp.add(cards);
  const ink = new MeshBasicMaterial({ color: new Color(0.9, 0.84, 1.08), fog: false });
  const flat = (text, size, y, track = 0.14) => { const m = new Mesh(TXT.flat('pop', text, { size, track }), ink); m.position.y = y; return m; };
  const card = (role, name, crownAt, note) => {
    const g = new Group(), NS = 0.9;
    g.add(flat(role, 0.32, 0.92));
    const ng = TXT.line('titan', name, { size: NS, depth: 0.2, bevel: 0.02, bz: 0.026, steps: 3, front: St.goldF, side: St.goldS, y0: -0.19, y1: 0.72, skip: crownAt === undefined ? null : { [crownAt]: [0] } });
    const b = new Mesh(ng, St.gold);
    b.position.y = -0.56;
    g.add(b);
    if (crownAt !== undefined) {
      const c = St.crown(0.23 * NS);
      c.position.set(ng.userData.at[crownAt] + ng.userData.adv[crownAt] / 2, -0.56 + St.stemTop * NS, 0);
      c.rotation.set(0, 0.5, -0.16);
      g.add(c);
    }
    if (note) g.add(flat(note, 0.17, -1.28));
    g.userData.w = Math.max(...g.children.map((m) => m.geometry?.userData.w || 0));
    cards.add(g);
    return g;
  };
  const C1 = card('CREATED AND DIRECTED BY', 'TheKings Toons', 4);
  const C2 = card('ANIMATION AND SOUND BY', 'Arena.ai Agent', undefined, 'VOICES ARE AI-GENERATED');
  const C3 = flat('SUBSCRIBE  @thekingstoons', 0.22, -1.5);
  cards.add(C3);

  // ---- post
  const type = hdr ? HalfFloatType : UnsignedByteType;
  const rt = new WebGLRenderTarget(4, 4, { type, samples: small ? 2 : 4 });
  const bloom = makeBloom(type);
  const grade = new FullScreenQuad(new ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture }, tBloom: { value: bloom.texture }, uBloom: { value: hdr ? 0.34 : 0 }, uTime: { value: 0 }, uGrain: { value: 0.022 }, uExp: { value: 0.66 / S },
      uAspect: { value: 1 }, uRes: { value: new Vector2(1, 1) }, uFlash: { value: 0 }, uSat: { value: 1.1 }, uVig: { value: 0.5 }, uFade: { value: 0 } },
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: GRADE_FS,
  }));
  const size = new Vector2(), have = new Vector2();

  function apply(name) {
    const L = LOOKS[name];
    U.uZen.value.setRGB(...L.zen); U.uHor.value.setRGB(...L.hor); HAZE.setRGB(...L.haze); U.uGnd.value.setRGB(...L.gnd); U.uSunC.value.setRGB(...L.sunC);
    SUN.set(...L.dir).normalize();
    U.uDisc.value = L.disc; U.uStars.value = L.stars; U.uBg.value = L.bg;
    sun.color.set(L.lc); sun.intensity = L.li;
    hemi.color.set(L.hs); hemi.groundColor.set(L.hg); hemi.intensity = L.hi * (hdr ? 1 : 2.3);
    fill.color.set(L.fc); fill.intensity = L.fi; fill.position.set(...L.fd);
    sun.target.position.set(0, 0.2, 0);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 60);
    const u = grade.material.uniforms;
    u.uExp.value = (0.66 / S) * L.exp; u.uSat.value = L.sat; u.uVig.value = L.vig;
  }

  // MANTHER's camera: round a point, so far off; a tall screen sees wider
  const look = new Vector3();
  function place(y, az, el, d, orbit, shake, t, lift = 0) {
    const a = az * DEG + clamp(orbit.az, -0.45, 0.45), e = el * DEG - clamp(orbit.el, -0.2, 0.2), r = d * orbit.zoom;
    camera.position.set(r * Math.cos(e) * Math.sin(a), y + r * Math.sin(e), r * Math.cos(e) * Math.cos(a));
    look.set(0, y, 0);
    if (shake) {
      camera.position.x += shake * Math.sin(t * 71); camera.position.y += shake * Math.sin(t * 89 + 1);
      look.x += shake * 0.7 * Math.sin(t * 67 + 2); look.y += shake * 0.7 * Math.sin(t * 97 + 3);
    }
    camera.lookAt(look);
    camera.fov = clamp((2 * Math.atan(Math.tan(17 * DEG) * Math.max(1, 1.3 / camera.aspect))) / DEG, 34, 78);
    // on a phone held upright, frame the word a little low: more sky above it, less floor under the cloud
    const tall = clamp((1 - camera.aspect) / 0.5, 0, 1);
    if (lift && tall) camera.setViewOffset(camera.aspect, 1, 0, -lift * tall, camera.aspect, 1);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  function render(t, fade, flash) {
    renderer.getDrawingBufferSize(size);
    if (!size.equals(have)) {
      have.copy(size);
      rt.setSize(size.x, size.y);
      bloom.setSize(size.x, size.y);
      grade.material.uniforms.uRes.value.copy(size);
    }
    const u = grade.material.uniforms;
    u.uAspect.value = camera.aspect; u.uTime.value = t; u.uFade.value = fade; u.uFlash.value = flash;
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    if (hdr) bloom.render(renderer, rt);
    renderer.setRenderTarget(null);
    grade.render(renderer);
  }

  // before the film: the word comes up out of the cloud, a crown comes down on the i
  function ident(tl, orbit) {
    camera.aspect = (renderer.domElement.clientWidth || 16) / (renderer.domElement.clientHeight || 9);
    apply('studio');
    St.logo.visible = true;
    St.fxG.visible = true;
    cards.visible = false;
    St.uT.value = U.uT.value = tl;
    const end = CARD.tOut, u = sat(tl / end), o = 1 - (1 - u) * (1 - u), w = sat((tl - end) / (IDENT - end));
    const az = tl < end ? lerp(-15.9, -6.2, o) : lerp(-6.2, -5.6, w), el = tl < end ? lerp(-10.1, -12, o) : -12, d = tl < end ? lerp(11.1, 7.6, o) : lerp(7.6, 7.5, w);
    place(0.16, az, el, d, orbit, 0.045 * pulse(tl, CARD.tLand, 0.4), tl, 0.12);
    St.play(tl, CARD, camera);
    render(tl, Math.max(1 - sstep(0.05, 0.75, tl), sstep(end, IDENT - 0.3, tl)), 0.1 * pulse(tl, CARD.tLand, 0.25));
  }

  // after it: who made it
  function credits(tl, orbit) {
    camera.aspect = (renderer.domElement.clientWidth || 16) / (renderer.domElement.clientHeight || 9);
    apply('credits');
    const k = tl < SLOT[1][0] - 0.25 ? 0 : tl < SLOT[2][0] - 0.25 ? 1 : 2;
    St.fxG.visible = false;
    cards.visible = true;
    C1.visible = k === 0;
    C2.visible = k === 1;
    C3.visible = k === 2;
    St.logo.visible = k === 2;
    St.rest();
    St.uT.value = U.uT.value = tl;
    const t0 = k ? SLOT[k][0] - 0.25 : 0, u = sat((tl - t0) / (SLOT[k][1] + 0.5 - t0));
    place(k === 2 ? 0.16 : 0.12, 0, k === 2 ? -4 : 0, k === 2 ? lerp(9.6, 9.0, u) : lerp(9.4, 8.9, u), orbit, 0, tl);
    // shrink any card that is wider than the screen
    const wide = 2 * camera.position.distanceTo(look) * Math.tan((camera.fov * DEG) / 2) * camera.aspect;
    for (const g of [C1, C2]) g.scale.setScalar(Math.min(1, (0.9 * wide) / g.userData.w));
    C3.scale.setScalar(Math.min(1, (0.9 * wide) / C3.geometry.userData.w));
    const on = sstep(SLOT[k][0], SLOT[k][0] + 0.6, tl) * (1 - sstep(SLOT[k][1], SLOT[k][1] + 0.5, tl));
    render(tl, 1 - on, 0);
  }

  return { ident, credits };
}
