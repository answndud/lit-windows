// 모든 소리를 Web Audio로 합성한다. 켜기 전에는 AudioContext도 만들지 않는다.
export function createSound() {
  let ac = null, master, rainFilter, noise, on = false;

  function boot() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ac = new AC(); } catch { return false; }
    master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);

    noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    rainFilter = ac.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = 7000;
    rainFilter.connect(master);
    for (const [type, freq, q, gain, rate] of [['highpass', 2600, 0.3, 0.035, 1], ['bandpass', 900, 0.5, 0.07, 0.83], ['lowpass', 210, 0.4, 0.2, 0.61]]) {
      const src = loop(rate), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
      src.connect(f).connect(g).connect(rainFilter);
    }
    return true;
  }
  function loop(rate) {
    const src = ac.createBufferSource();
    src.buffer = noise; src.loop = true; src.playbackRate.value = rate; src.start();
    return src;
  }
  const live = () => on && ac && ac.state === 'running';

  function tone(freq, { type = 'sine', gain = 0.1, attack = 0.004, decay = 0.2, to = freq, delay = 0 } = {}) {
    if (!live()) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + decay);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + attack + decay + 0.05);
  }
  function puff(freq, { gain = 0.1, decay = 0.1, q = 1, delay = 0 } = {}) {
    if (!live()) return;
    const t = ac.currentTime + delay, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise;
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 3); src.stop(t + decay + 0.05);
  }

  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) ac.suspend(); else if (on) ac.resume();
  });

  return {
    get on() { return on; },
    set(next) {
      if (next && !ac && !boot()) return on;
      on = next;
      if (ac) {
        if (on) ac.resume();
        master.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, on ? 0.8 : 0.08);
      }
      return on;
    },
    indoors(inside) { if (ac) rainFilter.frequency.setTargetAtTime(inside ? 520 : 7000, ac.currentTime, 0.4); },
    tone, puff,
    thunder(delay = 1.1) { for (const [f, g, d, t] of [[95, .5, 1.1, 0], [60, .7, 2.6, .25], [140, .22, .7, .1], [48, .5, 3.6, .9]]) puff(f, { gain: g, decay: d, q: .6, delay: delay + t }); },
    tick(up) { puff(up ? 3200 : 2100, { gain: 0.16, decay: 0.03, q: 2 }); tone(up ? 520 : 380, { gain: 0.03, decay: 0.05 }); },
  };
}
