// 화면 전체를 덮는 캔버스 하나. 지금 장면의 painter(ctx, w, h, dt, t)만 그린다.
export function createAir(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, painter = null, raf = 0, last = 0;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    ctx.clearRect(0, 0, w, h);
    painter(ctx, w, h, dt, now / 1000);
  }
  function update() {
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, w, h);
    if (painter && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', update);
  resize();
  return { setPainter(next) { painter = next; update(); } };
}

// streetTop(): 물이 튀기 시작하는 화면 y. 확대 중에는 화면 밖 값이 나와도 된다.
export function createRain(streetTop) {
  const depths = [
    { n: 90, len: 11, speed: 620, width: 0.6, alpha: 0.2 },
    { n: 60, len: 20, speed: 900, width: 0.9, alpha: 0.24 },
    { n: 18, len: 42, speed: 1350, width: 1.3, alpha: 0.2 },
  ].map(d => ({ ...d, drops: Array.from({ length: d.n * 2 }, () => ({ x: Math.random(), y: Math.random(), v: 0.85 + Math.random() * 0.3 })) }));
  const splashes = [];
  return (ctx, w, h, dt, t) => {
    const slant = 0.1 + Math.sin(t * 0.23) * 0.05;
    const share = Math.min(1, 0.4 + w / 2400);
    ctx.lineCap = 'round';
    for (const d of depths) {
      ctx.beginPath();
      const count = d.drops.length * share;
      for (let i = 0; i < count; i++) {
        const p = d.drops[i];
        p.y += d.speed * p.v * dt / h;
        p.x -= d.speed * p.v * slant * dt / w;
        if (p.y > 1.05) { p.y = -0.05; p.x = Math.random() * 1.2; }
        const x = p.x * w, y = p.y * h;
        ctx.moveTo(x, y);
        ctx.lineTo(x + d.len * slant, y - d.len);
      }
      ctx.strokeStyle = `rgba(178,198,240,${d.alpha})`;
      ctx.lineWidth = d.width;
      ctx.stroke();
    }
    const top = streetTop();
    if (top < h) for (let i = 0; i < 3; i++) if (Math.random() < share) {
      const depth = Math.random();
      splashes.push({ x: Math.random() * w, y: top + depth * (h - top), r: 2 + depth * 7, age: 0 });
    }
    ctx.lineWidth = 0.8;
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      s.age += dt * 2.6;
      if (s.age >= 1) { splashes.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(196,208,240,${0.36 * (1 - s.age)})`;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r * s.age, s.r * s.age * 0.32, 0, 0, 7);
      ctx.stroke();
    }
  };
}
