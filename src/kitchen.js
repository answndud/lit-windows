// 부엌: 끓는 냄비, 라디오, 창턱의 고양이.
import * as THREE from 'three';
import { fbm } from './surfaces.js';
import { createCat } from './cat3d.js';
import { V, clock, small } from './stage.js';
import { WIN, add, box, fuse, lathe, phy, rnd, rod, roomMaterials, std, tube } from './window.js';

const M = roomMaterials(),
  inside_ = new THREE.Scene();
const room = new THREE.Group();
room.position.set(0, -0.12, 0);
inside_.add(room);
const inside = (w, h, material, x, y, z, rx, ry, repeat) => {
  const g = new THREE.PlaneGeometry(w, h);
  if (repeat)
    for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * repeat[0], g.attributes.uv.getY(i) * repeat[1]);
  const m = add(g, material, x, y, z, room);
  m.rotation.set(rx, ry, 0);
  m.castShadow = false;
  return m;
};
const D = -1.95;
inside(4.4, 1.5, M.plaster, 0, 1.05, D, 0, 0);
inside(4.4, 1.1, M.tile, 0, -0.25, D + 0.012, 0, 0, [4, 1]);
inside(-D - 0.22, 3.4, M.plaster, -2.1, 0, D / 2 - 0.11, 0, Math.PI / 2);
inside(-D - 0.22, 3.4, M.plaster, 2.1, 0, D / 2 - 0.11, 0, -Math.PI / 2);
inside(4.4, -D - 0.22, M.plaster, 0, 1.65, D / 2 - 0.11, Math.PI / 2, 0);
inside(4.4, -D - 0.22, M.wood, 0, -1.6, D / 2 - 0.11, -Math.PI / 2, 0, [3, 1]);
box(4.3, 0.055, 0.66, M.wood, 0, -0.47, D + 0.34, 0.01, room);
box(4.2, 1, 0.58, M.wood, 0, -1, D + 0.3, 0.01, room);
box(1.75, 0.034, 0.24, M.wood, -0.05, 0.36, D + 0.13, 0.006, room);
for (const x of [-0.75, 0.65]) rod(V(x, 0.33, D + 0.02), V(x, 0.2, D + 0.02), 0.008, M.iron, room);
const bowl = (r, material, x, y, z) =>
  lathe(
    [
      [0.001, 0.004],
      [r * 0.42, 0],
      [r * 0.5, 0.012],
      [r * 0.85, r * 0.42],
      [r, r * 0.8],
      [r * 0.95, r * 0.8],
      [r * 0.78, r * 0.42],
      [0.001, 0.03],
    ],
    material,
    x,
    y,
    z,
    room,
  );
