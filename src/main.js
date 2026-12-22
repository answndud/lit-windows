// 진행을 맡는다: 시작 → 불이 하나씩 켜지며 물러남 → 전경 → 창문 안으로 → 다시 전경.
import { drawClock, showClock } from './clock.js';
import {
  V,
  weather,
  aimCamera,
  camera,
  canvas,
  clock,
  currentScale,
  dim,
  freeze,
  present,
  blend,
  renderer,
  resize,
  small,
  tune,
} from './stage.js';
import { WINDOWS, createCity } from './city.js';
import { createMixer } from './mixer.js';
import { createMarks } from './marks.js';
import { createStay } from './stay.js';
import { LAYERS, createSound } from './sound.js';

const $ = id => document.getElementById(id),
  sound = createSound();
const city = await createCity(),
  { lights } = city.state;
let closeup = null,
  closeupReady = null,
  spot = WINDOWS[0]; // closeup: 가까이서 본 창문, spot: 지금 들어가는 창문

/* ---------- 카메라 ---------- */
const TAN = Math.tan((25 * Math.PI) / 180),
  mix = (a, b, t) => a + (b - a) * t,
  smooth = t => t * t * (3 - 2 * t);
const look = { x: 0, y: 0, tx: 0, ty: 0 },
  target = V(0, 0, 0),
  far = { p: V(0, 0, 0), t: V(0, 0, 0) },
  top = { p: V(0, 0, 0), t: V(0, 0, 0) },
  start = { p: V(0, 0, 0), t: V(0, 0, 0) };
let lean = 0; // 바깥에 나온 고양이 쪽으로 다가선 정도
let climb = 0,
  drift = 0,
  asleep = 0,
  phase = 'start',
  intro = 0,
  trip = 0,
  tripTo = 0,
  near = 0,
  nearTo = 0,
  inside = false;
