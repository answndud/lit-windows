// 틀어 두는 동안 화면 가운데에 뜨는 시계. 마지막 그림 단계에서 장면에 섞으므로 벽돌결과 빗줄기가 숫자 위로 비친다.
import * as THREE from 'three';
import { clockFace } from './stage.js';

const W = 1024,
  H = 320,
  TALL = 190,
  WIDE = 104,
  THICK = 21,
  GAP = 34,
  LEAN = 0.07,
  TOP = 92; // 일곱 토막 숫자의 크기
const LIT = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
let ctx = null,
  shown = '';

function bar(x, y, long, flat) {
  // 양 끝이 뾰족한 토막 하나
  const h = THICK / 2,
    e = 3;
  ctx.beginPath();
  const p = flat
    ? [
        [x + e, y],
        [x + e + h, y - h],
        [x + long - e - h, y - h],
        [x + long - e, y],
        [x + long - e - h, y + h],
        [x + e + h, y + h],
      ]
    : [
        [x, y + e],
        [x + h, y + e + h],
        [x + h, y + long - e - h],
        [x, y + long - e],
        [x - h, y + long - e - h],
        [x - h, y + e + h],
      ];
  p.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b));
  ctx.fill();
}
function digit(x, n) {
  const half = TALL / 2,
    at = {
      a: [x, TOP, WIDE, 1],
      g: [x, TOP + half, WIDE, 1],
      d: [x, TOP + TALL, WIDE, 1],
      f: [x, TOP, half, 0],
      b: [x + WIDE, TOP, half, 0],
      e: [x, TOP + half, half, 0],
      c: [x + WIDE, TOP + half, half, 0],
    };
  for (const [k, v] of Object.entries(at)) {
    ctx.globalAlpha = LIT[n].includes(k) ? 1 : 0.05;
    bar(...v);
  }
}
// text: '24:59' 같은 숫자, name: 위에 작게 붙는 말(집중, 휴식)
export function drawClock(text, name = '') {
  if (shown === text + name) return;
  shown = text + name;
  if (!ctx) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    ctx = c.getContext('2d');
    const t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    clockFace.map.value = t;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  const step = c => (c === ':' ? 58 : WIDE + GAP + THICK),
    wide = [...text].reduce((s, c) => s + step(c), 0) - GAP - THICK;
  let x = (W - wide) / 2;
  if (name) {
    ctx.font = '500 46px "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.globalAlpha = 0.8;
    ctx.fillText(name, W / 2, 48);
  }
  ctx.setTransform(1, 0, -LEAN, 1, LEAN * (TOP + TALL / 2), 0);
  for (const c of text) {
    if (c === ':') {
      ctx.globalAlpha = 1;
      for (const y of [0.3, 0.7]) ctx.fillRect(x + (58 - GAP - THICK) / 2 - THICK / 2, TOP + TALL * y - THICK / 2, THICK, THICK);
    } else digit(x, +c);
    x += step(c);
  }
  clockFace.map.value.needsUpdate = true;
}
let level = 0;
export function showClock(on, dt) {
  level = Math.min(1, Math.max(0, level + (on ? dt / 2.5 : -dt / 0.8)));
  clockFace.on.value = level * level * (3 - 2 * level);
}
