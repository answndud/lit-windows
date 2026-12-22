import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { fbm, noise, plain, surface, worldMapped } from './surfaces.js';
import { createCat } from './cat3d.js';
import { createPlants } from './ivy.js';
import { createSound } from './sound.js';

const T0 = performance.now(), mark = n => { (window.marks ??= []).push(n + ' ' + Math.round(performance.now() - T0)); };
const canvas = document.getElementById('view');
let still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.autoClear = false;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;

let seed = 11;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const WIN = { w: 1.9, h: 1.3 };       // 창문 구멍 (미터). 벽 앞면이 z = 0
const scene = new THREE.Scene(), inside_ = new THREE.Scene(); // 바깥과 방 안을 나눠, 서로 닿지 않는 조명은 계산하지 않는다
const clock = { value: 40 }, small = innerWidth < 700;
const camera = new THREE.PerspectiveCamera(34, 1, .1, 40);

/* ---------- 밤 골목이 비치는 환경 ---------- */
{
  const env = new THREE.Scene();
  const panel = (color, power, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.copy(p); m.lookAt(0, 0, 0); env.add(m); };
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#0a1020', side: THREE.BackSide })));
  panel('#3a5688', 1.6, 26, 9, V(0, 15, 6)); panel('#ffb060', 14, 1.2, 1.2, V(-8, 5, 8)); panel('#ffb060', 7, 1, 1, V(9, 2, 9));
  panel('#5fa8ff', 5, 2.4, .6, V(4, -2, 11)); panel('#ff5a3c', 4, 1.6, .5, V(-5, -3, 10)); panel('#ffc27a', 3, .5, 3, V(1, 1, 13));
  const p = new THREE.PMREMGenerator(renderer);
  scene.environment = p.fromScene(env, .02).texture;
  scene.environmentIntensity = .55;
  p.dispose();
}

mark('env');
/* ---------- 재질 ---------- */
const wet = (u, v) => Math.max(0, Math.min(1, (fbm(u, v, 3, 3, 40) - .4) * 4));
const brickSurface = surface(512, 1.9, (u, v) => {
  const pit = Math.max(0, noise(u, v, 90, 3) - .8) * 1.5;
  return fbm(u, v, 14, 6, 1) * .9 - pit;
}, (u, v, h) => {
  const w = wet(u, v), t = .5 + h * .6 - w * .24, s = fbm(u, v, 5, 4, 9);
  return [Math.min(1, t * (.94 + s * .12)), Math.min(1, t * (.92 + s * .1)), Math.min(1, t * .95), .92 - w * .66 + (h - .4) * .2];
});
const mortarSurface = surface(384, 4, (u, v) => fbm(u, v, 40, 4, 5), (u, v, h) => { const t = .3 + h * .3; return [t, t * .95, t * .88, .95 - wet(u, v) * .5]; });
const metalSurface = surface(384, 2, (u, v) => fbm(u, v, 9, 6, 12) * (fbm(u, v, 7, 4, 13) > .63 ? 1.3 : .25), (u, v, h) => {
  const chip = Math.max(0, Math.min(1, (fbm(u, v, 7, 4, 13) - .6) * 6)), g = .85 + noise(u, v, 60, 2) * .15;
  return [(.15 + chip * .06) * g, (.23 - chip * .115) * g, (.22 - chip * .155) * g, .3 + chip * .55 + h * .1];
});
const potSurface = surface(256, 2.6, (u, v) => { let m = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const x = Math.floor(u * 22) + i, y = Math.floor(v * 10) + j; m = Math.min(m, Math.hypot(u * 22 - x - .5 - noise((x + 22) % 22 / 22, (y + 10) % 10 / 10, 22, 4) * .4, v * 10 - y - .5 - noise((y + 10) % 10 / 10, (x + 22) % 22 / 22, 22, 8) * .4)); } return Math.min(m, .8) * .42; }, (u, v) => { const s = fbm(u, v, 8, 5, 3); return [.95, .67 + s * .06, .28 + s * .07, .2 + s * .22]; });
const woodSurface = surface(512, 3, (u, v) => fbm(u * .12 + fbm(u, v, 3, 2, 6) * .02, v, 40, 4, 6), (u, v, h) => { const t = .55 + h * .7; return [.46 * t, .25 * t, .13 * t, .5 + h * .25]; });
const tileSurface = surface(512, 5, (u, v) => {
  const x = u * 8 % 1, y = v * 8 % 1, e = Math.min(x, 1 - x, y, 1 - y), id = noise(Math.floor(u * 8) / 8, Math.floor(v * 8) / 8, 8, 2);
  return Math.min(1, Math.max(0, (e - .025) / .05)) * .8 + noise(u, v, 24, 3) * .1 + id * x * .1;
}, (u, v, h) => { const id = noise(Math.floor(u * 8) / 8, Math.floor(v * 8) / 8, 8, 5), t = .75 + id * .35, g = h < .4; return g ? [.38, .35, .3, .9] : [.24 * t, .43 * t, .38 * t, .13 + noise(u, v, 12, 3) * .1]; });

mark('textures');
const std = plain, phy = ({ clearcoat, clearcoatRoughness, sheen, sheenColor, sheenRoughness, ...o }) => plain(o);
const M = {
  brick: worldMapped(std({ ...brickSurface, normalScale: new THREE.Vector2(1.3, 1.3) }), .9, clock),
  mortar: worldMapped(std({ ...mortarSurface, color: '#a79d92' }), 1.4, clock),
  stone: worldMapped(std({ ...mortarSurface, color: '#d8d2c6', roughness: .75 }), 1, clock),
  frame: worldMapped(std({ ...metalSurface, metalness: .35 }), 1.6, clock),
  pipe: worldMapped(std({ ...metalSurface, metalness: .55, color: '#d9c5b0' }), 1.1, clock),
  pot: std({ ...potSurface, metalness: .82, color: '#ffe2a4', envMapIntensity: 5 }),
  wood: std({ ...woodSurface }), tile: std({ ...tileSurface }),
  plaster: std({ ...mortarSurface, color: '#d9a47e', normalScale: new THREE.Vector2(.2, .2) }),
  steel: std({ color: '#c9ccd0', metalness: 1, roughness: .26 }), iron: std({ color: '#22242a', metalness: .7, roughness: .48 }),
  enamel: phy({ color: '#0f4a42', roughness: .25, clearcoat: 1, clearcoatRoughness: .08, side: THREE.DoubleSide }),
  cream: phy({ color: '#e9dfca', roughness: .3, clearcoat: .7, side: THREE.DoubleSide }), blue: phy({ color: '#2f5a70', roughness: .3, clearcoat: .8, side: THREE.DoubleSide }),
  red: phy({ color: '#9c2a20', roughness: .3, clearcoat: .8 }), mint: phy({ color: '#7f979c', roughness: .28, clearcoat: .8 }),
  glass: phy({ color: '#cfe4dc', roughness: .05, transparent: true, opacity: .1, clearcoat: 1 }),
  cloth: phy({ color: '#9a6a50', roughness: .95, sheen: 1, sheenColor: '#ffcf9a', side: THREE.DoubleSide }),
};
const add = (geometry, material, x = 0, y = 0, z = 0, parent = scene) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const box = (w, h, d, material, x, y, z, r = .008, parent) => add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), material, x, y, z, parent);
const lathe = (points, material, x, y, z, parent) => add(new THREE.LatheGeometry(new THREE.SplineCurve(points.map(p => new THREE.Vector2(...p))).getPoints(26), 40), material, x, y, z, parent);
const rod = (a, b, r, material, parent) => { const m = add(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 16), material, 0, 0, 0, parent); m.position.lerpVectors(a, b, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return m; };
const tube = (points, r, material, parent, steps = 40, sides = 7) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, sides), material, 0, 0, 0, parent);

