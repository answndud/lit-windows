// 식물 방: 불을 끄면 잎과 버섯이 빛나고, 물을 주면 달맞이꽃이 피고, 잎을 건드리면 빛이 번져 나간다.
import * as THREE from 'three';
import { fbm, noise, surface } from './surfaces.js';
import { V, breathe, clock, random } from './stage.js';
import { WIN, add, box, fuse, lathe, rod, roomMaterials, std, tube } from './window.js';

const M = roomMaterials(),
  scene = new THREE.Scene(),
  rnd = random(77),
  BACK = -3.1,
  HW = 1.75,
  FLOOR = -1.45,
  TOP = 1.38;
const TAU = Math.PI * 2,
  glow = { time: clock, dark: { value: 0 }, touchAt: { value: V(0, 0, 0) }, touchTime: { value: -99 }, thirst: { value: 0 } };

/* ---------- 잎: 모양은 몇 가지뿐이고, 크기와 색을 바꿔 천 장 넘게 복제한다 ---------- */
// 잎자루가 원점이고 +y로 뻗는다. edge(a)는 끝(a = 0)에서 잰 각도마다의 반지름, bend는 늘어지는 정도
function leafShape({ edge, long = 1, wide = 1, bend = 0.3, fold = 0.25, n = 40, wave = 0 }) {
  const p = [],
    uv = [],
    index = [],
    put = (x, y) => {
      p.push(x, y, -bend * y * y + fold * Math.abs(x) + Math.sin(y * 17) * wave * Math.abs(x));
      uv.push((x / wide) * 0.5 + 0.5, y / long);
    };
  put(0, long * 0.42);
  for (let r = 1; r < 4; r++)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        k = (edge(a > Math.PI ? a - TAU : a) * r) / 3;
      put(Math.sin(a) * k * wide * 0.5, long * 0.42 + Math.cos(a) * k * long * (Math.cos(a) > 0 ? 0.58 : 0.42));
    }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    index.push(0, 1 + j, 1 + i);
    for (let r = 0; r < 2; r++) {
      const a = 1 + r * n;
      index.push(a + i, a + j, a + n + j, a + i, a + n + j, a + n + i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const SHAPES = {
  heart: leafShape({
    edge: a =>
      0.9 +
      0.22 * Math.exp(-((Math.abs(a) - 2.55) ** 2) * 6) -
      0.5 * Math.exp(-((Math.abs(a) - Math.PI) ** 2) * 14) +
      0.1 * Math.exp(-a * a * 9),
    wide: 0.8,
    bend: 0.32,
    fold: 0.2,
  }),
  oval: leafShape({ edge: a => 1 - 0.1 * Math.sin(Math.abs(a)) ** 2, wide: 0.56, bend: 0.22, fold: 0.18, wave: 0.06 }),
  round: leafShape({ edge: () => 1, wide: 0.98, bend: 0.12, fold: 0.06, n: 24 }),
  blade: leafShape({ edge: a => 1 - 0.2 * Math.sin(Math.abs(a)) ** 4, wide: 0.13, bend: 0.12, fold: 0.5, n: 20 }),
  frond: leafShape({ edge: () => 1, wide: 0.26, bend: 0.2, fold: 0.15, n: 12 }),
  // 가장자리가 깊게 갈라진 몬스테라
  split: leafShape({
    edge: a => {
      const b = Math.abs(a),
        cut = b > 0.35 && b < 2.5 ? Math.max(0, Math.cos((b - 0.35) * 9.6)) ** 7 : 0;
      return (0.94 + 0.2 * Math.exp(-((b - 2.5) ** 2) * 5) - 0.55 * Math.exp(-((b - Math.PI) ** 2) * 12)) * (1 - 0.55 * cut);
    },
    wide: 0.95,
    bend: 0.3,
    fold: 0.16,
    n: 110,
  }),
};
await breathe();
const skin = side =>
  surface(
    256,
    2.4,
    (u, v) => {
      const x = Math.abs(u - 0.5),
        w = Math.abs((v * side - x * 0.9) % 1);
      return Math.max(0, 1 - x * 60) * 0.5 + Math.max(0, 1 - Math.min(w, 1 - w) * 9) * 0.22 * (1 - x * 1.6) + noise(u, v, 30, 3) * 0.08;
    },
    (u, v) => {
      const x = Math.abs(u - 0.5),
        w = Math.abs((v * side - x * 0.9) % 1),
        vein = Math.max(Math.max(0, 1 - x * 46), Math.max(0, 1 - Math.min(w, 1 - w) * 11) * 0.55),
        t = 0.72 + fbm(u, v, 6, 4, 8) * 0.5;
      return [0.52 * t + vein * 0.24, 0.64 * t + vein * 0.24, 0.4 * t + vein * 0.16, 0.3 + noise(u, v, 18, 5) * 0.22];
    },
  );
const veined = skin(7);
await breathe();
const leafMat = std({ ...veined, side: THREE.DoubleSide });
leafMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, glow);
  s.vertexShader = s.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
    attribute float shine; uniform float time, touchTime, thirst; uniform vec3 touchAt; varying float vShine, vWave, vTip;`,
    )
    .replace(
      '#include <begin_vertex>',
      `vec3 transformed = position; vec3 root = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float ph = root.x * 7. + root.y * 11. + root.z * 5.;
      float away = distance(root, touchAt), since = time - touchTime, hit = since > 0. ? exp(-pow((away - since * 1.15) * 5., 2.)) * exp(-since * .75) : 0.;
      float nod = sin(time * .9 + ph) * .035 + sin(time * 13. + ph) * hit * .16 + hit * .22; float cs = cos(nod), sn = sin(nod); transformed.yz = mat2(cs, sn, -sn, cs) * transformed.yz; transformed *= 1. + thirst * .1 * smoothstep(1.6, .0, length(root.xy - vec2(-.4, -.4)));
      vShine = shine; vWave = hit; vTip = position.y;`,
    );
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float time, dark; varying float vShine, vWave, vTip;')
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float veins = smoothstep(.62, .95, texture2D(map, vMapUv).g); vec3 cold = mix(vec3(.03, .62, .5), vec3(.22, .3, 1.), fract(vShine * 7.3)); if (fract(vShine * 3.1) > .8) cold = vec3(.75, .16, .8);
      totalEmissiveRadiance += cold * dark * (vShine * (.10 + veins * 1.5 + .3 * smoothstep(.5, 1., vTip)) * (.8 + .2 * sin(time * .8 + vShine * 40.)) + vWave * (.5 + veins * 2.4)) + diffuseColor.rgb * vWave * .35;`,
    );
};
const lists = Object.fromEntries(Object.keys(SHAPES).map(k => [k, []])),
  O = new THREE.Object3D();
