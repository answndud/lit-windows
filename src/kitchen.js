// 부엌: 끓는 냄비, 라디오, 창턱의 고양이.
import * as THREE from 'three';
import { fbm } from './surfaces.js';
import { createCat } from './cat3d.js';
import { V, clock } from './stage.js';
import { WIN, add, box, fuse, lathe, phy, rnd, rod, roomMaterials, std, tube } from './window.js';

const M = roomMaterials(), inside_ = new THREE.Scene();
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
/* 김 */
const puffs = []; { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const r = Math.hypot(x - 64, y - 64) / 64, a = Math.max(0, 1 - r) ** 1.6 * Math.max(0, fbm(x / 128, y / 128, 4, 5, 21) * 2.1 - .55), i = (y * 128 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = a * 255; } g.putImageData(d, 0, 0); const map = new THREE.CanvasTexture(c);
  for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: new THREE.Color(1.5, 1.05, .68), transparent: true, depthWrite: false })); s.userData = { phase: i / 16, turn: rnd() * 6, side: rnd() - .5 }; stove.add(s); puffs.push(s); } }

fuse(inside_, [cat, ...flames, ...puffs]);
const NOTES = [392, 440, 523, 587, 659, 784], SONG = [2, 4, 5, 4, 2, 1, 2, null, 0, 1, 2, 4, 3, 1, null, null];
const state = { lamp: true, fire: true, radio: false, stare: 0, flee: 0, cat: true }, SEAT = cat.position.clone(), FACING = cat.rotation.y;
let lampLevel = 1, fireLevel = 1, headTurn = 0, run = 0;

export function createRoom(sound) {
  const melody = (i = 0) => { const n = SONG[i % SONG.length]; if (n !== null) { sound.tone(NOTES[n], { type: 'triangle', gain: .03, attack: .02, decay: .7 }); if (i % 4 === 0) sound.tone(NOTES[n % 3] / 2, { gain: .035, attack: .03, decay: 1.3 }); } run = setTimeout(() => melody(i + 1), 390); };
  return {
    scene: inside_, state, bulb, probeAt: V(.1, .02, -.95), hidden: [cat, ...puffs], bulbAt: V(-.02, .49, D + .86), tint: V(1, .63, .3), spill: ['#ffb163', 2.1, -.02, .42],
    get lamp() { return lampLevel; },
    get steaming() { return state.fire; },
    zones: [['lamp', 0, .56, D + .86, .24, .16, .24], ['pot', -.02, -.31, D + .44, .34, .25, .3], ['cat', .56, -.33, -.345, .17, .3, .2], ['radio', 1.02, -.42, D + .36, .2, .16, .12]],
    labels: { lamp: '전등 켜고 끄기', pot: '냄비 불 켜고 끄기', cat: '고양이 부르기', radio: '라디오 켜고 끄기' },
    acts: {
      lamp() { state.lamp = !state.lamp; sound.tick(state.lamp); },
      pot() { state.fire = !state.fire; if (state.fire) { sound.puff(2600, { gain: .2, decay: .07 }); sound.puff(480, { gain: .16, decay: .5, delay: .07 }); } else sound.tick(false); },
      // 부르면 돌아보고, 잠시 뒤 창가를 떠난다
      cat() { if (!state.cat || state.flee) return; state.flee = clock.value; state.stare = clock.value + 1.9; sound.tone(520, { type: 'triangle', gain: .035, attack: .05, decay: .22, to: 760 }); },
      radio() { state.radio = !state.radio; sound.puff(1700, { gain: .06, decay: .35 }); clearTimeout(run); if (state.radio) melody(); },
    },
    leave() { clearTimeout(run); state.radio = false; if (state.flee) this.gone(); },
    get absent() { return state.cat && !state.flee ? null : 'cat'; },
    gone() { state.flee = 0; if (!state.cat) return; state.cat = cat.visible = false; bulb.shadow.needsUpdate = true; this.onGone?.(); },
    comeHome() { state.cat = cat.visible = true; state.flee = 0; cat.position.copy(SEAT); cat.rotation.set(0, FACING, 0); cat.scale.setScalar(1.22); bulb.shadow.needsUpdate = true; },
    // 끓는 소리는 방에 다가갈수록 커진다
    simmer(near) { if (state.fire) sound.tone(150 + Math.random() * 260, { gain: .006 + near * .022, decay: .07, to: 420 + Math.random() * 300 }); },
    update(time, ease, still) {
      if (state.flee) {
        const p = time - state.flee, turn = Math.min(1, Math.max(0, (p - 1.7) / .3)), u = Math.max(0, (p - 2.15) / .5), crouch = Math.max(0, Math.min(1, (p - 1.8) / .25)) * (u > 0 ? 0 : 1);
        if (still || u > 1) { sound.puff(300, { gain: .12, decay: .16, q: .8 }); this.gone(); }
        else { cat.rotation.y = FACING - turn * 1.75; cat.scale.set(1.22, 1.22 * (1 - crouch * .22 + (u > 0 ? .12 : 0)), 1.22 * (1 + (u > 0 ? .3 : 0))); cat.position.set(SEAT.x + u * 1.05, SEAT.y + Math.sin(u * 2.4) * .34, SEAT.z); cat.rotation.x = u > 0 ? .5 - u * .5 : 0; bulb.shadow.needsUpdate = true; }
      }
      lampLevel += ((state.lamp ? 1 : 0) - lampLevel) * ease(state.lamp ? 14 : 22); fireLevel += ((state.fire ? 1 : 0) - fireLevel) * ease(8);
      bulb.intensity = 9.5 * lampLevel; bulbGlow.color.setRGB(20, 11.5, 4.6).multiplyScalar(lampLevel).addScalar(.03); fire.intensity = fireLevel * (.05 + (1 - lampLevel) * .55);
      const stare = time < state.stare ? 1 : 0; headTurn += (stare - headTurn) * ease(stare ? 5 : 2.4);
      head.rotation.y = headTurn * 2.62 + (1 - headTurn) * Math.sin(time * .5) * .3 * Math.max(0, Math.sin(time * .23)); head.rotation.x = -headTurn * .05; eye.uniforms.glow.value = 1.1 + (1 - lampLevel) * 1.6; eye.uniforms.open.value = time % 4.3 < .13 ? .05 : 1;
      tail.rotation.y = Math.sin(time * 1.1) * .13;
      flames.forEach((f, i) => { f.visible = fireLevel > .05; f.scale.y = fireLevel * (.85 + Math.sin(time * 31 + i * 2.4) * .2); });
      for (const s of puffs) { const u = s.userData, a = (time * .19 + u.phase) % 1; s.position.set(u.side * .16 + Math.sin(a * 4 + u.turn) * .05 * a, .23 + a * .62, 0); s.scale.setScalar(.12 + a * .42); s.material.rotation = u.turn + a * .8; s.material.opacity = Math.sin(a * Math.PI) ** 1.3 * .17 * fireLevel * (.12 + .88 * lampLevel); s.visible = fireLevel > .02; }
    },
  };
}