/* ---------- 바깥벽: 벽돌 한 장씩 ---------- */
// 뒷면과 밑동은 보이지 않으므로 앞면, 비스듬한 모서리, 옆면만 만든다 (한 장에 삼각형 26개)
function brickGeometry(L, H, D, b) {
  const p = [], n = [], index = [], x = .5, y = .5, z = .5, bx = b / L, by = b / H, bz = b / D;
  const rings = [[x - bx, y - by, z, .0], [x, y, z - bz, .85], [x, y, -z, 1]];
  for (const [rx, ry, rz, out] of rings) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(sx * rx, sy * ry, rz); const v = V(sx * out * .7 * L, sy * out * .7 * H, (1 - out * .8) * D).normalize(); n.push(v.x, v.y, v.z); }
  index.push(0, 1, 2, 0, 2, 3); for (const r of [0, 4]) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; index.push(r + i, r + 4 + i, r + 4 + j, r + i, r + 4 + j, r + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(24), 2)); g.setIndex(index); return g;
}
let wall;
function buildWall(halfW, halfH) {
  if (wall) { scene.remove(wall); wall.dispose(); }
  const L = .215, H = .068, gap = .013, rows = Math.ceil(halfH / (H + gap)), cols = Math.ceil(halfW / (L + gap)) + 1, list = [];
  const inX = WIN.w / 2 + .012, inTop = WIN.h / 2 + .24, inBottom = -WIN.h / 2 - .1;
  for (let r = -rows; r <= rows; r++) for (let c = -cols; c <= cols; c++) {
    const y = r * (H + gap); let x0 = (c + (r & 1 ? .5 : 0)) * (L + gap) - L / 2, x1 = x0 + L;
    if (y + H / 2 > inBottom && y - H / 2 < inTop) { if (x0 < inX && x1 > inX) x0 = inX; if (x1 > -inX && x0 < -inX) x1 = -inX; if (x0 >= -inX && x1 <= inX || x1 - x0 < .03) continue; }
    list.push([(x0 + x1) / 2, y, 0, x1 - x0, H]);
  }
  for (let i = 0; i < 25; i++) list.push([(i - 12) * .081, WIN.h / 2 + .125, .012, .068, .215]); // 창문 위 세워 쌓은 벽돌
  wall = new THREE.InstancedMesh(brickGeometry(L, H, .11, .006), M.brick, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), color = new THREE.Color();
  list.forEach(([x, y, z, w, h], i) => {
    q.setFromEuler(e.set((rnd() - .5) * .03, (rnd() - .5) * .022, (rnd() - .5) * .012));
    m.compose(V(x, y, z - .055 + (rnd() - .5) * .013), q, V(w, h, .11)); wall.setMatrixAt(i, m);
    const dark = rnd() < .16; color.setHSL(.028 + rnd() * .022, dark ? .16 : .3 + rnd() * .14, dark ? .17 : .27 + rnd() * .13); wall.setColorAt(i, color);
  });
  wall.castShadow = wall.receiveShadow = true;
  scene.add(wall);
}
{
  const s = new THREE.Shape(); s.moveTo(-9, -9); s.lineTo(9, -9); s.lineTo(9, 9); s.lineTo(-9, 9);
  const hole = new THREE.Path(), x = WIN.w / 2, y = WIN.h / 2; hole.moveTo(-x, -y); hole.lineTo(-x, y); hole.lineTo(x, y); hole.lineTo(x, -y); s.holes.push(hole);
  add(new THREE.ExtrudeGeometry(s, { depth: .2, bevelEnabled: false }), M.mortar, 0, 0, -.218);
}
/* 창틀, 창턱, 배관 */
const FZ = -.12;
for (const s of [-1, 1]) { box(.06, WIN.h, .09, M.frame, s * (WIN.w / 2 - .03), 0, FZ); box(WIN.w, .06, .09, M.frame, 0, s * (WIN.h / 2 - .03), FZ); }
for (const x of [-.31, .31]) box(.036, WIN.h - .1, .06, M.frame, x, 0, FZ + .005, .006);
for (const x of [-.62, .62]) box(.58, .026, .05, M.frame, x, .3, FZ + .005, .005);
const sill = box(WIN.w + .22, .075, .34, M.stone, 0, -WIN.h / 2 - .04, .03, .012); sill.rotation.x = .05;
{
  const x = 1.33; add(new THREE.CylinderGeometry(.047, .047, 14, 28), M.pipe, x, 0, .075);
  for (const y of [-2.7, -1.1, .55, 2.2]) { add(new THREE.CylinderGeometry(.057, .057, .11, 28), M.pipe, x, y, .075); box(.17, .026, .012, M.iron, x, y, .012, .003); for (const s of [-1, 1]) { const b = add(new THREE.CylinderGeometry(.009, .009, .012, 6), M.steel, x + s * .072, y, .022); b.rotation.x = Math.PI / 2; } }
  tube([V(-7, 1.12, .03), V(-3, 1.02, .03), V(-1.4, .98, .035), V(-.2, 1.0, .03), V(1.2, .95, .13), V(3, 1.05, .03), V(7, 1, .03)], .0095, M.iron);
  tube([V(-7, 1.05, .03), V(-2.6, .97, .03), V(-1.25, .9, .03), V(-1.17, .3, .026), V(-1.19, -.5, .026), V(-1.16, -4, .03)], .007, M.iron);
}

