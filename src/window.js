// 가까이서 본 창문 하나: 벽돌벽, 창틀, 비, 물방울 맺힌 유리. 유리 너머의 방은 kitchen.js, greenhouse.js, laundry.js가 채운다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { fbm, noise, plain, surface, worldMapped } from './surfaces.js';
import { THICKET, createPlants } from './ivy.js';
import { NOISE, SCATTER, V, VERT, breathe, camera, clock, onSize, pass, random, renderer, rtImage, small, view, weather } from './stage.js';

export const rnd = random(11);
export const WIN = { w: 1.9, h: 1.3 }; // 창문 구멍 (미터). 벽 앞면이 z = 0
const scene = new THREE.Scene(); // 보통 창문의 바깥쪽. 방 안은 방마다 따로 두어, 서로 닿지 않는 조명은 계산하지 않는다
// 방마다 다른 바깥 장식
const trims = { kitchen: new THREE.Group(), plants: new THREE.Group(), space: new THREE.Group(), aquarium: new THREE.Group() };
scene.add(...Object.values(trims));

/* ---------- 밤 골목이 비치는 환경 ---------- */
{
  const env = new THREE.Scene();
  const panel = (color, power, w, h, p) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }),
    );
    m.position.copy(p);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#0a1020', side: THREE.BackSide })));
  panel('#3a5688', 1.6, 26, 9, V(0, 15, 6));
  panel('#ffb060', 14, 1.2, 1.2, V(-8, 5, 8));
  panel('#ffb060', 7, 1, 1, V(9, 2, 9));
  panel('#5fa8ff', 5, 2.4, 0.6, V(4, -2, 11));
  panel('#ff5a3c', 4, 1.6, 0.5, V(-5, -3, 10));
  panel('#ffc27a', 3, 0.5, 3, V(1, 1, 13));
  const p = new THREE.PMREMGenerator(renderer);
  scene.environment = p.fromScene(env, 0.02).texture;
  scene.environmentIntensity = 0.55;
  p.dispose();
}

await breathe();
/* ---------- 재질 ---------- */
const wet = (u, v) => Math.max(0, Math.min(1, (fbm(u, v, 3, 3, 40) - 0.4) * 4));
const brickSurface = surface(
  512,
  1.9,
  (u, v) => {
    const pit = Math.max(0, noise(u, v, 90, 3) - 0.8) * 1.5;
    return fbm(u, v, 14, 6, 1) * 0.9 - pit;
  },
  (u, v, h) => {
    const w = wet(u, v),
      t = 0.5 + h * 0.6 - w * 0.24,
      s = fbm(u, v, 5, 4, 9);
    return [
      Math.min(1, t * (0.94 + s * 0.12)),
      Math.min(1, t * (0.92 + s * 0.1)),
      Math.min(1, t * 0.95),
      0.92 - w * 0.66 + (h - 0.4) * 0.2,
    ];
  },
);
await breathe();
const mortarSurface = surface(
  384,
  4,
  (u, v) => fbm(u, v, 40, 4, 5),
  (u, v, h) => {
    const t = 0.3 + h * 0.3;
    return [t, t * 0.95, t * 0.88, 0.95 - wet(u, v) * 0.5];
  },
);
await breathe();
const metalSurface = surface(
  384,
  2,
  (u, v) => fbm(u, v, 9, 6, 12) * (fbm(u, v, 7, 4, 13) > 0.63 ? 1.3 : 0.25),
  (u, v, h) => {
    const chip = Math.max(0, Math.min(1, (fbm(u, v, 7, 4, 13) - 0.6) * 6)),
      g = 0.85 + noise(u, v, 60, 2) * 0.15;
    return [(0.15 + chip * 0.06) * g, (0.23 - chip * 0.115) * g, (0.22 - chip * 0.155) * g, 0.3 + chip * 0.55 + h * 0.1];
  },
);
await breathe();
const potSurface = surface(
  256,
  2.6,
  (u, v) => {
    let m = 9;
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++) {
        const x = Math.floor(u * 22) + i,
          y = Math.floor(v * 10) + j;
        m = Math.min(
          m,
          Math.hypot(
            u * 22 - x - 0.5 - noise(((x + 22) % 22) / 22, ((y + 10) % 10) / 10, 22, 4) * 0.4,
            v * 10 - y - 0.5 - noise(((y + 10) % 10) / 10, ((x + 22) % 22) / 22, 22, 8) * 0.4,
          ),
        );
      }
    return Math.min(m, 0.8) * 0.42;
  },
  (u, v) => {
    const s = fbm(u, v, 8, 5, 3);
    return [0.95, 0.67 + s * 0.06, 0.28 + s * 0.07, 0.2 + s * 0.22];
  },
);
await breathe();
const woodSurface = surface(
  512,
  3,
  (u, v) => fbm(u * 0.12 + fbm(u, v, 3, 2, 6) * 0.02, v, 40, 4, 6),
  (u, v, h) => {
    const t = 0.55 + h * 0.7;
    return [0.46 * t, 0.25 * t, 0.13 * t, 0.5 + h * 0.25];
  },
);
await breathe();
const tileSurface = surface(
  512,
  5,
  (u, v) => {
    const x = (u * 8) % 1,
      y = (v * 8) % 1,
      e = Math.min(x, 1 - x, y, 1 - y),
      id = noise(Math.floor(u * 8) / 8, Math.floor(v * 8) / 8, 8, 2);
    return Math.min(1, Math.max(0, (e - 0.025) / 0.05)) * 0.8 + noise(u, v, 24, 3) * 0.1 + id * x * 0.1;
  },
  (u, v, h) => {
    const id = noise(Math.floor(u * 8) / 8, Math.floor(v * 8) / 8, 8, 5),
      t = 0.75 + id * 0.35,
      g = h < 0.4;
    return g ? [0.38, 0.35, 0.3, 0.9] : [0.24 * t, 0.43 * t, 0.38 * t, 0.13 + noise(u, v, 12, 3) * 0.1];
  },
);