for (let i = 0; i < 4; i++) bowl(0.09, i % 2 ? M.blue : M.cream, -0.7, 0.378 + i * 0.026, D + 0.13);
[
  ['#7a1408', -0.46, 0.17],
  ['#a86a14', -0.33, 0.13],
  ['#2f4412', -0.2, 0.19],
  ['#42190a', 0.5, 0.15],
  ['#94703a', 0.63, 0.12],
].forEach(([c, x, h]) => {
  add(new THREE.CylinderGeometry(0.043, 0.043, h * 0.68, 28), std({ color: c, roughness: 0.85 }), x, 0.378 + h * 0.34, D + 0.13, room);
  add(new THREE.CylinderGeometry(0.05, 0.05, h, 28), M.glass, x, 0.378 + h / 2, D + 0.13, room).castShadow = false;
  add(new THREE.CylinderGeometry(0.051, 0.051, 0.026, 28), M.steel, x, 0.378 + h + 0.013, D + 0.13, room).material = M.iron;
});
lathe(
  [
    [0.001, 0],
    [0.09, 0],
    [0.115, 0.04],
    [0.1, 0.11],
    [0.05, 0.145],
    [0.001, 0.15],
  ],
  M.blue,
  0.22,
  0.378,
  D + 0.13,
  room,
);
{
  const h = add(new THREE.TorusGeometry(0.075, 0.008, 10, 30, Math.PI), M.iron, 0.22, 0.5, D + 0.13, room);
  h.scale.y = 1.2;
  tube([V(0.32, 0.43, D + 0.13), V(0.37, 0.46, D + 0.13), V(0.395, 0.52, D + 0.13)], 0.014, M.blue, room);
}
rod(V(-0.95, 0.2, D + 0.06), V(0.88, 0.2, D + 0.06), 0.007, M.steel, room);
[
  [-0.62, 0.055],
  [-0.44, 0.085],
  [1.12, 0.1],
].forEach(([x, r]) => {
  rod(V(x, 0.19, D + 0.07), V(x, -0.02, D + 0.07), 0.006, M.steel, room);
  const p = add(new THREE.CylinderGeometry(r, r * 0.86, 0.03, 40), M.iron, x, -0.02 - r, D + 0.075, room);
  p.rotation.x = Math.PI / 2;
});
/* 버너와 냄비: 창 가까운 조리대 위 */
const stove = new THREE.Group();
stove.position.set(-0.02, -0.44, D + 0.44);
stove.scale.setScalar(1.6);
room.add(stove);
box(0.42, 0.07, 0.28, M.mint, 0, 0.035, 0, 0.014, stove);
{
  const k = add(new THREE.CylinderGeometry(0.02, 0.022, 0.024, 24), M.cream, 0.15, 0.036, 0.15, stove);
  k.rotation.x = Math.PI / 2;
}
for (let i = 0; i < 4; i++) {
  const a = (i * Math.PI) / 2 + 0.78,
    b = box(0.1, 0.012, 0.008, M.iron, Math.cos(a) * 0.075, 0.088, Math.sin(a) * 0.075, 0.002, stove);
  b.rotation.y = -a;
}
const flames = [];
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * 6.283,
    f = new THREE.Mesh(new THREE.ConeGeometry(0.0065, 0.03, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.15, 0.45, 1.8) }));
  f.position.set(Math.cos(a) * 0.062, 0.084, Math.sin(a) * 0.062);
  stove.add(f);
  flames.push(f);
}
lathe(
  [
    [0.001, 0.1],
    [0.1, 0.1],
    [0.13, 0.108],
    [0.142, 0.14],
    [0.145, 0.215],
    [0.152, 0.226],
    [0.149, 0.231],
    [0.138, 0.222],
    [0.134, 0.14],
    [0.001, 0.112],
  ],
  M.pot,
  0,
  0,
  0,
  stove,
);
for (const s of [-1, 1]) {
  const h = add(new THREE.TorusGeometry(0.036, 0.0075, 12, 30, Math.PI), M.pot, s * 0.144, 0.188, 0, stove);
  h.rotation.set(Math.PI / 2, 0, (-s * Math.PI) / 2);
}
{
  const soup = add(new THREE.CircleGeometry(0.137, 48), phy({ color: '#8f2308', roughness: 0.12, clearcoat: 1 }), 0, 0.2, 0, stove);
  soup.rotation.x = -Math.PI / 2;
  const noodle = std({ color: '#e9b95c', roughness: 0.4 });
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.283,
      r = rnd() * 0.08,
      pts = [];
    for (let k = 0; k < 7; k++)
      pts.push(V(Math.cos(a) * r + Math.sin(k * 1.4 + i) * 0.035, 0.201 + rnd() * 0.008, Math.sin(a) * r + Math.cos(k * 1.1 + i) * 0.035));
    tube(pts, 0.0036, noodle, stove, 14, 4);
  }
}
/* 달걀 그릇, 라디오, 의자 */
bowl(0.12, M.blue, -0.56, -0.44, D + 0.42);
[
  [-0.6, 0.4],
  [-0.52, 0.4],
  [-0.56, 0.46],
].forEach(([x, z], i) => {
  const e = add(
    new THREE.SphereGeometry(0.038, 28, 20),
    std({ color: ['#c98a5c', '#dba578', '#e6bf98'][i], roughness: 0.62 }),
    x,
    -0.44 + 0.1 + (i === 2 ? 0.02 : 0),
    D + z,
    room,
  );
  e.scale.y = 1.28;
  e.rotation.z = i - 1;
});
{
  const r = new THREE.Group();
  r.position.set(1.02, -0.44, D + 0.36);
  r.rotation.y = -0.3;
  room.add(r);
  box(0.34, 0.2, 0.1, M.red, 0, 0.1, 0, 0.025, r);
  const s = add(new THREE.CylinderGeometry(0.068, 0.068, 0.012, 40), M.iron, -0.075, 0.1, 0.05, r);
  s.rotation.x = Math.PI / 2;
  box(0.12, 0.04, 0.008, std({ color: '#ffd890', emissive: '#ff9d3c', emissiveIntensity: 1.4 }), 0.08, 0.14, 0.051, 0.003, r);
  for (const x of [0.045, 0.115]) {
    const k = add(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 24), M.steel, x, 0.07, 0.055, r);
    k.rotation.x = Math.PI / 2;
  }
  rod(V(-0.14, 0.2, 0), V(0.12, 0.37, -0.02), 0.0025, M.steel, r);
}
box(0.8, 2.2, 0.7, M.mint, 1.72, -0.3, D + 0.4, 0.06, room);
rod(V(1.4, 0.1, D + 0.78), V(1.4, -0.35, D + 0.78), 0.012, M.steel, room);
/* 커튼 */
{
  const g = new THREE.PlaneGeometry(0.62, 1.5, 90, 24),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      k = (y + 0.75) / 1.5;
    p.setX(i, x * (0.72 + 0.28 * k));
    p.setZ(i, Math.sin(x * 58 + Math.sin(y * 3) * 0.5) * (0.018 + 0.012 * (1 - k)) + Math.sin(x * 23) * 0.012);
  }
  g.computeVertexNormals();
  add(g, M.cloth, -0.78, 0.06, -0.27, inside_);
}
/* 창턱에 앉아 냄비를 보는 고양이 */
box(WIN.w + 0.3, 0.03, 0.34, M.wood, 0, -0.585, -0.35, 0.008, inside_);
const SEAT = V(0.56, -0.571, -0.345),
  FACING = 0.22,
  { cat, eye, mover, wear } = createCat(small ? 9 : 14, 1.22),
  manner = { look: 0, nod: 0, bend: 0 };
