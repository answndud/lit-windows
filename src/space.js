// 우주를 꿈꾸는 방: 해 모양 전등을 끄면 벽이 사라지고 별하늘이 열리며, 행성과 장난감이 떠오른다.
import * as THREE from 'three';
import { createFigure, cloth } from './figure.js';
import { NOISE, V, breathe, clock, random } from './stage.js';
import { add, box, fuse, lathe, rod, roomMaterials, std, tube } from './window.js';

const M = roomMaterials(),
  scene = new THREE.Scene(),
  rnd = random(58),
  HW = 1.65,
  LOW = -1.33,
  TOP = 1.5,
  BACK = -3.32,
  TAU = Math.PI * 2,
  SUN = V(0.1, 0.32, -1.7);
const U = { time: clock, dark: { value: 0 }, shower: { value: -99 }, lit: { value: 1 }, sun: { value: SUN } };

/* ---------- 벽: 낮에는 별을 그린 남색 벽지, 불을 끄면 끝없는 하늘 ---------- */
const SKY = `${NOISE}
// 보는 방향으로만 정해지는 하늘이라, 눈을 움직이면 벽보다 훨씬 멀리 있는 것처럼 보인다
vec3 stars(vec2 p, float t) { vec3 c = vec3(0.); for (int i = 0; i < 3; i++) { float s = i == 0 ? 8. : i == 1 ? 19. : 43., n = float(i); vec2 q = p * s + n * 13.7; q += (vec2(vn(q * .37), vn(q * .37 + 40.)) - .5) * 1.6; vec3 h = h3(floor(q)), k = h3(floor(q) + 71.); vec2 f = fract(q) - .5, o = f - (h.xy - .5) * .72; float r = length(o) / s, big = pow(k.x, 9.), edge = smoothstep(.5, .3, max(abs(f.x), abs(f.y)));
  float on = step(.50 + .42 * vn(p * 2.6 + n * 5.), h.z) * (.10 + .30 * k.x * k.x + 1.5 * big) * (.8 + .2 * sin(t * (1. + 3. * k.y) + k.z * 40.)), size = .0013 + .0022 * big; float core = smoothstep(size, size * .25, r) * 2.4 + exp(-r * 300.) * edge * (.03 + .3 * big); c += on * core * mix(vec3(1., .78, .55), vec3(.62, .78, 1.), k.y); } return c; }
vec3 heaven(vec3 d, float t) { vec2 p = d.xy / (abs(d.z) + .32); vec2 w = vec2(vn(p * 1.3 + t * .012), vn(p * 1.3 + 9.)) - .5; float a = vn(p * 1.7 + w * 2.2 + 3.) * .55 + vn(p * 4.1 + w * 3. + 1.) * .3 + vn(p * 9.3 + w * 2.) * .15, band = exp(-pow(p.y * .9 - p.x * .5 - .12 + w.x * .5, 2.) * 3.2);
  float gas = smoothstep(.34, .8, a) * band, core = smoothstep(.52, .9, a) * band; float dust = smoothstep(.42, .7, vn(p * 5.3 + w * 4. + 31.) * .65 + vn(p * 13. + 5.) * .35); vec3 c = vec3(.0007, .0012, .005) + (vec3(.009, .005, .027) * gas + vec3(.075, .020, .034) * core + vec3(.001, .008, .015) * smoothstep(.45, .8, vn(p * 2.3 - w * 2. + 17.)) * (.2 + band)) * (1. - .8 * dust); return c + stars(p, t) * (1. - core * .5); }
vec3 meteors(vec3 d, float age) { if (age < 0. || age > 5.) return vec3(0.); vec2 p = d.xy / (abs(d.z) + .32); float c = 0.; for (int i = 0; i < 9; i++) { vec3 k = h3(vec2(float(i), 3.)); float a = age - float(i) * .36 - k.z * .2; if (a < 0. || a > 1.1) continue; vec2 v = normalize(vec2(.86, -.42 - .2 * k.z)), q = p - vec2(-1.0 + 1.3 * k.x, .15 + .62 * k.y) - v * a * 1.35; float along = dot(q, -v), off = abs(dot(q, vec2(-v.y, v.x))); c += smoothstep(.0032 * (1. - along * 1.9), .0, off) * pow(max(0., 1. - along * 2.2), 2.) * step(0., along) * sin(a / 1.1 * 3.14) * 3.; } return c * vec3(.8, .9, 1.1); }
`;
const skied = (material, strength) => {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { strength: { value: strength } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float time, dark, shower, strength;\n${SKY}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 wall = vec2(vW.x + vW.z * .8, vW.y) * .4; vec3 paint = min(stars(wall, 0.) * 14., 1.); float swirl = vn(wall * 6. + vn(wall * 9.) * 2.); diffuseColor.rgb = mix(diffuseColor.rgb * (.7 + .6 * swirl), vec3(.8, .62, .3), clamp(paint.r * .8, 0., 1.) * strength) * (1. - dark * .9 * strength);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rain = time - shower, open = max(dark, rain > 0. ? smoothstep(0., .5, rain) * smoothstep(5., 3.6, rain) * .55 : 0.) * strength; if (open > .003) { vec3 d = normalize(vW - cameraPosition); totalEmissiveRadiance += (heaven(d, time) * 1.5 + meteors(d, rain)) * open; }`,
      );
  };
  return material;
};
const navy = skied(std({ color: '#1a2f9a', roughness: 0.95, envMapIntensity: 0.5 }), 1),
  ceiling = skied(std({ color: '#0f1c60', roughness: 0.95, envMapIntensity: 0.5 }), 1),
  plane = (w, h, m, x, y, z, rx, ry) => {
    const a = add(new THREE.PlaneGeometry(w, h), m, x, y, z, scene);
    a.rotation.set(rx, ry, 0);
    a.castShadow = false;
    return a;
  };
const DEEP = -BACK - 0.22,
  MID = (BACK - 0.22) / 2,
  MY = (LOW + TOP) / 2;
plane(HW * 2, TOP - LOW, navy, 0, MY, BACK, 0, 0);
for (const s of [-1, 1]) plane(DEEP, TOP - LOW, navy, s * HW, MY, MID, 0, (-s * Math.PI) / 2);
plane(HW * 2, DEEP, ceiling, 0, TOP, MID, Math.PI / 2, 0);
M.wood.color.set('#8d86b8');
plane(HW * 2, DEEP, M.wood, 0, LOW, MID, -Math.PI / 2, 0);
await breathe();

/* ---------- 태양계 모빌 ---------- */
const brass = std({ color: '#c9a05a', metalness: 0.9, roughness: 0.3 });
rod(V(SUN.x, TOP, SUN.z), V(SUN.x, SUN.y + 0.15, SUN.z), 0.006, brass, scene).castShadow = false;
add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 24), brass, SUN.x, TOP - 0.01, SUN.z, scene);
const sunMat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader:
    'varying vec3 n, w; void main(){ n = normal; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `varying vec3 n, w; uniform float time, lit, dark; ${NOISE} void main(){ vec3 m = normalize(n), e = normalize(cameraPosition - w); float g = vn(m.xy * 7. + time * .12 + m.z * 5.) * .6 + vn(m.yz * 15. - time * .2 + m.x * 3.) * .4, rim = max(0., dot(m, e)); vec3 hot = mix(vec3(5.2, 1.7, .35), vec3(9., 5.4, 1.9), smoothstep(.25, .75, g)) * (.45 + .55 * rim); gl_FragColor = vec4(hot * lit + mix(vec3(.10, .03, .015), vec3(.75, .28, .07), smoothstep(.4, .8, g)) * .6 * dark * rim, 1.); }`,
});
const sun = add(new THREE.SphereGeometry(0.17, 40, 28), sunMat, SUN.x, SUN.y, SUN.z, scene);
sun.castShadow = false;
// 행성의 낮과 밤은 가운데 해가 정한다. kind: 0 수성, 1 지구, 2 화성, 3 토성, 4 토성의 고리
const planetMat = kind =>
  new THREE.ShaderMaterial({
    side: kind === 4 ? THREE.DoubleSide : THREE.FrontSide,
    transparent: kind === 4,
    uniforms: { ...U, kind: { value: kind }, core: { value: V(0, 0, 0) } },
    vertexShader:
      'varying vec3 n, o, w; void main(){ o = position; n = normalize(mat3(modelMatrix) * normal); vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 n, o, w; uniform float time, lit, dark, kind; uniform vec3 sun, core; ${NOISE} float v3(vec3 p){ return (vn(p.xy + p.z * 1.7) + vn(p.yz + p.x * 1.3 + 7.) + vn(p.zx + p.y * 1.9 + 13.)) / 3.; }
void main(){ vec3 N = normalize(n), E = normalize(cameraPosition - w), L = normalize(sun - w), m = normalize(o), K = normalize(vec3(-.55, .5, .75)); vec3 c; float gloss = 0., alpha = 1.;
 if (kind < .5) { float a = v3(m * 5.), b = v3(m * 13.); c = vec3(.42, .37, .32) * (.55 + .7 * a) * (.8 + .4 * smoothstep(.35, .6, b)); }
 else if (kind < 1.5) { float land = smoothstep(.50, .54, v3(m * 2.7 + 2.) * .75 + v3(m * 8.) * .25), ice = smoothstep(.80, .9, abs(m.y)); c = mix(vec3(.015, .10, .36), mix(vec3(.10, .26, .07), vec3(.42, .32, .15), smoothstep(.45, .6, v3(m * 6. + 5.))), land); c = mix(c, vec3(.85), ice); gloss = 1. - land; float cl = smoothstep(.52, .68, v3(m * vec3(3., 6., 3.) + time * .02)); c = mix(c, vec3(.9), cl * .85); }
 else if (kind < 2.5) { float a = v3(m * 3.2 + 4.), b = v3(m * 11.); c = mix(vec3(.50, .16, .06), vec3(.26, .09, .05), smoothstep(.45, .62, a)) * (.75 + .5 * b); c = mix(c, vec3(.9, .85, .8), smoothstep(.90, .95, m.y)); }
 else if (kind < 3.5) { float y = m.y * 9. + v3(m * vec3(2., 9., 2.)) * .9; c = mix(vec3(.66, .48, .28), vec3(.86, .73, .50), .5 + .5 * sin(y * 1.9)) * (.86 + .2 * sin(y * 5.1)); }
 else { float r = length(o.xy), k = (r - .186) / .10; c = mix(vec3(.55, .43, .29), vec3(.9, .78, .58), .5 + .5 * sin(k * 21. + sin(k * 57.))); alpha = smoothstep(0., .06, k) * smoothstep(1., .94, k) * (.35 + .65 * smoothstep(.05, .0, abs(k - .62) * -1. + .05) ) * (.55 + .45 * sin(k * 44.)); N = dot(N, L) < 0. ? -N : N; }
 float d = dot(N, L), day = smoothstep(-.12, .75, d) * 2.5 / (1. + dot(sun - w, sun - w) * .9); if (kind > 3.5) { vec3 t = core - w; float b = dot(t, L); day = (.35 + .65 * abs(d)) * 1.5 * (length(t - L * b) < .135 && b > 0. ? .12 : 1.); }
 float cool = pow(max(0., dot(N, K) * .5 + .5), 2.2), rim = pow(1. - max(0., dot(N, E)), 3.); if (kind > 3.5) { rim = 0.; cool = .6; }
 vec3 col = c * (day * lit * vec3(1.25, 1., .72) + cool * dark * vec3(.85, .95, 1.25) + .035); col += gloss * pow(max(0., dot(reflect(-L, N), E)), 30.) * lit * .8; vec3 air = kind > .5 && kind < 1.5 ? vec3(.22, .5, 1.3) : c * .9; col += rim * air * (.30 * lit * max(.15, d + .4) + .55 * dark); gl_FragColor = vec4(col, alpha); }`,
  });