await breathe();
export const std = plain,
  phy = ({ clearcoat, clearcoatRoughness, sheen, sheenColor, sheenRoughness, ...o }) => plain(o);
const M = {
  brick: worldMapped(std({ ...brickSurface, normalScale: new THREE.Vector2(1.3, 1.3) }), 0.9, clock),
  mortar: worldMapped(std({ ...mortarSurface, color: '#a79d92' }), 1.4, clock),
  stone: worldMapped(std({ ...mortarSurface, color: '#d8d2c6', roughness: 0.75 }), 1, clock),
  frame: worldMapped(std({ ...metalSurface, metalness: 0.35 }), 1.6, clock),
  pipe: worldMapped(std({ ...metalSurface, metalness: 0.55, color: '#d9c5b0' }), 1.1, clock),
  /* 방 안 */
  pot: std({ ...potSurface, metalness: 0.82, color: '#ffe2a4', envMapIntensity: 5 }),
  wood: std({ ...woodSurface }),
  tile: std({ ...tileSurface }),
  plaster: std({ ...mortarSurface, color: '#d9a47e', normalScale: new THREE.Vector2(0.2, 0.2) }),
  steel: std({ color: '#c9ccd0', metalness: 1, roughness: 0.26 }),
  iron: std({ color: '#22242a', metalness: 0.7, roughness: 0.48 }),
  enamel: phy({ color: '#0f4a42', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }),
  cream: phy({ color: '#e9dfca', roughness: 0.3, clearcoat: 0.7, side: THREE.DoubleSide }),
  blue: phy({ color: '#2f5a70', roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide }),
  red: phy({ color: '#9c2a20', roughness: 0.3, clearcoat: 0.8 }),
  mint: phy({ color: '#7f979c', roughness: 0.28, clearcoat: 0.8 }),
  glass: phy({ color: '#cfe4dc', roughness: 0.05, transparent: true, opacity: 0.1, clearcoat: 1 }),
  cloth: phy({ color: '#9a6a50', roughness: 0.95, sheen: 1, sheenColor: '#ffcf9a', side: THREE.DoubleSide }),
};
export const add = (geometry, material, x = 0, y = 0, z = 0, parent = scene) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
};
export const box = (w, h, d, material, x, y, z, r = 0.008, parent) =>
  add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), material, x, y, z, parent);
export const lathe = (points, material, x, y, z, parent) =>
  add(
    new THREE.LatheGeometry(new THREE.SplineCurve(points.map(p => new THREE.Vector2(...p))).getPoints(26), 40),
    material,
    x,
    y,
    z,
    parent,
  );
export const rod = (a, b, r, material, parent) => {
  const m = add(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 16), material, 0, 0, 0, parent);
  m.position.lerpVectors(a, b, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return m;
};
export const tube = (points, r, material, parent, steps = 40, sides = 7) =>
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, sides), material, 0, 0, 0, parent);

// 움직이지 않는 물건을 재질마다 한 덩어리로 합쳐 그리기 명령을 줄인다. keep에 든 것과 그 자식은 그대로 둔다.
export function fuse(root, keep = []) {
  root.updateMatrixWorld(true);
  const piles = new Map(),
    back = root.matrixWorld.clone().invert(),
    N = new THREE.Matrix3(),
    v = V(0, 0, 0);
  (function gather(o) {
    if (keep.includes(o)) return;
    o.children.forEach(gather);
    if (!o.isMesh || o.isInstancedMesh || o.geometry.isInstancedBufferGeometry || o.matrixWorld.determinant() < 0) return;
    const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join();
    if (!piles.has(key)) piles.set(key, []);
    piles.get(key).push(o);
  })(root);
  for (const pile of piles.values()) {
    if (pile.length < 2) continue;
    const position = [],
      normal = [],
      uv = [],
      index = [];
    let base = 0;
    for (const o of pile) {
      const M = back.clone().multiply(o.matrixWorld),
        { attributes: a, index: list } = o.geometry,
        n = a.position.count;
      N.getNormalMatrix(M);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(M);
        position.push(v.x, v.y, v.z);
        v.fromBufferAttribute(a.normal, i).applyMatrix3(N).normalize();
        normal.push(v.x, v.y, v.z);
        uv.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0);
      }
      for (let i = 0, m = list ? list.count : n; i < m; i++) index.push(base + (list ? list.getX(i) : i));
      base += n;
      o.removeFromParent();
      o.geometry.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    const m = new THREE.Mesh(g, pile[0].material);
    m.castShadow = pile[0].castShadow;
    m.receiveShadow = pile[0].receiveShadow;
    m.renderOrder = pile[0].renderOrder;
    root.add(m);
  }
}