O.rotation.order = 'YXZ';
// up: 1이면 곧게 서고 0이면 옆으로 눕고 음수면 늘어진다
const leaf = (kind, [x, y, z], turn, up, size, hue, { sat = 0.46, light = 0.27, shine = 0.4, roll = 0 } = {}) => {
  O.position.set(x, y, z);
  O.rotation.set((Math.PI / 2) * (1 - up), turn, roll);
  O.scale.setScalar(size);
  O.updateMatrix();
  lists[kind].push([
    O.matrix.clone(),
    new THREE.Color().setHSL(hue + (rnd() - 0.5) * 0.035, sat, light * (1.35 + rnd() * 0.9)),
    shine * (0.6 + rnd() * 0.7),
  ]);
};
const stemMat = std({ color: '#40582c', roughness: 0.6 }),
  bark = std({ color: '#5d4632', roughness: 0.85 }),
  soil = std({ color: '#231a14', roughness: 1 });
const clay = surface(
  128,
  2,
  (u, v) => noise(u, v, 24, 2),
  (u, v, h) => {
    const t = 0.8 + h * 0.35,
      w = noise(u, v, 4, 9) > 0.62 ? 0.8 : 1;
    return [t * w, t * w, t * w, 0.5 + h * 0.4];
  },
);
const potMat = color => std({ ...clay, color }),
  glaze = color => std({ color, roughness: 0.22 }),
  POTS = [potMat('#b4603e'), glaze('#dfd3bd'), potMat('#8f4a33'), glaze('#39606a'), glaze('#c79a45'), potMat('#73665a')];
let pick = 0;
const pot = (x, y, z, r, h = r * 1.7) => {
  const m = POTS[pick++ % POTS.length];
  lathe(
    [
      [0.001, 0],
      [r * 0.68, 0],
      [r * 0.74, h * 0.06],
      [r * 0.96, h * 0.82],
      [r * 1.05, h * 0.84],
      [r * 1.06, h],
      [r * 0.94, h],
      [r * 0.9, h * 0.86],
    ],
    m,
    x,
    y,
    z,
    scene,
  );
  const s = add(new THREE.CircleGeometry(r * 0.92, 24), soil, x, y + h * 0.87, z, scene);
  s.rotation.x = -Math.PI / 2;
  return [x, y + h * 0.87, z];
};