const PLANETS = [
  { far: 0.42, r: 0.055, v: 1.1, grow: 1.7, lift: 0.1 },
  { far: 0.62, r: 0.085, v: 0.74, grow: 1.75, lift: -0.16 },
  { far: 0.86, r: 0.07, v: 0.5, grow: 1.7, lift: 0.24 },
  { far: 1.15, r: 0.14, v: 0.3, grow: 1.22, lift: -0.05 },
];
const ball48 = new THREE.SphereGeometry(1, 40, 28),
  wires = new THREE.Group();
wires.position.copy(SUN);
scene.add(wires);
for (const [i, p] of PLANETS.entries()) {
  p.mesh = add(ball48, planetMat(i), 0, 0, 0, scene);
  p.mesh.castShadow = p.mesh.receiveShadow = false;
  const ring = add(new THREE.TorusGeometry(p.far, 0.0032, 6, 96), brass, 0, 0, 0, wires);
  ring.rotation.x = Math.PI / 2;
  ring.castShadow = false;
}
const saturn = PLANETS[3],
  ring = add(new THREE.RingGeometry(0.186, 0.286, 72, 1), planetMat(4), 0, 0, 0, scene);
ring.castShadow = ring.receiveShadow = false;
ring.material.uniforms.core.value = saturn.mesh.position;
const luna = add(ball48, PLANETS[0].mesh.material, 0, 0, 0, scene);
luna.castShadow = luna.receiveShadow = false;
await breathe();

