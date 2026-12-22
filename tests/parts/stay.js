// 틀어 두기: 집중과 휴식, 시간이 되면 꺼지기. 시각을 앞당겨 확인한다
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const page = await open({ width: 375, height: 560 });
  const clock = () => page.textContent('#clock');
  const skip = minutes => page.evaluate(`T = ${minutes}; app.stay.tick()`);
  await page.begin('#with-sound');
  await page.evaluate('window.T = 0; app.stay.now = () => Date.now() + T * 60000');
  const before = await page.lit();

  await page.click('#stay');
  await page.click('text=25분 · 5분');
  ok('집중 25분, 창문 하나만', (await clock()) === '집중 25분' && (await page.lit()) === 1);
  await skip(12.5);
  ok('절반이면 여섯 창', (await page.lit()) === 6);
  await page.wait("document.body.classList.contains('quiet')");
  await page.waitForTimeout(1500);
  ok(
    '단추와 표시 감춤',
    await page.evaluate("getComputedStyle(document.querySelector('nav')).opacity < .1 && !document.querySelector('.mark.shown')"),
  );
  await page.mouse.move(100, 200);
  await page.mouse.move(120, 220);
  ok('손대면 나타남', !(await page.evaluate("document.body.classList.contains('quiet')")));
  await skip(25.1);
  ok('휴식 5분, 모두 켜짐', (await clock()) === '휴식 5분' && (await page.lit()) === 11);
  await skip(30 + 30 * 7 + 3);
  ok('오래 비워도 제자리', (await clock()) === '집중 22분');
  await page.keyboard.press('Escape');
  ok('Esc로 그만두면 창문도 되돌림', !(await page.evaluate('app.stay.on')) && (await page.lit()) === before);

  await skip(0);
  await page.click('#stay');
  await page.click('text=30분');
  await skip(31);
  ok('시간이 되면 소리 끔', await page.evaluate('!app.sound.on && !app.stay.on'));
  await page.mouse.click(180, 330);
  ok('건드리면 깨어남', (await page.lit()) === 10);
});