/* ---------- 식물 ---------- */
const bush = (kind, [x, y, z], n, size, hue, o = {}) => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rnd() * 0.5,
      up = (o.up ?? 0.75) * (1 - (i / n) * 0.65) + rnd() * 0.12;
    leaf(kind, [x + Math.sin(a) * size * 0.06, y, z + Math.cos(a) * size * 0.06], a, up, size * (0.7 + rnd() * 0.4), hue, o);
  }
};
const stalky = (kind, [x, y, z], n, reach, size, hue, o = {}) => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rnd() * 0.6 + (o.turn || 0),
      h = reach * (0.55 + rnd() * 0.55),
      r = reach * (0.25 + rnd() * 0.4),
      tip = [x + Math.sin(a) * r, y + h, Math.max(BACK + 0.15, z + Math.cos(a) * r)];
    tube(
      [V(x, y, z), V(x + Math.sin(a) * r * 0.35, y + h * 0.7, z + Math.cos(a) * r * 0.35), V(...tip)],
      0.0045 + size * 0.012,
      stemMat,
      scene,
      10,
      5,
    );
    leaf(kind, tip, a + (rnd() - 0.5) * 0.5, 0.1 - rnd() * 0.5, size * (0.75 + rnd() * 0.4), hue, o);
  }
};
const vine = (from, n, length, hue, o = {}) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(),
      l = length * (0.4 + rnd() * 0.65),
      r = 0.09 + rnd() * 0.06,
      c = new THREE.CatmullRomCurve3([
        V(...from),
        V(from[0] + Math.sin(a) * r, from[1] + 0.03, from[2] + Math.cos(a) * r),
        V(from[0] + Math.sin(a) * (r + 0.04), from[1] - l * 0.45, from[2] + Math.cos(a) * (r + 0.04)),
        V(from[0] + Math.sin(a) * (r + 0.02) + (rnd() - 0.5) * 0.08, from[1] - l, from[2] + Math.cos(a) * r),
      ]);
    add(new THREE.TubeGeometry(c, 16, 0.003, 4), stemMat, 0, 0, 0, scene);
    for (let k = 0, m = Math.ceil(l * 24); k < m; k++) {
      const p = c.getPoint((k + 0.6) / m);
      leaf(o.kind || 'heart', [p.x, p.y, p.z], rnd() * TAU, -0.55 - rnd() * 0.4, (o.size || 0.062) * (0.7 + rnd() * 0.5), hue, o);
    }
  }
};
const fern = ([x, y, z], n, length, hue, o = {}) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.4,
      l = length * (0.7 + rnd() * 0.4),
      c = new THREE.QuadraticBezierCurve3(
        V(x, y, z),
        V(x + Math.sin(a) * l * 0.35, y + l * 0.75, z + Math.cos(a) * l * 0.35),
        V(x + Math.sin(a) * l, y + l * (0.1 + rnd() * 0.3), z + Math.cos(a) * l),
      );
    add(new THREE.TubeGeometry(c, 10, 0.0025, 4), stemMat, 0, 0, 0, scene);
    for (let k = 2; k < 17; k++) {
      const p = c.getPoint(k / 17),
        s = Math.sin((k / 17) * Math.PI) * l * 0.3 + 0.012;
      for (const side of [-1, 1]) leaf('frond', [p.x, p.y, p.z], a + side * 1.35, 0.05, s, hue, o);
    }
  }
};
const cactus = ([x, y, z], r, h) => {
  const g = new THREE.CapsuleGeometry(r, h, 10, 48),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.09 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 12);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  add(g, std({ color: '#4d7747', roughness: 0.55 }), x, y + h / 2 + r * 0.7, z, scene);
  const f = add(
    new THREE.SphereGeometry(r * 0.34, 12, 8),
    std({ color: '#f07a9a', roughness: 0.5 }),
    x + r * 0.2,
    y + h + r * 1.75,
    z + r * 0.2,
    scene,
  );
  f.scale.y = 0.7;
};

/* ---------- 방 ---------- */
const plane = (w, h, m, x, y, z, rx, ry, repeat) => {
  const g = new THREE.PlaneGeometry(w, h);
  if (repeat)
    for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * repeat[0], g.attributes.uv.getY(i) * repeat[1]);
  const a = add(g, m, x, y, z, scene);
  a.rotation.set(rx, ry, 0);
  a.castShadow = false;
  return a;
};
M.wood.color.set('#b9c08f');
const wallMat = M.plaster;
wallMat.color.set('#4f9a74');
const DEEP = -BACK - 0.22,
  MID = (BACK - 0.22) / 2;