function frameUp(time) {
  const a = camera.aspect,
    tall = a < 1,
    d = Math.max(9.3 / TAN, (tall ? 7.5 : 7.4) / (TAN * a));
  far.p.set((tall ? 0 : -2.4) + look.x * d * 0.085 + Math.sin(time * 0.13) * 0.25, -3.1 - look.y * 1.2 + Math.sin(time * 0.1) * 0.12, d);
  far.t.set(1.2 + look.x * 0.5, tall ? -1.5 : -0.75, 0);
  if (lean > 0) {
    const k = smooth(lean) * (1 - smooth(climb)),
      c = stray.root.position;
    far.t.x += (c.x - far.t.x) * k * 0.5;
    far.t.y += (c.y - far.t.y) * k * 0.5;
    far.p.x += (c.x - far.p.x) * k * 0.35;
    far.p.y += (c.y - far.p.y) * k * 0.3;
    far.p.z *= 1 - k * (tall ? 0.4 : 0.26);
  }
  if (climb > 0) {
    const f = smooth(climb);
    top.p.set(
      (tall ? 4.7 : 3.4) + look.x * 1.1 + Math.sin(time * 0.11) * 0.16,
      9.2 - look.y * 0.5 + Math.sin(time * 0.09) * 0.1,
      tall ? 6.2 : 5.4,
    );
    top.t.set(top.p.x + (tall ? -0.2 : -0.5) + look.x * 1.3, top.p.y + 1.75 - look.y * 0.5, top.p.z - 10);
    far.p.lerp(top.p, f);
    far.t.lerp(top.t, f * f * (2 - f));
  } // 옥상에 오르면 지붕보다 높이 떠올라 하늘과 동네를 함께 본다
  if (drift > 0) {
    const k = smooth(drift),
      t = time * 0.045,
      zoom = k * (0.2 - 0.16 * Math.cos(t * 1.7));
    far.t.x += k * Math.sin(t) * 1.7;
    far.t.y += k * (Math.sin(t * 0.7) * 0.9 + zoom * 2.4);
    far.p.x += k * Math.sin(t * 0.83 + 0.4) * 2.4;
    far.p.y += k * Math.sin(t * 0.61) * 0.5;
    far.p.z *= 1 - zoom;
  } // 틀어 두는 동안 천천히 둘러본다
  const s = Math.max(9.5, 2.1 / (TAN * a));
  start.p.set(look.x * 0.5, -1.2 - look.y * 0.3, s);
  start.t.set(0, -0.13 * s, 0);
}
const NEARBY = 1.9; // 가까운 장면을 겹치기 시작하는 거리 (방 앞에 섰을 때의 몇 배)
let returning = false;
function placeCamera(time) {
  frameUp(time);
  if (!closeup?.room || !trip) inside = returning = false;
  if (tripTo) returning = false;
  else if (inside && !returning) {
    // 나오기 시작할 때, 방에서 건물로 바뀔 자리의 그림을 미리 한 장 그려 둔다
    returning = true;
    {
      let lo = 0,
        hi = 1;
      for (let i = 0; i < 14; i++) {
        const m = (lo + hi) / 2;
        if (aim(time, m) > NEARBY) lo = m;
        else hi = m;
      }
      aim(time, lo);
      point(lo);
      city.render(0, time, target);
      freeze();
    }
  }
  const away = aim(time, trip),
    next = away < NEARBY;
  if (next && !inside) freeze();
  inside = next;
  if (inside) {
    camera.position.x -= spot.x;
    camera.position.y -= spot.y;
    target.x -= spot.x;
    target.y -= spot.y;
  }
  blend(
    inside ? spot.x : 0,
    inside ? spot.y : 0,
    0,
    0,
    inside ? Math.min(1, (NEARBY - away) / (NEARBY - 1.01) + 1e-4) : 0,
    ...(inside && closeup.front.w > 3 ? [2.77, 1.07, 1.9] : []),
  );
  point(trip);
}
function point(trip) {
  city.state.approach = trip > 0 && closeup ? smooth(trip) ** 2 : 0;
  camera.updateProjectionMatrix();
  camera.lookAt(target);
  aimCamera();
}
// 건물 좌표로 카메라를 놓고, 방에서 떨어진 거리(방 앞에 섰을 때의 몇 배)를 돌려준다
function aim(time, trip) {
  const i = smooth(intro),
    z = Math.exp(mix(Math.log(start.p.z), Math.log(far.p.z), i)),
    k = (z - start.p.z) / (far.p.z - start.p.z);
  camera.position.lerpVectors(start.p, far.p, k);
  target.lerpVectors(start.t, far.t, k);
  camera.fov = 50 + 12 * smooth(climb);
  if (!trip || !closeup?.room) return Infinity;
  const pose = closeup.pose(look, near, time);
  pose.position.x += spot.x;
  pose.position.y += spot.y;
  pose.target.x += spot.x;
  pose.target.y += spot.y;
  const z0 = camera.position.z,
    z1 = Math.exp(mix(Math.log(z0), Math.log(pose.position.z), smooth(trip))),
    q = 1 - (z1 - z0) / (pose.position.z - z0);
  camera.position.lerpVectors(pose.position, camera.position, q);
  target.lerpVectors(pose.target, target, q);
  camera.fov = mix(34, camera.fov, q);
  return z1 / closeup.dist;
}

/* ---------- 창문 ---------- */
const buttons = new Map(),
  corner = V(0, 0, 0);
for (const w of WINDOWS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = w.enter ? `${w.label} 들여다보기` : `${w.label} 불 켜고 끄기`;
  b.addEventListener('click', () => press(w));
  b.addEventListener('focus', () => {
    heat(w);
    const [x, y] = onScreen(w);
    b.style.left = `${Math.max(8, Math.min(innerWidth - b.offsetWidth - 8, x - b.offsetWidth / 2))}px`;
    b.style.top = `${Math.max(8, Math.min(innerHeight - 110, y + 8))}px`;
  });
  b.addEventListener('blur', () => {
    heat(null);
  });
  $('windows').append(b);
  buttons.set(w.id, b);
}
const onScreen = w => {
  corner.set(w.x, w.y - w.h / 2, w.z || 0).project(camera);
  return [((corner.x + 1) / 2) * innerWidth, ((1 - corner.y) / 2) * innerHeight];
};
function heat(w) {
  for (const v of WINDOWS) lights[v.id].hot = v === w;
  wake();
}
function windowAt(x, y) {
  // 손가락으로도 누르기 쉽게 최소 44픽셀로 넓혀 찾는다
  let best = null,
    least = 1;
  for (const w of WINDOWS) {
    corner.set(w.x, w.y, w.z || 0).project(camera);
    const cx = ((corner.x + 1) / 2) * innerWidth,
      cy = ((1 - corner.y) / 2) * innerHeight;
    corner.set(w.x + w.w / 2, w.y + w.h / 2, w.z || 0).project(camera);
    const hw = Math.max(22, Math.abs(((corner.x + 1) / 2) * innerWidth - cx)),
      hh = Math.max(22, Math.abs(((1 - corner.y) / 2) * innerHeight - cy)),
      d = Math.max(Math.abs(x - cx) / hw, Math.abs(y - cy) / hh);
    if (d < least) {
      least = d;
      best = w;
    }
  }
  return best;
}
const marks = createMarks($('marks')),
  doors = WINDOWS.filter(w => w.enter).map(w => [w, marks.make(w.label)]),
  catMark = marks.make('고양이');
