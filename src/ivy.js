// 담쟁이와 창턱의 제라늄. 잎 하나를 만들어 수백 장 복제하고 바람과 빗방울에 흔들리게 한다.
import * as THREE from 'three';
import { weather } from './stage.js';
import { noise, plain, surface } from './surfaces.js';

export const STEMS = [
  [[-1.75, -3], [-1.6, -1.6], [-1.72, -.7], [-1.45, .1], [-1.52, .75], [-1.2, 1.12], [-.72, 1.16], [-.25, 1.3], [.2, 1.24]],
  [[-1.6, -1.6], [-1.32, -1.1], [-1.4, -.55], [-1.16, -.2], [-1.2, .3]], [[-1.52, .75], [-1.75, 1.2], [-1.4, 1.7], [-.8, 1.75], [-.1, 2], [.7, 1.85]],
  [[-1.2, 1.12], [-1.05, .95], [-1.0, .7]], [[-.72, 1.16], [-.62, .98], [-.66, .82]], [[-1.72, -.7], [-2.05, -.1], [-1.95, .7], [-2.2, 1.4]], [[-1.32, -1.1], [-.9, -1.2], [-.5, -1.05], [-.1, -1.22]],
];

export function leafGeometry(lobes) {
  const p = [0, 0, .06], uv = [.5, .5], index = [], N = 30;
  for (let ring = 1; ring < 3; ring++) for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, stem = Math.exp(-(((a - Math.PI * 1.5) / .28) ** 2)) * .55;
    const r = ring / 2 * ((lobes ? .78 + .22 * Math.abs(Math.cos((a - Math.PI / 2) * 2.5)) ** .7 + .12 * Math.max(0, Math.sin(a)) : .86 + .05 * Math.cos(a * 9)) - stem);
    const x = Math.cos(a) * r, y = Math.sin(a) * r; p.push(x, y, .06 - Math.abs(x) * .28 * (1 - .4 * r) - r * r * .22 + Math.sin(a * 5) * .03 * r); uv.push(x * .48 + .5, y * .48 + .5);
  }
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; index.push(0, 1 + i, 1 + j, 1 + i, 1 + N + i, 1 + N + j, 1 + i, 1 + N + j, 1 + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.translate(0, .42, 0); g.computeVertexNormals();
  return g;
}
export const vein = (u, v) => { const x = Math.abs(u - .5), y = v - .3; let d = Math.abs(x) * 1.2; for (const k of [.55, 1.25, -.1]) d = Math.min(d, Math.abs(y - x * k) * .9 + (y < -.1 ? .1 : 0)); return Math.max(0, 1 - d * 32); };

// 식물 방 창문 왼쪽을 덮은 담쟁이
export const THICKET = [
  [[-2.05, -3], [-1.8, -1.7], [-1.95, -.7], [-1.6, .2], [-1.75, 1.1], [-1.5, 2.2]], [[-2.4, -3], [-2.3, -1], [-2.15, .4], [-2.3, 2]], [[-1.8, -1.7], [-1.45, -1.25], [-1.05, -1.4], [-.5, -1.25]],
  [[-1.95, -.7], [-1.5, -.6], [-1.3, -.15]], [[-1.6, .2], [-1.32, .7], [-1.2, 1.15], [-.75, 1.35]], [[-2.15, .4], [-1.85, .8], [-1.95, 1.5]],
];