plane(HW * 2, 1.9, wallMat, 0, 0.45, BACK, 0, 0, [2, 1]);
plane(HW * 2, 0.95, M.tile, 0, -0.97, BACK + 0.01, 0, 0, [3, 1]);
for (const s of [-1, 1]) plane(DEEP, 2.9, wallMat, s * HW, 0, MID, 0, (-s * Math.PI) / 2, [2, 1]);
plane(HW * 2, DEEP, wallMat, 0, TOP, MID, Math.PI / 2, 0);
plane(HW * 2, DEEP, M.wood, 0, FLOOR, MID, -Math.PI / 2, 0, [3, 2]);
box(WIN.w + 0.3, 0.03, 0.4, M.wood, 0, -0.6, -0.4, 0.008, scene);
for (const [y, w, x] of [
  [-0.12, 3, 0],
  [0.44, 1.5, 0.55],
]) {
  box(w, 0.035, 0.28, M.wood, x, y, BACK + 0.16, 0.006, scene);
  for (const s of [-1, 1]) box(0.03, 0.16, 0.2, M.iron, x + s * (w / 2 - 0.2), y - 0.09, BACK + 0.12, 0.004, scene);
}
// 식물 그림 액자
const print = (x, y, w, h, seed) => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 176;
  const g = c.getContext('2d');
  g.fillStyle = '#a59a80';
  g.fillRect(0, 0, 128, 176);
  g.strokeStyle = g.fillStyle = seed ? '#4f6b3f' : '#6b7a3a';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(64, 160);
  g.quadraticCurveTo(60, 90, 66, 24);
  g.stroke();
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1]) {
      g.save();
      g.translate(64, 145 - i * 14);
      g.rotate(s * (seed ? 0.9 : 0.6));
      g.beginPath();
      g.ellipse(s * (24 - i * 1.6), 0, 22 - i * 1.7, seed ? 5 : 8, 0, 0, TAU);
      g.fill();
      g.restore();
    }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  box(w + 0.04, h + 0.04, 0.025, M.wood, x, y, BACK + 0.02, 0.004, scene);
  add(new THREE.PlaneGeometry(w, h), std({ map, roughness: 0.9 }), x, y, BACK + 0.035, scene);
};
print(-1.12, 0.5, 0.34, 0.46, 0);
print(-0.68, 0.56, 0.28, 0.38, 1);
await breathe();

/* 안쪽: 큰 몬스테라, 무늬잎 나무, 선반 위 화분들 */
stalky('split', pot(-1.12, FLOOR, -1.85, 0.24, 0.42), 15, 1.15, 0.52, 0.32, { shine: 0.5, light: 0.24, turn: 0.4 });
stalky('split', pot(-1.5, FLOOR + 0.5, -2.6, 0.2, 0.3), 9, 0.8, 0.4, 0.3, { shine: 0.4, light: 0.24 });
stalky('heart', pot(0.62, FLOOR + 0.35, -2.45, 0.2, 0.3), 16, 0.75, 0.3, 0.27, { shine: 0.5, light: 0.26 });
fern(pot(-0.32, FLOOR + 0.4, -2.35, 0.18, 0.3), 16, 0.62, 0.29, { shine: 0.5, light: 0.26 });
{
  const [x, y, z] = pot(1.2, FLOOR, -2.05, 0.23, 0.4);
  tube([V(x, y, z), V(x - 0.05, y + 0.7, z), V(x + 0.03, y + 1.4, z - 0.03)], 0.022, bark, scene, 16, 8);
  for (let i = 0; i < 34; i++) {
    const t = i / 34,
      a = i * 2.4;
    leaf('oval', [x + Math.sin(a) * 0.03, y + 0.55 + t * 0.95, z + Math.cos(a) * 0.03], a, 0.45 - (1 - t) * 0.5, 0.3 + rnd() * 0.12, 0.3, {
      light: 0.23,
      shine: 0.32,
    });
  }
}
[
  [-1.45, 'fern'],
  [-1.02, 'blade'],
  [-0.6, 'round'],
  [-0.2, 'vine'],
  [0.2, 'cactus'],
  [0.55, 'heart'],
  [0.95, 'fern'],
  [1.35, 'round'],
].forEach(([x, k], i) => {
  const p = pot(x, -0.1, BACK + 0.17, 0.075 + rnd() * 0.02),
    h = 0.27 + (i % 3) * 0.03;
  if (k === 'fern') fern(p, 9, 0.24, h, { shine: 0.5 });
  else if (k === 'cactus') cactus(p, 0.045, 0.09);
  else if (k === 'vine') {
    vine(p, 6, 0.5, 0.3, { shine: 0.6, size: 0.055 });
    bush('heart', p, 12, 0.1, 0.3);
  } else bush(k, p, k === 'blade' ? 13 : 16, k === 'blade' ? 0.36 : 0.15, h, { up: k === 'blade' ? 0.97 : 0.7, shine: 0.5 });
});
[
  [-0.02, 'heart'],
  [0.38, 'blade'],
  [0.8, 'vine'],
  [1.15, 'oval'],
].forEach(([x, k]) => {
  const p = pot(x, 0.46, BACK + 0.17, 0.07);
  if (k === 'vine') {
    vine(p, 7, 0.55, 0.27, { shine: 0.7, size: 0.05 });
    bush('heart', p, 10, 0.09, 0.27);
  } else bush(k, p, 14, k === 'blade' ? 0.3 : 0.14, 0.29, { up: k === 'blade' ? 0.97 : 0.65, shine: 0.45 });
});
/* 천장에서 늘어진 화분 */
for (const [x, z, l, hue, kind] of [
  [-0.62, -0.95, 0.62, 0.28, 'heart'],
  [0.74, -0.8, 0.5, 0.31, 'round'],
  [0.12, -1.95, 0.55, 0.25, 'heart'],
]) {
  const y = 0.66;
  lathe(
    [
      [0.001, 0],
      [0.06, 0.005],
      [0.1, 0.05],
      [0.105, 0.1],
      [0.095, 0.1],
      [0.085, 0.06],
      [0.001, 0.05],
    ],
    POTS[pick++ % POTS.length],
    x,
    y,
    z,
    scene,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    rod(V(x + Math.sin(a) * 0.1, y + 0.1, z + Math.cos(a) * 0.1), V(x, y + 0.5, z), 0.0025, M.cloth, scene);
  }
  rod(V(x, y + 0.5, z), V(x, TOP, z), 0.003, M.cloth, scene);
  vine([x, y + 0.09, z], 13, l, hue, { shine: 0.75, kind, size: kind === 'round' ? 0.045 : 0.07 });
  bush(kind, [x, y + 0.09, z], 16, 0.1, hue, { shine: 0.6 });
}
await breathe();