let introduced = 0,
  sat = 0,
  down_ = false;
function mark(dt) {
  // 표시는 전경에서만 보인다. 이름은 처음 몇 초와 가리킬 때만
  const open = phase === 'overview' && !stay.on && !asleep && !trip && climb < 0.15;
  if (open) introduced += dt;
  const out = step > 0 && step < 5 && !stray.busy;
  sat = open && out ? sat + dt : 0;
  for (const [w, m] of doors)
    marks.place(m, open && !(step > 0 && step < 5), introduced < 9 || lights[w.id].hot, lights[w.id].hot, w.x, w.y, w.z || 0, w.w, w.h);
  marks.place(
    catMark,
    sat > 0.6,
    sat < 7,
    false,
    stray.root.position.x,
    stray.root.position.y + 0.3,
    stray.root.position.z,
    0.95,
    0.95,
    40,
  );
  const high = phase === 'overview' && (step === 5 || step === 6) && climb > 0.5;
  if (high !== down_) {
    down_ = high;
    if (phase !== 'room') {
      $('exit').hidden = !high;
      $('exit').textContent = '내려가기';
    }
  }
}
const PHRASE = [659, 784, 880, 784, 659, 587, 523];
let sensor = 0,
  timers = [];
function light(id, on, quiet) {
  lights[id].on = on;
  if (!WINDOWS.find(w => w.id === id).enter) buttons.get(id).setAttribute('aria-pressed', on);
  if (quiet) return;
  sound.tick(on);
  if (id === 'piano' && on)
    PHRASE.forEach((n, i) => {
      sound.tone(n / 2, { type: 'triangle', gain: 0.03, attack: 0.01, decay: 0.9, delay: 0.3 + i * 0.3 });
    });
  if (id === 'stairs' && on) {
    clearTimeout(sensor);
    sensor = setTimeout(() => light('stairs', false), 7000);
  } // 센서등은 저절로 꺼진다
}
function press(w) {
  if (phase !== 'overview' || stay.on) return;
  if (w.enter) {
    pushed = true;
    location.hash = w.id;
  } else light(w.id, !lights[w.id].on);
  wake();
}
function strike() {
  city.strike(clock.value);
  sound.thunder();
  wake();
}
sound.onThunder = () => {
  if (phase === 'overview') city.strike(clock.value);
}; // 먼저 번쩍이고 소리는 조금 뒤에 온다

// 소리 조합이 날씨가 된다: 비 소리만큼 굵어지고, 바람 소리만큼 기울고 흔들린다. 소리를 껐을 때는 보통 비
let pour = 1,
  wind = 0;
function blow(ease) {
  const at = id => {
      const l = LAYERS.find(x => x.id === id);
      return l.on ? l.volume : 0;
    },
    gust = 0.82 + 0.18 * Math.sin(clock.value * 0.37) + 0.16 * Math.sin(clock.value * 0.9 + 1.3);
  pour += ((sound.on ? 0.25 + at('rain') * (1.9 - 0.8 * at('rain')) : 1) - pour) * ease(1.2);
  wind += ((sound.on ? at('wind') : 0) - wind) * ease(0.9);
  weather.pour.value = pour;
  weather.wind.value = wind * gust;
}

