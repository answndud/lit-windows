// 물고기가 사는 방: 어항을 두드리면 물고기가 모여들고, 불을 끄면 방 전체가 바닷속이 되어 어항 밖으로 헤엄쳐 나온다.
import * as THREE from 'three';
import { createFigure } from './figure.js';
import { NOISE, V, breathe, clock, random } from './stage.js';
import { fbm, noise, surface } from './surfaces.js';
import { add, box, fuse, lathe, rod, roomMaterials, std, tube } from './window.js';

const M = roomMaterials(),
  scene = new THREE.Scene(),
  rnd = random(91),
  HW = 1.65,
  LOW = -1.35,
  TOP = 1.48,
  BACK = -3.32,
  TAU = Math.PI * 2;
// 어항 안쪽의 범위
const T = { x: 0.05, l: -0.77, r: 0.87, b: -0.47, t: 0.27, back: -1.74, front: -1.13 },
  MZ = (T.back + T.front) / 2,
  LIGHT = V(T.x, 0.25, MZ);
const U = { time: clock, lit: { value: 1 }, dark: { value: 0 }, tapAt: { value: V(0, 0, -99) }, tapTime: { value: -99 } };

/* ---------- 물결에 일렁이는 빛 ---------- */
const CAUSTIC = `float caustic(vec2 p, float t) { p = mod(p * 6.2832, 6.2832) - 250.; vec2 i = p; float c = 1.; for (int n = 0; n < 4; n++) { float k = t * (1. - 3.2 / float(n + 1)); i = p + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x)); c += 1. / length(vec2(p.x / (sin(i.x + k) / .005), p.y / (cos(i.y + k) / .005))); } c = 1.17 - pow(c / 4., 1.4); return pow(abs(c), 8.); }`;
// 벽과 가구, 사람 위로 물결 빛이 흐른다. deep: 불을 껐을 때 바닷속 푸른빛이 도는 정도
const rippled = (material, power = 1, deep = 1) => {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { power: { value: power }, deep: { value: deep }, tank: { value: LIGHT } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz; vWN = mat3(modelMatrix) * normal;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vW, vWN; uniform float time, lit, dark, power, deep; uniform vec3 tank; ${CAUSTIC}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        { vec3 away = vW - tank; vec3 a = abs(normalize(vWN)); vec2 p = a.y > .6 ? vW.xz : a.x > .6 ? vW.zy : vW.xy; float wave = caustic(p * .42, time * .55 + 20.), near = 1. / (1. + dot(away, away) * .75);
        totalEmissiveRadiance += diffuseColor.rgb * power * (wave * near * lit * vec3(2.6, 6.6, 7.2) + (wave * vec3(.22, 1.3, 2.2) * smoothstep(-1.6, 1.3, vW.y) + vec3(.004, .018, .045)) * dark * deep); }`,
      );
  };
  return material;
};

/* ---------- 방 ---------- */
const plane = (w, h, m, x, y, z, rx, ry) => {
    const a = add(new THREE.PlaneGeometry(w, h), m, x, y, z, scene);
    a.rotation.set(rx, ry, 0);
    a.castShadow = false;
    return a;
  },
  DEEP = -BACK - 0.22,
  MID = (BACK - 0.22) / 2,
  MY = (LOW + TOP) / 2,
  paint = M.plaster;
paint.color.set('#5d7f99');
rippled(paint);
rippled(M.wood);
M.wood.color.set('#a08a80');
plane(HW * 2, TOP - LOW, paint, 0, MY, BACK, 0, 0);
for (const s of [-1, 1]) plane(DEEP, TOP - LOW, paint, s * HW, MY, MID, 0, (-s * Math.PI) / 2);
plane(HW * 2, DEEP, paint, 0, TOP, MID, Math.PI / 2, 0);
plane(HW * 2, DEEP, M.wood, 0, LOW, MID, -Math.PI / 2, 0);
await breathe();
// 물고기 그림
{
  const c = document.createElement('canvas');
  c.width = 200;
  c.height = 150;
  const g = c.getContext('2d');
  g.fillStyle = '#c9c2ac';
  g.fillRect(0, 0, 200, 150);
  g.fillStyle = g.strokeStyle = '#2c4a5e';
  g.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const x = 46 + (i % 2) * 74 + (i > 3 ? 20 : 0),
      y = 28 + Math.floor(i / 2) * 44;
    g.beginPath();
    g.ellipse(x, y, 25, 10, 0, 0, TAU);
    g.moveTo(x + 23, y);
    g.lineTo(x + 40, y - 11);
    g.lineTo(x + 36, y);
    g.lineTo(x + 40, y + 11);
    g.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  box(0.6, 0.46, 0.03, M.wood, -1.02, 0.78, BACK + 0.02, 0.004, scene);
  add(new THREE.PlaneGeometry(0.54, 0.4), rippled(std({ map, roughness: 0.9 })), -1.02, 0.78, BACK + 0.037, scene);
}
// 어항 받침장
const oak = rippled(M.wood.clone());
oak.color.set('#7a5a44');
box(1.86, 0.05, 0.78, oak, T.x, T.b - 0.095, MZ, 0.01, scene);
box(1.8, 0.76, 0.72, oak, T.x, T.b - 0.5, MZ, 0.012, scene);
for (const s of [-1, 1]) {
  box(0.86, 0.66, 0.02, oak, T.x + s * 0.445, T.b - 0.49, T.front + 0.06, 0.008, scene);
  add(new THREE.SphereGeometry(0.016, 14, 10), M.steel, T.x + s * 0.06, T.b - 0.3, T.front + 0.082, scene);
}

/* ---------- 어항 ---------- */
const black = std({ color: '#14171a', roughness: 0.42 }),
  W = T.r - T.l,
  D = T.front - T.back;
box(W + 0.05, 0.035, D + 0.05, black, T.x, T.b - 0.055, MZ, 0.005, scene);
box(W + 0.05, 0.07, D + 0.05, black, T.x, T.t + 0.085, MZ, 0.01, scene);
for (const x of [T.l - 0.012, T.r + 0.012])
  for (const z of [T.back, T.front]) box(0.012, T.t - T.b + 0.1, 0.012, black, x, (T.t + T.b) / 2, z, 0.002, scene);
const stripMat = new THREE.MeshBasicMaterial({ color: '#fff' }),
  strip = add(new THREE.BoxGeometry(W - 0.1, 0.012, 0.05), stripMat, T.x, T.t + 0.046, T.front - 0.035, scene);
strip.castShadow = false;
// 뒤판: 깊은 물빛과 위에서 내려오는 빛줄기
const seaMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader:
      'varying vec2 q; varying vec3 w; void main(){ q = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec2 q; varying vec3 w; uniform float time, lit, dark; ${NOISE} ${CAUSTIC} void main(){ float shaft = vn(vec2(q.x * 9. + (1. - q.y) * 1.6 + time * .10, time * .13)) * .6 + vn(vec2(q.x * 23. + (1. - q.y) * 3.5 - time * .16, 7.)) * .4; vec3 c = mix(vec3(.004, .055, .115), vec3(.035, .42, .52), pow(q.y, 1.6)); c += vec3(.12, .46, .48) * smoothstep(.45, .9, shaft) * q.y * .7; c += vec3(.10, .36, .38) * caustic(w.xy * .9, time * .6) * .22;
 vec3 n = vec3(.002, .010, .030) + vec3(.004, .035, .07) * q.y * (.6 + shaft); gl_FragColor = vec4(c * lit + n * dark, 1.); }`,
  }),
  sea = add(new THREE.PlaneGeometry(W, T.t - T.b + 0.1), seaMat, T.x, (T.t + T.b) / 2, T.back + 0.003, scene);