/* ---------- 창가 작업대 ---------- */
const TABLE = -0.585,
  F = -0.42;
bush('round', pot(-0.78, TABLE, F, 0.062), 18, 0.13, 0.27, { shine: 0.7 });
cactus(pot(-0.13, TABLE, F + 0.03, 0.042), 0.03, 0.06);
fern(pot(0.89, TABLE, F - 0.03, 0.066), 13, 0.25, 0.28, { shine: 0.7, light: 0.3 });
bush('heart', pot(-0.6, TABLE, F - 0.3, 0.08), 20, 0.2, 0.24, { shine: 0.5, light: 0.28 });
bush('blade', pot(0.62, TABLE, F - 0.3, 0.07), 15, 0.36, 0.3, { up: 0.97, shine: 0.5, light: 0.28 });
/* 유리 돔 속의 이끼 숲과 버섯 */
const DOME = V(0.235, TABLE, -0.55),
  caps = [],
  capMat = new THREE.MeshStandardMaterial({ color: '#d9efe6', emissive: '#2fffc8', emissiveIntensity: 0, roughness: 0.35 }),
  stalkMat = new THREE.MeshStandardMaterial({ color: '#e8e4d4', emissive: '#2fa8c8', emissiveIntensity: 0, roughness: 0.5 });
const mushroom = (x, y, z, h, r) => {
  tube([V(x, y, z), V(x + r * 0.25, y + h * 0.55, z), V(x + r * 0.1, y + h, z)], h * 0.06, stalkMat, scene, 8, 7);
  const c = lathe(
    [
      [0.001, r * 0.72],
      [r * 0.4, r * 0.62],
      [r * 0.82, r * 0.28],
      [r, 0],
      [r * 0.8, 0.02 * r],
      [r * 0.2, r * 0.12],
    ],
    capMat,
    x + r * 0.1,
    y + h - r * 0.15,
    z,
    scene,
  );
  c.castShadow = false;
  caps.push(c);
};
add(new THREE.CylinderGeometry(0.2, 0.21, 0.035, 48), M.wood, DOME.x, DOME.y + 0.017, DOME.z, scene);
{
  const g = new THREE.SphereGeometry(0.165, 48, 24, 0, TAU, 0, Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + (noise(p.getX(i) + 0.5, p.getZ(i) + 0.5, 16, 4) - 0.5) * 0.5;
    p.setY(i, p.getY(i) * 0.36 * k);
  }
  g.computeVertexNormals();
  add(
    g,
    std({
      ...surface(
        128,
        4,
        (u, v) => fbm(u, v, 24, 3, 6),
        (u, v, h) => [0.18 + h * 0.22, 0.3 + h * 0.3, 0.1 + h * 0.1, 0.95],
      ),
    }),
    DOME.x,
    DOME.y + 0.034,
    DOME.z,
    scene,
  );
}
for (const [x, z, h, r] of [
  [-0.05, 0.03, 0.15, 0.036],
  [0.02, -0.02, 0.21, 0.05],
  [0.075, 0.04, 0.1, 0.027],
  [-0.09, -0.03, 0.09, 0.024],
  [0.045, 0.085, 0.07, 0.018],
  [-0.02, 0.1, 0.055, 0.015],
])
  mushroom(DOME.x + x, DOME.y + 0.075, DOME.z + z, h, r);
const domeMat = M.glass.clone();
domeMat.opacity = 0.11;
const domeGlass = lathe(
  [
    [0.19, 0],
    [0.192, 0.16],
    [0.18, 0.27],
    [0.13, 0.355],
    [0.05, 0.395],
    [0.001, 0.4],
  ],
  domeMat,
  DOME.x,
  DOME.y + 0.035,
  DOME.z,
  scene,
);
domeGlass.castShadow = false;
add(new THREE.SphereGeometry(0.018, 16, 12), M.glass, DOME.x, DOME.y + 0.45, DOME.z, scene).castShadow = false;
for (const [x, z, h, r] of [
  [-1.35, -1.35, 0.3, 0.1],
  [-1.22, -1.22, 0.2, 0.065],
  [1.42, -1.5, 0.34, 0.11],
  [1.3, -1.35, 0.22, 0.07],
  [-0.92, -1.3, 0.16, 0.05],
  [1.05, -1.42, 0.15, 0.05],
])
  mushroom(x, FLOOR + 0.55, z, h, r); // 바닥의 나무 상자에서 자란 버섯
