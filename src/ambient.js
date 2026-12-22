// 우주방과 수조 방의 음악: 녹음 없이 그 자리에서 짓는다. 우주방은 느리게 번지는 화음과 드문 종소리, 수조 방은 칼림바.
const pick = a => a[Math.floor(Math.random() * a.length)],
  freq = m => 440 * 2 ** ((m - 69) / 12);
// 화음: [베이스, ...오른손] (MIDI 번호). 방 안의 물건을 누를 때 나는 소리와 같은 음계다
const STYLES = {
  space: {
    bar: 9.6,
    chords: [
      [40, 59, 64, 66, 68],
      [45, 61, 64, 68, 71],
      [37, 59, 64, 66, 68],
      [42, 61, 64, 68, 71],
      [47, 59, 64, 66, 71],
    ],
    scale: [76, 78, 80, 83, 85, 88, 90],
    air: 1500,
    night: 2300,
    tail: 2.8,
    level: 1.75,
  },
  aquarium: {
    bar: 5.4,
    chords: [
      [48, 60, 64, 67, 71],
      [45, 60, 64, 67, 72],
      [41, 60, 64, 65, 69],
      [43, 59, 62, 67, 69],
      [40, 59, 62, 64, 67],
    ],
    scale: [72, 74, 76, 79, 81, 84, 86, 88],
    air: 3200,
    night: 1500,
    tail: 1.8,
    level: 2.2,
  },
};