/* ---------- 고양이: 0 부엌에 있음, 1~5 바깥 자리, 6 옥상의 끝 장면, 7 집으로 돌아가는 길 ---------- */
const { stray } = city,
  follow = document.createElement('button'),
  HOLD = 46,
  CLIMB = 7;
let step = 0,
  gaze = 0,
  ending = -1,
  lit = new Set(),
  hint = 0,
  before = null;
follow.type = 'button';
follow.textContent = '고양이 따라가기';
follow.hidden = true;
follow.addEventListener('click', chase);
$('windows').append(follow);
const meow = (gain = 0.03) => {
  sound.tone(560, { type: 'triangle', gain, attack: 0.07, decay: 0.16, to: 820 });
  sound.tone(820, { type: 'triangle', gain: gain * 0.9, attack: 0.04, decay: 0.3, to: 470, delay: 0.2 });
};
const COMPANY = [null, null, 'piano', 'space', 'desk', 'attic']; // 고양이가 앉으면 불이 켜지는 창문
stray.onLand = last => {
  sound.puff(260, { gain: 0.1, decay: 0.12, q: 0.8 });
  if (last && COMPANY[step] && !lights[COMPANY[step]].on) light(COMPANY[step], true);
};
function moveCat(to) {
  step = to;
  gaze = 0;
  follow.hidden = step < 1 || step > 4;
  hint = 0;
  $('say').textContent = [
    '고양이가 부엌으로 돌아왔습니다',
    '고양이가 창밖 실외기 위로 나갔습니다',
    '고양이가 발코니로 옮겨 갔습니다',
    '고양이가 우주 방 창턱으로 옮겨 갔습니다',
    '고양이가 위층 실외기로 옮겨 갔습니다',
    '고양이가 옥탑 지붕에 올라 달을 봅니다',
    '온 동네에 불이 켜집니다',
    '고양이가 집으로 돌아갑니다',
  ][step];
}
function catAt(x, y) {
  if (step < 1 || step > 6) return false;
  corner.copy(stray.root.position);
  corner.y += 0.3;
  corner.project(camera);
  return (
    Math.hypot(((corner.x + 1) / 2) * innerWidth - x, ((1 - corner.y) / 2) * innerHeight - y) <
    Math.max(26, innerHeight * (climb > 0.5 ? 0.075 : 0.035))
  );
}
function chase() {
  if (phase !== 'overview' || step < 1 || step > 6 || stray.busy) return;
  if (step > 4) return descend();
  moveCat(step + 1);
  stray.go(step);
  meow(0.018);
  wake();
}
function finish() {
  moveCat(6);
  before = WINDOWS.map(w => lights[w.id].on);
  ending = 0;
  lit.clear();
  meow(0.035);
  stray.call(clock.value);
  wake();
}
// 옥상에서 내려온다: 시점이 천천히 내려오는 동안 고양이는 왔던 길로 돌아가고, 번졌던 불빛은 하나씩 전으로 돌아간다
function descend() {
  if (phase !== 'overview' || step < 5 || step > 6 || stray.busy || climb < 0.3) return;
  const focused = [follow, $('exit')].includes(document.activeElement);
  moveCat(7);
  ending = -1;
  if (focused) buttons.get('kitchen').focus({ preventScroll: true });
  stray.home();
  meow(0.02);
  [494, 392, 330, 262, 196].forEach((n, i) => sound.tone(n, { gain: 0.012, attack: 1.8, decay: 5, delay: i * 0.7 }));
  if (before)
    WINDOWS.filter((w, i) => lights[w.id].on !== before[i]).forEach((w, i) =>
      setTimeout(on => light(w.id, on, true), 1800 + i * 650, before[WINDOWS.indexOf(w)]),
    );
  before = null;
  wake();
}
const CHORD = [262, 330, 392, 494, 587, 659, 784, 880, 988, 1175, 1319, 1568];
function runStory(dt) {
  if (step > 0 && step < 6 && phase === 'overview' && !stay.on && (hint += dt) > 11) {
    hint = 0;
    stray.call(clock.value);
    meow(0.012);
  } // 한동안 못 찾으면 살짝 운다
  const { wave, waveOn, clear, waveP } = city.shared,
    up = (step === 5 && !stray.busy) || step === 6,
    was = climb;
  climb = Math.min(1, Math.max(0, climb + (up ? dt / CLIMB : -dt / 10)));
  clear.value = smooth(Math.min(1, climb * 1.25));
  if (up && !was) [131, 196, 262, 330, 392, 494].forEach((n, i) => sound.tone(n, { gain: 0.016, attack: 2.6, decay: 8, delay: i * 0.5 }));
  if (step === 5 && climb === 1 && phase === 'overview' && !stay.on && (gaze += dt) > 9) finish(); // 잠시 하늘을 보고 나면 저절로 이어진다
  if (step === 7) {
    waveOn.value = Math.max(0, waveOn.value - dt / 7);
    if (!climb && !stray.busy && phase === 'overview') {
      waveOn.value = wave.value = 0;
      moveCat(0);
      stray.place(0);
      city.seat(true);
      closeup?.peek('kitchen')?.comeHome();
    }
  }
  if (ending < 0) return;
  ending += dt;
  const t = ending;
  wave.value = Math.max(0, t - 1) * 1.6 + Math.max(0, t - 1) ** 2 * 1.15;
  waveOn.value = 1;
  for (const w of WINDOWS)
    if (!lit.has(w.id) && Math.hypot(w.x - waveP.value.x, w.y - waveP.value.y) < wave.value) {
      sound.tone(CHORD[lit.size % 12], { gain: 0.03, attack: 0.03, decay: 2.6 });
      sound.tone(CHORD[lit.size % 12] / 2, { type: 'triangle', gain: 0.012, attack: 0.05, decay: 3 });
      lit.add(w.id);
      light(w.id, true, true);
    }
  if (t >= HOLD) descend();
}