for (const x of [-1.2, 1.28]) box(0.55, 0.6, 0.4, M.wood, x, FLOOR + 0.28, -1.35, 0.02, scene);

/* 달맞이꽃: 물을 주면 핀다 */
const FLOWER = V(-0.45, TABLE, F),
  flowerAt = pot(FLOWER.x, FLOWER.y, FLOWER.z, 0.072),
  bloom = new THREE.Group(),
  petalMat = new THREE.MeshStandardMaterial({
    color: '#f6efff',
    emissive: '#9f8cff',
    emissiveIntensity: 0,
    roughness: 0.42,
    side: THREE.DoubleSide,
  }),
  petals = [];
bush('oval', flowerAt, 13, 0.17, 0.31, { shine: 0.5, up: 0.55 });
tube(
  [
    V(...flowerAt),
    V(flowerAt[0] + 0.02, flowerAt[1] + 0.16, flowerAt[2] + 0.01),
    V(flowerAt[0] - 0.005, flowerAt[1] + 0.3, flowerAt[2] + 0.035),
  ],
  0.005,
  stemMat,
  scene,
  16,
  6,
);
bloom.position.set(flowerAt[0] - 0.005, flowerAt[1] + 0.3, flowerAt[2] + 0.035);
bloom.rotation.x = 0.75;
scene.add(bloom);
{
  const g = leafShape({ edge: a => 1 + 0.12 * Math.exp(-a * a * 20), wide: 0.62, bend: 0.45, fold: -0.1, n: 24 });
  for (let i = 0; i < 13; i++) {
    const pivot = new THREE.Group(),
      outer = i < 8,
      m = new THREE.Mesh(g, petalMat);
    pivot.rotation.y = outer ? (i / 8) * TAU : ((i - 8) / 5) * TAU + 0.4;
    m.scale.setScalar(outer ? 0.098 : 0.068);
    m.position.y = outer ? 0 : 0.006;
    m.castShadow = true;
    pivot.add(m);
    bloom.add(pivot);
    petals.push([m, outer]);
  }
  add(new THREE.SphereGeometry(0.012, 12, 8), std({ color: '#ffd95a', roughness: 0.5 }), 0, 0.014, 0, bloom);
}
/* 물뿌리개 */
const can = new THREE.Group(),
  REST = V(0.66, TABLE, F + 0.03);
can.position.copy(REST);
scene.add(can);
const copper = std({ color: '#c9774a', metalness: 0.85, roughness: 0.3, envMapIntensity: 2.2 });
lathe(
  [
    [0.001, 0],
    [0.066, 0],
    [0.07, 0.006],
    [0.062, 0.1],
    [0.056, 0.118],
    [0.03, 0.13],
    [0.028, 0.136],
    [0.001, 0.134],
  ],
  copper,
  0,
  0,
  0,
  can,
);
tube([V(-0.05, 0.028, 0), V(-0.1, 0.06, 0), V(-0.13, 0.12, 0), V(-0.165, 0.15, 0)], 0.0085, copper, can, 20, 10);
tube([V(0.045, 0.118, 0), V(0.09, 0.16, 0), V(0.115, 0.1, 0), V(0.062, 0.03, 0)], 0.006, copper, can, 24, 8);
{
  const r = add(new THREE.CylinderGeometry(0.022, 0.009, 0.024, 20), copper, -0.172, 0.156, 0, can);
  r.rotation.z = 1.05;
}

/* ---------- 조명 ---------- */
const LAMP = V(0, 0.84, -1.45);
rod(V(-0.55, TOP, LAMP.z), V(-0.55, LAMP.y + 0.05, LAMP.z), 0.004, M.iron, scene);
rod(V(0.55, TOP, LAMP.z), V(0.55, LAMP.y + 0.05, LAMP.z), 0.004, M.iron, scene);
box(1.36, 0.045, 0.13, copper, 0, LAMP.y + 0.045, LAMP.z, 0.015, scene).castShadow = false;
const tubeMat = new THREE.MeshBasicMaterial({ color: '#fff' }),
  light = add(new THREE.CapsuleGeometry(0.017, 1.24, 6, 12), tubeMat, 0, LAMP.y + 0.012, LAMP.z, scene);
