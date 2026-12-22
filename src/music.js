// 빨래방의 로파이: 녹음 없이 전자피아노, 베이스, 드럼, 레코드 잡음을 만들어 즉석에서 연주한다.
// 화음 진행, 가락, 악기 구성을 여덟 마디마다 새로 골라 오래 틀어도 같은 곡이 되풀이되지 않는다.
const BEAT = 60 / 74,
  SIX = BEAT / 4,
  BAR = BEAT * 4,
  RATE = 24000,
  pick = a => a[Math.floor(Math.random() * a.length)],
  hum = k => (Math.random() - 0.5) * k;
// 화음: [베이스, ...오른손] (MIDI 번호, 사장조). 방 안의 비눗방울 소리와 같은 음계다
const AM = [45, 60, 64, 67, 71],
  D = [38, 60, 64, 66, 71],
  G = [43, 59, 62, 66, 69],
  EM = [40, 59, 62, 66, 67],
  C = [48, 59, 62, 64, 67],
  BM = [47, 57, 62, 66, 69],
  DS = [38, 60, 64, 67, 69];
const TURNS = [
    [AM, D, G, EM],
    [C, BM, AM, D],
    [C, D, BM, EM],
    [EM, C, G, DS],
    [AM, BM, C, DS],
  ],
  SCALE = [67, 69, 71, 74, 76, 79, 81, 83];
// 여덟 마디의 구성: 드럼, 가락, 베이스를 넣을지
const PARTS = { open: [0, 0, 1], groove: [1, 0, 1], sing: [1, 1, 1], air: [0, 1, 0] },
  AFTER = { open: ['groove'], groove: ['sing', 'sing', 'air'], sing: ['groove', 'air', 'sing'], air: ['groove', 'sing'] };