/* ---------- 시작 ---------- */
for (const w of WINDOWS) {
  const on = w.id === 'kitchen';
  lights[w.id].on = on;
  lights[w.id].level = on ? 1 : 0;
  if (!w.enter) buttons.get(w.id).setAttribute('aria-pressed', on);
}
city.state.lamp = city.state.signs = false;
city.state.rest = 0;
const RESTING = ['stairs', 'birthday']; // 처음에 꺼 두는 창문
function begin(withSound) {
  sound.set(withSound);
  $('start').classList.add('gone');
  $('start').inert = true;
  $('sound').hidden = $('stay').hidden = false;
  label();
  phase = 'waking';
  wake();
  const order = WINDOWS.filter(w => w.id !== 'kitchen' && !RESTING.includes(w.id)).sort(
    (a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y),
  );
  timers = order.map((w, i) =>
    setTimeout(
      () => {
        light(w.id, true, true);
        sound.tick(true);
      },
      1500 + 4600 * (i / order.length) ** 0.85,
    ),
  );
  timers.push(
    setTimeout(() => {
      city.state.lamp = true;
      sound.tone(100, { type: 'sawtooth', gain: 0.012, attack: 0.02, decay: 0.5 });
    }, 3000),
    setTimeout(() => {
      city.state.signs = true;
    }, 5200),
  );
}
function settle() {
  // 전경으로 바로 넘어간다
  timers.forEach(clearTimeout);
  for (const w of WINDOWS) if (!RESTING.includes(w.id) && !lights[w.id].on) light(w.id, true, true);
  city.state.lamp = city.state.signs = true;
  if (phase === 'start') intro = 1;
  phase = 'overview';
  $('start').hidden = true;
  $('sound').hidden = $('stay').hidden = false;
  $('windows').hidden = false;
  wake();
}
$('with-sound').addEventListener('click', () => begin(true));
$('silent').addEventListener('click', () => begin(false));

/* ---------- 드나들기: 주소의 #이름이 기준이다 ---------- */
let pushed = false,
  hush = 0;