/* ---------- 바깥벽: 벽돌 한 장씩 ---------- */
// 뒷면과 밑동은 보이지 않으므로 앞면, 비스듬한 모서리, 옆면만 만든다 (한 장에 삼각형 26개)
function brickGeometry(L, H, D, b) {
  const p = [],
    n = [],
    index = [],
    x = 0.5,
    y = 0.5,
    z = 0.5,
    bx = b / L,
    by = b / H,
    bz = b / D;
  const rings = [
    [x - bx, y - by, z, 0.0],
    [x, y, z - bz, 0.85],
    [x, y, -z, 1],
  ];
  for (const [rx, ry, rz, out] of rings)
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      p.push(sx * rx, sy * ry, rz);
      const v = V(sx * out * 0.7 * L, sy * out * 0.7 * H, (1 - out * 0.8) * D).normalize();
      n.push(v.x, v.y, v.z);
    }
  index.push(0, 1, 2, 0, 2, 3);
  for (const r of [0, 4])
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      index.push(r + i, r + 4 + i, r + 4 + j, r + i, r + 4 + j, r + j);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(24), 2));
  g.setIndex(index);
  return g;
}
// holes: 벽돌을 비워 둘 네모 [왼쪽, 오른쪽, 아래, 위]. extra: 따로 놓을 벽돌 [x, y, z, 폭, 높이]
export function layBricks(parent, old, halfW, halfH, holes, extra = [], low = -Infinity) {
  if (old) {
    parent.remove(old);
    old.dispose();
  }
  const L = 0.215,
    H = 0.068,
    gap = 0.013,
    rows = Math.ceil(halfH / (H + gap)),
    cols = Math.ceil(halfW / (L + gap)) + 1,
    list = [];
  for (let r = -rows; r <= rows; r++)
    for (let c = -cols; c <= cols; c++) {
      const y = r * (H + gap);
      let x0 = (c + (r & 1 ? 0.5 : 0)) * (L + gap) - L / 2,
        x1 = x0 + L;
      if (
        y < low ||
        holes.some(([l, r, b, t]) => {
          if (y + H / 2 <= b || y - H / 2 >= t) return false;
          if (x0 < r && x1 > r) x0 = r;
          if (x1 > l && x0 < l) x1 = l;
          return (x0 >= l && x1 <= r) || x1 - x0 < 0.03;
        })
      )
        continue;
      list.push([(x0 + x1) / 2, y, 0, x1 - x0, H]);
    }
  list.push(...extra);
  const wall = new THREE.InstancedMesh(brickGeometry(L, H, 0.11, 0.006), M.brick, list.length);
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    color = new THREE.Color();
  list.forEach(([x, y, z, w, h], i) => {
    q.setFromEuler(e.set((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.022, (rnd() - 0.5) * 0.012));
    m.compose(V(x, y, z - 0.055 + (rnd() - 0.5) * 0.013), q, V(w, h, 0.11));
    wall.setMatrixAt(i, m);
    const dark = rnd() < 0.16;
    color.setHSL(0.028 + rnd() * 0.022, dark ? 0.16 : 0.3 + rnd() * 0.14, dark ? 0.17 : 0.27 + rnd() * 0.13);
    wall.setColorAt(i, color);
  });
  wall.castShadow = wall.receiveShadow = true;
  parent.add(wall);
  return wall;
}
let wall;
const LINTEL = Array.from({ length: 25 }, (_, i) => [(i - 12) * 0.081, WIN.h / 2 + 0.125, 0.012, 0.068, 0.215]); // 창문 위 세워 쌓은 벽돌
{
  const s = new THREE.Shape();
  s.moveTo(-9, -9);
  s.lineTo(9, -9);
  s.lineTo(9, 9);
  s.lineTo(-9, 9);
  const hole = new THREE.Path(),
    x = WIN.w / 2,
    y = WIN.h / 2;
  hole.moveTo(-x, -y);
  hole.lineTo(-x, y);
  hole.lineTo(x, y);
  hole.lineTo(x, -y);
  s.holes.push(hole);
  add(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }), M.mortar, 0, 0, -0.218);
}
/* 창틀, 창턱, 배관 */
const FZ = -0.12;
for (const s of [-1, 1]) {
  box(0.06, WIN.h, 0.09, M.frame, s * (WIN.w / 2 - 0.03), 0, FZ);
  box(WIN.w, 0.06, 0.09, M.frame, 0, s * (WIN.h / 2 - 0.03), FZ);
}
for (const x of [-0.31, 0.31]) box(0.036, WIN.h - 0.1, 0.06, M.frame, x, 0, FZ + 0.005, 0.006, trims.kitchen);
for (const x of [-0.62, 0.62]) box(0.58, 0.026, 0.05, M.frame, x, 0.3, FZ + 0.005, 0.005, trims.kitchen);
for (const k of ['plants', 'space', 'aquarium']) box(0.045, WIN.h - 0.1, 0.06, M.frame, 0, 0, FZ + 0.005, 0.006, trims[k]);
// 건물 오른쪽 줄의 창문 옆에는 노란 가스관이 지나간다
const gas = std({ ...metalSurface, map: null, color: '#a8791c', metalness: 0.2 });
for (const k of ['space', 'aquarium']) {
  add(new THREE.CylinderGeometry(0.034, 0.034, 14, 24), gas, -1.42, 0, 0.07, trims[k]);
  for (const y of [-1.9, -0.45, 1.05]) {
    add(new THREE.CylinderGeometry(0.043, 0.043, 0.07, 24), gas, -1.42, y, 0.07, trims[k]);
    box(0.13, 0.024, 0.012, M.iron, -1.42, y, 0.012, 0.003, trims[k]);
  }
}
const sill = box(WIN.w + 0.22, 0.075, 0.34, M.stone, 0, -WIN.h / 2 - 0.04, 0.03, 0.012);
sill.rotation.x = 0.05;
{
  const T = trims.kitchen;
  const x = 1.33;
  add(new THREE.CylinderGeometry(0.047, 0.047, 14, 28), M.pipe, x, 0, 0.075, T);
  for (const y of [-2.7, -1.1, 0.55, 2.2]) {
    add(new THREE.CylinderGeometry(0.057, 0.057, 0.11, 28), M.pipe, x, y, 0.075, T);
    box(0.17, 0.026, 0.012, M.iron, x, y, 0.012, 0.003, T);
    for (const s of [-1, 1]) {
      const b = add(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6), M.steel, x + s * 0.072, y, 0.022, T);
      b.rotation.x = Math.PI / 2;
    }
  }
  tube(
    [V(-7, 1.12, 0.03), V(-3, 1.02, 0.03), V(-1.4, 0.98, 0.035), V(-0.2, 1.0, 0.03), V(1.2, 0.95, 0.13), V(3, 1.05, 0.03), V(7, 1, 0.03)],
    0.0095,
    M.iron,
    T,
  );
  tube(
    [V(-7, 1.05, 0.03), V(-2.6, 0.97, 0.03), V(-1.25, 0.9, 0.03), V(-1.17, 0.3, 0.026), V(-1.19, -0.5, 0.026), V(-1.16, -4, 0.03)],
    0.007,
    M.iron,
    T,
  );
}