export function createMusic(ac, output) {
  const made = new Map(),
    make = (key, seconds, wave) => {
      if (!made.has(key)) {
        const n = Math.round(seconds * RATE),
          b = ac.createBuffer(1, n, RATE),
          d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = wave(i / RATE, i) * Math.min(1, (n - i) / 400);
        made.set(key, b);
      }
      return made.get(key);
    };
  const TAU = Math.PI * 2,
    freq = m => 440 * 2 ** ((m - 69) / 12),
    noise = () => Math.random() * 2 - 1;
  const keys = m => {
    const f = freq(m);
    return make(
      m,
      3.4,
      t =>
        Math.min(1, t / 0.005) *
        Math.exp(-t * (0.7 + f / 700)) *
        (Math.sin(TAU * f * t + (0.9 * Math.exp(-t * 3.2) + 0.12) * Math.sin(TAU * f * t)) +
          0.1 * Math.exp(-t * 16) * Math.sin(TAU * f * 7 * t)),
    );
  };
  const bass = m => {
    const f = freq(m);
    return make(
      `b${m}`,
      1.9,
      t =>
        Math.min(1, t / 0.012) *
        Math.exp(-t * 1.3) *
        (Math.sin(TAU * f * t) + 0.34 * Math.sin(TAU * f * 2 * t) * Math.exp(-t * 2) + 0.12 * Math.sin(TAU * f * 3 * t) * Math.exp(-t * 4)),
    );
  };
  let low = 0,
    high = 0;
  const kick = () =>
    make(
      'kick',
      0.42,
      t => Math.exp(-t * 11) * Math.sin(TAU * (48 * t + 3.1 * (1 - Math.exp(-t * 32)))) + 0.12 * noise() * Math.exp(-t * 300),
    );
  const snare = () =>
      make('snare', 0.3, t => {
        low += (noise() - low) * 0.42;
        return 0.8 * low * Math.exp(-t * 19) + 0.5 * Math.sin(TAU * 185 * t) * Math.exp(-t * 26);
      }),
    hat = long =>
      make(`hat${long}`, long ? 0.22 : 0.07, t => {
        const n = noise(),
          v = n - high;
        high = n;
        return 0.5 * v * Math.exp(-t * (long ? 17 : 62));
      });
  const crackle = () => {
    let e = 0,
      hiss = 0;
    return make('crackle', 7.3, () => {
      if (Math.random() < 9 / RATE) e = 0.15 + Math.random() ** 3;
      e *= 0.93;
      hiss += (noise() - hiss) * 0.3;
      return e * noise() * 0.6 + hiss * 0.018;
    });
  };

  /* ---------- 카세트테이프: 높은 소리를 깎고, 음정이 아주 조금 흔들리고, 살짝 찌그러진다 ---------- */
  const tape = ac.createBiquadFilter(),
    wow = ac.createDelay(0.05),
    warm = ac.createWaveShaper(),
    level = ac.createGain(),
    pump = ac.createGain(),
    room = ac.createConvolver(),
    wet = ac.createGain(),
    drums = ac.createGain(),
    echo = ac.createDelay(1.5),
    again = ac.createGain();
  tape.type = 'lowpass';
  tape.frequency.value = 4300;
  tape.Q.value = 0.4;
  wow.delayTime.value = 0.012;
  warm.curve = Float32Array.from({ length: 513 }, (_, i) => (Math.tanh((i / 256 - 1) * 1.7) / 1.7) * 1.15);
  level.gain.value = 0;
  {
    const rate = ac.sampleRate,
      n = Math.round(rate * 1.3),
      b = ac.createBuffer(2, n, rate);
    for (const c of [0, 1]) {
      const d = b.getChannelData(c);
      let v = 0;
      for (let i = 0; i < n; i++) {
        v += (noise() - v) * 0.35;
        d[i] = v * Math.exp((-i / rate) * 4.6);
      }
    }
    room.buffer = b;
  }
  wet.gain.value = 0.5;
  echo.delayTime.value = BEAT * 0.75;
  again.gain.value = 0.32;
  pump.connect(wow);
  drums.connect(warm);
  wow.connect(warm);
  warm.connect(tape);
  tape.connect(level);
  wow.connect(room);
  room.connect(wet);
  wet.connect(tape);
  echo.connect(again);
  again.connect(echo);
  echo.connect(pump);
  level.connect(output);
  let sways = [],
    dust = null;
  function spin() {
    sways = [
      [0.43, 0.0011],
      [5.7, 0.00007],
    ].map(([f, k]) => {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.frequency.value = f;
      g.gain.value = k;
      o.connect(g).connect(wow.delayTime);
      o.start();
      return o;
    });
    dust = ac.createBufferSource();
    dust.buffer = crackle();
    dust.loop = true;
    dust.connect(drums);
    dust.start();
  }

  function hit(buffer, when, gain, to, { hold, pan = 0, rate = 1, send } = {}) {
    const s = ac.createBufferSource(),
      g = ac.createGain();
    s.buffer = buffer;
    s.playbackRate.value = rate;
    g.gain.setValueAtTime(gain, when);
    if (hold) {
      g.gain.setValueAtTime(gain, when + hold);
      g.gain.setTargetAtTime(0, when + hold, 0.09);
    }
    s.connect(g);
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(to);
    } else g.connect(to);
    if (send) g.connect(send);
    s.start(when);
    if (hold) s.stop(when + hold + 0.5);
  }
  /* ---------- 연주 ---------- */
  let bar = 0,
    part = 'open',
    turn = TURNS[0],
    tune = [],
    strum = 0,
    night = false;
  function compose() {
    // 두 마디짜리 가락을 하나 짓는다: 가까운 음으로 걷고, 끝은 길게 쉰다
    let k = 2 + Math.floor(Math.random() * 3);
    tune = [];
    for (const at of pick([
      [0, 3, 6, 10, 16, 19],
      [2, 4, 7, 12, 18],
      [0, 6, 8, 11, 14, 22],
      [4, 7, 10, 16, 22],
    ])) {
      k = Math.min(7, Math.max(0, k + pick([-2, -1, -1, 1, 1, 2])));
      tune.push([at, k]);
    }
  }
  function lay(t) {
    // t에 시작하는 한 마디
    const b = bar % 8;
    if (!b) {
      if (bar) part = pick(AFTER[part]);
      const old = turn;
      do turn = pick(TURNS);
      while (turn === old);
      compose();
      strum = Math.floor(Math.random() * 3);
    }
    const [beats, sings, walks] = PARTS[part],
      [root, ...hand] = turn[b % 4],
      at = s => t + s * SIX + (s % 2 ? SIX * 0.24 : 0) + Math.random() * 0.012;
    const chord = (s, gain, hold) =>
      hand.forEach((m, i) =>
        hit(
          keys(m),
          at(s) + i * 0.013 + Math.random() * 0.008,
          gain * (0.85 + Math.random() * 0.3) * (i === hand.length - 1 ? 1.1 : 1),
          pump,
          { hold: hold * SIX, pan: (i - 1.5) * 0.16 },
        ),
      );
    [
      [
        [0, 0.15, 9],
        [10, 0.1, 5],
      ],
      [[0, 0.15, 13]],
      [
        [0, 0.14, 5],
        [7, 0.11, 8],
      ],
    ][strum].forEach(c => chord(...c));
    if (b === 7 && Math.random() < 0.6) chord(14, 0.08, 1.6);
    if (walks) {
      hit(bass(root), at(0), 0.27, pump, { hold: SIX * 6 });
      if (Math.random() < 0.8) hit(bass(root), at(7), 0.18, pump, { hold: SIX * 2 });
      hit(bass(root + pick([7, 7, 12, 0])), at(10), 0.21, pump, { hold: SIX * 4 });
    }
    const soft = night ? 0.45 : 1;
    if (beats) {
      if (!(b === 7 && Math.random() < 0.4))
        for (const s of pick([
          [0, 10],
          [0, 7, 10],
          [0, 8, 11],
        ])) {
          hit(kick(), at(s), 0.62 * soft, drums);
          const g = pump.gain;
          g.setTargetAtTime(0.72, at(s), 0.012);
          g.setTargetAtTime(1, at(s) + 0.09, 0.11);
        }
      for (const s of [4, 12]) hit(snare(), at(s) + 0.014, 0.62 * soft, drums, { rate: 1 + hum(0.05), send: night ? undefined : room });
      if (Math.random() < 0.3) hit(snare(), at(15), 0.16 * soft, drums);
      for (let s = 0; s < 16; s += 2)
        hit(hat(s === 14 && b % 2), at(s), (s % 4 ? 0.26 : 0.16) * (0.8 + Math.random() * 0.4), drums, { pan: 0.22 });
      if (Math.random() < 0.5) hit(hat(false), at(pick([3, 9, 13])), 0.12, drums, { pan: 0.22 });
    } else if (part === 'open' && b > 3) for (let s = 2; s < 16; s += 4) hit(hat(false), at(s), 0.14, drums, { pan: 0.22 });
    if (sings && b % 4 < 2)
      tune.forEach(([s, k], i) => {
        if (s >= 16 !== (b % 2 === 1)) return;
        if (b > 3 && i === tune.length - 1) k = Math.max(0, k - 1);
        hit(keys(SCALE[k] + (night ? -12 : 0)), at(s % 16), 0.13 + hum(0.03), pump, { pan: -0.14, send: echo });
      });
    bar++;
  }

  // 악기 소리는 미리, 화면이 끊기지 않게 하나씩 쉬어 가며 만든다
  let ready = null;
  const prepare = () =>
    (ready ??= (async () => {
      const all = [
        crackle,
        kick,
        snare,
        () => hat(false),
        () => hat(true),
        ...new Set([AM, D, G, EM, C, BM, DS].flatMap(c => c.slice(1)).concat(SCALE)),
      ].map(m => (typeof m === 'number' ? () => keys(m) : m));
      for (const c of [AM, D, G, EM, C, BM]) for (const k of [0, 7, 12]) all.push(() => bass(c[0] + k));
      for (const f of all) {
        f();
        await new Promise(r => setTimeout(r, 12));
      }
    })());
  let timer = 0,
    next = 0,
    playing = false,
    ending = 0,
    wanted = false;
  const ahead = () => {
    while (next < ac.currentTime + 2.4) {
      if (next < ac.currentTime) next = ac.currentTime + 0.08;
      lay(next);
      next += BAR;
    }
    timer = setTimeout(ahead, 700);
  };
  return {
    lay,
    spin,
    bar: BAR,
    level,
    get playing() {
      return playing;
    },
    get bars() {
      return bar;
    },
    async play() {
      wanted = true;
      await prepare();
      if (!wanted) return;
      clearTimeout(ending);
      const g = level.gain;
      g.cancelScheduledValues(ac.currentTime);
      g.setTargetAtTime(1, ac.currentTime, 0.8);
      if (playing) return;
      playing = true;
      if (!dust) spin();
      bar = 0;
      part = 'open';
      next = ac.currentTime + 0.35;
      ahead();
    },
    stop() {
      wanted = false;
      if (!playing) return;
      const g = level.gain;
      g.cancelScheduledValues(ac.currentTime);
      g.setTargetAtTime(0, ac.currentTime, 0.55);
      clearTimeout(ending);
      ending = setTimeout(() => {
        playing = false;
        clearTimeout(timer);
        sways.forEach(o => o.stop());
        dust?.stop();
        dust = null;
        sways = [];
      }, 3200);
    },
    // 불을 끄면 옆방에서 들리듯 낮고 부드러워진다
    set night(v) {
      night = v;
      tape.frequency.setTargetAtTime(v ? 1400 : 4300, ac.currentTime, 0.6);
    },
  };
}
