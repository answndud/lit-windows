// 담쟁이와 창턱의 제라늄. 잎 하나를 만들어 수백 장 복제하고 바람과 빗방울에 흔들리게 한다.
import * as THREE from 'three';
import { weather } from './stage.js';
import { noise, plain, surface } from './surfaces.js';

export const STEMS = [
  [
    [-1.75, -3],
    [-1.6, -1.6],
    [-1.72, -0.7],
    [-1.45, 0.1],
    [-1.52, 0.75],
    [-1.2, 1.12],
    [-0.72, 1.16],
    [-0.25, 1.3],
    [0.2, 1.24],
  ],
  [
    [-1.6, -1.6],
    [-1.32, -1.1],
    [-1.4, -0.55],
    [-1.16, -0.2],
    [-1.2, 0.3],
  ],
  [
    [-1.52, 0.75],
    [-1.75, 1.2],
    [-1.4, 1.7],
    [-0.8, 1.75],
    [-0.1, 2],
    [0.7, 1.85],
  ],
  [
    [-1.2, 1.12],
    [-1.05, 0.95],
    [-1.0, 0.7],
  ],
  [
    [-0.72, 1.16],
    [-0.62, 0.98],
    [-0.66, 0.82],
  ],
  [
    [-1.72, -0.7],
    [-2.05, -0.1],
    [-1.95, 0.7],
    [-2.2, 1.4],
  ],
  [
    [-1.32, -1.1],
    [-0.9, -1.2],
    [-0.5, -1.05],
    [-0.1, -1.22],
  ],
];

export function leafGeometry(lobes) {
  const p = [0, 0, 0.06],
    uv = [0.5, 0.5],
    index = [],
    N = 30;
  for (let ring = 1; ring < 3; ring++)
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2,
        stem = Math.exp(-(((a - Math.PI * 1.5) / 0.28) ** 2)) * 0.55;
      const r =
        (ring / 2) *
        ((lobes
          ? 0.78 + 0.22 * Math.abs(Math.cos((a - Math.PI / 2) * 2.5)) ** 0.7 + 0.12 * Math.max(0, Math.sin(a))
          : 0.86 + 0.05 * Math.cos(a * 9)) -
          stem);
      const x = Math.cos(a) * r,
        y = Math.sin(a) * r;
      p.push(x, y, 0.06 - Math.abs(x) * 0.28 * (1 - 0.4 * r) - r * r * 0.22 + Math.sin(a * 5) * 0.03 * r);
      uv.push(x * 0.48 + 0.5, y * 0.48 + 0.5);
    }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    index.push(0, 1 + i, 1 + j, 1 + i, 1 + N + i, 1 + N + j, 1 + i, 1 + N + j, 1 + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.translate(0, 0.42, 0);
  g.computeVertexNormals();
  return g;
}
export const vein = (u, v) => {
  const x = Math.abs(u - 0.5),
    y = v - 0.3;
  let d = Math.abs(x) * 1.2;
  for (const k of [0.55, 1.25, -0.1]) d = Math.min(d, Math.abs(y - x * k) * 0.9 + (y < -0.1 ? 0.1 : 0));
  return Math.max(0, 1 - d * 32);
};

// 식물 방 창문 왼쪽을 덮은 담쟁이
export const THICKET = [
  [
    [-2.05, -3],
    [-1.8, -1.7],
    [-1.95, -0.7],
    [-1.6, 0.2],
    [-1.75, 1.1],
    [-1.5, 2.2],
  ],
  [
    [-2.4, -3],
    [-2.3, -1],
    [-2.15, 0.4],
    [-2.3, 2],
  ],
  [
    [-1.8, -1.7],
    [-1.45, -1.25],
    [-1.05, -1.4],
    [-0.5, -1.25],
  ],
  [
    [-1.95, -0.7],
    [-1.5, -0.6],
    [-1.3, -0.15],
  ],
  [
    [-1.6, 0.2],
    [-1.32, 0.7],
    [-1.2, 1.15],
    [-0.75, 1.35],
  ],
  [
    [-2.15, 0.4],
    [-1.85, 0.8],
    [-1.95, 1.5],
  ],
];

