// 틀어 두기: 단추를 감추고 천천히 둘러본다. 정한 시각에 서서히 꺼지거나, 집중과 휴식을 번갈아 알려 준다.
import { popover } from './mixer.js';

const MINUTE = 60000,
  FADE = 45000; // 꺼지기 전 45초 동안 소리와 화면이 함께 잦아든다
const TIMES = [
    ['계속', 0],
    ['30분', 30],
    ['1시간', 60],
    ['2시간', 120],
  ],
  STUDY = [
    ['25분 · 5분', 25, 5],
    ['50분 · 10분', 50, 10],
  ];

// 고른 시간이 있으면 남은 시간을, '계속'이면 지금 시각을 보여 준다
// hooks: face(숫자, 이름), start(), stop(), progress(0~1, 집중 중인지), turn(집중이 시작되는지), end()
export function createStay(sound, opener, panel, clockFace, hooks) {
  let on = false,
    plan = null,
    from = 0,
    focus = true,
    round = 1,
    ticking = 0,
    resting = 0,
    wakeLock = null,
    fading = false,
    now = () => Date.now();
  const group = (title, list, pick) => {
    const g = document.createElement('div'),
      name = document.createElement('p'),
      row = document.createElement('div');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', title);
    name.textContent = title;
    name.setAttribute('aria-hidden', 'true');
    row.className = 'choices';
    for (const item of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = item[0];
      b.addEventListener('click', () => {
        show(false);
        start(pick(item));
      });
      row.append(b);
    }
    g.append(name, row);
    return g;
  };
  panel.append(
    group('배경으로 틀어 두기', TIMES, ([, m]) => ({ sleep: m })),
    group('집중 · 휴식 번갈아', STUDY, ([, f, r]) => ({ focus: f, rest: r })),
  );
  const show = popover(opener, panel, () => {
    if (on) stop();
    else return false;
    return true;
  });
  // 화면이 저절로 꺼지지 않게 한다. 지원하지 않는 브라우저에서는 그냥 넘어간다.
  async function stayAwake() {
    try {
      if (on && !document.hidden && !wakeLock) {
        wakeLock = (await navigator.wakeLock?.request('screen')) ?? null;
        wakeLock?.addEventListener('release', () => {
          wakeLock = null;
        });
        if (!on) wakeLock?.release();
      }
    } catch {
      wakeLock = null;
    }
  }
  function reveal() {
    if (!on) return;
    document.body.classList.remove('quiet');
    clearTimeout(resting);
    resting = setTimeout(() => {
      if (!on) return;
      if (document.activeElement?.matches('.panel *')) return reveal();
      document.body.classList.add('quiet');
    }, 3200);
  }
  function start(next) {
    plan = next;
    on = true;
    from = now();
    focus = true;
    round = 1;
    fading = false;
    sound.stay = true;
    opener.textContent = '그만하기';
    opener.removeAttribute('aria-expanded');
    document.body.classList.add('stay');
    hooks.start(plan);
    if (plan.focus) {
      hooks.turn(true, round);
      chime(true);
    }
    clearInterval(ticking);
    ticking = setInterval(tick, 250);
    tick();
    reveal();
    stayAwake();
    opener.focus({ focusVisible: false });
  }
  function stop() {
    if (!on) return;
    on = false;
    clearInterval(ticking);
    clearTimeout(resting);
    if (fading) sound.fade(sound.on ? 1 : 0, 1.5);
    fading = false;
    sound.stay = false;
    clockFace.hidden = true;
    opener.textContent = '틀어 두기';
    opener.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('stay', 'quiet');
    wakeLock?.release();
    wakeLock = null;
    hooks.stop(plan);
  }
  const chime = up =>
    (up ? [392, 523, 659] : [659, 523, 784]).forEach((n, i) => {
      sound.tone(n, { gain: 0.05, attack: 0.02, decay: 2.4, delay: i * 0.34 });
      sound.tone(n * 2.01, { gain: 0.01, attack: 0.01, decay: 1.2, delay: i * 0.34 });
    });
  const two = n => String(n).padStart(2, '0'),
    left_ = ms => {
      const s = Math.max(0, Math.ceil(ms / 1000)),
        h = Math.floor(s / 3600);
      return `${h ? h + ':' : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
    },
    tell = text => {
      if (clockFace.textContent !== text) clockFace.textContent = text;
      clockFace.hidden = false;
    };
  function tick() {
    if (!on) return;
    const passed = now() - from;
    if (plan.sleep) {
      const left = plan.sleep * MINUTE - passed;
      hooks.face(left_(left));
      tell(`${Math.ceil(left / MINUTE)}분 남음`);
      if (left <= FADE && !fading) {
        fading = true;
        sound.fade(0, Math.max(0.5, left / 1000));
      }
      hooks.progress(Math.min(1, Math.max(0, 1 - left / FADE)), null);
      if (left <= 0) {
        stop();
        hooks.end();
      }
      return;
    }
    if (!plan.focus) {
      const d = new Date(now());
      hooks.face(`${two(d.getHours())}:${two(d.getMinutes())}`);
      tell(`${d.getHours()}시 ${d.getMinutes()}분`);
      return;
    }
    let long = (focus ? plan.focus : plan.rest) * MINUTE,
      left = long - passed,
      turned = false;
    while (left <= 0) {
      from += long;
      focus = !focus;
      if (focus) round++;
      long = (focus ? plan.focus : plan.rest) * MINUTE;
      left += long;
      turned = true;
    } // 화면을 오래 떠나 있었어도 제자리를 찾는다
    if (turned) {
      hooks.turn(focus, round);
      chime(focus);
      reveal();
    }
    const name = focus ? '집중' : '휴식';
    hooks.face(left_(left), name);
    tell(`${name} ${Math.ceil(left / MINUTE)}분`);
    hooks.progress(1 - left / long, focus);
  }
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(type, reveal, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      stayAwake();
      tick();
    }
  });
  return {
    get on() {
      return on;
    },
    get quiet() {
      return document.body.classList.contains('quiet');
    },
    get plan() {
      return plan;
    },
    start,
    stop,
    tick,
    set now(f) {
      now = f;
    },
  };
}