function notice(text) {
  const n = $('notice');
  n.textContent = text;
  n.classList.add('shown');
  clearTimeout(hush);
  hush = setTimeout(() => n.classList.remove('shown'), 7000);
}
const wanted = () => WINDOWS.find(w => w.enter && `#${w.id}` === location.hash) || null;
function loadCloseup() {
  return (closeupReady ??= import('./window.js')
    .then(m => (closeup = m.createWindow(sound, canvas)))
    .catch(error => {
      closeupReady = null;
      throw error;
    }));
}
const tmpSpot = V(0, 0, 0);
async function sync() {
  if (stay.on && wanted() !== (phase === 'room' ? spot : null)) stay.stop(); // 틀어 두던 중에 뒤로 가기를 누른 경우
  const want = wanted();
  if (want && (phase === 'start' || phase === 'waking' || phase === 'overview')) {
    if (phase !== 'overview') {
      settle();
      intro = 1;
    }
    phase = 'loading';
    tripTo = 0;
    heat(want); // 준비하는 동안 그 창문이 밝아져 있다
    canvas.style.cursor = 'progress';
    $('windows').hidden = true;
    try {
      await loadCloseup();
      await closeup.use(want.id);
      // 고양이가 이 창턱에 앉아 있으면 가까이에서도 그대로 앉아 있다
      const c = stray.root.position;
      if (
        step > 0 &&
        step < 5 &&
        !stray.busy &&
        Math.abs(c.x - want.x) < want.w / 2 &&
        Math.abs(c.y + 0.65 - want.y) < 0.8 &&
        want.id !== 'kitchen'
      )
        await closeup.sit(c.clone().sub(tmpSpot.set(want.x, want.y, 0)), stray.root.rotation.y);
    } catch (error) {
      console.warn(error);
      notice('창문 안을 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.');
      phase = 'overview';
      $('windows').hidden = false;
      canvas.style.cursor = '';
      history.replaceState(null, '', location.pathname);
      return;
    }
    canvas.style.cursor = '';
    heat(null);
    spot = want;
    if (wanted() !== want) {
      phase = 'overview';
      $('windows').hidden = false;
      return sync();
    }
    closeup.room.state.lamp = lights[want.id].on;
    phase = 'moving';
    tripTo = 1;
    sound.indoors(want.id);
    label();
    sound.tone(160, { gain: 0.06, decay: 0.9, to: 70 });
    wake();
  } else if (want !== spot && phase === 'room') {
    phase = 'moving';
    tripTo = 0;
    nearTo = 0;
    light(spot.id, closeup.room.state.lamp, true);
    closeup.leave();
    sound.indoors(null);
    label();
    $('exit').hidden = $('zoom').hidden = $('things').hidden = true;
    canvas.style.cursor = '';
    wake();
  }
}
function arrive() {
  if (tripTo) {
    phase = 'room';
    const { acts, labels } = closeup.room;
    closeup.room.onGone = () => {
      moveCat(1);
      city.seat(false);
      stray.peep();
      [...$('things').children].find(b => b.textContent === labels.cat)?.remove();
    };
    $('things').replaceChildren(
      ...Object.entries(labels)
        .filter(([k]) => k !== closeup.room.absent)
        .map(([k, text]) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = text;
          b.addEventListener('click', () => {
            acts[k]();
            wake();
          });
          return b;
        }),
    );
    $('exit').hidden = $('zoom').hidden = $('things').hidden = false;
    $('zoom').textContent = '다가가기';
    $('exit').textContent = '나가기';
    $('exit').focus({ preventScroll: true, focusVisible: false });
  } else {
    phase = 'overview';
    closeup.clear();
    near = 0;
    $('windows').hidden = false;
    buttons.get(spot.id).focus({ preventScroll: true, focusVisible: false });
    heat(null);
    if (step === 1) {
      stray.emerge();
      meow(0.025);
    }
  }
  sync();
}
function goBack() {
  if (stay.on) return stay.stop();
  if (phase === 'overview') return descend();
  if (phase !== 'room') return;
  if (pushed) {
    pushed = false;
    history.back();
  } else {
    history.replaceState(null, '', location.pathname);
    sync();
  }
}
addEventListener('hashchange', sync);
$('exit').addEventListener('click', goBack);
addEventListener('keydown', e => {
  if (e.key === 'Escape') goBack();
  wake();
});

