// 들어갈 수 있는 창문과 바깥의 고양이를 가리키는 가는 모서리 표시. 처음에는 이름도 잠깐 보여 준다.
import { camera, V } from './stage.js';

const p = V(0, 0, 0),
  q = V(0, 0, 0),
  px = v => [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
export function createMarks(parent) {
  const make = name => {
    const el = document.createElement('div'),
      span = document.createElement('span');
    el.className = 'mark';
    span.textContent = name;
    el.append(document.createElement('i'), span);
    parent.append(el);
    return { el, shown: false, named: false, hot: false };
  };
  const set = (m, key, value) => {
    if (m[key] !== value) {
      m[key] = value;
      m.el.classList.toggle(key, value);
    }
  };
  return {
    make,
    // (x, y, z)를 가운데로 하는 폭 w, 높이 h의 네모에 맞춘다. 너무 작으면 누르기 좋은 크기로 넓힌다
    place(m, shown, named, hot, x, y, z, w, h, least = 30) {
      set(m, 'shown', shown);
      if (!shown) return;
      set(m, 'named', named);
      set(m, 'hot', hot);
      const [ax, ay] = px(p.set(x - w / 2, y + h / 2, z).project(camera)),
        [bx, by] = px(q.set(x + w / 2, y - h / 2, z).project(camera)),
        W = Math.max(least, bx - ax + 12),
        H = Math.max(least, by - ay + 12);
      m.el.style.transform = `translate(${((ax + bx - W) / 2).toFixed(1)}px,${((ay + by - H) / 2).toFixed(1)}px)`;
      m.el.style.width = `${W.toFixed(1)}px`;
      m.el.style.height = `${H.toFixed(1)}px`;
    },
  };
}