/* 방 안 재질. 장면이 다르면 조명도 달라서, 무늬만 함께 쓰고 재질은 방마다 새로 만든다 */
export const outer = { mortar: M.mortar, stone: M.stone, frame: M.frame, iron: M.iron, steel: M.steel, environment: scene.environment };
export function roomMaterials() {
  const own = {};
  for (const k of ['pot', 'wood', 'tile', 'plaster', 'steel', 'iron', 'enamel', 'cream', 'blue', 'red', 'mint', 'glass', 'cloth'])
    own[k] = M[k].clone();
  return own;
}

/* ---------- 바깥 조명 ---------- */
const spill = new THREE.PointLight('#ffb163', 2.1, 2.4, 1.6);
spill.position.set(-0.02, 0.42, -0.42);
scene.add(spill); // 창밖으로 새어 나와 창틀과 창턱에 닿는 빛
const street = new THREE.SpotLight('#ffc58f', 80, 14, 0.75, 0.7, 1.8);
street.position.set(-3.6, 2.9, 1.25);
street.target.position.set(0.4, -0.4, 0);
scene.add(street, street.target);
street.castShadow = true;
street.shadow.mapSize.setScalar(small ? 1024 : 2048);
street.shadow.bias = -0.0004;
street.shadow.normalBias = 0.006;
street.shadow.radius = 3;
street.shadow.camera.near = 1;
const moon = new THREE.DirectionalLight('#6f94d8', 0.55);
moon.position.set(3, 4, 3.5);
scene.add(moon);

