// 수백 개의 모양을 한 덩어리로 합친다. 한 덩어리는 한 번에 그려지므로 건물 전체가 가벼워진다.
import * as THREE from 'three';

const O = new THREE.Object3D(),
  N3 = new THREE.Matrix3(),
  P = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  C = new THREE.Color();
const cache = new Map(),
  shape = (key, make) => {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  };

export class Bag {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.prop = [];
    this.uv = [];
    this.index = [];
    this.root = new THREE.Matrix4();
    this.count = 0;
  }
  // 재질은 꼭짓점에 적는다. r 거칠기, e 스스로 내는 빛, p 무늬 번호, m 금속/특수
  put(g, matrix, color, { r = 0.7, e = 0, p = 0, m = 0 } = {}) {
    const M = new THREE.Matrix4().multiplyMatrices(this.root, matrix),
      a = g.attributes,
      n = a.position.count,
      base = this.count;
    N3.getNormalMatrix(M);
    C.set(color);
    for (let i = 0; i < n; i++) {
      P.fromBufferAttribute(a.position, i).applyMatrix4(M);
      this.position.push(P.x, P.y, P.z);
      P.fromBufferAttribute(a.normal, i).applyMatrix3(N3).normalize();
      this.normal.push(P.x, P.y, P.z);
      this.color.push(C.r, C.g, C.b);
      this.prop.push(r, e, p, m);
      this.uv.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.index.push(base + g.index.getX(i));
    else for (let i = 0; i < n; i++) this.index.push(base + i);
    this.count += n;
    return this;
  }
  at(g, x, y, z, color, { rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, ...o } = {}) {
    O.position.set(x, y, z);
    O.rotation.set(rx, ry, rz);
    O.scale.set(sx, sy, sz);
    O.updateMatrix();
    return this.put(g, O.matrix, color, o);
  }
  box(x, y, z, w, h, d, color, o) {
    return this.at(
      shape('box', () => new THREE.BoxGeometry(1, 1, 1)),
      x,
      y,
      z,
      color,
      { ...o, sx: w, sy: h, sz: d },
    );
  }
  plane(x, y, z, w, h, color, o) {
    return this.at(
      shape('plane', () => new THREE.PlaneGeometry(1, 1)),
      x,
      y,
      z,
      color,
      { ...o, sx: w, sy: h, sz: 1 },
    );
  }
  ball(x, y, z, a, b, c, color, o) {
    return this.at(
      shape('ball', () => new THREE.SphereGeometry(1, 14, 10)),
      x,
      y,
      z,
      color,
      { ...o, sx: a, sy: b, sz: c },
    );
  }
  cyl(x, y, z, top, bottom, h, color, o) {
    const k = Math.round((top / bottom) * 50) / 50;
    return this.at(
      shape('cyl' + k, () => new THREE.CylinderGeometry(k, 1, 1, 16)),
      x,
      y,
      z,
      color,
      { ...o, sx: bottom, sy: h, sz: bottom },
    );
  }
  lathe(points, x, y, z, color, o) {
    return this.at(
      new THREE.LatheGeometry(
        points.map(p => new THREE.Vector2(...p)),
        18,
      ),
      x,
      y,
      z,
      color,
      o,
    );
  }
  tube(points, radius, color, o, steps = 24, sides = 5) {
    return this.at(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), steps, radius, sides),
      0,
      0,
      0,
      color,
      o,
    );
  }
  // 양 끝이 둥근 막대
  limb(a, b, ra, rb, color, o) {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      l = A.distanceTo(B),
      k = Math.round((rb / ra) * 20) / 20,
      g = shape('limb' + k, () => new THREE.CylinderGeometry(k, 1, 1, 10, 1, true));
    const q = new THREE.Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize());
    this.put(g, new THREE.Matrix4().compose(A.clone().lerp(B, 0.5), q, new THREE.Vector3(ra, l, ra)), color, o);
    this.ball(...a, ra, ra, ra, color, o);
    return this.ball(...b, rb, rb, rb, color, o);
  }
  // 사람: 관절 위치만 정하면 몸을 채운다. turn은 바라보는 방향 (0이면 창밖)
  person({ hip, chest, head, turn = 0, hands, elbows, knees, feet, shirt, pants, hair = '#1a1210', skin = '#c98f6c', bun, long }) {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      side = (p, k, up = 0) => [p[0] + c * k, p[1] + up, p[2] - s * k],
      cloth = { r: 0.9 },
      face = { r: 0.55 };
    for (const i of [0, 1]) {
      const k = i ? 1 : -1;
      if (knees) {
        this.limb(side(hip, k * 0.09), knees[i], 0.085, 0.06, pants, cloth);
        this.limb(knees[i], feet[i], 0.058, 0.042, pants, cloth);
        this.ball(feet[i][0] + s * 0.05, feet[i][1] - 0.02, feet[i][2] + c * 0.05, 0.05, 0.04, 0.08, '#2a2422');
      }
      this.limb(side(chest, k * 0.17, 0.08), elbows[i], 0.058, 0.046, shirt, cloth);
      this.limb(elbows[i], hands[i], 0.045, 0.032, shirt, cloth);
      this.ball(...hands[i], 0.04, 0.04, 0.04, skin, face);
    }
    this.limb(hip, chest, 0.145, 0.15, shirt, cloth);
    this.limb(side(chest, -0.13, 0.07), side(chest, 0.13, 0.07), 0.08, 0.08, shirt, cloth);
    this.limb([chest[0], chest[1] + 0.1, chest[2]], head, 0.05, 0.045, skin, face);
    head = [head[0], head[1] - 0.045, head[2]];
    this.ball(...head, 0.108, 0.128, 0.112, skin, face);
    this.ball(head[0] - s * 0.035, head[1] + 0.04, head[2] - c * 0.035, 0.13, 0.128, 0.13, hair, { r: 0.45 });
    if (bun) this.ball(head[0] - s * 0.07, head[1] + 0.14, head[2] - c * 0.07, 0.055, 0.05, 0.055, hair, { r: 0.45 });
    if (long)
      this.limb(
        [head[0] - s * 0.05, head[1], head[2] - c * 0.05],
        [head[0] - s * 0.1, head[1] - 0.26, head[2] - c * 0.1],
        0.1,
        0.07,
        hair,
        { r: 0.45 },
      );
    return this;
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    for (const [k, n] of [
      ['position', 3],
      ['normal', 3],
      ['color', 3],
      ['prop', 4],
      ['uv', 2],
    ])
      g.setAttribute(k, new THREE.Float32BufferAttribute(this[k], n));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    for (const k of ['position', 'normal', 'color', 'prop', 'uv', 'index']) this[k] = null;
    return new THREE.Mesh(g, material);
  }
}
