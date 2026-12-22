// 소리 조합판: 비, 장작, 천둥, 바람을(빨래방 안에서는 음악도) 골라 켜고 크기를 맞춘다.
import { LAYERS } from './sound.js';

export function createMixer(sound, opener, panel) {
  const rows = LAYERS.map(l => {
    const row = document.createElement('div'),
      name = document.createElement('button'),
      range = document.createElement('input');
    row.className = 'layer';
    name.type = 'button';
    name.textContent = l.name;
    Object.assign(range, { type: 'range', min: 0, max: 100, step: 1, value: l.volume * 100 });
    range.setAttribute('aria-label', `${l.name} 소리 크기`);
    // 전체가 꺼진 상태에서 하나를 누르면 그 소리만 켜고 시작한다
    const start = () => {
      if (!sound.on) {
        for (const o of LAYERS) if (o !== l && !o.place) o.on = false;
        l.on = true;
        sound.set(true);
      }
    };
    name.addEventListener('click', () => {
      if (!sound.on) start();
      else if (l.failed) sound.layer(l.id, { on: true });
      else sound.layer(l.id, { on: !l.on, volume: l.volume || 0.5 });
      paint();
    });
    range.addEventListener('input', () => {
      l.volume = range.value / 100;
      start();
      sound.layer(l.id, { volume: l.volume, on: l.volume > 0 });
      paint();
    });
    row.append(name, range);
    return { l, row, name, range };
  });
  const mute = document.createElement('button');
  mute.type = 'button';
  mute.className = 'mute';
  mute.addEventListener('click', () => {
    if (!sound.on && !LAYERS.some(l => l.on && !l.place)) LAYERS[0].on = true;
    sound.set(!sound.on);
    paint();
  });
  panel.append(...rows.map(r => r.row), mute);
  function paint() {
    for (const { l, row, name, range } of rows) {
      const on = sound.on && l.on && !l.failed;
      row.classList.toggle('failed', sound.on && l.on && !!l.failed);
      row.hidden = !!l.place && !l.place.includes(sound.inside);
      row.classList.toggle('on', on);
      name.setAttribute('aria-pressed', on);
      range.value = l.volume * 100;
      range.style.setProperty('--fill', `${l.volume * 100}%`);
    }
    mute.textContent = sound.on ? '모두 끄기' : '소리 켜기';
  }
  popover(opener, panel);
  paint();
  return paint;
}

// 단추를 누르면 열리고, 바깥을 누르거나 Esc를 누르면 닫히는 판
// busy가 참을 돌려주면 단추를 다른 일에 쓰는 중이다
export function popover(opener, panel, busy = () => false) {
  const show = open => {
    panel.hidden = !open;
    opener.setAttribute('aria-expanded', open);
  };
  opener.addEventListener('click', () => {
    if (busy()) return;
    show(panel.hidden);
    if (!panel.hidden) panel.querySelector('button').focus({ focusVisible: false });
  });
  addEventListener(
    'pointerdown',
    e => {
      if (!panel.hidden && !panel.contains(e.target) && e.target !== opener) show(false);
    },
    true,
  );
  addEventListener(
    'keydown',
    e => {
      if (e.key === 'Escape' && !panel.hidden) {
        e.stopImmediatePropagation();
        show(false);
        opener.focus();
      }
    },
    true,
  );
  return show;
}