/* ---------- 망원경 ---------- */
const white = std({ color: '#dcd8cc', roughness: 0.32 }),
  black = std({ color: '#181a20', roughness: 0.4 }),
  scope = new THREE.Group();
{
  const tail = V(-0.72, -0.66, -0.7),
    tip = V(-0.35, -0.02, -0.62),
    dir = tip.clone().sub(tail).normalize(),
    at = k => tail.clone().addScaledVector(dir, k),
    pipe = (a, b, r1, r2, m) => {
      const o = add(new THREE.CylinderGeometry(r2, r1, b - a, 36), m, 0, 0, 0, scope);
      o.position.copy(at((a + b) / 2));
      o.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    };
  pipe(0, 0.5, 0.056, 0.062, white);
  pipe(0.5, 0.74, 0.074, 0.08, white);
  for (const [a, r] of [
    [0.0, 0.06],
    [0.2, 0.064],
    [0.36, 0.066],
    [0.49, 0.077],
    [0.735, 0.083],
  ])
    pipe(a, a + 0.018, r, r, brass);
  pipe(-0.06, 0, 0.034, 0.044, black);
  pipe(-0.12, -0.055, 0.022, 0.022, brass);
  const side = V(-0.09, 0.045, 0.02);
  scope.add(
    ...[0.16, 0.34].map(k => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 8, 20), brass);
      m.position.copy(at(k)).add(side);
      m.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
      return m;
    }),
  );
  rod(at(0.1).add(side), at(0.42).add(side), 0.018, black, scope); // 작은 보조 망원경
  const hub = at(0.27).add(V(0, -0.1, 0));
  add(new THREE.SphereGeometry(0.036, 20, 14), brass, hub.x, hub.y + 0.02, hub.z, scope);
  for (const [x, z] of [
    [-0.24, 0.08],
    [0.2, 0.12],
    [0.02, -0.26],
  ])
    rod(hub, V(hub.x + x, LOW, hub.z + z), 0.013, M.wood, scope);
}
scene.add(scope);