mover.stand(SEAT, FACING);
wear(mover.bones);
inside_.add(cat);
/* 벽시계 (지금 시각), 도마와 파 */
{
  const c = new THREE.Group();
  c.position.set(0.93, 0.82, D + 0.03);
  room.add(c);
  const rim = add(new THREE.TorusGeometry(0.125, 0.014, 14, 48), M.red, 0, 0, 0.01, c);
  rim.castShadow = false;
  const face = add(new THREE.CircleGeometry(0.122, 48), M.cream, 0, 0, 0.006, c);
  face.castShadow = false;
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    const t = box(0.006, i % 3 ? 0.013 : 0.024, 0.003, M.iron, Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0.01, 0.001, c);
    t.rotation.z = -a;
  }
  for (const [turn, l, w] of [
    [((now.getHours() % 12) + now.getMinutes() / 60) / 12, 0.055, 0.009],
    [now.getMinutes() / 60, 0.085, 0.006],
  ]) {
    const a = turn * 6.283,
      h = box(w, l, 0.004, M.iron, (Math.sin(a) * l) / 2, (Math.cos(a) * l) / 2, 0.016, 0.001, c);
    h.rotation.z = -a;
  }
}
{
  const b = box(0.34, 0.022, 0.2, M.wood, 0.48, -0.43, D + 0.46, 0.008, room);
  b.rotation.y = 0.2;
  const green = std({ color: '#5f8a34', roughness: 0.4 }),
    white = std({ color: '#e8ead2', roughness: 0.4 });
  for (let i = 0; i < 6; i++) {
    const z = D + 0.4 + i * 0.02,
      y = -0.405 + (i % 2) * 0.012;
    rod(V(0.34, y, z), V(0.47, y, z), 0.008, white, room);
    rod(V(0.47, y, z), V(0.7, y + 0.012 * (i % 3), z + (i - 3) * 0.012), 0.0065, green, room);
  }
}
/* ---------- 조명 ---------- */
const lampRig = new THREE.Group();
lampRig.position.set(-0.02, 1.36, D + 0.86);
room.add(lampRig);
rod(V(0, 0, 0), V(0, -0.62, 0), 0.005, M.iron, lampRig);
lathe(
  [
    [0.02, 0.07],
    [0.03, 0.06],
    [0.06, 0.04],
    [0.13, 0.012],
    [0.2, -0.06],
    [0.205, -0.075],
    [0.197, -0.07],
    [0.125, 0.002],
    [0.03, 0.03],
  ],
  M.enamel,
  0,
  -0.66,
  0,
  lampRig,
);
add(
  new THREE.SphereGeometry(0.036, 24, 18),
  new THREE.MeshBasicMaterial({ color: new THREE.Color(20, 11.5, 4.6) }),
  0,
  -0.7,
  0,
  lampRig,
).castShadow = false;
const bulbGlow = lampRig.children.at(-1).material;
const bulb = new THREE.PointLight('#ffbd78', 9.5, 9, 1.7);
bulb.position.y = -0.75;
bulb.castShadow = true;
bulb.shadow.mapSize.set(512, 512);
bulb.shadow.bias = -0.002;
bulb.shadow.normalBias = 0.02;
bulb.shadow.radius = 5;
bulb.shadow.camera.near = 0.05;
lampRig.add(bulb);
const fire = new THREE.PointLight('#4b86ff', 0.05, 0.8, 2);
fire.position.set(0, 0.06, 0.2);
stove.add(fire);
const dusk = new THREE.PointLight('#ffc08a', 0.32, 1.6, 1.5);
dusk.position.set(0.15, 0.15, 0.15);
inside_.add(dusk); // 창으로 들어오는 가로등 빛
/* 김 */
const puffs = [];
{
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    d = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const r = Math.hypot(x - 64, y - 64) / 64,
        a = Math.max(0, 1 - r) ** 1.6 * Math.max(0, fbm(x / 128, y / 128, 4, 5, 21) * 2.1 - 0.55),
        i = (y * 128 + x) * 4;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
      d.data[i + 3] = a * 255;
    }
  g.putImageData(d, 0, 0);
  const map = new THREE.CanvasTexture(c);
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map, color: new THREE.Color(1.5, 1.05, 0.68), transparent: true, depthWrite: false }),
    );
    s.userData = { phase: i / 16, turn: rnd() * 6, side: rnd() - 0.5 };
    stove.add(s);
    puffs.push(s);
  }
}