await breathe();
/* 빗줄기 */
const RAIN = small ? 340 : 520,
  rainGeo = new THREE.InstancedBufferGeometry();
{
  const p = new THREE.PlaneGeometry(1, 1);
  rainGeo.index = p.index;
  rainGeo.attributes.position = p.attributes.position;
  const a = new Float32Array(RAIN * 4);
  for (let i = 0; i < a.length; i++) a[i] = rnd();
  rainGeo.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4));
  rainGeo.instanceCount = RAIN;
}
const rainMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 }, inner: { value: V(1, 0.62, 0.3) }, ...weather },
  vertexShader: `attribute vec4 seed; uniform float time,pour,wind; varying vec2 q; varying vec3 w; void main(){ float z=.12+seed.z*2.3; float f=fract(seed.y-time*(.95+seed.w*.35)); float s=.045+wind*.32,L=(.13+seed.w*.12)*(.6+.4*pour); vec3 c=vec3((seed.x-.5)*7.+(f-.5)*5.6*s,(f-.5)*5.6,z); w=c; q=position.xy; vec3 p=c+vec3(position.x*.0024*(.5+.5*pour)+position.y*L*s,position.y*L,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader: `varying vec2 q; varying vec3 w; uniform vec3 inner; void main(){ float a=(1.-abs(q.x)*2.)*smoothstep(.5,.0,abs(q.y)); float l=.9*exp(-length(w-vec3(-1.6,1.4,.8))*.8)+.12; float win=exp(-length(w.xy*vec2(.7,1.))*1.6-w.z*.6); gl_FragColor=vec4((vec3(1.,.75,.5)*l+inner*win*.7+vec3(.1,.16,.28)*.6)*a*.55,1.);}`,
});
const rain = new THREE.Mesh(rainGeo, rainMat);
rain.frustumCulled = false;
scene.add(rain);
export const moreRain = () => {
  const m = new THREE.Mesh(rainGeo, rainMat);
  m.frustumCulled = false;
  return m;
};

/* 창턱에 튀는 빗방울 */
const splashGeo = new THREE.InstancedBufferGeometry();
{
  const p = new THREE.PlaneGeometry(1, 1);
  splashGeo.index = p.index;
  splashGeo.attributes.position = p.attributes.position;
  splashGeo.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: 180 }, rnd), 3));
  splashGeo.instanceCount = 60;
}
const splash = new THREE.Mesh(
  splashGeo,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time: clock },
    vertexShader: `attribute vec3 seed; uniform float time; varying vec2 q; varying float age, id;
  float h(float n){ return fract(sin(n) * 43758.5); } void main(){ float t = time * (1.1 + seed.z * .7) + seed.x * 9.; age = fract(t); id = floor(t) * .37 + seed.y * 40.; q = position.xy; vec3 c = vec3((h(id) - .5) * 2.06, -.646, .02 + h(id + 3.) * .16); c.y -= (c.z - .03) * .05; vec3 p = c + vec3(position.x * .085, (position.y + .5) * .07, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec2 q; varying float age, id; float h(float n){ return fract(sin(n) * 43758.5); } void main(){ float a = 0., t = age * 2.4; for (int i = 0; i < 5; i++) { float f = float(i), vx = (h(id + f) - .5) * .9, vy = .55 + h(id + f * 3.1) * .75; vec2 p = vec2(vx * t, -.48 + vy * t - 1.15 * t * t); a += smoothstep(.034, .012, length((q - p) * vec2(1.2, 1.))) * step(-.5, p.y); } vec2 e = vec2(q.x, (q.y + .47) * 5.); float ring = smoothstep(.05, .0, abs(length(e) - age * .42)) * (1. - age); gl_FragColor = vec4(vec3(1., .72, .45) * (a * .9 + ring * .3) * step(t, 2.), 1.); }`,
  }),
);
splash.frustumCulled = false;
scene.add(splash);
createPlants(trims.kitchen, clock, rnd, WIN.h / 2 + 0.26);
createPlants(trims.plants, clock, random(23), WIN.h / 2 + 0.26, THICKET);
/* 전경에서 창문 옆에 보이던 것들: 다가가도 같은 자리에 있어야 한다 */
const shell = std({ color: '#c4c0b4', roughness: 0.5 }),
  slot = std({ color: '#1c1f23', roughness: 0.6 }),
  glow = std({ color: '#5a4a34', emissive: '#ffd9a0', emissiveIntensity: 0.28, roughness: 0.4 });
function aircon(x, y, parent) {
  box(0.82, 0.58, 0.3, shell, x, y, 0.28, 0.02, parent);
  add(new THREE.CylinderGeometry(0.24, 0.24, 0.012, 40), slot, x - 0.12, y, 0.432, parent).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const b = box(
      0.2,
      0.085,
      0.006,
      M.steel,
      x - 0.12 + Math.cos(i * 1.571 + 0.5) * 0.11,
      y + Math.sin(i * 1.571 + 0.5) * 0.11,
      0.44,
      0.002,
      parent,
    );
    b.rotation.set(0.3, 0, i * 1.571 + 0.5);
  }
  for (let i = 1; i < 6; i++) add(new THREE.TorusGeometry(i * 0.046, 0.003, 6, 36), shell, x - 0.12, y, 0.455, parent);
  for (let i = 0; i < 6; i++) box(0.16, 0.014, 0.01, slot, x + 0.28, y - 0.2 + i * 0.07, 0.432, 0.003, parent);
  for (const s of [-1, 1]) {
    box(0.035, 0.035, 0.5, M.iron, x + s * 0.3, y - 0.31, 0.23, 0.004, parent);
    rod(V(x + s * 0.3, y - 0.32, 0.43), V(x + s * 0.3, y - 0.62, 0.02), 0.013, M.iron, parent);
  }
  tube(
    [V(x + 0.41, y - 0.1, 0.23), V(x + 0.55, y - 0.12, 0.18), V(x + 0.56, y - 0.6, 0.05), V(x + 0.52, y - 1.2, 0.04)],
    0.022,
    shell,
    parent,
    24,
    8,
  );
}
aircon(1.95, -1.05, trims.kitchen);
aircon(1.55, -1.15, trims.plants);
{
  const x = 1.88,
    T = trims.plants;
  add(new THREE.PlaneGeometry(0.42, 0.52), glow, x, 0.2, 0.012, T);
  for (const s of [-1, 1]) {
    box(0.06, 0.62, 0.05, M.frame, x + s * 0.23, 0.2, 0.015, 0.006, T);
    box(0.52, 0.06, 0.05, M.frame, x, 0.2 + s * 0.28, 0.015, 0.006, T);
  }
  box(0.74, 0.075, 0.24, M.stone, x, -0.15, 0.06, 0.01, T);
  add(new THREE.CylinderGeometry(0.035, 0.035, 14, 20), M.pipe, -1.85, 0, 0.07, T);
}
for (const k in trims) fuse(trims[k]);
fuse(scene, [...Object.values(trims), rain, splash]);

/* ---------- 유리: 장면을 먼저 그린 뒤 물방울로 굴절시킨다 ---------- */
const mask = document.createElement('canvas');
mask.width = 768;
mask.height = 512;
const mg = mask.getContext('2d');
mg.fillStyle = '#fff';
mg.fillRect(0, 0, 768, 512);
const maskTex = new THREE.CanvasTexture(mask);
const rtScene = new THREE.WebGLRenderTarget(4, 4, {
  type: THREE.HalfFloatType,
  minFilter: THREE.LinearMipmapLinearFilter,
  generateMipmaps: true,
});
rtScene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
const DROPS = `${NOISE}// 붙어 있는 물방울: 볼록한 높이를 돌려준다
float beads(vec2 p,float cell,float keep){ vec2 g=p/cell,i=floor(g); float m=0.; for(int a=-1;a<2;a++) for(int b=-1;b<2;b++){ vec2 c=i+vec2(a,b); vec3 n=h3(c); if(n.z>keep) continue; float r=.16+.3*fract(n.z*17.3); vec2 d=(g-c-.25-.5*n.xy); d.y*=.82+.3*n.x; d.x+=sin(d.y*7.+n.x*6.)*.05; float k=1.-dot(d,d)/(r*r); if(k>0.) m=max(m,sqrt(k)*r*cell);} return m;}
`;
const glassMat = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    tScene: { value: rtScene.texture },
    tDepth: { value: rtScene.depthTexture },
    tMask: { value: maskTex },
    tBeads: { value: null },
    time: { value: 0 },
    inv: { value: new THREE.Matrix4() },
    vp: { value: new THREE.Matrix4() },
    eye: { value: V(0, 0, 0) },
    lampOn: { value: 1 },
    tint: { value: V(1, 0.63, 0.3) },
    bulbAt: { value: V(0, 0, 0) },
    half_: { value: new THREE.Vector2(WIN.w / 2, WIN.h / 2) },
    z: { value: FZ + 0.012 },
    texel: { value: new THREE.Vector2() },
    streetAt: { value: V(-3.4, 2.7, 1.2) },
    foggy: { value: 1 },
  },
  vertexShader: VERT,
  fragmentShader: `
uniform vec3 streetAt; uniform float foggy; varying vec2 vUv; uniform sampler2D tScene,tDepth,tMask,tBeads; uniform float time,z; uniform mat4 inv,vp; uniform vec3 eye; uniform vec2 half_,texel; uniform vec3 bulbAt,tint; uniform float lampOn;
${SCATTER}${DROPS}// 흘러내리는 물방울: x 높이, y 지나간 자국
vec2 runs(vec2 p,float cell,float speed){ float col=floor(p.x/cell); vec3 n=h3(vec2(col,7.)); float len=.75+n.x*.5; float y=p.y+n.y*9.+time*speed*(.6+n.z); float row=floor(y/len); vec3 m=h3(vec2(col,row)); if(m.z>.62) return vec2(0.); float f=fract(y/len)*len; float tt=time*(.5+m.x*.4)+m.y*6.; float stick=(sin(tt)+sin(tt*2.3)*.4)*.09; float cy=len*.3+stick; float x=(col+.5+(m.x-.5)*.5)*cell+sin(p.y*21.+m.x*6.)*.006+sin(p.y*8.+m.y*9.)*.008; vec2 d=vec2(p.x-x,f-cy); float r=.013+.009*m.y; float k=1.-(d.x*d.x/(r*r)+d.y*d.y/(r*r*(d.y>0.?3.2:1.1))); float drop=k>0.?sqrt(k)*r:0.; float w=r*.62; float trail=smoothstep(w,w*.35,abs(d.x))*step(0.,d.y)*smoothstep(len*.62,0.,d.y); float by=p.y/.021,bi=floor(by); float bn=fract(sin(bi*12.7+m.x*40.)*4375.5); float br=.0022+.0034*bn; vec2 bd=vec2(d.x-(bn-.5)*.006,(fract(by)-.5)*.021); float bk=1.-dot(bd,bd)/(br*br); float tb=(bk>0.&&bn>.3?sqrt(bk)*br:0.)*step(0.,d.y)*step(d.y,len*.55); return vec2(max(drop,tb),trail);}
// h, 법선 x, 법선 y, 닦인 자국
vec4 water(vec2 p,float e){ vec2 a=runs(p,.115,.075),b=runs(p+vec2(4.3,1.7),.19,.12); vec2 q=max(a,b);
  vec4 s=texture2D(tBeads,p/half_*.5+.5); s.xyz*=1.-q.y; if(q.x<=s.x) return vec4(s.xyz,q.y);
  float hx=max(runs(p+vec2(e,0),.115,.075).x,runs(p+vec2(4.3+e,1.7),.19,.12).x),hy=max(runs(p+vec2(0,e),.115,.075).x,runs(p+vec2(4.3,1.7+e),.19,.12).x);
  return vec4(q.x,(q.x-hx)/e,(q.x-hy)/e,q.y); }
void main(){
  vec4 base=texture2D(tScene,vUv); float zz=texture2D(tDepth,vUv).x; vec4 wp=inv*vec4(vec3(vUv,zz)*2.-1.,1.); float far_=min(distance(wp.xyz/wp.w,eye),9.);
  vec4 f=inv*vec4(vUv*2.-1.,1.,1.); vec3 dir=normalize(f.xyz/f.w-eye); float t=(z-eye.z)/dir.z; vec3 hit=eye+dir*t; vec2 p=hit.xy;
  vec4 clip=vp*vec4(hit,1.); float gd=clip.z/clip.w*.5+.5;
  vec3 mist=vec3(1.,.66,.36)*scatter(eye,dir,far_,streetAt)*.03;
  base.rgb=base.rgb*.985+mist;
  if(t<0.||any(greaterThan(abs(p),half_))||zz<gd){ gl_FragColor=base; return; }
  float px=length(fwidth(p))*.8; float e=max(.0011,px);
  vec4 w=water(p,e); vec2 n=clamp(w.yz,-2.5,2.5);
  float drop=smoothstep(.0004,.003,w.x);
  vec2 muv=p/half_*.5+.5; float wiped=texture2D(tMask,muv).r;
  float fog=(.42*vn(p*2.3+3.)-.06+.5*smoothstep(-.3,-1.05,p.y/half_.y)+.16*smoothstep(.63,1.,abs(p.x)/half_.x))*wiped*foggy; fog=clamp(fog,0.,1.)*(1.-w.w*.92)*(1.-drop);
  vec2 off=n*vec2(.05,.05); // 볼록 렌즈처럼 뒤집혀 보인다
  vec2 suv=clamp(vUv+off*drop,.002,.998);
  float lod=mix(.0,5.2,fog);
  int taps=fog>.05?${small ? 3 : 5}:1; vec3 c=vec3(0.); float tot=0.; float sp=exp2(lod)*.62; float rot=h3(gl_FragCoord.xy).x*6.283;
  for(int i=0;i<taps;i++){ float a=rot+float(i)*2.4; float r=sqrt(float(i)/float(taps)); vec2 o=vec2(cos(a),sin(a))*r*sp*texel; c+=textureLod(tScene,clamp(suv+o,.002,.998),max(0.,lod-1.)).rgb; tot++; } c/=tot;
  vec3 haze=textureLod(tScene,vUv,6.5).rgb;
  c=mix(c,haze*.75+vec3(.05,.045,.05),fog*.36);
  float grain=h3(floor(p*420.)).x; c*=1.-fog*.1*grain;
  c*=1.-drop*smoothstep(.6,2.4,length(n))*.5;                                  // 물방울 가장자리 그늘
  vec3 nn=normalize(vec3(n,1.)); vec3 r=reflect(dir,nn);
  float lamp=pow(max(0.,dot(r,normalize(vec3(-.72,.6,.42)))),90.)*9.+pow(max(0.,dot(r,normalize(vec3(.6,.35,.7)))),160.)*5.; c+=drop*min(1.,w.x*130.)*lamp*vec3(1.,.74,.45);
  float fres=.035+.5*pow(1.-abs(dir.z),4.); vec3 rr=reflect(dir,vec3(0,0,1)); vec2 s=rr.xy/rr.z; // 유리에 비친 골목 불빛
  vec3 city=vec3(.05,.08,.15)*(1.+s.y); for(int i=0;i<5;i++){ vec3 k=h3(vec2(float(i),3.)); vec2 q=(k.xy-.5)*vec2(1.7,.9); city+=smoothstep(.034+.02*k.z,.022+.014*k.z,length(s-q))*mix(vec3(1.4,.75,.35),vec3(.35,.7,1.4),step(.62,k.z)); }
  c+=tint*lampOn*min(7.,scatter(hit,dir,max(0.,far_-t),bulbAt))*.016*(1.-drop*.6)+mist;
  c+=city*fres*(1.-fog*.6);
  gl_FragColor=vec4(c,1.);
}`,
});
// 앞면: 유리의 크기와, 그 앞에 섰을 때 화면에 담을 높이와 폭 [세로 화면, 가로 화면], 김을 그리는 그림의 크기
const HOUSE = {
  ...WIN,
  scene,
  high: 2.06,
  wide: [1.74, 2.16],
  ink: [768, 512],
  pen: 1,
  foggy: 0.8,
  inner: V(1, 0.62, 0.3),
  streetAt: V(-3.4, 2.7, 1.2),
  resize(w, h) {
    wall = layBricks(scene, wall, w, h, [[-WIN.w / 2 - 0.012, WIN.w / 2 + 0.012, -WIN.h / 2 - 0.1, WIN.h / 2 + 0.24]], LINTEL);
    street.shadow.needsUpdate = true;
  },
};
function beadsFor(front) {
  // 유리 크기마다 물방울 그림을 한 번 만들어 둔다
  if (front.beads) return front.beads;
  const t = new THREE.WebGLRenderTarget(small ? 1024 : 2048, (front.w > 3 ? 804 : 1400) / (small ? 2 : 1), {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    uniforms: { half_: { value: new THREE.Vector2(front.w / 2, front.h / 2) }, many: { value: front.sparse || 1 } },
    vertexShader: VERT,
    fragmentShader: `varying vec2 vUv; uniform vec2 half_; uniform float many; ${DROPS}
float all_(vec2 p){ float thin=smoothstep(.25,.7,vn(p*3.1+5.)); float h=beads(p,.034,(.16+.26*thin)*many); h=max(h,beads(p+9.,.016,(.06+.24*thin)*many)); h=max(h,beads(p+5.,.0095,.14*many)); return max(h,beads(p+3.,.085,.15*many)); }
void main(){ vec2 p=(vUv*2.-1.)*half_; float e=.0011,h=all_(p); gl_FragColor=vec4(h,(h-all_(p+vec2(e,0)))/e,(h-all_(p+vec2(0,e)))/e,1.); }`,
  });
  pass(material, t);
  material.dispose();
  return (front.beads = t.texture);
}
await breathe();
beadsFor(HOUSE);
onSize((W, H) => {
  rtScene.setSize(W, H);
  glassMat.uniforms.texel.value.set(1 / W, 1 / H);
});

/* ---------- 문지르기, 물건 누르기 ---------- */
const ray = new THREE.Raycaster(),
  pane = new THREE.Plane(V(0, 0, 1), -(FZ + 0.012)),
  PROBE = 1.15,
  tint = V(1, 0.63, 0.3);
const aim = e => ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
const paneUV = e => {
  aim(e);
  const p = ray.ray.intersectPlane(pane, V(0, 0, 0));
  return p && [(p.x / front.w + 0.5) * mask.width, (0.5 - p.y / front.h) * mask.height];
};
let front = HOUSE;
export const FOV = 34;
const pose = { position: V(0, 0, 0), target: V(0, 0, 0) },
  SOURCES = {
    kitchen: () => import('./kitchen.js'),
    plants: () => import('./greenhouse.js'),
    laundry: () => import('./laundry.js'),
    space: () => import('./space.js'),
    aquarium: () => import('./aquarium.js'),
  };

export function createWindow(sound, canvas) {
  const rooms = new Map(),
    built = new Map();
  let room = null,
    dist = 4,
    guest = null, // 창턱에 앉은 고양이를 움직이는 함수
    span = 0, // span: 화면이 유리보다 좁을 때 좌우로 옮겨 볼 수 있는 거리
    wiping = null,
    moved = 0,
    refog = 0;
  const mistColor = a => {
    const f = room.fog ?? 255;
    return `rgba(${f},${f},${f},${a})`;
  };
  const clean = () => {
    mg.fillStyle = mistColor(1);
    mg.fillRect(0, 0, mask.width, mask.height);
    maskTex.needsUpdate = true;
  };
  const touching = e => {
    const p = paneUV(e);
    if (!p || p[0] < 0 || p[0] > mask.width || p[1] < 0 || p[1] > mask.height) return null;
    const hit = ray.intersectObjects(room.boxes.filter(b => b.name !== room.absent))[0]?.object.name;
    return hit || (room.anywhere ? 'anywhere' : null);
  };
  /* 방 안 물건끼리 서로를 비추게 한다: 방 가운데서 둘러본 모습을 두 번 담아 간접광으로 쓴다 */
  async function gatherLight(r) {
    const rt = new THREE.WebGLCubeRenderTarget(small ? 128 : 256, {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      }),
      probe = new THREE.CubeCamera(0.05, 10, rt);
    probe.position.copy(r.probeAt);
    r.scene.add(probe);
    const pm = new THREE.PMREMGenerator(renderer);
    r.hidden.forEach(o => {
      o.visible = false;
    });
    let last;
    for (let i = 0; i < 2; i++) {
      r.bulb.shadow.needsUpdate = true;
      renderer.autoClear = true;
      probe.update(renderer, r.scene);
      const next = pm.fromCubemap(rt.texture);
      r.scene.environment = next.texture;
      last?.dispose();
      last = next;
      renderer.autoClear = false;
      await breathe();
    }
    r.hidden.forEach(o => {
      o.visible = true;
    });
    pm.dispose();
    rt.dispose();
    r.scene.remove(probe);
    r.bulb.shadow.needsUpdate = true;
  }
  async function build(id) {
    const r = (await SOURCES[id]()).createRoom(sound);
    r.boxes = r.zones.map(([name, x, y, z, a, b, c]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(a * 2, b * 2, c * 2));
      m.position.set(x, y, z);
      m.name = name;
      m.updateMatrixWorld();
      return m;
    });
    r.bulb.shadow.autoUpdate = false;
    r.bulb.shadow.needsUpdate = true;
    r.scene.environment = scene.environment;
    r.scene.environmentIntensity = PROBE;
    const back = renderer.getRenderTarget();
    renderer.setRenderTarget(rtScene);
    const jobs = [renderer.compileAsync(r.scene, camera)];
    jobs.push(renderer.compileAsync((r.front || HOUSE).scene, camera));
    renderer.setRenderTarget(back);
    await Promise.all(jobs);
    await breathe();
    await gatherLight(r);
    built.set(id, r);
    return r;
  }
  street.shadow.autoUpdate = false;
  const self = {
    get room() {
      return room;
    },
    get dist() {
      return dist;
    },
    get front() {
      return front;
    },
    // 방은 처음 들어갈 때 한 번만 만든다. 실패하면 다음에 다시 시도한다.
    load(id) {
      if (!rooms.has(id)) {
        const job = build(id);
        rooms.set(id, job);
        job.catch(() => rooms.delete(id));
      }
      return rooms.get(id);
    },
    peek: id => built.get(id), // 이미 만든 방만
    async use(id) {
      const next = await self.load(id);
      if (next === room) return;
      room = next;
      const f = room.front || HOUSE;
      if (f !== front) {
        front = f;
        [mask.width, mask.height] = f.ink;
        maskTex.dispose();
        const u = glassMat.uniforms;
        u.half_.value.set(f.w / 2, f.h / 2);
        u.tBeads.value = beadsFor(f);
        u.streetAt.value.copy(f.streetAt);
        u.foggy.value = f.foggy;
        rainMat.uniforms.inner.value.copy(f.inner);
        self.resize();
      }
      clean();
      if (f !== HOUSE) return;
      for (const k in trims) trims[k].visible = k === id;
      street.shadow.needsUpdate = true;
      const [px, py, pz, tx, ty, power] = room.street || [-3.6, 2.9, 1.25, 0.4, -0.4, 80];
      street.position.set(px, py, pz);
      street.target.position.set(tx, ty, 0);
      street.intensity = power;
      street.target.updateMatrixWorld();
      const [color, , x, y] = room.spill;
      spill.color.set(color);
      spill.position.set(x, y, -0.42);
    },
    resize() {
      const tan = Math.tan((FOV * Math.PI) / 360),
        aspect = innerWidth / innerHeight,
        [slim, broad] = front.wide,
        k = Math.min(1, Math.max(0, (aspect - 0.6) / 0.7));
      dist = Math.max(front.high / (2 * tan), (slim + (broad - slim) * k) / (2 * tan * aspect));
      span = Math.max(0, front.w / 2 - dist * tan * aspect + 0.1);
      front.resize(dist * tan * aspect + 1.3, dist * tan + 0.9);
    },
    // 방 앞에 선 카메라의 자리. near는 창에 다가선 정도(0~1)
    pose(look, near, time) {
      const n = near * near * (3 - 2 * near),
        d = dist * (1 - n * 0.56),
        [nx, ny] = room?.near || front.near || [0.12, -0.08],
        pan = look.x * span * (1 - n);
      pose.position.set(
        pan + look.x * 0.66 + Math.sin(time * 0.21) * 0.06,
        0.07 - look.y * 0.3 + Math.sin(time * 0.17) * 0.03,
        d - Math.abs(look.x) * 0.1,
      );
      pose.target.set(pan + look.x * 0.07 + n * nx, (front.level ?? -0.02) * (1 - n) - look.y * 0.03 + n * ny, -0.35);
      return pose;
    },
    // 바깥 창턱의 (x, y, z)에 고양이를 앉힌다. 부르지 않으면 없다
    async sit(at, angle) {
      guest = built.get('kitchen')?.visit(scene, at, angle) || null;
      room.guest = !!guest;
      street.shadow.needsUpdate = true;
      const back = renderer.getRenderTarget();
      renderer.setRenderTarget(rtScene);
      const job = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(back);
      await job;
    },
    // 방에서 다 물러난 뒤 고양이를 치운다
    clear() {
      if (!guest) return;
      guest = null;
      room.guest = false;
      built.get('kitchen').visit(null);
    },
    leave() {
      wiping = null;
      room?.leave?.();
    },
    down(e) {
      wiping = paneUV(e);
      moved = 0;
    },
    move(e) {
      if (!wiping) {
        const t = touching(e);
        canvas.style.cursor = t && t !== 'anywhere' ? 'pointer' : '';
        return;
      }
      const p = paneUV(e);
      if (!p) return;
      moved += Math.hypot(e.movementX, e.movementY);
      if (moved < 8) return;
      mg.lineCap = 'round';
      for (const [w, c] of [
        [54 * front.pen, 'rgba(0,0,0,.35)'],
        [38 * front.pen, 'rgba(0,0,0,.9)'],
      ]) {
        mg.strokeStyle = c;
        mg.lineWidth = w;
        mg.beginPath();
        mg.moveTo(...wiping);
        mg.lineTo(...p);
        mg.stroke();
      }
      maskTex.needsUpdate = true;
      wiping = p;
    },
    up(e) {
      if (wiping && moved < 8) {
        const name = touching(e);
        if (name === 'anywhere') room.anywhere(ray.ray);
        else if (name) room.acts[name]();
      }
      wiping = null;
    },
    cancel() {
      wiping = null;
    },
    render(dt, time) {
      room.update(time, k => 1 - Math.exp(-dt * k), dt);
      const lit = room.lamp;
      front.update?.(lit, time);
      guest?.(time, dt);
      if (room.spill) spill.intensity = room.spill[1] * lit;
      room.scene.environmentIntensity = PROBE * (0.035 + 0.965 * lit);
      glassMat.uniforms.lampOn.value = room.haze ?? lit;
      glassMat.uniforms.tint.value.copy(room.tint || tint);
      glassMat.uniforms.bulbAt.value.copy(room.bulbAt);
      if ((refog += dt) > 0.25 && !wiping) {
        refog = 0;
        mg.fillStyle = room.steaming ? mistColor(0.014) : 'rgba(0,0,0,.02)';
        mg.fillRect(0, 0, mask.width, mask.height);
        maskTex.needsUpdate = true;
      }
      rainMat.uniforms.time.value = glassMat.uniforms.time.value = time;
      rain.visible = splash.visible = weather.pour.value > 0.03;
      rainGeo.instanceCount = Math.round(RAIN * Math.min(1, weather.pour.value));
      splashGeo.instanceCount = Math.round(60 * Math.min(1, weather.pour.value));
      /* 축소본은 두 장면을 다 그린 뒤 한 번만 만든다 */
      renderer.setRenderTarget(rtScene);
      renderer.clear();
      rtScene.texture.generateMipmaps = false;
      renderer.render(front.scene, camera);
      rtScene.texture.generateMipmaps = true;
      renderer.render(room.scene, camera);
      glassMat.uniforms.vp.value.copy(view.vp);
      glassMat.uniforms.inv.value.copy(view.inv);
      glassMat.uniforms.eye.value.copy(camera.position);
      pass(glassMat, rtImage);
    },
  };
  self.resize();
  return self;
}