/* ---------- 침대, 창가 선반, 떠오르는 물건들 ---------- */
box(1.6, 0.4, 1, cloth('#33448c'), 0.8, LOW + 0.42, -2.72, 0.09, scene);
box(1.62, 0.07, 1.02, cloth('#b9b4d6'), 0.8, LOW + 0.2, -2.72, 0.03, scene);
box(1.9, 0.03, 0.26, M.wood, 0, -0.6, -0.36, 0.008, scene);
const toys = [];
// 쉬는 자리, 떠오르는 높이, 흔들리는 빠르기
function toy(x, y, z, up, spin, make) {
  const g = new THREE.Group();
  make(g);
  fuse(g);
  scene.add(g);
  toys.push({ g, home: V(x, y, z), up, spin, phase: rnd() * TAU });
  return g;
}
toy(0.42, -0.62, -2.68, 0.55, 0.5, g => box(0.5, 0.16, 0.32, cloth('#d9d2e8'), 0, 0, 0, 0.075, g));
[
  ['#b5483c', 0.2],
  ['#d9a441', 0.17],
  ['#3f7f86', 0.19],
].forEach(([c, w], i) =>
  toy(-0.2 - i * 0.012, -0.566 + i * 0.036, -0.4, 0.32 + i * 0.17, 0.7 + i * 0.2, g => {
    box(w, 0.034, 0.14, std({ color: c, roughness: 0.6 }), 0, 0, 0, 0.004, g);
    box(w - 0.008, 0.026, 0.135, std({ color: '#d8cfb8', roughness: 0.9 }), 0.006, 0, 0.004, 0.002, g);
  }),
);
[
  ['#c9574a', 0.09, -0.56],
  ['#4f8fd0', 0.17, -0.552],
].forEach(([c, x, y], i) =>
  toy(x, y, -0.36, 0.45 + i * 0.2, 1.1, g => box(0.062, 0.062, 0.062, std({ color: c, roughness: 0.5 }), 0, 0, 0, 0.008, g)),
);
// 우주인 인형
toy(0.61, -0.585, -0.37, 0.5, 0.6, g => {
  const suit = std({ color: '#d9dce0', roughness: 0.55 });
  add(new THREE.SphereGeometry(0.04, 24, 18), suit, 0, 0.135, 0, g);
  const visor = add(
    new THREE.SphereGeometry(0.031, 24, 16),
    std({ color: '#c98a2a', metalness: 0.9, roughness: 0.12 }),
    0,
    0.136,
    0.016,
    g,
  );
  visor.scale.set(1, 0.85, 0.9);
  box(0.062, 0.066, 0.045, suit, 0, 0.07, 0, 0.018, g);
  box(0.05, 0.056, 0.026, suit, 0, 0.076, -0.03, 0.008, g);
  box(0.026, 0.018, 0.006, std({ color: '#c9574a', roughness: 0.5 }), 0, 0.078, 0.024, 0.002, g);
  for (const s of [-1, 1]) {
    tube([V(s * 0.03, 0.09, 0), V(s * 0.055, 0.072, 0.01), V(s * 0.06, 0.045, 0.02)], 0.0125, suit, g, 10, 10);
    tube([V(s * 0.016, 0.045, 0), V(s * 0.019, 0.02, 0), V(s * 0.02, 0.006, 0.006)], 0.0145, suit, g, 8, 10);
  }
});