/* ---------- 방 안 ---------- */
M.iron = M.iron.clone(); M.steel = M.steel.clone();
const room = new THREE.Group(); room.position.set(0, -.12, 0); inside_.add(room);
const inside = (w, h, material, x, y, z, rx, ry, repeat) => { const g = new THREE.PlaneGeometry(w, h); if (repeat) for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * repeat[0], g.attributes.uv.getY(i) * repeat[1]); const m = add(g, material, x, y, z, room); m.rotation.set(rx, ry, 0); m.castShadow = false; return m; };
const D = -1.95;
inside(4.4, 1.5, M.plaster, 0, 1.05, D, 0, 0); inside(4.4, 1.1, M.tile, 0, -.25, D + .012, 0, 0, [4, 1]);
inside(-D - .22, 3.4, M.plaster, -2.1, 0, D / 2 - .11, 0, Math.PI / 2); inside(-D - .22, 3.4, M.plaster, 2.1, 0, D / 2 - .11, 0, -Math.PI / 2);
inside(4.4, -D - .22, M.plaster, 0, 1.65, D / 2 - .11, Math.PI / 2, 0); inside(4.4, -D - .22, M.wood, 0, -1.6, D / 2 - .11, -Math.PI / 2, 0, [3, 1]);
box(4.3, .055, .66, M.wood, 0, -.47, D + .34, .01, room); box(4.2, 1, .58, M.wood, 0, -1, D + .3, .01, room);
box(1.75, .034, .24, M.wood, -.05, .36, D + .13, .006, room);
for (const x of [-.75, .65]) rod(V(x, .33, D + .02), V(x, .2, D + .02), .008, M.iron, room);
const bowl = (r, material, x, y, z) => lathe([[.001, .004], [r * .42, 0], [r * .5, .012], [r * .85, r * .42], [r, r * .8], [r * .95, r * .8], [r * .78, r * .42], [.001, .03]], material, x, y, z, room);
for (let i = 0; i < 4; i++) bowl(.09, i % 2 ? M.blue : M.cream, -.7, .378 + i * .026, D + .13);
[['#7a1408', -.46, .17], ['#a86a14', -.33, .13], ['#2f4412', -.2, .19], ['#42190a', .5, .15], ['#94703a', .63, .12]].forEach(([c, x, h]) => { add(new THREE.CylinderGeometry(.043, .043, h * .68, 28), std({ color: c, roughness: .85 }), x, .378 + h * .34, D + .13, room); add(new THREE.CylinderGeometry(.05, .05, h, 28), M.glass, x, .378 + h / 2, D + .13, room).castShadow = false; add(new THREE.CylinderGeometry(.051, .051, .026, 28), M.steel, x, .378 + h + .013, D + .13, room).material = M.iron; });
lathe([[.001, 0], [.09, 0], [.115, .04], [.1, .11], [.05, .145], [.001, .15]], M.blue, .22, .378, D + .13, room);
{ const h = add(new THREE.TorusGeometry(.075, .008, 10, 30, Math.PI), M.iron, .22, .5, D + .13, room); h.scale.y = 1.2; tube([V(.32, .43, D + .13), V(.37, .46, D + .13), V(.395, .52, D + .13)], .014, M.blue, room); }
rod(V(-.95, .2, D + .06), V(.88, .2, D + .06), .007, M.steel, room);
[[-.62, .055], [-.44, .085], [1.12, .1]].forEach(([x, r]) => { rod(V(x, .19, D + .07), V(x, -.02, D + .07), .006, M.steel, room); const p = add(new THREE.CylinderGeometry(r, r * .86, .03, 40), M.iron, x, -.02 - r, D + .075, room); p.rotation.x = Math.PI / 2; });
/* 버너와 냄비: 창 가까운 조리대 위 */
const stove = new THREE.Group(); stove.position.set(-.02, -.44, D + .44); stove.scale.setScalar(1.6); room.add(stove);
box(.42, .07, .28, M.mint, 0, .035, 0, .014, stove); { const k = add(new THREE.CylinderGeometry(.02, .022, .024, 24), M.cream, .15, .036, .15, stove); k.rotation.x = Math.PI / 2; }
for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78, b = box(.1, .012, .008, M.iron, Math.cos(a) * .075, .088, Math.sin(a) * .075, .002, stove); b.rotation.y = -a; }
const flames = []; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, f = new THREE.Mesh(new THREE.ConeGeometry(.0065, .03, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(.15, .45, 1.8) })); f.position.set(Math.cos(a) * .062, .084, Math.sin(a) * .062); stove.add(f); flames.push(f); }
lathe([[.001, .1], [.1, .1], [.13, .108], [.142, .14], [.145, .215], [.152, .226], [.149, .231], [.138, .222], [.134, .14], [.001, .112]], M.pot, 0, 0, 0, stove);
for (const s of [-1, 1]) { const h = add(new THREE.TorusGeometry(.036, .0075, 12, 30, Math.PI), M.pot, s * .144, .188, 0, stove); h.rotation.set(Math.PI / 2, 0, -s * Math.PI / 2); }
{ const soup = add(new THREE.CircleGeometry(.137, 48), phy({ color: '#8f2308', roughness: .12, clearcoat: 1 }), 0, .2, 0, stove); soup.rotation.x = -Math.PI / 2;
  const noodle = std({ color: '#e9b95c', roughness: .4 }); for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, r = rnd() * .08, pts = []; for (let k = 0; k < 7; k++) pts.push(V(Math.cos(a) * r + Math.sin(k * 1.4 + i) * .035, .201 + rnd() * .008, Math.sin(a) * r + Math.cos(k * 1.1 + i) * .035)); tube(pts, .0036, noodle, stove, 14, 4); } }
