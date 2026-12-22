import { SAFE, GROUND, START, windows, backArt, mainArt, frontArt } from './building.js';
import { createAir, createRain } from './air.js';
import { createSound } from './sound.js';
import { createCat } from './cat.js';
import { rooms } from '../rooms/index.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(done => setTimeout(done, ms));
const reduced = { matches: matchMedia('(prefers-reduced-motion: reduce)').matches };
const sound = createSound();
const air = createAir($('air'));
const cat = createCat(rooms.map(r => r.id));
const layers = [[$('back'), 0.16], [$('main'), 1], [$('front'), 1.25]];
const START_FOCUS = windows.find(w => w.id === START);

let view, k, phase = 'start', camera = null, cleanup = null, timers = [], catAt = START, pushed = false;

/* ---------- 방 불러오기: 실패한 방은 불만 켜고 끄는 창문이 된다 ---------- */
const modules = {};
await Promise.all(rooms.filter(r => r.load).map(async r => {
  try { modules[r.id] = await r.load(); } catch (error) { console.error(`${r.id} 방을 불러오지 못했습니다`, error); }
}));

const svg = art => `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${art}</svg>`;
$('back').innerHTML = svg(backArt());
$('main').innerHTML = svg(mainArt(Object.fromEntries(Object.entries(modules).map(([id, m]) => [id, m.preview()]))));
$('front').innerHTML = svg(frontArt());
$('main').firstChild.removeAttribute('aria-hidden');

/* ---------- 카메라 ---------- */
export function fit(safe, w = innerWidth, h = innerHeight) {
  const aspect = w / h, wide = aspect > safe.w / safe.h;
  const vw = wide ? safe.h * aspect : safe.w, vh = wide ? safe.h : safe.w / aspect;
  return { x: safe.x - (vw - safe.w) / 2, y: safe.y - (vh - safe.h) * 0.55, w: vw, h: vh };
}
function transformFor(cam, strength) {
  if (!cam) return 'translate(0px,0px) scale(1)';
  const s = 1 + (cam.scale - 1) * strength;
  const px = (cam.x - view.x) * k, py = (cam.y - view.y) * k;
  const cx = px + (cam.sx - px) * strength, cy = py + (cam.sy - py) * strength;
  return `translate(${cx - px * s}px,${cy - py * s}px) scale(${s})`;
}
function moveCamera(next, ms, easing) {
  const jobs = layers.map(([el, strength]) => {
    const node = el.firstChild, to = transformFor(next, strength), from = node.style.transform || 'none';
    node.style.transform = to;
    if (!ms || reduced.matches) return null;
    node.style.willChange = 'transform';
    const a = node.animate([{ transform: from }, { transform: to }], { duration: ms, easing });
    return a.finished.catch(() => {}).then(() => { node.style.willChange = ''; });
  });
  camera = next;
  return Promise.all(jobs);
}
const startCamera = () => {
  const w = START_FOCUS;
  return { x: w.x + w.w / 2, y: w.y + w.h / 2, sx: innerWidth / 2, sy: innerHeight * 0.36, scale: Math.min(innerWidth * 0.46, innerHeight * 0.34, 300) / (w.w * k) };
};
const roomCamera = id => {
  const w = windows.find(v => v.id === id);
  return { id, x: w.x + w.w / 2, y: w.y + w.h / 2, sx: innerWidth / 2, sy: innerHeight / 2, scale: Math.max(innerWidth / (w.w * k), innerHeight / (w.h * k)) * 1.05 };
};
function layout() {
  view = fit(SAFE);
  k = innerWidth / view.w;
  for (const [el] of layers) el.firstChild.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
  if (phase === 'start') moveCamera(startCamera(), 0);
  else if (camera?.id) moveCamera(roomCamera(camera.id), 0);
}
addEventListener('resize', layout);

/* ---------- 불빛과 고양이 ---------- */
function light(id, on) {
  $(`win-${id}`).classList.toggle('on', on);
  $(`ref-${id}`).classList.toggle('on', on);
}
function placeCat(id) {
  catAt = id;
  const el = $('cat');
  el.classList.add('away');
  setTimeout(() => {
    const w = windows.find(v => v.id === id), s = 0.34;
    const [x, y] = w ? [w.x + (w.special ? w.w - 34 : w.w * 0.4), w.y + w.h + 5] : [470, -8];
    el.setAttribute('transform', `translate(${x} ${y}) scale(${s})`);
    el.classList.remove('away');
  }, 450);
}

/* ---------- 시작 ---------- */
const rain = createRain(() => (GROUND + 20 - view.y) * k);
const rainOn = () => air.setPainter(reduced.matches ? null : rain);

function ready() {
  timers.forEach(clearTimeout); timers = [];
  phase = 'overview';
  document.body.classList.remove('is-start', 'is-waking');
  document.body.classList.add('is-awake');
  windows.forEach(w => light(w.id, w.on));
  for (const r of rooms) {
    if (!modules[r.id]) continue;
    const el = $(`win-${r.id}`);
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', `${r.label} 들여다보기`);
  }
}
// 시스템이 동작 줄이기이면 차분한 판으로 시작하고, 원하면 여기서 움직임을 켠다.
function calm(on) {
  reduced.matches = on;
  document.documentElement.classList.toggle('calm', on);
  $('motion').setAttribute('aria-pressed', !on);
  $('motion').textContent = on ? '움직임 켜기' : '움직임 끄기';
  rainOn();
}
$('motion').hidden = !reduced.matches;
$('motion').addEventListener('click', e => { e.stopPropagation(); calm(!reduced.matches); });