/* ---------- 로켓 ---------- */
const rocket = new THREE.Group(),
  PAD = V(0.79, -0.585, -0.38),
  red = std({ color: '#c23b2c', roughness: 0.3 });
{
  lathe(
    [
      [0.001, 0.02],
      [0.028, 0.022],
      [0.04, 0.07],
      [0.043, 0.12],
      [0.036, 0.175],
      [0.026, 0.21],
    ],
    white,
    0,
    0,
    0,
    rocket,
  );
  lathe(
    [
      [0.0265, 0.208],
      [0.018, 0.232],
      [0.008, 0.252],
      [0.001, 0.262],
    ],
    red,
    0,
    0,
    0,
    rocket,
  );
  add(new THREE.CylinderGeometry(0.02, 0.028, 0.022, 24), black, 0, 0.012, 0, rocket);
  const hole = add(new THREE.TorusGeometry(0.0135, 0.004, 10, 24), brass, 0, 0.145, 0.0385, rocket);
  hole.rotation.x = -0.1;
  add(new THREE.CircleGeometry(0.0125, 20), std({ color: '#2b5d78', roughness: 0.1 }), 0, 0.145, 0.0405, rocket);
  const s = new THREE.Shape();
  s.moveTo(0, 0.09);
  s.quadraticCurveTo(0.045, 0.06, 0.05, -0.002);
  s.quadraticCurveTo(0.025, 0.022, 0, 0.022);
  for (let i = 0; i < 3; i++) {
    const f = add(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false }), red, 0, 0, 0, rocket),
      a = (i / 3) * TAU + 0.5;
    f.position.set(Math.cos(a) * 0.03, 0, -Math.sin(a) * 0.03);
    f.rotation.y = a;
  }
  fuse(rocket);
  rocket.position.copy(PAD);
  scene.add(rocket);
}
const flight = new THREE.CatmullRomCurve3([
  PAD,
  V(0.74, -0.2, -0.45),
  V(0.66, 0.55, -0.9),
  V(0.1, 0.86, -1.9),
  V(-0.85, 0.55, -2.2),
  V(-0.95, 0.05, -1.4),
  V(-0.15, -0.12, -0.95),
  V(0.62, 0.3, -0.75),
  V(0.75, 0.05, -0.42),
  PAD,
]);

/* ---------- 아이 ---------- */
const kid = createFigure({ shirt: '#dccfae', hood: true, pants: '#39405e', size: 0.72 }),
  SPOT = V(0.45, -0.74, -1.1);
kid.root.position.copy(SPOT);
kid.root.rotation.y = -0.4;
scene.add(kid.root);
fuse(kid.root, [kid.head, kid.arm]);
fuse(kid.head);
fuse(kid.arm);

/* ---------- 고양이자리: 아이가 가리키면 나타난다 ---------- */
const lineMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  cat = new THREE.Group();
{
  const P = [
      [-0.3, 0.02],
      [-0.16, 0.16],
      [0.08, 0.15],
      [0.2, 0.24],
      [0.19, 0.38],
      [0.25, 0.32],
      [0.34, 0.32],
      [0.41, 0.38],
      [0.39, 0.22],
      [0.28, 0.13],
      [0.2, -0.08],
      [-0.1, -0.08],
      [-0.42, 0.14],
      [-0.44, 0.32],
    ],
    L = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 8],
      [8, 9],
      [9, 10],
      [10, 11],
      [11, 0],
      [0, 12],
      [12, 13],
    ],
    at = ([x, y]) => V(x * 1.15, y * 1.15, 0);
  for (const [a, b] of L) rod(at(P[a]), at(P[b]), 0.0026, lineMat, cat);
  for (const [i, p] of P.entries()) {
    const q = at(p);
    add(new THREE.SphereGeometry(i % 3 ? 0.011 : 0.016, 12, 8), lineMat, q.x, q.y, q.z, cat);
  }
  fuse(cat);
  cat.position.set(-0.86, 0.72, BACK + 0.06);
  cat.traverse(o => {
    o.castShadow = false;
    o.frustumCulled = false;
  });
  scene.add(cat);
}