/* 달걀 그릇, 라디오, 의자 */
bowl(.12, M.blue, -.56, -.44, D + .42); [[-.6, .4], [-.52, .4], [-.56, .46]].forEach(([x, z], i) => { const e = add(new THREE.SphereGeometry(.038, 28, 20), std({ color: ['#c98a5c', '#dba578', '#e6bf98'][i], roughness: .62 }), x, -.44 + .1 + (i === 2 ? .02 : 0), D + z, room); e.scale.y = 1.28; e.rotation.z = i - 1; });
{ const r = new THREE.Group(); r.position.set(1.02, -.44, D + .36); r.rotation.y = -.3; room.add(r); box(.34, .2, .1, M.red, 0, .1, 0, .025, r); const s = add(new THREE.CylinderGeometry(.068, .068, .012, 40), M.iron, -.075, .1, .05, r); s.rotation.x = Math.PI / 2; box(.12, .04, .008, std({ color: '#ffd890', emissive: '#ff9d3c', emissiveIntensity: 1.4 }), .08, .14, .051, .003, r); for (const x of [.045, .115]) { const k = add(new THREE.CylinderGeometry(.018, .018, .02, 24), M.steel, x, .07, .055, r); k.rotation.x = Math.PI / 2; } rod(V(-.14, .2, 0), V(.12, .37, -.02), .0025, M.steel, r); }
box(.8, 2.2, .7, M.mint, 1.72, -.3, D + .4, .06, room); rod(V(1.4, .1, D + .78), V(1.4, -.35, D + .78), .012, M.steel, room);
/* 커튼 */
{ const g = new THREE.PlaneGeometry(.62, 1.5, 90, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = (y + .75) / 1.5; p.setX(i, x * (.72 + .28 * k)); p.setZ(i, Math.sin(x * 58 + Math.sin(y * 3) * .5) * (.018 + .012 * (1 - k)) + Math.sin(x * 23) * .012); } g.computeVertexNormals(); add(g, M.cloth, -.78, .06, -.27, inside_); }
/* 창턱에 앉아 냄비를 보는 고양이 */
box(WIN.w + .3, .03, .34, M.wood, 0, -.585, -.35, .008, inside_);
const { cat, head, tail, eye } = createCat(14); cat.position.set(.56, -.571, -.345); cat.rotation.y = .22; cat.scale.setScalar(1.22); inside_.add(cat);
/* 벽시계 (지금 시각), 도마와 파 */
{ const c = new THREE.Group(); c.position.set(.93, .82, D + .03); room.add(c); const rim = add(new THREE.TorusGeometry(.125, .014, 14, 48), M.red, 0, 0, .01, c); rim.castShadow = false; const face = add(new THREE.CircleGeometry(.122, 48), M.cream, 0, 0, .006, c); face.castShadow = false; const now = new Date();
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; const t = box(.006, i % 3 ? .013 : .024, .003, M.iron, Math.sin(a) * .1, Math.cos(a) * .1, .01, .001, c); t.rotation.z = -a; }
  for (const [turn, l, w] of [[(now.getHours() % 12 + now.getMinutes() / 60) / 12, .055, .009], [now.getMinutes() / 60, .085, .006]]) { const a = turn * 6.283, h = box(w, l, .004, M.iron, Math.sin(a) * l / 2, Math.cos(a) * l / 2, .016, .001, c); h.rotation.z = -a; } }
{ const b = box(.34, .022, .2, M.wood, .48, -.43, D + .46, .008, room); b.rotation.y = .2; const green = std({ color: '#5f8a34', roughness: .4 }), white = std({ color: '#e8ead2', roughness: .4 }); for (let i = 0; i < 6; i++) { const z = D + .4 + i * .02, y = -.405 + (i % 2) * .012; rod(V(.34, y, z), V(.47, y, z), .008, white, room); rod(V(.47, y, z), V(.7, y + .012 * (i % 3), z + (i - 3) * .012), .0065, green, room); } }
/* ---------- 조명 ---------- */
const lampRig = new THREE.Group(); lampRig.position.set(-.02, 1.36, D + .86); room.add(lampRig);
rod(V(0, 0, 0), V(0, -.62, 0), .005, M.iron, lampRig);
lathe([[.02, .07], [.03, .06], [.06, .04], [.13, .012], [.2, -.06], [.205, -.075], [.197, -.07], [.125, .002], [.03, .03]], M.enamel, 0, -.66, 0, lampRig);
add(new THREE.SphereGeometry(.036, 24, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(20, 11.5, 4.6) }), 0, -.7, 0, lampRig).castShadow = false; const bulbGlow = lampRig.children.at(-1).material;
const bulb = new THREE.PointLight('#ffbd78', 9.5, 9, 1.7); bulb.position.y = -.75; bulb.castShadow = true; bulb.shadow.mapSize.set(512, 512); bulb.shadow.bias = -.002; bulb.shadow.normalBias = .02; bulb.shadow.radius = 5; bulb.shadow.camera.near = .05; lampRig.add(bulb);
const fire = new THREE.PointLight('#4b86ff', .05, .8, 2); fire.position.set(0, .06, .2); stove.add(fire);
const dusk = new THREE.PointLight('#ffc08a', .32, 1.6, 1.5); dusk.position.set(.15, .15, .15); inside_.add(dusk); // 창으로 들어오는 가로등 빛
const spill = new THREE.PointLight('#ffb163', 2.1, 2.4, 1.6); spill.position.set(-.02, .42, -.42); scene.add(spill); // 창밖으로 새어 나와 창틀과 창턱에 닿는 빛
const street = new THREE.SpotLight('#ffc58f', 80, 14, .75, .7, 1.8); street.position.set(-3.6, 2.9, 1.25); street.target.position.set(.4, -.4, 0); scene.add(street, street.target);
street.castShadow = true; street.shadow.mapSize.set(2048, 2048); street.shadow.bias = -.0004; street.shadow.normalBias = .006; street.shadow.radius = 3; street.shadow.camera.near = 1;
const moon = new THREE.DirectionalLight('#6f94d8', .55); moon.position.set(3, 4, 3.5); scene.add(moon);

/* 김 */ mark('lights');
const puffs = []; { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const r = Math.hypot(x - 64, y - 64) / 64, a = Math.max(0, 1 - r) ** 1.6 * Math.max(0, fbm(x / 128, y / 128, 4, 5, 21) * 2.1 - .55), i = (y * 128 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = a * 255; } g.putImageData(d, 0, 0); const map = new THREE.CanvasTexture(c);
  for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: new THREE.Color(1.5, 1.05, .68), transparent: true, depthWrite: false })); s.userData = { phase: i / 16, turn: rnd() * 6, side: rnd() - .5 }; stove.add(s); puffs.push(s); } }

