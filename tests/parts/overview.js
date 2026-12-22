// 시작 화면과 전경: 불 켜고 끄기, 들어갈 수 있는 창문 표시, 키보드
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const page = await open({ width: 375, height: 560 });
  ok('제목', await page.isVisible('h1'));
  ok('처음부터 건물에 불이 켜져 있음', (await page.lit()) === 10);
  ok('노란 네모가 없음', (await page.locator('.wait').count()) === 0);
  await page.click('#silent');
  await page.phase('overview');
  ok('불이 켜지고 전경 도착', (await page.lit()) === 10);
  await page.wait("document.querySelectorAll('.mark.shown.named').length === 3");
  const marks = await page.$$eval('.mark.shown', list => list.map(m => m.textContent).join());
  ok(`들어갈 수 있는 창문 표시: ${marks}`, marks === '부엌,식물이 가득한 방,빨래방');

  for (const id of ['tv', 'aquarium', 'stairs', 'attic']) {
    const state = () => page.evaluate(id => app.lights[id].on, id);
    const was = await state();
    await page.mouse.click(...(await page.windowAt(id)));
    ok(`누르면 불이 바뀜: ${id}`, was !== (await state()));
  }
  await page.wait('!app.lights.stairs.on', 30000);
  ok('센서등은 저절로 꺼짐', true);

  await page.focus('#windows button:nth-child(3)');
  await page.keyboard.press('Enter');
  ok('키보드로 끄기', !(await page.evaluate('app.lights.desk.on')));
  const covered = await page.evaluate(() => {
    const nav = [...document.querySelectorAll('nav button:not([hidden])')].map(b => b.getBoundingClientRect());
    return [...document.querySelectorAll('#windows button:not([hidden])')].filter(b => {
      b.focus();
      const r = b.getBoundingClientRect();
      return (
        r.left < 0 || r.right > innerWidth || nav.some(n => r.left < n.right && r.right > n.left && r.top < n.bottom && r.bottom > n.top)
      );
    }).length;
  });
  ok(`키보드 단추가 다른 단추를 가리지 않음 (${covered})`, covered === 0);
  ok('가로로 넘치지 않음', await page.evaluate('document.documentElement.scrollWidth <= innerWidth'));
});