function begin(withSound) {
  sound.set(withSound); showSound();
  $('start').inert = true;
  $('sound').hidden = false;
  if (reduced.matches) { moveCamera(null, 0); placeCat(cat.at); ready(); return; }
  phase = 'waking';
  document.body.classList.replace('is-start', 'is-waking');
  moveCamera(null, 7600, 'cubic-bezier(.6,.02,.16,1)');
  const others = windows.filter(w => w.on && w.id !== START)
    .map(w => ({ id: w.id, d: Math.hypot(w.x - START_FOCUS.x, w.y - START_FOCUS.y) + Math.random() * 190 }))
    .sort((a, b) => a.d - b.d);
  others.forEach((w, i) => timers.push(setTimeout(() => { light(w.id, true); sound.tick(true); }, 1700 + 4900 * (i / others.length) ** 0.8)));
  timers.push(setTimeout(() => placeCat(cat.at), 2600), setTimeout(ready, 7700));
}
function skip() {
  layers.forEach(([el]) => el.firstChild.getAnimations().forEach(a => a.finish()));
  if (catAt !== cat.at) placeCat(cat.at);
  ready();
}
$('with-sound').addEventListener('click', e => { e.stopPropagation(); begin(true); });
$('silent').addEventListener('click', e => { e.stopPropagation(); begin(false); });

function showSound() {
  $('sound').setAttribute('aria-pressed', sound.on);
}
$('sound').addEventListener('click', e => { e.stopPropagation(); sound.set(!sound.on); sound.indoors(phase === 'room'); showSound(); });

/* ---------- 방 드나들기: 주소의 #이름이 기준이다 ---------- */
async function enter(id) {
  const direct = phase === 'start';
  if (direct) {
    $('start').hidden = true; $('sound').hidden = false;
    moveCamera(null, 0); placeCat(cat.at); ready();
  }
  phase = 'moving';
  sound.indoors(true);
  sound.tone(160, { gain: 0.06, decay: 0.9, to: 70 });
  const host = $('room');
  const travel = moveCamera(roomCamera(id), direct ? 0 : 1250, 'cubic-bezier(.7,0,.75,.6)');
  if (!direct && !reduced.matches) await wait(850);
  try {
    host.hidden = false;
    air.setPainter(null);
    cleanup = modules[id].mount(host, { sound, cat, air, reducedMotion: reduced.matches, fit });
  } catch (error) {
    console.error(error);
    host.replaceChildren(); host.hidden = true;
    light(id, false); rainOn();
    history.replaceState(null, '', location.pathname);
    await moveCamera(null, 700, 'ease-out');
    phase = 'overview';
    return;
  }
  requestAnimationFrame(() => host.classList.add('shown'));
  await travel;
  if (!reduced.matches) await wait(450);
  $('scene').hidden = true;
  $('exit').hidden = false;
  $('exit').focus({ preventScroll: true, focusVisible: false });
  phase = 'room';
  sync();
}
async function leave() {
  const id = camera.id, host = $('room');
  phase = 'moving';
  $('exit').hidden = true;
  $('scene').hidden = false;
  sound.indoors(false);
  host.classList.remove('shown');
  cleanup?.(); cleanup = null;
  rainOn();
  if (catAt !== cat.at) setTimeout(() => placeCat(cat.at), 700);
  const back = moveCamera(null, 1500, 'cubic-bezier(.2,.6,.2,1)');
  if (!reduced.matches) await wait(480);
  host.hidden = true; host.replaceChildren();
  await back;
  phase = 'overview';
  $(`win-${id}`).focus({ preventScroll: true, focusVisible: false });
  sync();
}
function sync() {
  const id = location.hash.slice(1), wanted = modules[id] ? id : null;
  if (phase === 'waking') skip();
  if (phase === 'room' && wanted !== camera.id) leave();
  else if (wanted && (phase === 'overview' || phase === 'start')) enter(wanted);
}
addEventListener('hashchange', sync);

function goBack() {
  if (phase !== 'room') return;
  if (pushed) { pushed = false; history.back(); }
  else { history.replaceState(null, '', location.pathname); sync(); }
}
$('exit').addEventListener('click', e => { e.stopPropagation(); goBack(); });

function press(target) {
  if (phase === 'waking') return skip();
  if (phase !== 'overview') return;
  const el = target.closest('.win');
  if (!el) return;
  const { id } = el.dataset;
  if (modules[id]) { pushed = true; location.hash = id; return; }
  const on = !el.classList.contains('on');
  light(id, on); sound.tick(on);
}
$('stage').addEventListener('click', e => press(e.target));
addEventListener('keydown', e => {
  if (e.key === 'Escape') goBack();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.win')) { e.preventDefault(); press(e.target); }
});

/* ---------- 시선에 따라 층이 어긋나는 깊이감 ---------- */
if (matchMedia('(hover: hover)').matches) {
  let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
  const drift = () => {
    x += (tx - x) * 0.06; y += (ty - y) * 0.06;
    $('back').style.transform = `translate(${x * 14}px,${y * 8}px)`;
    $('main').style.transform = `translate(${x * -5}px,${y * -3}px)`;
    $('front').style.transform = `translate(${x * -26}px,${y * -12}px)`;
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(drift) : 0;
  };
  addEventListener('pointermove', e => {
    if (reduced.matches || phase === 'room') return;
    tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5;
    if (!raf) raf = requestAnimationFrame(drift);
  });
}

/* ---------- 종이 질감 ---------- */
{
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const g = c.getContext('2d'), d = g.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 13; }
  g.putImageData(d, 0, 0);
  $('grain').style.backgroundImage = `url(${c.toDataURL()})`;
}

layout();
light(START, true);
placeCat(START);
calm(reduced.matches);
document.body.classList.add('is-ready');
sync();