/* 빗줄기 */
const RAIN = 520, rainGeo = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(1, 1); rainGeo.index = p.index; rainGeo.attributes.position = p.attributes.position; const a = new Float32Array(RAIN * 4); for (let i = 0; i < a.length; i++) a[i] = rnd(); rainGeo.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); rainGeo.instanceCount = RAIN; }
const rainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 } }, vertexShader: `attribute vec4 seed; uniform float time; varying vec2 q; varying vec3 w; void main(){ float z=.12+seed.z*2.3; float f=fract(seed.y-time*(.95+seed.w*.35)); vec3 c=vec3((seed.x-.5)*6.+f*.25,(f-.5)*5.6,z); w=c; q=position.xy; vec3 p=c+vec3(position.x*.0024+position.y*.012,position.y*(.13+seed.w*.12),0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `varying vec2 q; varying vec3 w; void main(){ float a=(1.-abs(q.x)*2.)*smoothstep(.5,.0,abs(q.y)); float l=.9*exp(-length(w-vec3(-1.6,1.4,.8))*.8)+.12; float win=exp(-length(w.xy*vec2(.7,1.))*1.6-w.z*.6); gl_FragColor=vec4((vec3(1.,.75,.5)*l+vec3(1.,.62,.3)*win*.7+vec3(.1,.16,.28)*.6)*a*.55,1.);}` });
const rain = new THREE.Mesh(rainGeo, rainMat); rain.frustumCulled = false; scene.add(rain);

/* 창턱에 튀는 빗방울 */
const splashGeo = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(1, 1); splashGeo.index = p.index; splashGeo.attributes.position = p.attributes.position; splashGeo.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: 180 }, rnd), 3)); splashGeo.instanceCount = 60; }
const splash = new THREE.Mesh(splashGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: clock }, vertexShader: `attribute vec3 seed; uniform float time; varying vec2 q; varying float age, id;
  float h(float n){ return fract(sin(n) * 43758.5); } void main(){ float t = time * (1.1 + seed.z * .7) + seed.x * 9.; age = fract(t); id = floor(t) * .37 + seed.y * 40.; q = position.xy; vec3 c = vec3((h(id) - .5) * 2.06, -.646, .02 + h(id + 3.) * .16); c.y -= (c.z - .03) * .05; vec3 p = c + vec3(position.x * .085, (position.y + .5) * .07, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  fragmentShader: `varying vec2 q; varying float age, id; float h(float n){ return fract(sin(n) * 43758.5); } void main(){ float a = 0., t = age * 2.4; for (int i = 0; i < 5; i++) { float f = float(i), vx = (h(id + f) - .5) * .9, vy = .55 + h(id + f * 3.1) * .75; vec2 p = vec2(vx * t, -.48 + vy * t - 1.15 * t * t); a += smoothstep(.034, .012, length((q - p) * vec2(1.2, 1.))) * step(-.5, p.y); } vec2 e = vec2(q.x, (q.y + .47) * 5.); float ring = smoothstep(.05, .0, abs(length(e) - age * .42)) * (1. - age); gl_FragColor = vec4(vec3(1., .72, .45) * (a * .9 + ring * .3) * step(t, 2.), 1.); }` }));
splash.frustumCulled = false; scene.add(splash);
createPlants(scene, clock, rnd, WIN.h / 2 + .26);

/* 방 안 물건끼리 서로를 비추게 한다: 방 가운데서 둘러본 모습을 두 번 담아 간접광으로 쓴다 */
const probeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), probe = new THREE.CubeCamera(.05, 10, probeRT); probe.position.set(.1, .02, -.95); inside_.add(probe);
function gatherLight() {
  const pm = new THREE.PMREMGenerator(renderer), hidden = [cat, ...puffs]; hidden.forEach(o => { o.visible = false; });
  renderer.autoClear = true; let last;
  for (let i = 0; i < 2; i++) { bulb.shadow.needsUpdate = true; probe.update(renderer, inside_); const next = pm.fromCubemap(probeRT.texture); inside_.environment = next.texture; last?.dispose(); last = next; }
  renderer.autoClear = false; hidden.forEach(o => { o.visible = true; }); pm.dispose(); probeRT.dispose(); bulb.shadow.needsUpdate = true;
}
const PROBE = 1.15; inside_.environmentIntensity = PROBE;