export function createAmbient(ac, output, id) {
  const S = STYLES[id],
    level = ac.createGain(),
    mix = ac.createGain(),
    pad = ac.createBiquadFilter(),
    hall = ac.createConvolver(),
    wet = ac.createGain(),
    echo = ac.createDelay(2),
    again = ac.createGain();
  level.gain.value = 0;
  mix.gain.value = S.level;
  pad.type = 'lowpass';
  pad.frequency.value = S.air;
  pad.Q.value = 0.5;
  {
    const rate = ac.sampleRate,
      n = Math.round(rate * S.tail),
      b = ac.createBuffer(2, n, rate);
    for (const c of [0, 1]) {
      const d = b.getChannelData(c);
      let v = 0;
      for (let i = 0; i < n; i++) {
        v += (Math.random() * 2 - 1 - v) * 0.3;
        d[i] = v * Math.min(1, i / (rate * 0.03)) * Math.exp((-i / n) * 5.5);
      }
    }
    hall.buffer = b;
  }
  wet.gain.value = 0.7;
  echo.delayTime.value = id === 'space' ? 0.72 : S.bar / 16;
  again.gain.value = id === 'space' ? 0.5 : 0.3;
  pad.connect(mix);
  pad.connect(hall);
  hall.connect(wet).connect(mix);
  echo.connect(again).connect(echo);
  echo.connect(hall);
  echo.connect(mix);
  mix.connect(level).connect(output);

  // 천천히 부풀었다 가라앉는 음
  function swell(m, when, length, gain, pan) {
    const g = ac.createGain(),
      p = ac.createStereoPanner?.();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + length * 0.42);
    g.gain.setTargetAtTime(0, when + length * 0.7, length * 0.17);
    for (const [type, cents, k] of [
      ['triangle', -5, 1],
      ['sawtooth', 4, 0.16],
      ['sine', 1203, 0.12],
    ]) {
      const o = ac.createOscillator(),
        q = ac.createGain();
      o.type = type;
      o.frequency.value = freq(m);
      o.detune.value = cents + Math.random() * 3;
      q.gain.value = k;
      o.connect(q).connect(g);
      o.start(when);
      o.stop(when + length * 1.65);
    }
    if (p) {
      p.pan.value = pan;
      g.connect(p).connect(pad);
    } else g.connect(pad);
  }
  // 튕긴 음: 우주방은 유리종, 수조 방은 칼림바
  function pluck(m, when, gain, pan) {
    const f = freq(m),
      p = ac.createStereoPanner?.(),
      out = p || ac.createGain();
    if (p) p.pan.value = pan;
    out.connect(mix);
    out.connect(echo);
    for (const [ratio, k, decay] of id === 'space'
      ? [
          [1, 1, 2.6],
          [2.99, 0.12, 0.9],
          [5.1, 0.05, 0.35],
        ]
      : [
          [1, 1, 0.75],
          [2, 0.16, 0.4],
          [5.42, 0.14, 0.05],
        ]) {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.frequency.value = f * ratio;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(gain * k, when + (id === 'space' ? 0.02 : 0.004));
      g.gain.setTargetAtTime(0, when + 0.02, decay * 0.42);
      o.connect(g).connect(out);
      o.start(when);
      o.stop(when + decay * 3 + 0.2);
    }
  }

  let bar = 0,
    chord = S.chords[0],
    night = false,
    at = 3;
  function lay(t) {
    const old = chord;
    if (bar)
      do chord = pick(S.chords);
      while (chord === old);
    const [root, ...hand] = chord,
      { scale } = S,
      walk = () => (at = Math.min(scale.length - 1, Math.max(0, at + pick([-2, -1, -1, 1, 1, 2]))));
    if (id === 'space') {
      swell(root, t, S.bar, 0.13, 0);
      hand.forEach((m, i) => swell(m, t + i * 0.35, S.bar, 0.05, (i - 1.5) * 0.4));
      for (let i = 0, n = pick([1, 2, 3, night ? 4 : 2]), when = t + 1 + Math.random() * 2; i < n; i++, when += 0.72 * pick([1, 2, 3]))
        pluck(scale[walk()], when, 0.045, Math.random() * 1.2 - 0.6);
    } else {
      const step = S.bar / 12;
      swell(root, t, S.bar, 0.075, 0);
      hand.slice(0, 3).forEach((m, i) => swell(m, t, S.bar, 0.022, (i - 1) * 0.5));
      // 여섯 박을 두 번 도는 분산화음 위로 가락이 드문드문 얹힌다
      const order = pick([
        [0, 2, 1, 3, 1, 2],
        [0, 1, 2, 3, 2, 1],
        [0, 3, 2, 1, 2, 3],
      ]);
      for (let i = 0; i < 12; i++) {
        if (i && Math.random() < (night ? 0.45 : 0.2)) continue;
        pluck(hand[order[i % 6]], t + i * step + Math.random() * 0.02, i % 6 ? 0.07 : 0.1, (order[i % 6] - 1.5) * 0.25);
      }
      if (bar % 4)
        for (const i of pick([
          [2, 5, 8],
          [0, 4, 6],
          [3, 9],
          [6, 8, 10, 11],
        ]))
          pluck(scale[walk()] + (night ? -12 : 0), t + i * step + 0.01, 0.1, 0.15);
      pluck(root + 12, t, 0.09, 0);
    }
    bar++;
  }

  let timer = 0,
    next = 0,
    playing = false,
    ending = 0;
  const ahead = () => {
    while (next < ac.currentTime + 2.4) {
      if (next < ac.currentTime) next = ac.currentTime + 0.08;
      lay(next);
      next += S.bar;
    }
    timer = setTimeout(ahead, 700);
  };
  return {
    lay,
    spin() {},
    bar: S.bar,
    level,
    get playing() {
      return playing;
    },
    get bars() {
      return bar;
    },
    play() {
      clearTimeout(ending);
      const g = level.gain;
      g.cancelScheduledValues(ac.currentTime);
      g.setTargetAtTime(1, ac.currentTime, 0.8);
      if (playing) return;
      playing = true;
      bar = 0;
      next = ac.currentTime + 0.3;
      ahead();
    },
    stop() {
      if (!playing) return;
      const g = level.gain;
      g.cancelScheduledValues(ac.currentTime);
      g.setTargetAtTime(0, ac.currentTime, 0.55);
      clearTimeout(ending);
      ending = setTimeout(() => {
        playing = false;
        clearTimeout(timer);
      }, 3200);
    },
    set night(v) {
      night = v;
      pad.frequency.setTargetAtTime(v ? S.night : S.air, ac.currentTime, 0.8);
    },
  };
}
