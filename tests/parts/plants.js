// 식물 방: 물건 단추와 이어서 다른 방 들어가기
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const page = await open({ hash: '#plants' });
  await page.phase('room');
  const names = await page.$$eval('#things button', list => list.map(b => b.textContent).join());
  ok(`물건 단추: ${names}`, names === '전등 켜고 끄기,물 주기,유리 돔 두드리기,잎 흔들기');
  await page.focus('#things button:nth-child(2)');
  await page.keyboard.press('Enter');
  await page.wait('app.closeup.room.open > .6');
  ok('물을 주면 꽃이 핌', true);
  await page.focus('#things button:first-child');
  await page.keyboard.press('Enter');
  await page.wait('app.closeup.room.lamp < .05');
  await page.click('#exit');
  await page.phase('overview');
  ok('나가면 건물에서도 꺼져 있음', !(await page.evaluate('app.lights.plants.on')));
  await page.evaluate("location.hash = 'kitchen'");
  await page.phase('room');
  ok('이어서 부엌', (await page.textContent('#things button:nth-child(2)')) === '냄비 불 켜고 끄기');
});