/* ---------- 유리: 장면을 먼저 그린 뒤 물방울로 굴절시킨다 ---------- */
const mask = document.createElement('canvas'); mask.width = 768; mask.height = 512; const mg = mask.getContext('2d'); mg.fillStyle = '#fff'; mg.fillRect(0, 0, 768, 512); const maskTex = new THREE.CanvasTexture(mask);
const target = depth => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, samples: 0 }); if (depth) t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); return t; };
const rtScene = target(true), rtGlass = target(false);
const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), screenScene = new THREE.Scene().add(screen), flat = new THREE.Camera(); screen.frustumCulled = false;
const VERT = `varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.);}`;
const DROPS = `vec3 h3(vec2 p){ vec3 q=vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9))); return fract(sin(q)*43758.5453);}
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h3(i).x,h3(i+vec2(1,0)).x,f.x),mix(h3(i+vec2(0,1)).x,h3(i+vec2(1,1)).x,f.x),f.y);}
// 붙어 있는 물방울: 볼록한 높이를 돌려준다
float beads(vec2 p,float cell,float keep){ vec2 g=p/cell,i=floor(g); float m=0.; for(int a=-1;a<2;a++) for(int b=-1;b<2;b++){ vec2 c=i+vec2(a,b); vec3 n=h3(c); if(n.z>keep) continue; float r=.16+.3*fract(n.z*17.3); vec2 d=(g-c-.25-.5*n.xy); d.y*=.82+.3*n.x; d.x+=sin(d.y*7.+n.x*6.)*.05; float k=1.-dot(d,d)/(r*r); if(k>0.) m=max(m,sqrt(k)*r*cell);} return m;}
`;
const glassMat = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { tScene: { value: rtScene.texture }, tDepth: { value: rtScene.depthTexture }, tMask: { value: maskTex }, tBeads: { value: null }, time: { value: 0 }, inv: { value: new THREE.Matrix4() }, vp: { value: new THREE.Matrix4() }, eye: { value: V(0, 0, 0) }, lampOn: { value: 1 }, bulbAt: { value: V(-.02, .49, D + .86) }, half_: { value: new THREE.Vector2(WIN.w / 2, WIN.h / 2) }, z: { value: FZ + .012 }, texel: { value: new THREE.Vector2() } },
  vertexShader: VERT,
  fragmentShader: `
varying vec2 vUv; uniform sampler2D tScene,tDepth,tMask,tBeads; uniform float time,z; uniform mat4 inv,vp; uniform vec3 eye; uniform vec2 half_,texel; uniform vec3 bulbAt; uniform float lampOn;
// 안개 속에서 빛이 번지는 양 (점광원을 시선 방향으로 적분)
float scatter(vec3 o,vec3 d,float len,vec3 l){ vec3 q=o-l; float b=dot(d,q),s=1./sqrt(max(1e-4,dot(q,q)-b*b)); return s*(atan((len+b)*s)-atan(b*s)); }
${DROPS}// 흘러내리는 물방울: x 높이, y 지나간 자국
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
  vec3 mist=vec3(1.,.66,.36)*scatter(eye,dir,far_,vec3(-3.4,2.7,1.2))*.03;
  base.rgb=base.rgb*.985+mist;
  if(t<0.||any(greaterThan(abs(p),half_))||zz<gd){ gl_FragColor=base; return; }
  float px=length(fwidth(p))*.8; float e=max(.0011,px);
  vec4 w=water(p,e); vec2 n=clamp(w.yz,-2.5,2.5);
  float drop=smoothstep(.0004,.003,w.x);
  vec2 muv=p/half_*.5+.5; float wiped=texture2D(tMask,muv).r;
  float fog=(.42*vn(p*2.3+3.)-.06+.5*smoothstep(-.2,-.68,p.y)+.16*smoothstep(.6,.95,abs(p.x)))*wiped; fog=clamp(fog,0.,1.)*(1.-w.w*.92)*(1.-drop);
  vec2 off=n*vec2(.05,.05); // 볼록 렌즈처럼 뒤집혀 보인다
  vec2 suv=clamp(vUv+off*drop,.002,.998);
  float lod=mix(.0,5.2,fog);
  int taps=fog>.05?5:1; vec3 c=vec3(0.); float tot=0.; float sp=exp2(lod)*.62; float rot=h3(gl_FragCoord.xy).x*6.283;
  for(int i=0;i<taps;i++){ float a=rot+float(i)*2.4; float r=sqrt(float(i)/float(taps)); vec2 o=vec2(cos(a),sin(a))*r*sp*texel; c+=textureLod(tScene,clamp(suv+o,.002,.998),max(0.,lod-1.)).rgb; tot++; } c/=tot;
  vec3 haze=textureLod(tScene,vUv,6.5).rgb;
  c=mix(c,haze*.75+vec3(.05,.045,.05),fog*.36);
  float grain=h3(floor(p*420.)).x; c*=1.-fog*.1*grain;
  c*=1.-drop*smoothstep(.6,2.4,length(n))*.5;                                  // 물방울 가장자리 그늘
  vec3 nn=normalize(vec3(n,1.)); vec3 r=reflect(dir,nn);
  float lamp=pow(max(0.,dot(r,normalize(vec3(-.72,.6,.42)))),90.)*9.+pow(max(0.,dot(r,normalize(vec3(.6,.35,.7)))),160.)*5.; c+=drop*min(1.,w.x*130.)*lamp*vec3(1.,.74,.45);
  float fres=.035+.5*pow(1.-abs(dir.z),4.); vec3 rr=reflect(dir,vec3(0,0,1)); vec2 s=rr.xy/rr.z; // 유리에 비친 골목 불빛
  vec3 city=vec3(.05,.08,.15)*(1.+s.y); for(int i=0;i<5;i++){ vec3 k=h3(vec2(float(i),3.)); vec2 q=(k.xy-.5)*vec2(1.7,.9); city+=smoothstep(.034+.02*k.z,.022+.014*k.z,length(s-q))*mix(vec3(1.4,.75,.35),vec3(.35,.7,1.4),step(.62,k.z)); }
  c+=vec3(1.,.63,.3)*lampOn*min(7.,scatter(hit,dir,max(0.,far_-t),bulbAt))*.016*(1.-drop*.6)+mist;
  c+=city*fres*(1.-fog*.6);
  gl_FragColor=vec4(c,1.);
}` });
{
  const t = new THREE.WebGLRenderTarget(2048, 1400, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  screen.material = new THREE.ShaderMaterial({ depthTest: false, uniforms: { half_: glassMat.uniforms.half_ }, vertexShader: VERT, fragmentShader: `varying vec2 vUv; uniform vec2 half_; ${DROPS}
float all_(vec2 p){ float thin=smoothstep(.25,.7,vn(p*3.1+5.)); float h=beads(p,.034,.16+.26*thin); h=max(h,beads(p+9.,.016,.06+.24*thin)); h=max(h,beads(p+5.,.0095,.14)); return max(h,beads(p+3.,.085,.15)); }
void main(){ vec2 p=(vUv*2.-1.)*half_; float e=.0011,h=all_(p); gl_FragColor=vec4(h,(h-all_(p+vec2(e,0)))/e,(h-all_(p+vec2(0,e)))/e,1.); }` });
  renderer.setRenderTarget(t); renderer.render(screenScene, flat); renderer.setRenderTarget(null); glassMat.uniforms.tBeads.value = t.texture;
}
mark('beads');
const finalMat = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { t: { value: rtGlass.texture }, tBloom: { value: null }, time: { value: 0 }, texel: { value: new THREE.Vector2() }, aspect: { value: 1 } }, vertexShader: VERT,
  fragmentShader: `varying vec2 vUv; uniform sampler2D t,tBloom; uniform float time,aspect; uniform vec2 texel;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){ vec2 d=vUv-.5; vec3 c=textureLod(t,vUv,0.).rgb; vec3 E=textureLod(t,vUv+vec2(texel.x,0.),0.).rgb,W=textureLod(t,vUv-vec2(texel.x,0.),0.).rgb,N=textureLod(t,vUv+vec2(0.,texel.y),0.).rgb,S=textureLod(t,vUv-vec2(0.,texel.y),0.).rgb;
 vec3 L=vec3(.3,.59,.11); vec4 l=sqrt(vec4(dot(E,L),dot(W,L),dot(N,L),dot(S,L))); float m=sqrt(dot(c,L)),hi=max(m,max(max(l.x,l.y),max(l.z,l.w))),low=min(m,min(min(l.x,l.y),min(l.z,l.w)));
 float edge=smoothstep(.1,.28,(hi-low)/(hi+.08)); vec2 sl=vec2(l.x-l.y,l.z-l.w); vec2 dr=vec2(-sl.y,sl.x)/(max(abs(sl.x),abs(sl.y))+1e-4)*texel; vec3 along=(textureLod(t,vUv+dr*.5,0.).rgb+textureLod(t,vUv-dr*.5,0.).rgb+textureLod(t,vUv+dr*1.5,0.).rgb+textureLod(t,vUv-dr*1.5,0.).rgb)*.25;
 vec3 lo=(E+W+N+S)*.25; vec3 sharp=max(vec3(0.),c+clamp((c-lo)*.5,-.12*lo-.004,.12*lo+.004)); c=mix(sharp,along,edge*.8); vec3 b=texture2D(tBloom,vUv).rgb; c=mix(c,b,.13); c*=1.48;
 d.x*=mix(1.,aspect,.4); c*=1.-smoothstep(.25,1.05,length(d))*.72; c=aces(c); c=mix(c,c*vec3(.94,.99,1.08),1.-smoothstep(0.,.4,dot(c,vec3(.33)))); c=pow(c,vec3(1./2.2));
 float g=fract(sin(dot(gl_FragCoord.xy+fract(time)*91.,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*.028; gl_FragColor=vec4(c,1.);}` });

