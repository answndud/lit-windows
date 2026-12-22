// 소리: 비, 장작, 바람은 녹음을 겹쳐 이어 끝없이 흐르게 하고, 천둥은 가끔 한 번씩 친다. 켜기 전에는 아무것도 내려받지 않는다.
// gain은 손잡이가 모두 가운데일 때 네 소리가 비슷한 크기로 들리게 맞춘 값이다
export const LAYERS = [
  { id: 'rain', name: '비', volume: 0.5, on: true, gain: 2.2, files: ['rain-1', 'rain-2'], outside: true },
  { id: 'fire', name: '장작', volume: 0.5, on: false, gain: 4.4, files: ['fire'] },
  {
    id: 'thunder',
    name: '천둥',
    volume: 0.5,
    on: false,
    gain: 2.2,
    files: ['thunder-1', 'thunder-2', 'thunder-3'],
    outside: true,
    once: true,
  },
  { id: 'wind', name: '바람', volume: 0.5, on: false, gain: 2.8, files: ['wind-1', 'wind-2'], outside: true },
  { id: 'music', name: '음악', volume: 0.5, on: true, gain: 1, files: [], place: ['laundry', 'space', 'aquarium'] }, // place: 그 방 안에서만 들린다
];
const ambient = id => async (ac, output) => (await import('./ambient.js')).createAmbient(ac, output, id),
  MUSIC = {
    laundry: async (ac, output) => (await import('./music.js')).createMusic(ac, output),
    space: ambient('space'),
    aquarium: ambient('aquarium'),
  };
const FADE = 5,
  between = (a, b) => a + Math.random() * (b - a);
const RISE = Float32Array.from({ length: 65 }, (_, i) => Math.sin(((i / 64) * Math.PI) / 2)),
  FALL = RISE.slice().reverse();