export function createPlants(scene, time, rnd, lintel, stems = STEMS) {
  const leaf = surface(
    128,
    3,
    (u, v) => noise(u, v, 14, 3) * 0.25 - vein(u, v) * 0.22,
    (u, v) => {
      const k = vein(u, v),
        t = 0.75 + noise(u, v, 9, 7) * 0.5;
      return [0.3 * t + k * 0.16, 0.4 * t + k * 0.14, 0.2 * t + k * 0.1, 0.34 + noise(u, v, 20, 5) * 0.35];
    },
  );
  const material = plain({ ...leaf, side: THREE.DoubleSide });
  material.onBeforeCompile = s => {
    s.uniforms.time = time;
    s.uniforms.wind = weather.wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time, wind;').replace(
      '#include <begin_vertex>',
      `vec3 transformed = position;
      float ph = instanceMatrix[3].x * 7. + instanceMatrix[3].y * 13.; float hit = fract(time * .37 + ph * 1.7); float nod = sin(time * 1.3 + ph) * .07 + wind * (.35 + .4 * sin(time * 4.3 + ph) + .15 * sin(time * 9. + ph * 3.)) + sin(hit * 40.) * exp(-hit * 14.) * .5;
      float cs = cos(nod), sn = sin(nod); transformed.yz = mat2(cs, sn, -sn, cs) * transformed.yz;`,
    );
  };
  const petalMaterial = plain({ roughness: 0.4 });
  petalMaterial.onBeforeCompile = material.onBeforeCompile;
  const place = (geometry, list, mat, parent = scene) => {
    const m = new THREE.InstancedMesh(geometry, mat, list.length),
      o = new THREE.Object3D();
    list.forEach((l, i) => {
      o.position.set(...l.p);
      o.rotation.set(l.rx, l.ry, l.rz, 'ZYX');
      o.scale.setScalar(l.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, l.c);
    });
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  /* 담쟁이 줄기를 따라 잎을 붙인다 */
  const wood = plain({ color: '#3b2a20', roughness: 0.6 }),
    leaves = [],
    color = () => new THREE.Color().setHSL(0.21 + rnd() * 0.15 - (rnd() < 0.12 ? 0.13 : 0), 0.12 + rnd() * 0.22, 0.26 + rnd() * 0.36);
  for (const s of stems) {
    const c = new THREE.CatmullRomCurve3(s.map(([x, y]) => new THREE.Vector3(x, y, 0.012 + rnd() * 0.012))),
      n = Math.ceil(c.getLength() * 62);
    const t = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.0055, 6), wood);
    t.castShadow = true;
    scene.add(t);
    for (let i = 0; i < n; i++) {
      const p = c.getPoint(rnd()),
        d = (rnd() - 0.5) * 0.2;
      p.x += d;
      p.y += (rnd() - 0.5) * 0.15;
      if (Math.abs(p.x) < 0.93 && p.y < lintel && p.y > -0.7) continue;
      leaves.push({
        p: [p.x, p.y, 0.03 + rnd() * 0.06],
        rx: -0.35 - rnd() * 0.5,
        ry: (rnd() - 0.5) * 1,
        rz: Math.PI + (rnd() - 0.5) * 1.7 - d * 4,
        s: 0.035 + rnd() ** 1.6 * 0.055,
        c: color(),
      });
    }
  }
  place(leafGeometry(true), leaves, material);
  if (stems !== STEMS) return;
  /* 창턱 오른쪽의 제라늄 */
  const pot = new THREE.Group();
  pot.position.set(0.83, -0.638, 0.095);
  scene.add(pot);
  const clay = surface(
    128,
    2,
    (u, v) => noise(u, v, 24, 2),
    (u, v, h) => {
      const t = 0.8 + h * 0.35,
        w = noise(u, v, 4, 9) > 0.62 ? 0.75 : 1;
      return [0.55 * t * w, 0.27 * t * w, 0.17 * t * w, 0.45 + h * 0.4];
    },
  );
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, 0],
        [0.052, 0],
        [0.055, 0.004],
        [0.072, 0.095],
        [0.08, 0.097],
        [0.083, 0.102],
        [0.083, 0.128],
        [0.079, 0.132],
        [0.072, 0.13],
        [0.068, 0.112],
        [0, 0.11],
      ].map(p => new THREE.Vector2(...p)),
      40,
    ),
    plain(clay),
  );
  body.castShadow = body.receiveShadow = true;
  pot.add(body);
  const round = [],
    petals = [];
  for (let i = 0; i < 64; i++) {
    const a = rnd() * 6.283,
      e = rnd() ** 0.7,
      r = 0.03 + e * 0.085;
    round.push({
      p: [Math.cos(a) * r, 0.135 + (1 - e) * 0.11 + rnd() * 0.03, Math.sin(a) * r * 0.8],
      rx: -1.1 + e * 0.75,
      ry: 0,
      rz: a - Math.PI / 2,
      s: 0.024 + rnd() * 0.022,
      c: color(),
    });
  }
  for (const [x, y, z] of [
    [-0.045, 0.3, 0.02],
    [0.035, 0.335, -0.01],
    [0.075, 0.27, 0.03],
    [-0.005, 0.275, 0.05],
  ]) {
    const s = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.13, 0), new THREE.Vector3(x * 0.4, y * 0.72, z), new THREE.Vector3(x, y, z)]),
        12,
        0.0022,
        5,
      ),
      wood,
    );
    pot.add(s);
    for (let i = 0; i < 26; i++) {
      const u = rnd() * 2 - 1,
        a = rnd() * 6.283,
        k = Math.sqrt(1 - u * u) * 0.027;
      petals.push({
        p: [x + Math.cos(a) * k, y + u * 0.02, z + Math.sin(a) * k],
        rx: rnd() * 3,
        ry: a,
        rz: rnd() * 6,
        s: 0.0105 + rnd() * 0.005,
        c: new THREE.Color().setHSL(0.985 + rnd() * 0.02, 0.85, 0.34 + rnd() * 0.16),
      });
    }
  }
  place(leafGeometry(false), round, material, pot);
  const petal = new THREE.CircleGeometry(1, 7);
  petal.translate(0, 0.8, 0);
  place(petal, petals, petalMaterial, pot);
}