const rtBloom = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); finalMat.uniforms.tBloom.value = rtBloom.texture;
const bloomMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: finalMat.uniforms.t, texel: finalMat.uniforms.texel }, vertexShader: VERT, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 texel;
vec3 soft(float l){ vec2 o=texel*exp2(l)*.75; return (textureLod(t,vUv+o,l).rgb+textureLod(t,vUv-o,l).rgb+textureLod(t,vUv+vec2(o.x,-o.y),l).rgb+textureLod(t,vUv+vec2(-o.x,o.y),l).rgb+textureLod(t,vUv+vec2(o.x*1.6,0),l).rgb+textureLod(t,vUv-vec2(o.x*1.6,0),l).rgb+textureLod(t,vUv+vec2(0,o.y*1.6),l).rgb+textureLod(t,vUv-vec2(0,o.y*1.6),l).rgb)*.125; }
void main(){ gl_FragColor=vec4(soft(2.)*.3+soft(3.5)*.3+soft(5.)*.25+soft(6.5)*.15,1.); }` });

/* ---------- 화면 크기: 그림은 예산 안의 해상도로 그리고 화면에는 선명하게 키운다 ---------- */
let scale = 0, dist = 4, near = still ? 0 : 1, nearTo = 0, arriving = !still;
const BUDGET = small ? 620e3 : 1300e3;
function sizeTargets() {
  const W = Math.round(canvas.width * scale), H = Math.round(canvas.height * scale); rtScene.setSize(W, H); rtGlass.setSize(W, H); rtBloom.setSize(W >> 2, H >> 2);
  glassMat.uniforms.texel.value.set(1 / W, 1 / H); finalMat.uniforms.texel.value.set(1 / W, 1 / H);
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 2 : 1.5)); renderer.setSize(w, h, false);
  scale = Math.min(1, Math.sqrt(BUDGET / (canvas.width * canvas.height))); sizeTargets();
  finalMat.uniforms.aspect.value = w / h; camera.aspect = w / h; const tan = Math.tan(camera.fov * Math.PI / 360);
  dist = Math.max(2.06 / (2 * tan), 2.16 / (2 * tan * camera.aspect)); camera.updateProjectionMatrix();
  buildWall(dist * tan * camera.aspect + 1.1, dist * tan + .7); street.shadow.needsUpdate = true; wake();
}
// 1초마다 속도를 보고 해상도를 조절한다. 탭이 느려진 구간(70ms 이상)은 세지 않는다.
const pace = { sum: 0, n: 0, floor: 0 };
function tune(ms) {
  if (ms > 70) return; pace.sum += ms; if (++pace.n < 50) return;
  const avg = pace.sum / pace.n, top = Math.min(1, Math.sqrt(BUDGET / (canvas.width * canvas.height))); pace.sum = pace.n = 0; pace.floor ||= top * .6;
  if (avg > 18.5 && scale > pace.floor) { scale = Math.max(pace.floor, scale * .88); sizeTargets(); }
}

/* ---------- 시선, 문지르기, 물건 누르기 ---------- */
const look = { x: 0, y: 0, tx: 0, ty: 0 }, ray = new THREE.Raycaster(), pane = new THREE.Plane(V(0, 0, 1), -(FZ + .012)), sound = createSound();
const zones = [['lamp', 0, .56, D + .86, .24, .16, .24], ['pot', -.02, -.31, D + .44, .34, .25, .3], ['cat', .56, -.33, -.345, .17, .3, .2], ['radio', 1.02, -.42, D + .36, .2, .16, .12]].map(([name, x, y, z, a, b, c]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a * 2, b * 2, c * 2)); m.position.set(x, y, z); m.name = name; m.updateMatrixWorld(); return m; });
const aim = e => ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
const paneUV = e => { aim(e); const p = ray.ray.intersectPlane(pane, V(0, 0, 0)); return p && [(p.x / WIN.w + .5) * 768, (.5 - p.y / WIN.h) * 512]; };
const touching = e => { const p = paneUV(e); if (!p || p[0] < 0 || p[0] > 768 || p[1] < 0 || p[1] > 512) return null; return ray.intersectObjects(zones)[0]?.object.name; };
const state = { lamp: true, fire: true, radio: false, stare: 0 }; let lampLevel = 1, fireLevel = 1, headTurn = 0, wiping = null, moved = 0, run = 0;
const acts = {
  lamp() { state.lamp = !state.lamp; sound.tick(state.lamp); },
  pot() { state.fire = !state.fire; if (state.fire) { sound.puff(2600, { gain: .2, decay: .07 }); sound.puff(480, { gain: .16, decay: .5, delay: .07 }); } else sound.tick(false); },
  cat() { state.stare = clock.value + 4.5; sound.tone(520, { type: 'triangle', gain: .035, attack: .05, decay: .22, to: 760 }); },
  radio() { state.radio = !state.radio; sound.puff(1700, { gain: .06, decay: .35 }); clearTimeout(run); if (state.radio) melody(); },
};
const NOTES = [392, 440, 523, 587, 659, 784], SONG = [2, 4, 5, 4, 2, 1, 2, null, 0, 1, 2, 4, 3, 1, null, null];
function melody(i = 0) { const n = SONG[i % SONG.length]; if (n !== null) { sound.tone(NOTES[n], { type: 'triangle', gain: .03, attack: .02, decay: .7 }); if (i % 4 === 0) sound.tone(NOTES[n % 3] / 2, { gain: .035, attack: .03, decay: 1.3 }); } run = setTimeout(() => melody(i + 1), 390); }
setInterval(() => { if (state.fire && sound.on && !document.hidden) sound.tone(150 + Math.random() * 260, { gain: .006 + near * .022, decay: .07, to: 420 + Math.random() * 300 }); }, 130);

canvas.addEventListener('pointerdown', e => { wiping = paneUV(e); moved = 0; canvas.setPointerCapture(e.pointerId); wake(); });
canvas.addEventListener('pointermove', e => {
  look.tx = e.clientX / innerWidth * 2 - 1; look.ty = e.clientY / innerHeight * 2 - 1; wake();
  if (!wiping) { canvas.style.cursor = touching(e) ? 'pointer' : ''; return; }
  const p = paneUV(e); if (!p) return; moved += Math.hypot(e.movementX, e.movementY); if (moved < 8) return;
  mg.lineCap = 'round'; for (const [w, c] of [[54, 'rgba(0,0,0,.35)'], [38, 'rgba(0,0,0,.9)']]) { mg.strokeStyle = c; mg.lineWidth = w; mg.beginPath(); mg.moveTo(...wiping); mg.lineTo(...p); mg.stroke(); } maskTex.needsUpdate = true; wiping = p;
});
canvas.addEventListener('pointerup', e => { if (moved < 8) { const name = touching(e); if (name) acts[name](); } wiping = null; wake(); });
canvas.addEventListener('pointercancel', () => { wiping = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); arriving = false; nearTo = Math.min(1, Math.max(0, nearTo - e.deltaY * .0012)); wake(); }, { passive: false });
addEventListener('resize', resize);
for (const b of document.querySelectorAll('[data-act]')) b.addEventListener('click', () => { acts[b.dataset.act](); wake(); });
const zoomButton = document.getElementById('zoom'); zoomButton.addEventListener('click', () => { arriving = false; nearTo = nearTo > .5 ? 0 : 1; zoomButton.textContent = nearTo ? '물러나기' : '다가가기'; wake(); });
const soundButton = document.getElementById('sound'); soundButton.addEventListener('click', () => { soundButton.textContent = sound.set(!sound.on) ? '소리 끄기' : '소리 켜기'; });
const button = document.getElementById('motion'); button.hidden = !still; button.addEventListener('click', () => { still = !still; button.textContent = still ? '움직임 켜기' : '움직임 끄기'; wake(); });

/* ---------- 그리기: 움직임을 끈 상태에서 아무 변화가 없으면 쉰다 ---------- */
let last = 0, refog = 0, awake = 0, looping = false;
function wake() { awake = performance.now() + 1800; if (!looping) { looping = true; requestAnimationFrame(t => { last = t; frame(t); }); } }
function frame(now) {
  if (still && now > awake) { looping = false; return; }
  requestAnimationFrame(frame); tune(now - last);
  const dt = Math.min((now - last) / 1000, .05); last = now; if (!still) clock.value += dt; const time = clock.value;
  const ease = k => 1 - Math.exp(-dt * k); look.x += (look.tx - look.x) * ease(3.2); look.y += (look.ty - look.y) * ease(3.2);
  if (arriving) { near = Math.max(0, near - dt * .2); if (!near) arriving = false; } else near += (nearTo - near) * ease(3);
  const n = near * near * (3 - 2 * near), d = dist * (1 - n * .56), idle = still ? 0 : 1;
  camera.position.set(look.x * .66 + Math.sin(time * .21) * .06 * idle, .07 - look.y * .3 + Math.sin(time * .17) * .03 * idle, d - Math.abs(look.x) * .1); camera.lookAt(look.x * .07 + n * .12, -.02 - look.y * .03 - n * .08, -.35); camera.updateMatrixWorld();

  /* 전등, 불, 고양이 */
  lampLevel += ((state.lamp ? 1 : 0) - lampLevel) * ease(state.lamp ? 14 : 22); fireLevel += ((state.fire ? 1 : 0) - fireLevel) * ease(8);
  bulb.intensity = 9.5 * lampLevel; spill.intensity = 2.1 * lampLevel; bulbGlow.color.setRGB(20, 11.5, 4.6).multiplyScalar(lampLevel).addScalar(.03); inside_.environmentIntensity = PROBE * (.035 + .965 * lampLevel); fire.intensity = fireLevel * (.05 + (1 - lampLevel) * .55); glassMat.uniforms.lampOn.value = lampLevel;
  const stare = time < state.stare || (still && state.stare > time) ? 1 : 0; headTurn += (stare - headTurn) * ease(stare ? 5 : 2.4);
  head.rotation.y = headTurn * 2.62 + (1 - headTurn) * Math.sin(time * .5) * .3 * Math.max(0, Math.sin(time * .23)); head.rotation.x = -headTurn * .05; eye.uniforms.glow.value = 1.1 + (1 - lampLevel) * 1.6; eye.uniforms.open.value = time % 4.3 < .13 ? .05 : 1;
  tail.rotation.y = Math.sin(time * 1.1) * .13;
  flames.forEach((f, i) => { f.visible = fireLevel > .05; f.scale.y = fireLevel * (.85 + Math.sin(time * 31 + i * 2.4) * .2); });
  for (const s of puffs) { const u = s.userData, a = (time * .19 + u.phase) % 1; s.position.set(u.side * .16 + Math.sin(a * 4 + u.turn) * .05 * a, .23 + a * .62, 0); s.scale.setScalar(.12 + a * .42); s.material.rotation = u.turn + a * .8; s.material.opacity = Math.sin(a * Math.PI) ** 1.3 * .17 * fireLevel * (.12 + .88 * lampLevel); s.visible = fireLevel > .02; }
  if (!still && (refog += dt) > .25 && !wiping) { refog = 0; mg.fillStyle = state.fire ? 'rgba(255,255,255,.014)' : 'rgba(0,0,0,.02)'; mg.fillRect(0, 0, 768, 512); maskTex.needsUpdate = true; }

  finalMat.uniforms.time.value = rainMat.uniforms.time.value = glassMat.uniforms.time.value = time; rain.visible = splash.visible = !still;
  renderer.setRenderTarget(rtScene); renderer.clear(); renderer.render(scene, camera); renderer.render(inside_, camera);
  glassMat.uniforms.vp.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); glassMat.uniforms.inv.value.copy(glassMat.uniforms.vp.value).invert(); glassMat.uniforms.eye.value.copy(camera.position);
  screen.material = glassMat; renderer.setRenderTarget(rtGlass); renderer.render(screenScene, flat);
  screen.material = bloomMat; renderer.setRenderTarget(rtBloom); renderer.render(screenScene, flat);
  screen.material = finalMat; renderer.setRenderTarget(null); renderer.render(screenScene, flat);
}
for (const l of [bulb, street]) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; }
bulb.intensity = 9.5; inside_.environment = scene.environment; resize(); mark('wall');
if (location.search.includes('perf')) window.study = { scale: () => scale, state, mask, acts, near: () => near, looping: () => looping, clock, renderer };
renderer.setRenderTarget(rtScene);
Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(inside_, camera)]).then(() => {
  mark('compiled ' + renderer.info.programs.length); gatherLight(); mark('probe'); wake();
  requestAnimationFrame(() => requestAnimationFrame(() => { mark('first frame'); canvas.classList.add('ready'); }));
});