/* ---------- 손과 시선 ---------- */
let down = null;
canvas.addEventListener('pointerdown', e => {
  if (asleep) return awaken();
  if (stay.on) return wake();
  down = { x: e.clientX, y: e.clientY, far: 0 };
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {}
  if (phase === 'room') closeup.down(e);
  wake();
});
canvas.addEventListener('pointermove', e => {
  if (stay.on) return;
  look.tx = (e.clientX / innerWidth) * 2 - 1;
  look.ty = (e.clientY / innerHeight) * 2 - 1;
  if (down) down.far = Math.max(down.far, Math.hypot(e.clientX - down.x, e.clientY - down.y));
  wake();
  if (phase === 'room') closeup.move(e);
  else if (phase === 'overview' && e.pointerType !== 'touch') {
    const cat = catAt(e.clientX, e.clientY),
      w = cat ? null : windowAt(e.clientX, e.clientY);
    heat(w);
    canvas.style.cursor = w || cat ? 'pointer' : '';
  }
});
canvas.addEventListener('pointerup', e => {
  const tap = down && down.far < 10;
  if (!down) return;
  down = null;
  wake();
  if (phase === 'room') return closeup.up(e);
  if (!tap) return;
  if (phase === 'waking') {
    settle();
    return;
  }
  if (phase !== 'overview') return;
  if (catAt(e.clientX, e.clientY)) return chase();
  const w = windowAt(e.clientX, e.clientY);
  if (w) press(w);
  else if (climb > 0.5) {
    city.shared.meteor.value = clock.value;
    sound.tone(1568, { gain: 0.008, attack: 0.05, decay: 1.6, to: 1175 });
  } else if (1 - (e.clientY / innerHeight) * 2 > corner.set(1.2, 7.6, 0).project(camera).y) strike();
  else {
    corner.set(-5.35, 1.4, 2.5).project(camera);
    if (Math.hypot(((corner.x + 1) / 2) * innerWidth - e.clientX, ((1 - corner.y) / 2) * innerHeight - e.clientY) < 34) {
      city.state.lamp = !city.state.lamp;
      sound.tick(city.state.lamp);
    }
  }
});
canvas.addEventListener('pointercancel', () => {
  down = null;
  closeup?.cancel();
});
canvas.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    if (phase === 'room') {
      nearTo = Math.min(1, Math.max(0, nearTo - e.deltaY * 0.0012));
      wake();
    }
  },
  { passive: false },
);
$('zoom').addEventListener('click', () => {
  nearTo = nearTo > 0.5 ? 0 : 1;
  $('zoom').textContent = nearTo ? '물러나기' : '다가가기';
  wake();
});
const label = createMixer(sound, $('sound'), $('mixer'));
sound.onFail = l => {
  label();
  if (l) notice(`${l.name} 소리를 불러오지 못했습니다. 소리 조절에서 이름을 누르면 다시 받습니다.`);
};
/* ---------- 틀어 두기 ---------- */
const CLOCKWORK = WINDOWS.filter(w => w.id !== 'stairs').sort((a, b) => a.y - b.y || a.x - b.x);
let kept = null; // 집중하는 동안 아래층부터 하나씩 켜진다
const stay = createStay(sound, $('stay'), $('staying'), $('clock'), {
  face: drawClock,
  start() {
    if (phase === 'waking') settle();
    kept = Object.fromEntries(WINDOWS.map(w => [w.id, lights[w.id].on]));
    look.tx = look.ty = 0;
    heat(null);
    awaken();
    wake();
  },
  progress(k, focus) {
    if (focus === null) dim.value = 1 - k * 0.8;
    else if (focus)
      CLOCKWORK.forEach((w, i) => {
        const on = k >= i / CLOCKWORK.length;
        if (lights[w.id].on !== on) {
          light(w.id, on, true);
          wake();
        }
      });
    if (k > 0 && focus === null) wake();
  },
  turn(focus) {
    if (!focus) for (const w of CLOCKWORK) if (!lights[w.id].on) light(w.id, true, true);
    $('say').textContent = focus ? '집중 시간입니다' : '쉬는 시간입니다';
    wake();
  },
  stop(plan) {
    dim.value = 1;
    if (plan.focus) for (const w of WINDOWS) light(w.id, kept[w.id], true);
    wake();
  },
  end() {
    sound.set(false);
    label();
    asleep = 1;
    dim.value = 0.2;
    for (const w of WINDOWS) light(w.id, w.id === 'kitchen', true);
    $('say').textContent = '소리를 껐습니다';
    wake();
  },
});
function awaken() {
  if (!asleep) return;
  asleep = 0;
  dim.value = 1;
  for (const w of WINDOWS) light(w.id, !RESTING.includes(w.id), true);
  wake();
}