light.rotation.z = Math.PI / 2;
light.castShadow = false;
const bulb = new THREE.PointLight('#ffd9d2', 11, 9, 1.6);
bulb.position.set(0, LAMP.y - 0.05, LAMP.z);
bulb.castShadow = true;
bulb.shadow.mapSize.set(512, 512);
bulb.shadow.bias = -0.002;
bulb.shadow.normalBias = 0.02;
bulb.shadow.radius = 6;
bulb.shadow.camera.near = 0.06;
scene.add(bulb);
const cold = new THREE.PointLight('#35ffd0', 0, 3.4, 1.5);
cold.position.set(DOME.x, DOME.y + 0.3, DOME.z + 0.1);
scene.add(cold);
const dusk = new THREE.PointLight('#ffcfa8', 0.9, 2.6, 1.3);
dusk.position.set(-0.25, 0.5, 0.3);
scene.add(dusk); // 창으로 들어오는 가로등 빛
for (const [k, list] of Object.entries(lists)) {
  const g = SHAPES[k],
    m = new THREE.InstancedMesh(g, leafMat, list.length);
  g.setAttribute(
    'shine',
    new THREE.InstancedBufferAttribute(
      Float32Array.from(list, l => l[2]),
      1,
    ),
  );
  list.forEach(([matrix, color], i) => {
    m.setMatrixAt(i, matrix);
    m.setColorAt(i, color);
  });
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  scene.add(m);
}

/* ---------- 떠다니는 빛가루와 물방울 ---------- */
const SPORES = 130,
  seeds = new THREE.InstancedBufferGeometry();
{
  const p = new THREE.PlaneGeometry(1, 1);
  seeds.index = p.index;
  seeds.attributes.position = p.attributes.position;
  seeds.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: SPORES * 4 }, rnd), 4));
  seeds.instanceCount = SPORES;
}
const burst = { value: -99 },
  spores = new THREE.Mesh(
    seeds,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...glow, burst, dome: { value: DOME } },
      vertexShader: `attribute vec4 seed; uniform float time, dark, burst; uniform vec3 dome; varying vec2 q; varying vec3 c; void main(){ q = position.xy * 2.; float t = time * (.05 + seed.w * .06) + seed.y * 7.;
  vec3 p = vec3((seed.x - .5) * 3. + sin(t * 3. + seed.z * 9.) * .16, mix(-.7, 1.1, fract(t * .35 + seed.z)), -.45 - seed.z * 2.3 + cos(t * 2.3) * .14); float s = time - burst, b = step(.45, seed.w) * step(0., s) * smoothstep(9., 3., s); vec3 up = dome + vec3((seed.x - .5) * .3, .42, (seed.y - .5) * .3) + vec3((seed.x - .5) * 2.4, .5 + seed.z * .8, seed.y * .3) * (1. - exp(-max(s, 0.) * .55)); p = mix(p, up, b);
  float life = sin(fract(t * .35 + seed.z) * 3.1416), on = max(life * (.5 + .5 * sin(time * (1. + seed.x * 2.) + seed.y * 30.)) * dark, b * smoothstep(0., .4, s) * (.3 + .7 * dark)); c = mix(vec3(.3, 1., .72), vec3(1., .8, .35), step(.72, seed.x)) * on * 2.6; vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * (.018 + seed.w * .024); gl_Position = projectionMatrix * v; }`,
      fragmentShader:
        'varying vec2 q; varying vec3 c; void main(){ float r = length(q); gl_FragColor = vec4(c * (smoothstep(.28, .0, r) + .16 * smoothstep(1., .0, r)), 1.); }',
    }),
  );
spores.frustumCulled = false;
scene.add(spores);
const waterMat = std({ color: '#dff4ff', roughness: 0.05, transparent: true, opacity: 0.75 }),
  drops = Array.from({ length: 22 }, (_, i) => {
    const m = add(new THREE.SphereGeometry(0.0042, 8, 6), waterMat, 0, 0, 0, scene);
    m.scale.y = 1.9;
    m.castShadow = m.visible = false;
    m.userData.phase = i / 22;
    return m;
  });

fuse(scene, [can, bloom, spores, ...drops]);
const state = { lamp: true, bloom: 0, pour: -99 };
let lampLevel = 1,
  open = 0,
  dark = 0;
const smooth = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  },
  SCALE = [523, 587, 659, 784, 880, 1047],
  tint = V(1, 0.7, 0.72),
  warm = V(1, 0.7, 0.72),
  night = V(0.1, 0.9, 0.7),
  hit = V(0, 0, 0),
  deep = new THREE.Plane(V(0, 0, 1), 1);