fuse(inside_, [cat, ...flames, ...puffs]);
const NOTES = [392, 440, 523, 587, 659, 784],
  SONG = [2, 4, 5, 4, 2, 1, 2, null, 0, 1, 2, 4, 3, 1, null, null];
const state = { lamp: true, fire: true, radio: false, flee: 0, cat: true };
let lampLevel = 1,
  fireLevel = 1,
  headTurn = 0,
  run = 0;

export function createRoom(sound) {
  const melody = (i = 0) => {
    const n = SONG[i % SONG.length];
    if (n !== null) {
      sound.tone(NOTES[n], { type: 'triangle', gain: 0.03, attack: 0.02, decay: 0.7 });
      if (i % 4 === 0) sound.tone(NOTES[n % 3] / 2, { gain: 0.035, attack: 0.03, decay: 1.3 });
    }
    run = setTimeout(() => melody(i + 1), 390);
  };
  return {
    scene: inside_,
    state,
    bulb,
    probeAt: V(0.1, 0.02, -0.95),
    hidden: [cat, ...puffs],
    bulbAt: V(-0.02, 0.49, D + 0.86),
    tint: V(1, 0.63, 0.3),
    spill: ['#ffb163', 2.1, -0.02, 0.42],
    get lamp() {
      return lampLevel;
    },
    get steaming() {
      return state.fire;
    },
    zones: [
      ['lamp', 0, 0.56, D + 0.86, 0.24, 0.16, 0.24],
      ['pot', -0.02, -0.31, D + 0.44, 0.34, 0.25, 0.3],
      ['cat', 0.56, -0.33, -0.345, 0.17, 0.3, 0.2],
      ['radio', 1.02, -0.42, D + 0.36, 0.2, 0.16, 0.12],
    ],
    labels: { lamp: '전등 켜고 끄기', pot: '냄비 불 켜고 끄기', cat: '고양이 부르기', radio: '라디오 켜고 끄기' },
    acts: {
      lamp() {
        state.lamp = !state.lamp;
        sound.tick(state.lamp);
      },
      pot() {
        state.fire = !state.fire;
        if (state.fire) {
          sound.puff(2600, { gain: 0.2, decay: 0.07 });
          sound.puff(480, { gain: 0.16, decay: 0.5, delay: 0.07 });
        } else sound.tick(false);
      },
      // 부르면 돌아보고, 잠시 뒤 창가를 떠난다
      cat() {
        if (!state.cat || state.flee) return;
        state.flee = 1e-3;
        sound.tone(520, { type: 'triangle', gain: 0.035, attack: 0.05, decay: 0.22, to: 760 });
      },
      radio() {
        state.radio = !state.radio;
        sound.puff(1700, { gain: 0.06, decay: 0.35 });
        clearTimeout(run);
        if (state.radio) melody();
      },
    },
    leave() {
      clearTimeout(run);
      state.radio = false;
      if (state.flee) this.gone();
    },
    get absent() {
      return state.cat && !state.flee ? null : 'cat';
    },
    gone() {
      state.flee = 0;
      if (!state.cat) return;
      state.cat = cat.visible = false;
      bulb.shadow.needsUpdate = true;
      this.onGone?.();
    },
    // 밖에 나온 고양이가 다른 방 창턱에 앉아 있을 때, 그 창문 앞에서도 같은 고양이를 보여 준다. to가 없으면 부엌으로 돌려놓는다
    visit(to, at, angle) {
      if (state.cat) return null;
      (to || inside_).add(cat);
      cat.visible = !!to;
      if (!to) return null;
      mover.stand(at, angle);
      wear(mover.bones);
      return (time, dt) => {
        wear(mover.update(dt, { look: Math.sin(time * 0.4) * 0.5 * Math.max(0, Math.sin(time * 0.19)), nod: 0, bend: 0 }));
        eye.uniforms.open.value = time % 4.3 < 0.13 ? 0.05 : 1;
      };
    },
    comeHome() {
      inside_.add(cat);
      state.cat = cat.visible = true;
      state.flee = 0;
      mover.stand(SEAT, FACING);
      wear(mover.bones);
      bulb.shadow.needsUpdate = true;
    },
    // 끓는 소리는 방에 다가갈수록 커진다
    simmer(near) {
      if (state.fire) sound.tone(150 + Math.random() * 260, { gain: 0.006 + near * 0.022, decay: 0.07, to: 420 + Math.random() * 300 });
    },
    update(time, ease, dt) {
      if (state.flee) {
        // 돌아보고 일어나, 창턱을 따라 걸어가 돌아선 다음 몸을 낮췄다가 창밖으로 뛴다.
        state.flee += dt;
        if (!mover.busy && state.flee > 1.15)
          mover.leap([{ to: V(1.75, -0.42, -0.3), walk: [V(-0.12, SEAT.y, SEAT.z)], span: [0.95, 0.36] }]);
        if (mover.pos.x > 1.42) {
          sound.puff(300, { gain: 0.12, decay: 0.16, q: 0.8 });
          this.gone();
        } else bulb.shadow.needsUpdate = true;
      }
      lampLevel += ((state.lamp ? 1 : 0) - lampLevel) * ease(state.lamp ? 14 : 22);
      fireLevel += ((state.fire ? 1 : 0) - fireLevel) * ease(8);
      bulb.intensity = 9.5 * lampLevel;
      bulbGlow.color.setRGB(20, 11.5, 4.6).multiplyScalar(lampLevel).addScalar(0.03);
      fire.intensity = fireLevel * (0.05 + (1 - lampLevel) * 0.55);
      const stare = state.flee > 0 && state.flee < 1.25 ? 1 : 0;
      headTurn += (stare - headTurn) * ease(stare ? 5 : 2.4);
      manner.look = headTurn * 2.3 + (1 - headTurn) * Math.sin(time * 0.5) * 0.3 * Math.max(0, Math.sin(time * 0.23));
      manner.bend = headTurn * 0.45;
      mover.excited = headTurn;
      if (state.cat) wear(mover.update(dt, manner));
      eye.uniforms.glow.value = 1.1 + (1 - lampLevel) * 1.6;
      eye.uniforms.open.value = time % 4.3 < 0.13 ? 0.05 : 1;
      flames.forEach((f, i) => {
        f.visible = fireLevel > 0.05;
        f.scale.y = fireLevel * (0.85 + Math.sin(time * 31 + i * 2.4) * 0.2);
      });
      for (const s of puffs) {
        const u = s.userData,
          a = (time * 0.19 + u.phase) % 1;
        s.position.set(u.side * 0.16 + Math.sin(a * 4 + u.turn) * 0.05 * a, 0.23 + a * 0.62, 0);
        s.scale.setScalar(0.12 + a * 0.42);
        s.material.rotation = u.turn + a * 0.8;
        s.material.opacity = Math.sin(a * Math.PI) ** 1.3 * 0.17 * fireLevel * (0.12 + 0.88 * lampLevel);
        s.visible = fireLevel > 0.02;
      }
    },
  };
}