sea.castShadow = false;
// 앞유리와 물: 물속의 뿌연 빛, 두드린 자리에서 번지는 고리, 가장자리의 반사
const paneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: U,
    vertexShader:
      'varying vec2 q; varying vec3 w; void main(){ q = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec2 q; varying vec3 w; uniform float time, lit, dark, tapTime; uniform vec3 tapAt; ${NOISE} void main(){ float shaft = vn(vec2(q.x * 13. + (1. - q.y) * 2.6 + time * .14, 3. + time * .1)); vec2 e = min(q, 1. - q) * vec2(${(W + 0.02).toFixed(2)}, ${(T.t - T.b + 0.1).toFixed(2)}); float rim = smoothstep(.012, .0, min(e.x, e.y)); vec3 c = vec3(.03, .21, .25) * (.25 + .75 * q.y * q.y) * (.55 + .9 * smoothstep(.4, .9, shaft)) * lit;
 float age = time - tapTime, r = distance(w.xy, tapAt.xy), wave = age > 0. && age < 1.6 ? (smoothstep(.028, 0., abs(r - age * .42)) + .6 * smoothstep(.02, 0., abs(r - age * .26))) * exp(-age * 2.6) : 0.; float top = w.y - ${T.t.toFixed(2)} + sin(w.x * 21. + time * 1.7) * .0022 + sin(w.x * 47. - time * 2.3) * .0012, line = smoothstep(.007, 0., abs(top));
 c += vec3(.35, .8, .85) * rim * (lit * .5 + dark * .05) + vec3(.5, 1.1, 1.2) * wave * (.35 + .65 * lit) + vec3(.6, 1.2, 1.2) * line * (lit + .06 * dark); float shine = smoothstep(.06, 0., abs(q.x - q.y * .22 - .10)) + smoothstep(.02, 0., abs(q.x - q.y * .22 - .19)); c += vec3(.02, .035, .04) * shine * lit; gl_FragColor = vec4(c, .10 * lit + .04); }`,
  }),
  pane = add(new THREE.PlaneGeometry(W + 0.02, T.t - T.b + 0.1), paneMat, T.x, (T.t + T.b) / 2, T.front, scene);
pane.castShadow = pane.receiveShadow = false;
for (const s of [-1, 1]) {
  const side = add(new THREE.PlaneGeometry(D, T.t - T.b + 0.1), M.glass, T.x + s * (W / 2 + 0.01), (T.t + T.b) / 2, MZ, scene);
  side.rotation.y = (s * Math.PI) / 2;
  side.castShadow = false;
}
/* 모래, 돌, 나무, 보물 상자 */
const sand = rippled(
  std({
    ...surface(
      256,
      2.5,
      (u, v) => noise(u, v, 110, 3) * 0.6 + fbm(u, v, 7, 3, 2) * 0.6,
      (u, v, h) => {
        const g = noise(u, v, 128, 9);
        return [0.66 + h * 0.24 + g * 0.1, 0.55 + h * 0.24 + g * 0.08, 0.38 + h * 0.22 + g * 0.06, 0.95];
      },
    ),
  }),
  0.9,
  1.4,
);
await breathe();
const hill = (x, z) => -0.385 + 0.045 * Math.sin(x * 4.2 + 1) + 0.03 * Math.sin(z * 9 + x * 3) - (z - T.back) * 0.09;
{
  const g = new THREE.PlaneGeometry(W, D, 48, 18);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i) + T.x, p.getZ(i) + MZ));
  g.computeVertexNormals();
  add(g, sand, T.x, 0, MZ, scene).castShadow = false;
  // 앞유리에 비치는 모래의 단면
  const f = new THREE.PlaneGeometry(W, 0.12, 48, 1),
    q = f.attributes.position;
  for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) > 0 ? hill(q.getX(i) + T.x, T.front) : T.b - 0.04);
  f.computeVertexNormals();
  add(f, sand, T.x, 0, T.front - 0.004, scene).castShadow = false;
}
const rockMat = rippled(
    std({
      ...surface(
        192,
        5,
        (u, v) => fbm(u, v, 7, 5, 4),
        (u, v, h) => {
          const moss = Math.max(0, Math.min(1, (fbm(u, v, 5, 3, 8) - 0.52) * 7));
          return [0.27 + h * 0.3 - moss * 0.12, 0.28 + h * 0.3 + moss * 0.05, 0.3 + h * 0.28 - moss * 0.16, 0.8];
        },
      ),
    }),
    0.8,
  ),
  rock = (x, z, r, sy, seed) => {
    const g = new THREE.IcosahedronGeometry(r, 5),
      p = g.attributes.position,
      v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k =
        1 +
        0.22 * Math.sin(v.x * (5 / r) * 0.6 + seed) * Math.cos(v.y * (4 / r) * 0.7 + seed * 2) +
        0.12 * Math.sin((v.z * 7) / r + seed * 3 + v.x * 20);
      p.setXYZ(i, v.x * k, v.y * k * sy, v.z * k);
    }
    g.computeVertexNormals();
    add(g, rockMat, x, hill(x, z) + r * sy * 0.45, z, scene);
  };
for (const [x, z, r, sy, seed] of [
  [0.52, -1.5, 0.15, 0.95, 1],
  [0.68, -1.42, 0.1, 0.8, 4],
  [0.4, -1.36, 0.06, 0.7, 8],
  [-0.55, -1.52, 0.11, 0.85, 2],
  [-0.42, -1.42, 0.06, 0.75, 6],
])
  rock(x, z, r, sy, seed);
const drift = rippled(std({ color: '#5b3d28', roughness: 0.9 }));
for (const [pts, r] of [
  [
    [
      [-0.62, -0.36, -1.5],
      [-0.42, -0.24, -1.48],
      [-0.24, -0.1, -1.55],
      [-0.12, 0.05, -1.5],
    ],
    0.024,
  ],
  [
    [
      [-0.36, -0.2, -1.5],
      [-0.36, -0.06, -1.44],
      [-0.44, 0.06, -1.42],
    ],
    0.015,
  ],
  [
    [
      [-0.26, -0.12, -1.54],
      [-0.12, -0.12, -1.6],
      [0.02, -0.06, -1.6],
    ],
    0.013,
  ],
])
  tube(
    pts.map(p => V(...p)),
    r,
    drift,
    scene,
    24,
    9,
  );
// 산호
for (const [x, z, c, h] of [
  [0.62, -1.36, '#e0506a', 0.17],
  [0.3, -1.58, '#e8883a', 0.2],
]) {
  const m = rippled(std({ color: c, roughness: 0.7 }), 0.9),
    grow = (a, dir, l, r, n) => {
      const b = a.clone().addScaledVector(dir, l);
      tube(
        [
          a,
          a
            .clone()
            .lerp(b, 0.5)
            .add(V((rnd() - 0.5) * l * 0.2, 0, 0)),
          b,
        ],
        r,
        m,
        scene,
        5,
        7,
      );
      add(new THREE.SphereGeometry(r * 1.05, 8, 6), m, b.x, b.y, b.z, scene);
      if (n)
        for (const s of [-1, 1])
          grow(
            b,
            dir
              .clone()
              .add(V(s * (0.4 + rnd() * 0.3), 0.15, (rnd() - 0.5) * 0.6))
              .normalize(),
            l * 0.72,
            r * 0.8,
            n - 1,
          );
    };
  grow(V(x, hill(x, z) - 0.01, z), V(0, 1, 0), h * 0.36, 0.013, 3);
}
const CHEST = V(0.1, hill(0.1, -1.3) + 0.045, -1.3),
  chest = new THREE.Group(),
  lid = new THREE.Group(),
  gold = std({ color: '#d9a53a', metalness: 0.85, roughness: 0.3, envMapIntensity: 2 });
{
  const wood = rippled(std({ color: '#7a4526', roughness: 0.75 }));
  box(0.17, 0.08, 0.11, wood, 0, 0, 0, 0.006, chest);
  for (const x of [-0.055, 0.055]) box(0.014, 0.084, 0.115, gold, x, 0, 0, 0.002, chest);
  add(new THREE.SphereGeometry(0.05, 16, 8), gold, 0, 0.03, 0, chest).scale.set(1.35, 0.5, 0.8);
  const arch = add(new THREE.CylinderGeometry(0.055, 0.055, 0.17, 20, 1, false, 0, Math.PI), wood, 0, 0, 0.055, lid);
  arch.rotation.z = Math.PI / 2;
  for (const x of [-0.055, 0.055]) {
    const b = add(new THREE.CylinderGeometry(0.0575, 0.0575, 0.014, 20, 1, false, 0, Math.PI), gold, x, 0, 0.055, lid);
    b.rotation.z = Math.PI / 2;
  }
  box(0.022, 0.026, 0.008, gold, 0, 0, 0.112, 0.002, lid);
  lid.position.set(0, 0.042, -0.055);
  chest.add(lid);
  chest.position.copy(CHEST);
  chest.rotation.set(0.04, 0.35, 0.07);
  fuse(lid);
  fuse(chest, [lid]);
  scene.add(chest);
}
await breathe();

/* ---------- 물풀: 리본 하나를 백 번 넘게 복제한다 ---------- */
const GRASS = 170,
  O = new THREE.Object3D(),
  blade = new THREE.PlaneGeometry(1, 1, 2, 10);
blade.translate(0, 0.5, 0);
{
  const p = blade.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) * Math.min(1, 0.55 + y * 1.2) * Math.max(0, 1 - y ** 2.2) ** 0.8);
    p.setZ(i, Math.abs(p.getX(i)) * 0.35);
  }
  blade.computeVertexNormals();
}
const grassMat = std({ color: '#fff', roughness: 0.5, side: THREE.DoubleSide });
grassMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float time; varying float vTall;')
    .replace(
      '#include <begin_vertex>',
      `vec3 transformed = position; vTall = position.y; float ph = instanceMatrix[3].x * 6. + instanceMatrix[3].z * 11., k = position.y * position.y; transformed.z += k * (sin(time * .8 + ph) * .16 + sin(time * 1.7 + ph * 2. + position.y * 3.) * .05); transformed.x += k * sin(time * .6 + ph * 1.3 + position.y * 2.) * .9;`,
    );
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float time, lit, dark; varying float vTall;')
    .replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (lit * (.06 + .26 * vTall * vTall) + dark * (.03 + 1.1 * pow(vTall, 3.) * (.7 + .3 * sin(time * .9 + vTall * 5.))) * vec3(.4, 1.6, 1.5));',
    );
};
const grass = new THREE.InstancedMesh(blade, grassMat, GRASS);
for (let i = 0; i < GRASS; i++) {
  const [cx, cz, tall, wide, hue, spread] = [
      [-0.68, -1.62, 0.55, 0.02, 0.27, 0.09],
      [0.76, -1.62, 0.52, 0.022, 0.3, 0.1],
      [-0.2, -1.66, 0.4, 0.015, 0.24, 0.12],
      [0.44, -1.67, 0.44, 0.017, 0.33, 0.14],
      [-0.66, -1.28, 0.2, 0.026, 0.95, 0.08],
      [0.78, -1.27, 0.22, 0.026, 0.93, 0.07],
      [-0.2, -1.25, 0.085, 0.009, 0.28, 0.18],
      [0.42, -1.22, 0.08, 0.009, 0.26, 0.16],
    ][i % 8],
    a = rnd() * TAU,
    x = Math.min(T.r - 0.03, Math.max(T.l + 0.03, cx + Math.cos(a) * spread * Math.sqrt(rnd()))),
    z = Math.min(T.front - 0.05, Math.max(T.back + 0.05, cz + Math.sin(a) * spread * 0.6 * Math.sqrt(rnd())));
  O.position.set(x, hill(x, z) - 0.01, z);
  O.rotation.set(0, rnd() * TAU, 0);
  O.scale.set(wide * (0.8 + rnd() * 0.5), tall * (0.6 + rnd() * 0.55), tall * 0.4);
  O.updateMatrix();
  grass.setMatrixAt(i, O.matrix);
  grass.setColorAt(i, new THREE.Color().setHSL(hue + (rnd() - 0.5) * 0.05, 0.62, 0.24 + rnd() * 0.16));
}
grass.castShadow = grass.receiveShadow = false;
grass.frustumCulled = false;
scene.add(grass);

/* ---------- 물고기: 몸은 하나, 무늬와 크기는 저마다 다르다 ---------- */
// 머리가 +x, 길이 1
function fishShape() {
  const p = [],
    uv = [],
    index = [],
    N = 18,
    R = 12;
  const high = u => 0.235 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.9)), 0.8) + 0.018;
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= R; j++) {
      const u = i / N,
        a = (j / R) * TAU,
        h = high(u);
      p.push(0.5 - u * 0.86, Math.sin(a) * h, Math.cos(a) * h * (0.46 - u * 0.16));
      uv.push(u, Math.sin(a) * 0.5 + 0.5);
      if (i < N && j < R) {
        const k = i * (R + 1) + j;
        index.push(k, k + 1, k + R + 1, k + 1, k + R + 2, k + R + 1);
      }
    }
  // 지느러미는 얇은 판. u > 1이면 지느러미로 칠한다
  const fin = pts => {
    const base = p.length / 3;
    for (const [x, y, z, k] of pts) {
      p.push(x, y, z);
      uv.push(1.1 + k, 0.5);
    }
    for (let i = 0; i + 2 < pts.length; i += 2) index.push(base + i, base + i + 1, base + i + 2, base + i + 1, base + i + 3, base + i + 2);
  };
  const tail = [];
  for (let i = 0; i <= 8; i++) {
    const s = i / 4 - 1;
    tail.push([-0.33, s * 0.035, 0, 0], [-0.52 - Math.abs(s) * 0.19, s * 0.27, 0, 1]);
  }
  fin(tail);
  const back = [],
    belly = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8,
      x = 0.2 - u * 0.44;
    back.push(
      [x, high(0.35 + u * 0.5) * 0.93, 0, 0],
      [x - 0.07 - u * 0.05, high(0.35 + u * 0.5) + 0.16 * Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.75)), 0, 1],
    );
    const v = -0.02 - u * 0.24;
    belly.push(
      [v, -high(0.6 + u * 0.27) * 0.93, 0, 0],
      [v - 0.08, -high(0.6 + u * 0.27) - 0.13 * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.72)), 0, 1],
    );
  }
  fin(back);
  fin(belly);
  for (const s of [-1, 1])
    fin([
      [0.17, 0.0, s * 0.1, 0],
      [0.17, -0.07, s * 0.095, 0],
      [0.03, 0.03, s * 0.2, 1],
      [0.02, -0.11, s * 0.19, 1],
    ]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
// 0 흰줄무늬 주황, 1 노랑, 2 네온, 3 빨강, 4 파랑과 노랑
const KINDS = [
  { n: 5, size: 0.15, high: 1, v: 0.13 },
  { n: 4, size: 0.17, high: 1.45, v: 0.1 },
  { n: 13, size: 0.075, high: 0.72, v: 0.2 },
  { n: 3, size: 0.14, high: 0.9, v: 0.12 },
  { n: 3, size: 0.185, high: 1.3, v: 0.09 },
];
const fishes = KINDS.flatMap((k, kind) =>
    Array.from({ length: k.n }, () => ({
      kind,
      size: k.size * (0.82 + rnd() * 0.36),
      high: k.high,
      cruise: k.v * (0.8 + rnd() * 0.5),
      at: V(T.l + 0.1 + rnd() * (W - 0.2), -0.2 + rnd() * 0.36, T.back + 0.12 + rnd() * (D - 0.24)),
      vel: V(rnd() < 0.5 ? -0.1 : 0.1, 0, 0),
      goal: V(0, 0, 0),
      until: 0,
      phase: rnd() * TAU,
      beat: rnd() * TAU,
      turn: rnd() < 0.5 ? 0 : Math.PI,
      home: true,
    })),
  ),
  fishGeo = fishShape();
fishGeo.setAttribute(
  'kind',
  new THREE.InstancedBufferAttribute(
    Float32Array.from(fishes, f => f.kind),
    1,
  ),
);
const beat = new THREE.InstancedBufferAttribute(new Float32Array(fishes.length), 1);
fishGeo.setAttribute('beat', beat);
const fishMat = std({ color: '#fff', roughness: 0.32, side: THREE.DoubleSide });
fishMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float kind, beat; varying float vKind; varying vec2 vF; varying vec3 vO;')
    .replace(
      '#include <begin_vertex>',
      'vec3 transformed = position; vKind = kind; vF = uv; vO = position; float bend = .5 - position.x; transformed.z += sin(beat - bend * 3.6) * bend * bend * .20; if (uv.x > 1.05 && abs(position.z) > .05) transformed.y += sin(beat * .8) * .05 * (uv.x - 1.1);',
    );
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>\nuniform float time, lit, dark; varying float vKind; varying vec2 vF; varying vec3 vO; ${NOISE}`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float x = vO.x, y = vO.y, fin = step(1.05, vF.x), scale_ = vn(vec2(x * 46., y * 60.)) * .25 + .85; vec3 c, g;
      if (vKind < .5) { c = vec3(1., .24, .02); float w = smoothstep(.05, .035, abs(x - .22 - y * y * 1.5)) + smoothstep(.055, .04, abs(x + .04 + y * y)) + smoothstep(.03, .02, abs(x + .27)); float k = smoothstep(.075, .06, abs(x - .22 - y * y * 1.5)) + smoothstep(.08, .065, abs(x + .04 + y * y)) + smoothstep(.05, .035, abs(x + .27)); c = mix(c, vec3(.02), clamp(k, 0., 1.) * (1. - fin)); c = mix(c, vec3(.95), clamp(w, 0., 1.) * (1. - fin)); g = vec3(1., .32, .05); }
      else if (vKind < 1.5) { c = vec3(1., .72, .03) * (.85 + .3 * smoothstep(-.2, .2, y)); g = vec3(1., .75, .12); }
      else if (vKind < 2.5) { float l = smoothstep(.075, .045, abs(y - .045)); c = mix(vec3(.18, .24, .26), vec3(.85, .05, .04), smoothstep(.02, -.03, y) * smoothstep(.12, .0, x)); c = mix(c, vec3(.05, .75, 1.), l * (1. - fin)); g = vec3(.08, .75, 1.); }
      else if (vKind < 3.5) { c = mix(vec3(.85, .04, .03), vec3(.95, .45, .30), smoothstep(-.06, -.2, y)); g = vec3(1., .12, .22); }
      else { c = mix(vec3(.02, .12, .85), vec3(1., .72, .05), smoothstep(-.22, -.30, x)); c = mix(c, vec3(.01, .015, .07), (1. - fin) * smoothstep(.055, .03, abs(length(vec2(x + .04, (y - .02) * 1.5)) - .19))); g = vec3(.18, .38, 1.); }
      c *= mix(scale_, .75 + .35 * sin(vO.x * 90. + vO.y * 130.) * .5, fin); float eye = distance(vec2(x, y), vec2(.375, .035)); c = mix(c, vec3(.9, .85, .7), smoothstep(.040, .034, eye) * (1. - fin)); c = mix(c, vec3(.004), smoothstep(.026, .02, eye) * (1. - fin)); diffuseColor.rgb = c;`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += c * .30 * lit + g * dark * (fin * .55 + .16 + .5 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.)) * smoothstep(.018, .03, eye);',
    );
};
const shoal = new THREE.InstancedMesh(fishGeo, fishMat, fishes.length);
shoal.frustumCulled = false;
shoal.castShadow = shoal.receiveShadow = false;
scene.add(shoal);
await breathe();

/* ---------- 해파리: 불을 끄면 바닥에서 떠오른다 ---------- */
const JELLIES = 5,
  bell = new THREE.SphereGeometry(1, 32, 14, 0, TAU, 0, Math.PI * 0.56),
  arms = new THREE.PlaneGeometry(1, 1, 1, 18);
arms.translate(0, -0.5, 0);
const jellyMat = tentacle =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: U,
    vertexShader: `uniform float time, dark; varying vec3 n, e; varying float h, ph; void main(){ ph = instanceMatrix[3].x * 3. + instanceMatrix[3].z * 7.; vec3 p = position; float beat = sin(time * 1.5 + ph); ${
      tentacle
        ? 'h = -p.y; p.x *= (1. - h * .75); p.x += sin(time * 1.5 + ph - h * 5.) * .16 * h; p.z += cos(time * 1.1 + ph - h * 4.) * .12 * h; p.y *= 1. + .08 * beat;'
        : 'h = p.y; float rim = smoothstep(.6, -.2, p.y); p.xz *= 1. + beat * .13 * rim + .04 * rim * sin(atan(p.z, p.x) * 8.); p.y *= .8 - beat * .07;'
    } mat4 m = modelMatrix * instanceMatrix; n = normalize(mat3(m) * normal); vec4 w = m * vec4(p, 1.); e = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float time, dark; varying vec3 n, e; varying float h, ph; void main(){ vec3 tint = mix(vec3(.16, .5, 1.), vec3(.85, .3, .95), .5 + .5 * sin(ph * 5.)); float a = ${
      tentacle ? '(1. - h) * .30' : '.06 + .75 * pow(1. - abs(dot(normalize(n), e)), 2.2) + .25 * smoothstep(.75, 1., h)'
    }; gl_FragColor = vec4(tint * a * dark, 1.); }`,
  });
const bells = new THREE.InstancedMesh(bell, jellyMat(false), JELLIES),
  strings = new THREE.InstancedMesh(arms, jellyMat(true), JELLIES * 7),
  jellies = Array.from({ length: JELLIES }, (_, i) => ({
    x: [-1.05, 0.9, -0.35, 0.35, 1.2][i],
    z: [-0.8, -0.75, -2.4, -0.6, -2.2][i],
    r: [0.11, 0.085, 0.15, 0.06, 0.12][i],
    phase: i * 0.21,
  }));
for (const m of [bells, strings]) {
  m.frustumCulled = false;
  scene.add(m);
}

/* ---------- 물방울, 먹이 ---------- */
const BUBBLES = 110,
  bubbleGeo = new THREE.InstancedBufferGeometry();
{
  const p = new THREE.PlaneGeometry(2, 2);
  bubbleGeo.index = p.index;
  bubbleGeo.attributes.position = p.attributes.position;
  bubbleGeo.instanceCount = BUBBLES;
}
const born = new THREE.InstancedBufferAttribute(new Float32Array(BUBBLES * 4).fill(-99), 4),
  FREE = 40; // 앞의 FREE개는 상자나 물고기에서 그때그때 나온다
bubbleGeo.setAttribute('born', born);
bubbleGeo.setAttribute(
  'seed',
  new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: BUBBLES * 4 }, (_, i) => (i % 4 === 3 ? (i < FREE * 4 ? 0 : i < FREE * 4 + 120 ? 1 : 2) : rnd())),
    4,
  ),
);
const bubbles = new THREE.Mesh(
  bubbleGeo,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: U,
    vertexShader: `attribute vec4 born, seed; uniform float time, lit, dark; varying vec2 q; varying float a; void main(){ q = position.xy; vec3 p; float r = .003 + .006 * seed.x * seed.x; a = lit + dark * .35; float top = ${T.t.toFixed(2)};
 if (seed.w < .5) { float t = time - born.w; p = born.xyz; p.y += t * (.16 + r * 9.); if (t < 0. || t > 9. || p.y > mix(top, 1.4, step(.5, dark))) a = 0.; }
 else if (seed.w < 1.5) { float f = fract(time * (.17 + seed.y * .07) + seed.z); p = vec3(-.52 + (seed.x - .5) * .03 * f, mix(-.36, top, f), -1.62); r *= .7; }
 else { float f = fract(time * (.06 + seed.y * .05) + seed.z); p = vec3((seed.x - .5) * 3., mix(-1.2, 1.4, f), -.35 - seed.y * 2.6); r = .006 + .014 * seed.z * seed.z; a = dark * .8 * smoothstep(0., .1, f); }
 p.x += sin(time * 5. + seed.y * 40. + p.y * 9.) * r * 1.2; vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * r; gl_Position = a > 0. ? projectionMatrix * v : vec4(2., 2., 2., 1.); }`,
    fragmentShader:
      'varying vec2 q; varying float a; void main(){ float r = length(q); if (r > 1.) discard; float edge = smoothstep(.55, .95, r) * smoothstep(1., .92, r), dot_ = smoothstep(.3, .0, length(q - vec2(-.35, .4))); gl_FragColor = vec4(vec3(.5, .95, 1.) * (edge * .8 + dot_ * 1.6 + .05) * a, 1.); }',
  }),
);
bubbles.frustumCulled = false;
scene.add(bubbles);
let blown = 0;
const blow = (p, n, spread) => {
  for (let i = 0; i < n; i++)
    born.setXYZW(
      blown++ % FREE,
      p.x + (Math.random() - 0.5) * spread,
      p.y,
      p.z + (Math.random() - 0.5) * spread,
      clock.value + Math.random() * n * 0.05,
    );
  born.needsUpdate = true;
};
const FLAKES = 16,
  flakes = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.0075, 6),
    std({ color: '#f0a050', roughness: 0.8, side: THREE.DoubleSide, emissive: '#c05a20', emissiveIntensity: 0.5 }),
    FLAKES,
  ),
  meals = Array.from({ length: FLAKES }, () => ({ at: V(0, 9, 0), left: false, phase: rnd() * TAU }));
flakes.frustumCulled = false;
flakes.castShadow = false;
scene.add(flakes);

/* ---------- 창가의 물건 ---------- */
const SHELF = -0.585;
box(1.9, 0.03, 0.26, M.wood, 0, SHELF - 0.015, -0.36, 0.008, scene);
const tin = new THREE.Group(),
  TIN = V(0.68, SHELF, -0.38);
{
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 32), std({ color: '#d8752a', roughness: 0.35 }), 0, 0.06, 0, tin);
  add(new THREE.CylinderGeometry(0.0455, 0.0455, 0.05, 32, 1, true), std({ color: '#efe6cf', roughness: 0.5 }), 0, 0.06, 0, tin);
  add(new THREE.CylinderGeometry(0.047, 0.047, 0.018, 32), std({ color: '#f0ece0', roughness: 0.4 }), 0, 0.126, 0, tin);
  // 이름표의 물고기
  const s = new THREE.Shape();
  s.ellipse(0, 0, 0.017, 0.009, 0, TAU);
  const f = new THREE.Shape([new THREE.Vector2(-0.014, 0), new THREE.Vector2(-0.027, 0.01), new THREE.Vector2(-0.027, -0.01)]);
  add(new THREE.ShapeGeometry([s, f]), std({ color: '#1f5f86', roughness: 0.6 }), 0, 0.06, 0.0462, tin);
  fuse(tin);
  tin.position.copy(TIN);
  scene.add(tin);
}
// 소라와 조개, 작은 화분
{
  const shell = std({ color: '#e6c4a8', roughness: 0.45 });
  for (let i = 0; i < 22; i++) {
    const k = i / 22,
      a = k * TAU * 2.6,
      r = 0.03 * (1 - k * 0.82);
    add(
      new THREE.SphereGeometry(r * 0.72, 12, 8),
      shell,
      0.4 + Math.cos(a) * r * 0.75 + k * 0.06,
      SHELF + 0.032 + Math.sin(a) * r * 0.55 + k * 0.012,
      -0.36 + 0.01 * k,
      scene,
    );
  }
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++)
    star[i ? 'lineTo' : 'moveTo'](Math.cos((i / 10) * TAU) * (i % 2 ? 0.018 : 0.045), Math.sin((i / 10) * TAU) * (i % 2 ? 0.018 : 0.045));
  const g = add(
    new THREE.ExtrudeGeometry(star, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.005, bevelSegments: 2 }),
    std({ color: '#d8713f', roughness: 0.85 }),
    0.22,
    SHELF + 0.006,
    -0.33,
    scene,
  );
  g.rotation.x = -Math.PI / 2;
  g.castShadow = false;
}

/* ---------- 어항을 바라보는 사람 ---------- */
const friend = createFigure({ shirt: '#cbb08a', pants: '#2c3440', hair: '#2a1a14', bun: true }),
  SEAT = V(-1.08, -0.62, -1.32);
friend.root.position.copy(SEAT);
friend.root.rotation.y = -1.42;
scene.add(friend.root);
friend.root.traverse(o => o.isMesh && rippled(o.material, 0.7));
fuse(friend.root, [friend.head, friend.arm]);
fuse(friend.head);
fuse(friend.arm);
add(new THREE.CylinderGeometry(0.19, 0.17, 0.05, 32), oak, SEAT.x, SEAT.y - 0.2, SEAT.z, scene);
for (let i = 0; i < 4; i++) {
  const a = (i / 4) * TAU + 0.4;
  rod(
    V(SEAT.x + Math.cos(a) * 0.12, SEAT.y - 0.22, SEAT.z + Math.sin(a) * 0.12),
    V(SEAT.x + Math.cos(a) * 0.17, LOW, SEAT.z + Math.sin(a) * 0.17),
    0.013,
    oak,
    scene,
  );
}

/* ---------- 조명 ---------- */
const bulb = new THREE.PointLight('#8fe6ff', 4.5, 9, 1.5);
bulb.position.copy(LIGHT);
bulb.castShadow = true;
bulb.shadow.mapSize.set(512, 512);
bulb.shadow.bias = -0.002;
bulb.shadow.normalBias = 0.02;
bulb.shadow.radius = 6;
bulb.shadow.camera.near = 0.04;
scene.add(bulb);
const glowOf = (color, x, y, z, reach) => {
  const l = new THREE.PointLight(color, 0, reach, 1.4);
  l.position.set(x, y, z);
  scene.add(l);
  return l;
};
const front = glowOf('#6fd8f0', 0.05, -0.05, -0.92, 3.2),
  dusk = glowOf('#ffcfa8', -0.3, 0.5, 0.3, 2.6),
  abyss = glowOf('#2f7dff', 0, 1, -1.2, 5);
fuse(scene, [chest, tin, friend.root, sea, pane, strip, grass, shoal, bells, strings, bubbles, flakes]);

/* ---------- 움직임 ---------- */
const state = { lamp: true, tap: -99, feed: -99, chest: -99 },
  tint = V(0.4, 0.95, 1),
  day = V(0.4, 0.95, 1),
  night = V(0.15, 0.5, 1),
  hit = V(0, 0, 0),
  glassPlane = new THREE.Plane(V(0, 0, 1), -T.front),
  air = new THREE.Plane(V(0, 0, 1), 0.9),
  push = V(0, 0, 0),
  tmp = V(0, 0, 0),
  smooth = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
let level = 1,
  dark = 0,
  last = 0,
  open = 0,
  hushed = null;
const inTank = f => {
  const m = f.size * 0.55;
  f.at.x = Math.min(T.r - m, Math.max(T.l + m, f.at.x));
  f.at.z = Math.min(T.front - m * 0.55, Math.max(T.back + m * 0.55, f.at.z));
  f.at.y = Math.min(T.t - 0.05, Math.max(hill(f.at.x, f.at.z) + f.size * 0.3 * f.high, f.at.y));
};
function swim(f, time, dt, wild) {
  const called = time - state.tap < 5.2 && time > state.tap + (f.phase % 0.5);
  let speed = f.cruise * (wild ? 1.7 : 1);
  const meal = meals.reduce((b, m) => (m.left && (!b || m.at.distanceToSquared(f.at) < b.at.distanceToSquared(f.at)) ? m : b), null);
  if (meal && f.home && !wild) {
    f.goal.copy(meal.at);
    speed *= 2.6;
    if (f.at.distanceTo(meal.at) < f.size * 0.6) meal.left = false;
  } else if (called) {
    const r = 0.1 + (f.phase / TAU) * 0.24,
      a = time * 0.9 + f.phase * 3;
    f.goal.set(
      U.tapAt.value.x + Math.cos(a) * r,
      U.tapAt.value.y + Math.sin(a) * r * 0.75,
      U.tapAt.value.z - 0.05 - (f.phase / TAU) * 0.12,
    );
    speed *= 2.3;
  } else if (time > f.until || f.at.distanceTo(f.goal) < 0.07) {
    f.until = time + 3 + Math.random() * 5;
    if (wild)
      f.goal.set(
        (Math.random() - 0.5) * 2.5,
        -0.55 + Math.random() * 1.35,
        Math.random() < 0.8 ? -0.45 - Math.random() * 0.6 : -1.9 - Math.random(),
      );
    else f.goal.set(T.l + Math.random() * W, -0.3 + Math.random() * 0.5, T.back + 0.08 + Math.random() * (D - 0.16));
    // 네온은 떼를 지어 다닌다
    if (f.kind === 2 && f !== fishes[9])
      f.goal.copy(fishes[9].goal).add(tmp.set((Math.random() - 0.5) * 0.26, (Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.12));
  }
  push.subVectors(f.goal, f.at);
  const far = push.length();
  push.multiplyScalar(Math.min(speed, far * 2.4) / (far || 1));
  push.y += Math.sin(time * 0.9 + f.phase) * 0.012;
  for (const o of fishes) {
    if (o === f) continue;
    const d = tmp.subVectors(f.at, o.at).length(),
      want = (f.size + o.size) * 0.42;
    if (d < want) push.addScaledVector(tmp, ((want - d) / (d + 1e-3)) * 0.9);
  }
  f.vel.lerp(push, 1 - Math.exp(-dt * 2.6));
  f.at.addScaledVector(f.vel, dt);
  // 불을 켜면 저마다 어항으로 돌아온다
  const inside = f.at.x > T.l && f.at.x < T.r && f.at.y > T.b && f.at.y < T.t && f.at.z > T.back && f.at.z < T.front;
  if (wild) f.home = false;
  else if (inside) f.home = true;
  if (f.home) inTank(f);
  const pace = f.vel.length();
  f.beat += dt * (3.2 + (pace / f.size) * 9);
  if (Math.hypot(f.vel.x, f.vel.z) > 0.012) {
    const want = Math.atan2(-f.vel.z, f.vel.x),
      d = Math.atan2(Math.sin(want - f.turn), Math.cos(want - f.turn));
    f.turn += d * (1 - Math.exp(-dt * 3.4));
  }
}
const settle = (time, dt) => {
  fishes.forEach((f, i) => {
    O.position.copy(f.at);
    O.rotation.set(0, f.turn, Math.max(-0.5, Math.min(0.5, f.vel.y * 2.6)), 'YZX');
    O.scale.set(f.size, f.size * f.high, f.size);
    O.updateMatrix();
    shoal.setMatrixAt(i, O.matrix);
    beat.setX(i, f.beat);
  });
  shoal.instanceMatrix.needsUpdate = beat.needsUpdate = true;
};

export function createRoom(sound) {
  const NOTES = [523, 587, 659, 784, 880, 1047, 1175],
    drip = (n, delay = 0, gain = 0.02) => {
      sound.tone(NOTES[n % 7], { gain, attack: 0.012, decay: 1.7, delay });
      sound.tone(NOTES[n % 7] * 2.76, { gain: gain * 0.12, attack: 0.004, decay: 0.35, delay });
    },
    bloop = (delay = 0, gain = 0.016) => {
      const f = 260 + Math.random() * 520;
      sound.tone(f, { gain, attack: 0.008, decay: 0.07 + Math.random() * 0.06, to: f * (1.7 + Math.random() * 0.6), delay });
    };
  const call = p => {
    U.tapAt.value.copy(p);
    U.tapTime.value = clock.value;
    state.tap = clock.value;
    for (const d of [0, 0.16]) {
      sound.puff(1500, { gain: 0.05, decay: 0.03, q: 2, delay: d });
      sound.tone(410, { gain: 0.03, attack: 0.002, decay: 0.09, delay: d });
    }
    for (let i = 0; i < 5; i++) bloop(0.4 + i * 0.13, 0.01);
  };
  return {
    scene,
    state,
    bulb,
    fishes,
    probeAt: V(0, 0.45, -0.85),
    hidden: [shoal, pane, bubbles, flakes, bells, strings],
    bulbAt: V(T.x, 0, T.front),
    tint,
    spill: ['#59d8f0', 1.7, 0, 0.1],
    steaming: true,
    fog: 100,
    street: [-4.4, 2.6, 2.2, 0.3, -0.5, 26],
    near: [0.05, -0.08],
    get lamp() {
      return level;
    },
    get haze() {
      return level * 0.3 + dark * 0.12;
    },
    get dark() {
      return dark;
    },
    zones: [
      ['lamp', T.x, T.t + 0.085, T.front, 0.86, 0.045, 0.06],
      ['food', TIN.x, TIN.y + 0.07, TIN.z, 0.075, 0.1, 0.06],
      ['chest', CHEST.x, CHEST.y + 0.03, CHEST.z, 0.12, 0.08, 0.08],
      ['friend', SEAT.x, SEAT.y + 0.35, SEAT.z, 0.19, 0.42, 0.16],
    ],
    labels: { lamp: '어항 불 켜고 끄기', tank: '어항 두드리기', food: '먹이 주기', chest: '보물 상자 열기' },
    acts: {
      lamp() {
        state.lamp = !state.lamp;
        sound.tick(state.lamp);
        for (const f of fishes) f.until = 0;
        if (!state.lamp) {
          [0, 2, 3, 5].forEach((n, i) => drip(n, 0.4 + i * 0.34, 0.018));
          for (let i = 0; i < 14; i++) bloop(0.3 + i * 0.11 + Math.random() * 0.1);
        }
      },
      tank() {
        call(hit.set(T.x - 0.25, -0.02, T.front));
      },
      food() {
        state.feed = clock.value;
        meals.forEach((m, i) => {
          m.left = true;
          m.at.set(0.25 + (rnd() - 0.5) * 0.7, T.t + 0.02 + i * 0.022, MZ + 0.05 + (rnd() - 0.5) * 0.3);
        });
        for (let i = 0; i < 6; i++) sound.puff(3600, { gain: 0.03, decay: 0.05, q: 1, delay: i * 0.09 });
        for (let i = 0; i < 8; i++) bloop(0.9 + i * 0.24, 0.01);
      },
      chest() {
        state.chest = clock.value;
        blow(tmp.set(CHEST.x, CHEST.y + 0.06, CHEST.z), 26, 0.09);
        for (let i = 0; i < 16; i++) bloop(0.25 + i * 0.09, 0.02);
        [3, 5, 6].forEach((n, i) => drip(n, 0.3 + i * 0.14, 0.014));
      },
      friend() {
        this.tank();
      },
    },
    // 어항이나 물속의 아무 곳이나 두드리면 그 자리로 물고기가 모인다
    anywhere(ray) {
      if (dark > 0.5) {
        if (!ray.intersectPlane(air, hit)) return;
        call(hit);
        blow(hit, 8, 0.05);
      } else if (ray.intersectPlane(glassPlane, hit) && hit.x > T.l && hit.x < T.r && hit.y > T.b && hit.y < T.t) call(hit);
    },
    // 소리를 켰을 때 이따금 물방울이 터진다
    simmer(near) {
      if (Math.random() < 0.2 + dark * 0.12) bloop(Math.random() * 0.1, (0.005 + Math.random() * 0.006) * (0.7 + near * 0.6));
    },
    leave() {},
    update(time, ease, dt) {
      if (hushed !== !state.lamp) sound.dark = hushed = !state.lamp;
      level += ((state.lamp ? 1 : 0) - level) * ease(state.lamp ? 5 : 5);
      dark += ((state.lamp ? 0 : 1) - dark) * ease(state.lamp ? 1.6 : 0.8);
      const shimmer = 0.94 + 0.06 * Math.sin(time * 2.1) * Math.sin(time * 1.3);
      U.lit.value = level;
      U.dark.value = dark;
      bulb.intensity = 4.5 * level * shimmer;
      front.intensity = 1.0 * level * shimmer + dark * 0.12;
      dusk.intensity = 0.35 + level * 0.3;
      abyss.intensity = dark * 0.7;
      stripMat.color.setRGB(3.4, 8.5, 9.5).multiplyScalar(level).addScalar(0.01);
      tint.lerpVectors(day, night, dark);

      const wild = !state.lamp && dark > 0.35,
        step = Math.min(dt, 0.05);
      for (const f of fishes) swim(f, time, step, wild);
      settle();
      meals.forEach((m, i) => {
        if (m.left && time - state.feed > 0.35) {
          m.at.y -= step * 0.055;
          m.at.x += Math.sin(time * 2 + m.phase) * 0.0006;
          if (m.at.y < hill(m.at.x, m.at.z)) m.left = false;
        }
        O.position.copy(m.at);
        O.rotation.set(time * 1.3 + m.phase, time + m.phase * 2, 0);
        O.scale.setScalar(m.left && m.at.y < T.t ? 1 : 0.0001);
        O.updateMatrix();
        flakes.setMatrixAt(i, O.matrix);
      });
      flakes.instanceMatrix.needsUpdate = true;
      flakes.visible = time - state.feed < 14;

      bells.visible = strings.visible = dark > 0.01;
      if (bells.visible) {
        jellies.forEach((j, i) => {
          const k = (time * 0.022 + j.phase * 1.3) % 1,
            y = -1.3 + k * 2.5 + Math.sin(time * 1.5 + i) * 0.012,
            x = j.x + Math.sin(time * 0.21 + i * 2) * 0.16;
          O.position.set(x, y, j.z);
          O.rotation.set(Math.sin(time * 0.3 + i) * 0.16, i, Math.cos(time * 0.27 + i) * 0.16);
          O.scale.setScalar(j.r);
          O.updateMatrix();
          bells.setMatrixAt(i, O.matrix);
          for (let s = 0; s < 7; s++) {
            const a = (s / 7) * TAU;
            O.position.set(x + Math.cos(a) * j.r * 0.45, y - j.r * 0.1, j.z + Math.sin(a) * j.r * 0.45);
            O.rotation.set(0, a, 0);
            O.scale.set(j.r * 0.2, j.r * (2.2 + (s % 3) * 0.5), j.r);
            O.updateMatrix();
            strings.setMatrixAt(i * 7 + s, O.matrix);
          }
        });
        bells.instanceMatrix.needsUpdate = strings.instanceMatrix.needsUpdate = true;
      }

      const c = time - state.chest;
      open += ((c >= 0 && c < 4 ? 1 : 0) - open) * ease(4);
      lid.rotation.x = -open * 1.15 - 0.12;
      const feed = time - state.feed,
        shake = feed >= 0 ? smooth(0, 0.3, feed) * (1 - smooth(0.7, 1.1, feed)) : 0;
      tin.position.set(TIN.x, TIN.y + shake * (0.06 + Math.abs(Math.sin(time * 16)) * 0.025), TIN.z);
      tin.rotation.z = shake * (0.35 + Math.sin(time * 16) * 0.14);

      // 물고기를 부르면 유리에 손을 댄다
      const p = time - state.tap,
        reach = p >= 0 ? smooth(0, 0.6, p) * (1 - smooth(4.4, 5.6, p)) : 0;
      friend.arm.rotation.set(0.5 + reach * 0.95 + Math.sin(time * 0.7) * 0.03, 0, 0.1);
      friend.head.rotation.set(
        0.06 - reach * 0.05 + Math.sin(time * 0.33) * 0.05 - dark * 0.2,
        Math.sin(time * 0.23) * 0.2 + dark * 0.25,
        0,
      );
      friend.root.rotation.x = 0.05 + Math.sin(time * 1.1) * 0.006;
      if ((last += dt) > (reach || dark > 0.02 ? 0.12 : 0.6)) {
        last = 0;
        bulb.shadow.needsUpdate = level > 0.02;
      }
    },
  };
}
