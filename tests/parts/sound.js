// 소리 조합판: 켠 소리만 내려받는다
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const got = [];
  const page = await open({
    width: 375,
    height: 667,
    hasTouch: true,
    before: p => p.on('request', r => r.url().includes('/sounds/') && got.push(r.url().split('/').pop())),
  });
  const row = n => `.layer:nth-child(${n})`;
  await page.begin();
  ok('조용히 시작하면 소리를 받지 않음', got.length === 0);
  await page.click('#sound');
  await page.click(`${row(2)} button`);
  await page.waitForTimeout(1500);
  ok('장작만 켜고 장작만 받음', got.join() === 'fire.mp3');
  await page.click(`${row(1)} button`);
  await page.locator(`${row(4)} input`).fill('80');
  await page.waitForTimeout(1500);
  ok(
    '비와 바람 더하기',
    ['rain-1.mp3', 'rain-2.mp3', 'wind-1.mp3', 'wind-2.mp3'].every(f => got.includes(f)),
  );
  const pressed = await page.$$eval('.layer:not([hidden]) button', list => list.map(b => b.getAttribute('aria-pressed')).join());
  ok(`켜진 표시 ${pressed}`, pressed === 'true,true,false,true');
  await page.focus(`${row(4)} input`);
  await page.keyboard.press('ArrowLeft');
  ok('화살표로 조절', (await page.inputValue(`${row(4)} input`)) === '79');
  await page.locator(`${row(2)} input`).fill('0');
  ok('0이면 꺼짐', (await page.getAttribute(`${row(2)} button`, 'aria-pressed')) === 'false');
  await page.click('.mute');
  ok('모두 끄기', !(await page.evaluate('app.sound.on')));
  await page.keyboard.press('Escape');
  ok('Esc로 닫기', !(await page.isVisible('#mixer')));
  await page.setViewportSize({ width: 667, height: 330 });
  await page.click('#sound');
  ok('낮은 화면에서도 판이 화면 안', await page.evaluate("document.getElementById('mixer').getBoundingClientRect().top >= 0"));
});