/* ---------- 별가루와 로켓 불꽃 ---------- */
const DUST = 90,
  TRAIL = 46,
  dustGeo = new THREE.InstancedBufferGeometry();
{
  const p = new THREE.PlaneGeometry(2, 2);
  dustGeo.index = p.index;
  dustGeo.attributes.position = p.attributes.position;
  dustGeo.instanceCount = DUST + TRAIL;
}
const from = new THREE.InstancedBufferAttribute(new Float32Array((DUST + TRAIL) * 4).fill(-99), 4);
dustGeo.setAttribute('from', from);
dustGeo.setAttribute(
  'seed',
  new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: (DUST + TRAIL) * 4 }, (_, i) => (i % 4 === 3 ? (i < DUST * 4 ? 0 : 1) : rnd())),
    4,
  ),
);
const dust = new THREE.Mesh(
  dustGeo,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: U,
    vertexShader: `attribute vec4 from, seed; uniform float time, dark; varying vec2 q; varying vec3 c; void main(){ q = position.xy; vec3 p; float r;
 if (seed.w < .5) { float t = time * .05 + seed.x * 9.; p = vec3((seed.x - .5) * 2.9 + sin(t * 2. + seed.y * 9.) * .2, mix(-.8, 1.2, fract(seed.y + t * .12)), -.4 - seed.z * 2.7); r = .007 + .012 * seed.z; c = mix(vec3(.5, .7, 1.), vec3(1., .75, .5), step(.7, seed.x)) * dark * (.4 + .6 * sin(time * (1. + seed.y * 2.) + seed.x * 40.)) * sin(fract(seed.y + t * .12) * 3.1416) * 1.7; }
 else { float a = (time - from.w) / 1.1; if (a < 0. || a > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } p = from.xyz + (seed.xyz - .5) * .16 * a; r = mix(.018, .045, a); c = mix(vec3(5., 2.6, .8), vec3(.25, .22, .4), smoothstep(0., .35, a)) * (1. - a); }
 vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * r; gl_Position = projectionMatrix * v; }`,
    fragmentShader:
      'varying vec2 q; varying vec3 c; void main(){ float r = length(q); gl_FragColor = vec4(max(c, 0.) * (smoothstep(.5, 0., r) + .15 * smoothstep(1., 0., r)), 1.); }',
  }),
);
dust.frustumCulled = false;
scene.add(dust);
let puffAt = 0;

/* ---------- 조명 ---------- */
const bulb = new THREE.PointLight('#ffd6a0', 4.6, 9, 1.4);
bulb.position.copy(SUN);
bulb.castShadow = true;
bulb.shadow.mapSize.set(512, 512);
bulb.shadow.bias = -0.002;
bulb.shadow.normalBias = 0.02;
bulb.shadow.radius = 6;
bulb.shadow.camera.near = 0.08;
scene.add(bulb);
const glowOf = (color, x, y, z, reach) => {
  const l = new THREE.PointLight(color, 0, reach, 1.4);
  l.position.set(x, y, z);
  scene.add(l);
  return l;
};
const street = glowOf('#7f8dff', -0.3, 0.55, 0.3, 3.4),
  nebula = glowOf('#5f78ff', -0.8, 0.8, -1.2, 5),
  jet = glowOf('#ff9a4a', 0, 0, 0, 1.6);

const planets = [...PLANETS.map(p => p.mesh), ring, luna],
  moving = [scope, kid.root, rocket, cat, dust, sun, wires, ...planets, ...toys.map(t => t.g)];
fuse(scene, moving);
fuse(scope);
fuse(wires);

/* ---------- 움직임 ---------- */
const state = { lamp: true, point: -99, launch: -99 },
  tint = V(1, 0.75, 0.45),
  warm = V(1, 0.75, 0.45),
  night = V(0.42, 0.45, 1),
  hit = V(0, 0, 0),
  deep = new THREE.Plane(V(0, 0, 1), 1.2),
  tangent = V(0, 0, 0),
  UP = V(0, 1, 0),
  lean = new THREE.Quaternion(),
  smooth = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
let level = 1,
  dark = 0,
  last = 0,
  hushed = null;