export function createSound() {
  let ac = null,
    music = null,
    tunes = new Map(),
    dark = false,
    master,
    guard,
    effects,
    outdoors,
    noise,
    on = false,
    inside = null,
    storm = 0;
  const api = { onThunder: null, onFail: null, stay: false }, // stay: 다른 탭을 보는 동안에도 계속 튼다
    live = () => on && ac && ac.state === 'running';

  function boot() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ac = new AC();
    } catch {
      return false;
    }
    master = ac.createGain();
    master.gain.value = 0;
    guard = ac.createDynamicsCompressor();
    guard.threshold.value = -14;
    guard.knee.value = 8;
    guard.ratio.value = 14;
    guard.attack.value = 0.001;
    guard.release.value = 0.3;
    master.connect(guard).connect(ac.destination);
    effects = ac.createGain();
    effects.gain.value = 0.9;
    effects.connect(master);
    outdoors = ac.createBiquadFilter();
    outdoors.type = 'lowpass';
    outdoors.Q.value = 0.3;
    outdoors.frequency.value = inside ? 1500 : 18000;
    outdoors.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const l of LAYERS) {
      l.bus = ac.createGain();
      l.bus.gain.value = 0;
      l.bus.connect(l.outside ? outdoors : master);
    }
    return true;
  }

  /* ---------- 녹음 불러오기: 켠 소리만 그때 받는다 ---------- */
  function fetchLayer(l) {
    return (l.ready ??= Promise.all(
      l.files.map(async f => {
        const r = await fetch(`sounds/${f}.mp3`);
        if (!r.ok) throw new Error(`${f}: ${r.status}`);
        return ac.decodeAudioData(await r.arrayBuffer());
      }),
    ).then(
      b => {
        l.buffers = b;
      },
      error => {
        l.ready = null;
        throw error;
      },
    ));
  }
  // 녹음의 아무 데서나 시작해 한 토막씩 겹쳐 잇는다. 시작점, 길이, 속도가 매번 달라 같은 구간이 되풀이되어 들리지 않는다.
  // 한 소리에 녹음이 둘이면 나란히 흘려 겹친다
  function flow(l, k, when = ac.currentTime + 0.05) {
    if (!l.playing) return;
    const s = l.streams[k],
      b = l.buffers[k],
      rate = between(0.96, 1.04),
      most = b.duration - 0.1,
      length = Math.min(most, between(15, 26)),
      room = most - length;
    let from = between(0, room);
    if (s.from !== undefined && room > 6 && Math.abs(from - s.from) < 4) from = (from + room / 2) % room;
    s.from = from;
    const src = ac.createBufferSource(),
      g = ac.createGain(),
      sounding = length / rate,
      fade = Math.min(FADE, sounding / 3),
      level = between(0.8, 1);
    src.buffer = b;
    src.playbackRate.value = rate;
    src.connect(g).connect(l.bus);
    g.gain.setValueAtTime(0, when);
    g.gain.setValueCurveAtTime(
      RISE.map(v => v * level),
      when,
      fade,
    );
    g.gain.setValueCurveAtTime(
      FALL.map(v => v * level),
      when + sounding - fade,
      fade - 0.01,
    );
    src.start(when, from, length);
    s.live.push(src);
    src.onended = () => {
      s.live = s.live.filter(x => x !== src);
      g.disconnect();
    };
    const next = when + sounding - fade;
    s.timer = setTimeout(() => flow(l, k, Math.max(ac.currentTime + 0.02, next)), Math.max(0, (next - ac.currentTime - 4) * 1000));
  }
  function stop(l) {
    l.playing = false;
    const old = l.streams || [];
    l.streams = null;
    if (l.once) clearTimeout(storm);
    for (const s of old) {
      clearTimeout(s.timer);
      setTimeout(
        () =>
          s.live.forEach(x => {
            try {
              x.stop();
            } catch {}
          }),
        1500,
      );
    }
  }
  function clap(l, delay) {
    let k;
    do k = Math.floor(Math.random() * l.buffers.length);
    while (l.buffers.length > 1 && k === l.last);
    l.last = k;
    const src = ac.createBufferSource(),
      g = ac.createGain(),
      pan = ac.createStereoPanner?.();
    src.buffer = l.buffers[k];
    src.playbackRate.value = between(0.88, 1.06);
    g.gain.value = between(0.55, 1);
    if (pan) {
      pan.pan.value = between(-0.45, 0.45);
      src
        .connect(g)
        .connect(pan)
        .connect(l.on ? l.bus : outdoors);
    } else src.connect(g).connect(l.on ? l.bus : outdoors);
    if (!l.on) g.gain.value *= l.volume * l.gain;
    src.start(ac.currentTime + delay);
  }
  const loudness = l => (l.on ? l.volume ** 1.6 * l.gain : 0);
  async function perform(l) {
    // 음악은 그 방에 있는 동안에만 연주한다
    l.bus.gain.setTargetAtTime(l.volume ** 1.6 * l.gain, ac.currentTime, 0.25);
    const room = inside,
      wanted = () => on && l.on && l.volume > 0 && inside === room && l.place.includes(room);
    for (const [id, tune] of tunes) if (id !== room || !wanted()) tune.stop();
    if (!wanted()) return;
    try {
      const tune = tunes.get(room) || (await MUSIC[room](ac, l.bus));
      if (!tunes.has(room)) tunes.set(room, tune);
      if (!wanted()) return;
      music = tunes.get(room);
    } catch (error) {
      console.error(error);
      return;
    }
    music.night = dark;
    music.play();
  }
  async function settle(l) {
    if (!ac) return;
    if (l.place) return perform(l);
    l.bus.gain.setTargetAtTime(loudness(l), ac.currentTime, 0.25);
    const want = on && l.on && l.volume > 0;
    if (!want) {
      if (l.playing) stop(l);
      return;
    }
    try {
      await fetchLayer(l);
      if (l.failed) {
        l.failed = false;
        api.onFail?.(null);
      }
    } catch (error) {
      console.warn('소리를 불러오지 못했습니다', error);
      if (!l.failed || on) {
        l.failed = true;
        api.onFail?.(l);
      }
      return;
    }
    if (!(on && l.on && l.volume > 0) || l.playing) return;
    l.playing = true;
    if (l.once) {
      clearTimeout(storm);
      storm = setTimeout(roll, between(1500, 5000));
    } else {
      l.streams = l.buffers.map(() => ({ live: [] }));
      l.buffers.forEach((_, k) => flow(l, k));
    }
  }
  const thunder = LAYERS.find(l => l.once);
  function roll() {
    // 크게 틀수록 자주 친다
    if (!thunder.playing) return;
    if (live() && (!document.hidden || api.stay)) {
      api.onThunder?.();
      clap(thunder, between(0.5, 2.6));
    }
    storm = setTimeout(roll, between(16000, 42000) * (1.35 - thunder.volume * 0.6));
  }

  function tone(freq, { type = 'sine', gain = 0.1, attack = 0.004, decay = 0.2, to = freq, delay = 0 } = {}) {
    if (!live()) return;
    const t = ac.currentTime + delay,
      o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + decay);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g).connect(effects);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }
  function puff(freq, { gain = 0.1, decay = 0.1, q = 1, delay = 0 } = {}) {
    if (!live()) return;
    const t = ac.currentTime + delay,
      src = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    src.buffer = noise;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(f).connect(g).connect(effects);
    src.start(t, Math.random());
    src.stop(t + decay + 0.05);
  }
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden && !api.stay) ac.suspend();
    else if (on) ac.resume();
  });

  return Object.defineProperties(
    api,
    Object.getOwnPropertyDescriptors({
      get on() {
        return on;
      },
      get context() {
        return ac;
      },
      get inside() {
        return inside;
      },
      get music() {
        return music;
      },
      set dark(v) {
        dark = v;
        if (music) music.night = v;
      },
      get output() {
        return guard;
      },
      set(next) {
        if (next && !ac && !boot()) return on;
        on = next;
        if (!ac) return on;
        if (on) ac.resume();
        master.gain.cancelScheduledValues(ac.currentTime);
        master.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, on ? 0.7 : 0.08);
        LAYERS.forEach(settle);
        return on;
      },
      // 전체 크기를 seconds에 걸쳐 바꾼다 (잠들 때 서서히 줄이기)
      fade(level, seconds) {
        if (!ac) return;
        const g = master.gain;
        g.cancelScheduledValues(ac.currentTime);
        g.setValueAtTime(g.value, ac.currentTime);
        g.linearRampToValueAtTime(level, ac.currentTime + seconds);
      },
      // 소리 하나를 켜고 끄거나 크기(0~1)를 바꾼다
      layer(id, change) {
        const l = LAYERS.find(x => x.id === id);
        Object.assign(l, change);
        if (on) settle(l);
      },
      // 들어간 방의 이름. 나오면 null
      indoors(value) {
        inside = value;
        if (ac) LAYERS.filter(l => l.place).forEach(settle);
        if (ac) outdoors.frequency.setTargetAtTime(inside ? 1500 : 18000, ac.currentTime, 0.45);
      },
      // 하늘을 눌렀을 때: 천둥을 꺼 두었어도 한 번은 친다
      async thunder() {
        if (!live()) return;
        try {
          await fetchLayer(thunder);
          clap(thunder, 0.7);
        } catch (error) {
          console.error(error);
        }
      },
      tone,
      puff,
      tick(up) {
        puff(up ? 3200 : 2100, { gain: 0.1, decay: 0.03, q: 2 });
        tone(up ? 520 : 380, { gain: 0.025, decay: 0.05 });
      },
    }),
  );
}