setInterval(() => {
  if (phase === 'room' && sound.on && !document.hidden) closeup.room.simmer?.(near);
}, 130);
addEventListener('keydown', () => {
  if (asleep) awaken();
});
addEventListener('resize', () => {
  resize();
  closeup?.resize();
  wake();
});

/* ---------- 그리기 ---------- */
let last = 0,
  looping = false;
function wake() {
  if (!looping) {
    looping = true;
    requestAnimationFrame(t => {
      last = t;
      frame(t);
    });
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  if (stay.on && now - last < 30) return; // 오래 틀어 둘 때는 1초에 30장만 그려 기기를 식힌다
  if (!stay.on && phase !== 'start' && phase !== 'moving' && phase !== 'loading') tune(now - last);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  clock.value += dt;
  const time = clock.value,
    ease = k => 1 - Math.exp(-dt * k);
  look.x += (look.tx - look.x) * ease(3);
  look.y += (look.ty - look.y) * ease(3);
  near += (nearTo - near) * ease(3);
  if (phase !== 'start' && intro < 1) {
    intro = Math.min(1, intro + dt / (phase === 'waking' ? 7.6 : 1.6));
    if (intro === 1 && phase === 'waking') settle();
  }
  const moving = phase === 'moving' && closeup?.room;
  if (moving) trip = Math.min(1, Math.max(0, trip + ((tripTo ? 1 : -1) * dt) / 2.8));
  showClock(stay.on, dt);
  drift = Math.min(1, Math.max(0, drift + (stay.on ? dt / 9 : -dt / 2)));
  runStory(dt);
  blow(ease);
  {
    const near_ = step > 0 && step < 5 && !stay.on;
    lean = Math.min(1, Math.max(0, lean + (near_ ? dt / 2.6 : -dt / 2.6)));
  }
  placeCamera(time);
  mark(dt);
  city.state.rest = Math.min(1, Math.max(0, intro * 2 - 0.6));
  if (inside) closeup.render(dt, time);
  else city.render(dt, time, target);
  present();
  if (moving && trip === tripTo) arrive();
}

// 그래픽 연결이 끊기면 알리고, 되살아나면 처음부터 다시 그린다. 그림 대부분이 그래픽 메모리에만 있어 이어 그릴 수 없다
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  window.trouble('화면이 끊겼습니다. 곧 다시 열립니다.', true);
});
canvas.addEventListener('webglcontextrestored', () => location.reload());

resize();
dim.value = 1;
placeCamera(clock.value);
await city.prepare();
wake();
if (location.search.includes('perf'))
  window.app = {
    stay,
    moveCat,
    city,
    lights,
    get closeup() {
      return closeup;
    },
    sound,
    phase: () => phase,
    scale: currentScale,
    renderer,
    settle,
    chase,
    finish,
    story: () => ({ step, ending }),
    skip(s) {
      ending = s;
    },
    summit() {
      moveCat(5);
      stray.place(5);
      city.seat(false);
      climb = 0.999;
    },
    jump() {
      settle();
      intro = 1;
    },
  };
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    canvas.classList.add('ready');
    window.settled();
    if (phase === 'start') $('start').hidden = false;
    sync();
    setTimeout(async () => {
      try {
        await loadCloseup();
        await closeup.load('kitchen');
        // 휴대폰은 메모리를 아끼려고 파일만 받아 두고, 방은 들어갈 때 만든다
        for (const id of ['plants', 'laundry', 'space', 'aquarium']) {
          if (small) {
            const link = document.createElement('link');
            link.rel = 'modulepreload';
            link.href = `./src/${id === 'plants' ? 'greenhouse' : id}.js`;
            document.head.append(link);
            continue;
          }
          // 창문을 드나드는 동안에는 쉰다. 그때 만들면 움직임이 끊긴다
          do await new Promise(done => setTimeout(done, 400));
          while (phase === 'loading' || phase === 'moving');
          await closeup.load(id);
        }
      } catch (error) {
        console.warn(error);
        return;
      }
      wake();
      if (window.app) app.loaded = true;
    }, 900);
  }),
);