export function createRoom(sound) {
  const NOTES = [330, 370, 415, 494, 554, 659, 740, 831],
    chime = (n, delay = 0, gain = 0.02) => {
      sound.tone(NOTES[n % 8], { gain, attack: 0.03, decay: 2.6, delay });
      sound.tone(NOTES[n % 8] * 3.01, { gain: gain * 0.16, attack: 0.01, decay: 1.2, delay });
    };
  const spark = (p, n, spread) => {
    for (let i = 0; i < n; i++) {
      const k = DUST + (puffAt++ % TRAIL);
      from.setXYZW(k, p.x + (Math.random() - 0.5) * spread, p.y + (Math.random() - 0.5) * spread, p.z, clock.value + Math.random() * 0.12);
    }
    from.needsUpdate = true;
  };
  return {
    scene,
    state,
    bulb,
    probeAt: V(-0.2, 0.05, -1.2),
    hidden: [sun, dust, cat, wires, ...planets],
    bulbAt: SUN,
    tint,
    spill: ['#8c8cff', 1.7, 0, 0.3],
    steaming: true,
    fog: 95,
    street: [-4.4, 2.6, 2.2, 0.3, -0.5, 26],
    near: [0.06, 0.06],
    get lamp() {
      return level;
    },
    get haze() {
      return level * 0.4 + dark * 0.05;
    },
    get dark() {
      return dark;
    },
    zones: [
      ['lamp', SUN.x, SUN.y, SUN.z, 0.2, 0.2, 0.2],
      ['scope', -0.54, -0.33, -0.66, 0.24, 0.36, 0.14],
      ['rocket', PAD.x, PAD.y + 0.13, PAD.z, 0.08, 0.15, 0.08],
      ['cat', 0.47, -0.38, 0.1, 0.17, 0.27, 0.14],
      ['kid', SPOT.x, SPOT.y + 0.32, SPOT.z, 0.2, 0.36, 0.14],
    ],
    labels: { lamp: '해 모양 전등 켜고 끄기', rocket: '로켓 쏘기', scope: '망원경 보기', kid: '아이에게 말 걸기', cat: '고양이 쓰다듬기' },
    get absent() {
      return this.guest ? null : 'cat';
    },
    acts: {
      lamp() {
        state.lamp = !state.lamp;
        sound.tick(state.lamp);
        if (!state.lamp) [0, 2, 4, 6, 7].forEach((n, i) => chime(n, 0.3 + i * 0.3, 0.017));
      },
      rocket() {
        if (clock.value - state.launch < 7.6) return;
        state.launch = clock.value;
        for (let i = 0; i < 9; i++) sound.puff(170 + i * 26, { gain: 0.1 - i * 0.008, decay: 0.5, q: 0.6, delay: 0.5 + i * 0.16 });
        sound.tone(120, { type: 'triangle', gain: 0.03, attack: 0.5, decay: 2.2, to: 520, delay: 0.5 });
        chime(4, 7.2, 0.012);
      },
      // 옥상으로 가던 고양이가 창턱에 앉아 있을 때만
      cat() {
        for (let i = 0; i < 26; i++)
          sound.tone(27 + (i % 2) * 3, { type: 'triangle', gain: 0.07, attack: 0.02, decay: 0.09, delay: i * 0.075 });
      },
      scope() {
        U.shower.value = clock.value;
        for (let i = 0; i < 9; i++)
          sound.tone(1400 + ((i * 397) % 900), { gain: 0.009, attack: 0.03, decay: 0.9, to: 500 + i * 30, delay: i * 0.36 });
      },
      kid() {
        state.point = clock.value;
        [2, 4, 5, 7].forEach((n, i) => chime(n, 0.4 + i * 0.28, 0.016));
      },
    },
    // 빈 곳을 누르면 그 자리에 별가루가 튄다
    anywhere(ray) {
      if (!ray.intersectPlane(deep, hit)) return;
      spark(hit, 9, 0.1);
      chime(Math.floor((hit.y + 1) * 3) + 8, 0, 0.014);
    },
    leave() {},
    update(time, ease, dt) {
      if (hushed !== !state.lamp) sound.dark = hushed = !state.lamp;
      level += ((state.lamp ? 1 : 0) - level) * ease(state.lamp ? 6 : 4);
      dark += ((state.lamp ? 0 : 1) - dark) * ease(state.lamp ? 2.4 : 0.8);
      const breath = 0.96 + 0.04 * Math.sin(time * 1.7);
      U.dark.value = dark;
      U.lit.value = level * breath;
      bulb.intensity = 4.6 * level * breath;
      street.intensity = 0.55 + 0.35 * level + dark * 0.75;
      nebula.intensity = dark * 0.7 + level * 1.5;
      tint.lerpVectors(warm, night, dark);

      wires.scale.setScalar(Math.max(0.001, 1 - dark));
      wires.visible = dark < 0.98;
      PLANETS.forEach((p, i) => {
        const a = time * p.v + i * 1.9,
          far = p.far * (1 + dark * (i < 3 ? 0.42 - i * 0.08 : 0.1));
        p.mesh.position.set(
          SUN.x + Math.cos(a) * far,
          SUN.y + (p.lift + Math.sin(a + i) * 0.1) * dark,
          SUN.z - Math.sin(a) * far * (1 - dark * 0.18),
        );
        p.mesh.scale.setScalar(p.r * (1 + (p.grow - 1) * dark));
        p.mesh.rotation.set(0.3, time * (0.5 - i * 0.07), 0.2);
      });
      ring.position.copy(saturn.mesh.position);
      ring.rotation.set(1.2, 0, 0.25);
      ring.scale.setScalar(saturn.mesh.scale.x / 0.14);
      const earth = PLANETS[1].mesh;
      luna.position.set(
        earth.position.x + Math.cos(time * 1.7) * earth.scale.x * 1.9,
        earth.position.y + Math.sin(time * 1.7) * earth.scale.x * 0.5,
        earth.position.z + Math.sin(time * 1.7) * earth.scale.x * 1.9,
      );
      luna.scale.setScalar(earth.scale.x * 0.27);

      // 무게가 사라진 것처럼 물건들이 떠오른다
      for (const { g, home, up, spin, phase } of toys) {
        const w = smooth(0.12, 0.9, dark),
          t = time * 0.33 * spin + phase;
        g.position.set(home.x + Math.sin(t) * 0.1 * w, home.y + (up + Math.sin(t * 1.7) * 0.06) * w, home.z + Math.cos(t * 0.8) * 0.07 * w);
        g.rotation.set(Math.sin(t * 0.9) * 0.9 * w, Math.sin(t * 0.6 + 1) * 1.4 * w, Math.cos(t * 0.7) * 0.7 * w);
      }
      const p = time - state.point,
        reach = p >= 0 ? smooth(0.1, 0.8, p) * (1 - smooth(6.5, 7.6, p)) : 0,
        drift = smooth(0.25, 1, dark);
      kid.root.position.y = SPOT.y + drift * (0.2 + Math.sin(time * 0.7) * 0.035);
      kid.root.rotation.set(
        drift * 0.12 * Math.sin(time * 0.5),
        -0.4 + reach * 0.85 + Math.sin(time * 0.31) * 0.05,
        drift * 0.1 * Math.sin(time * 0.43 + 1),
      );
      kid.arm.rotation.set(
        reach * 2.15 + drift * 0.5 + Math.sin(time * 2.2) * 0.05 * reach,
        0,
        0.05 + drift * 0.45 * (1 - reach) + reach * 0.12,
      );
      kid.head.rotation.set(
        0.24 + reach * 0.16 + drift * 0.12 + Math.sin(time * 0.4) * 0.05,
        Math.sin(time * 0.27) * 0.32 * (1 - reach),
        0,
      );
      lineMat.color.setRGB(1.5, 1.7, 2.3).multiplyScalar(p >= 0 ? smooth(0.6, 2, p) * (1 - smooth(8, 10.5, p)) : 0);
      cat.visible = p >= 0 && p < 10.6;

      const f = time - state.launch,
        flying = f >= 0 && f < 7.4;
      if (flying) {
        const u = smooth(0.5, 7.2, f) * 0.35 + Math.min(1, Math.max(0, (f - 0.5) / 6.7)) * 0.65;
        flight.getPointAt(Math.min(1, u), rocket.position);
        flight.getTangentAt(Math.min(1, u), tangent);
        const steady = Math.max(1 - smooth(0.05, 0.2, u), smooth(0.8, 0.95, u));
        lean.setFromUnitVectors(UP, tangent.lerp(UP, steady).normalize());
        rocket.quaternion.copy(lean);
        if (f < 0.5) rocket.position.x += Math.sin(time * 90) * 0.003;
        if (Math.random() < dt * 42) spark(rocket.position, 1, 0.014);
      } else {
        const w = smooth(0.12, 0.9, dark);
        rocket.position.set(PAD.x - 0.05 * w, PAD.y + w * (0.16 + Math.sin(time * 0.6) * 0.04), PAD.z);
        rocket.rotation.set(0, time * 0.3 * w, Math.sin(time * 0.4) * 0.35 * w);
      }
      jet.position.copy(rocket.position);
      jet.intensity = flying ? (0.5 + Math.random() * 0.25) * (1 - smooth(6.6, 7.4, f)) : 0;
      if ((last += dt) > (flying || dark > 0.02 || reach ? 0.1 : 0.5)) {
        last = 0;
        bulb.shadow.needsUpdate = level > 0.02;
      }
    },
  };
}