export function createRoom(sound) {
  const chime = (n, delay = 0, gain = 0.022) => {
    sound.tone(SCALE[n % 6], { gain, attack: 0.02, decay: 1.6, delay });
    sound.tone(SCALE[n % 6] * 2.01, { gain: gain * 0.3, attack: 0.01, decay: 0.8, delay });
  };
  return {
    scene,
    state,
    bulb,
    probeAt: V(0, 0.1, -1.1),
    hidden: [spores, can, bloom],
    bulbAt: V(0, 0.78, LAMP.z),
    tint,
    spill: ['#ff9fb0', 2.1, 0, 0.42],
    steaming: true,
    fog: 135,
    street: [-2.4, -1.4, 2.1, 1.2, -1.5, 46],
    get lamp() {
      return lampLevel;
    },
    get open() {
      return open;
    },
    zones: [
      ['lamp', 0, 0.88, LAMP.z, 0.72, 0.12, 0.16],
      ['can', 0.63, -0.49, F + 0.03, 0.14, 0.12, 0.12],
      ['dome', DOME.x, DOME.y + 0.22, DOME.z, 0.19, 0.22, 0.16],
      ['flower', FLOWER.x, -0.33, F, 0.13, 0.24, 0.12],
    ],
    labels: { lamp: '전등 켜고 끄기', can: '물 주기', dome: '유리 돔 두드리기', leaves: '잎 흔들기' },
    acts: {
      lamp() {
        state.lamp = !state.lamp;
        sound.tick(state.lamp);
        if (!state.lamp) [0, 2, 4].forEach((n, i) => chime(n, 0.35 + i * 0.22));
      },
      can() {
        if (clock.value - state.pour < 3.6) return;
        state.pour = clock.value;
        for (let i = 0; i < 24; i++)
          sound.tone(700 + Math.random() * 900, {
            gain: 0.012,
            attack: 0.002,
            decay: 0.05,
            to: 1200 + Math.random() * 900,
            delay: 0.75 + i * 0.075 + Math.random() * 0.04,
          });
        setTimeout(() => {
          state.bloom = 1;
          [1, 3, 4, 5].forEach((n, i) => chime(n, i * 0.16));
        }, 2300);
      },
      flower() {
        if (state.bloom) {
          state.bloom = 0;
          chime(1);
        } else this.can();
      },
      dome() {
        burst.value = clock.value;
        sound.tone(1568, { gain: 0.03, attack: 0.002, decay: 0.9 });
        [5, 4, 2, 3].forEach((n, i) => chime(n, 0.15 + i * 0.18, 0.014));
      },
      leaves() {
        glow.touchAt.value.set(0, -0.2, -1);
        glow.touchTime.value = clock.value;
        rustle();
      },
    },
    // 물건이 아닌 곳을 누르면 그 자리에서 잎이 흔들리고 빛이 번진다
    anywhere(ray) {
      if (!ray.intersectPlane(deep, hit)) return;
      glow.touchAt.value.copy(hit);
      glow.touchTime.value = clock.value;
      rustle();
      if (!state.lamp) chime(Math.floor((hit.y + 0.8) * 3.4) + 6, 0.05, 0.018);
    },
    leave() {},
    update(time, ease) {
      lampLevel += ((state.lamp ? 1 : 0) - lampLevel) * ease(state.lamp ? 12 : 9);
      dark += ((state.lamp ? 0 : 1) - dark) * ease(state.lamp ? 6 : 1.3);
      open += (state.bloom - open) * ease(1.1);
      bulb.intensity = 11 * lampLevel;
      tubeMat.color.setRGB(11, 8.6, 8.6).multiplyScalar(lampLevel).addScalar(0.02);
      dusk.intensity = 0.22 + lampLevel * 0.75;
      tint.copy(warm);
      const breath = 0.85 + 0.15 * Math.sin(time * 0.8);
      glow.dark.value = dark;
      domeMat.opacity = 0.11 - dark * 0.08;
      cold.intensity = dark * 1.1 * breath;
      capMat.emissiveIntensity = 0.05 + dark * 2.3 * breath;
      stalkMat.emissiveIntensity = dark * 0.8;
      petalMat.emissiveIntensity = dark * (0.25 + open * 0.9) + open * 0.06;
      petals.forEach(([m, outer], i) => {
        m.rotation.x = (outer ? 0.12 : 0.06) + open * (outer ? 1.18 : 0.62) + Math.sin(time * 0.9 + i) * 0.02 * open;
      });
      const p = time - state.pour,
        lift = smooth(0, 0.7, p) * (1 - smooth(2.6, 3.4, p)),
        tip = smooth(0.5, 0.95, p) * (1 - smooth(2.2, 2.7, p));
      can.position.set(REST.x + (FLOWER.x + 0.27 - REST.x) * lift, REST.y + 0.36 * lift, REST.z + 0.05 * lift);
      can.rotation.z = tip * 0.95;
      glow.thirst.value = smooth(1.4, 3, p) * (1 - smooth(5, 9, p));
      const pouring = p > 0.85 && p < 2.5;
      for (const d of drops) {
        d.visible = pouring;
        if (!pouring) continue;
        const a = (time * 2.6 + d.userData.phase) % 1,
          j = d.userData.phase * 40;
        d.position.set(FLOWER.x + 0.075 - a * 0.07 + Math.sin(j) * 0.016, REST.y + 0.4 - a * a * 0.27, REST.z + 0.05 + Math.cos(j) * 0.016);
      }
    },
  };
  function rustle() {
    for (let i = 0; i < 7; i++)
      sound.puff(2200 + Math.random() * 1800, {
        gain: 0.018 + Math.random() * 0.02,
        decay: 0.05 + Math.random() * 0.08,
        q: 0.7,
        delay: i * 0.045 + Math.random() * 0.03,
      });
  }
}