export function createPlants(scene, time, rnd, lintel, stems = STEMS) {
  const leaf = surface(128, 3, (u, v) => noise(u, v, 14, 3) * .25 - vein(u, v) * .22, (u, v) => { const k = vein(u, v), t = .75 + noise(u, v, 9, 7) * .5; return [.3 * t + k * .16, .4 * t + k * .14, .2 * t + k * .1, .34 + noise(u, v, 20, 5) * .35]; });
  const material = plain({ ...leaf, side: THREE.DoubleSide });
  material.onBeforeCompile = s => {
    s.uniforms.time = time; s.uniforms.wind = weather.wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time, wind;').replace('#include <begin_vertex>', `vec3 transformed = position;
      float ph = instanceMatrix[3].x * 7. + instanceMatrix[3].y * 13.; float hit = fract(time * .37 + ph * 1.7); float nod = sin(time * 1.3 + ph) * .07 + wind * (.35 + .4 * sin(time * 4.3 + ph) + .15 * sin(time * 9. + ph * 3.)) + sin(hit * 40.) * exp(-hit * 14.) * .5;
      float cs = cos(nod), sn = sin(nod); transformed.yz = mat2(cs, sn, -sn, cs) * transformed.yz;`);
  };
  const petalMaterial = plain({ roughness: .4 }); petalMaterial.onBeforeCompile = material.onBeforeCompile;
  const place = (geometry, list, mat, parent = scene) => {
    const m = new THREE.InstancedMesh(geometry, mat, list.length), o = new THREE.Object3D();
    list.forEach((l, i) => { o.position.set(...l.p); o.rotation.set(l.rx, l.ry, l.rz, 'ZYX'); o.scale.setScalar(l.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, l.c); });
    m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  /* 담쟁이 줄기를 따라 잎을 붙인다 */
  const wood = plain({ color: '#3b2a20', roughness: .6 }), leaves = [], color = () => new THREE.Color().setHSL(.21 + rnd() * .15 - (rnd() < .12 ? .13 : 0), .12 + rnd() * .22, .26 + rnd() * .36);
  for (const s of stems) {
    const c = new THREE.CatmullRomCurve3(s.map(([x, y]) => new THREE.Vector3(x, y, .012 + rnd() * .012))), n = Math.ceil(c.getLength() * 62);
    const t = new THREE.Mesh(new THREE.TubeGeometry(c, 40, .0055, 6), wood); t.castShadow = true; scene.add(t);
    for (let i = 0; i < n; i++) { const p = c.getPoint(rnd()), d = (rnd() - .5) * .2; p.x += d; p.y += (rnd() - .5) * .15; if (Math.abs(p.x) < .93 && p.y < lintel && p.y > -.7) continue; leaves.push({ p: [p.x, p.y, .03 + rnd() * .06], rx: -.35 - rnd() * .5, ry: (rnd() - .5) * 1, rz: Math.PI + (rnd() - .5) * 1.7 - d * 4, s: .035 + rnd() ** 1.6 * .055, c: color() }); }
  }
  place(leafGeometry(true), leaves, material); if (stems !== STEMS) return;
  /* 창턱 오른쪽의 제라늄 */
  const pot = new THREE.Group(); pot.position.set(.83, -.638, .095); scene.add(pot);
  const clay = surface(128, 2, (u, v) => noise(u, v, 24, 2), (u, v, h) => { const t = .8 + h * .35, w = noise(u, v, 4, 9) > .62 ? .75 : 1; return [.55 * t * w, .27 * t * w, .17 * t * w, .45 + h * .4]; });
  const body = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.052, 0], [.055, .004], [.072, .095], [.08, .097], [.083, .102], [.083, .128], [.079, .132], [.072, .13], [.068, .112], [0, .11]].map(p => new THREE.Vector2(...p)), 40), plain(clay)); body.castShadow = body.receiveShadow = true; pot.add(body);
  const round = [], petals = [];
  for (let i = 0; i < 64; i++) { const a = rnd() * 6.283, e = rnd() ** .7, r = .03 + e * .085; round.push({ p: [Math.cos(a) * r, .135 + (1 - e) * .11 + rnd() * .03, Math.sin(a) * r * .8], rx: -1.1 + e * .75, ry: 0, rz: a - Math.PI / 2, s: .024 + rnd() * .022, c: color() }); }
  for (const [x, y, z] of [[-.045, .3, .02], [.035, .335, -.01], [.075, .27, .03], [-.005, .275, .05]]) { const s = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, .13, 0), new THREE.Vector3(x * .4, y * .72, z), new THREE.Vector3(x, y, z)]), 12, .0022, 5), wood); pot.add(s);
    for (let i = 0; i < 26; i++) { const u = rnd() * 2 - 1, a = rnd() * 6.283, k = Math.sqrt(1 - u * u) * .027; petals.push({ p: [x + Math.cos(a) * k, y + u * .02, z + Math.sin(a) * k], rx: rnd() * 3, ry: a, rz: rnd() * 6, s: .0105 + rnd() * .005, c: new THREE.Color().setHSL(.985 + rnd() * .02, .85, .34 + rnd() * .16) }); } }
  place(leafGeometry(false), round, material, pot);
  const petal = new THREE.CircleGeometry(1, 7); petal.translate(0, .8, 0);
  place(petal, petals, petalMaterial, pot);
}
