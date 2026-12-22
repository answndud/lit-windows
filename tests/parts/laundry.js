// 빨래방: 세탁기, 달, 졸고 있는 사람
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const page = await open();
  await page.begin();
  await page.waitForTimeout(400);
  await page.mouse.click(...(await page.windowAt('laundry')));
  ok('누르면 주소가 바뀜', await page.evaluate("location.hash === '#laundry'"));
  await page.phase('room');
  const names = await page.$$eval('#things button', list => list.map(b => b.textContent).join());
  ok(`물건 단추: ${names}`, names === '전등 켜고 끄기,세탁기 돌리기,큰 세탁기 두드리기,졸고 있는 사람 깨우기');

  const drums = () => page.evaluate("app.closeup.room.drums.map(d => +d.on).join('')");
  let was = await drums();
  await page.focus('#things button:nth-child(2)');
  await page.keyboard.press('Enter');
  ok('키보드로 세탁기', was !== (await drums()));
  was = await drums();
  await page.mouse.click(...(await page.at(-1.02, -0.1, -2.5)));
  ok('눌러서 세탁기', was !== (await drums()));
  await page.mouse.click(...(await page.at(-0.28, -0.5, -2.5)));
  ok('달 두드리기', await page.evaluate('app.closeup.room.state.knock > 0'));
  await page.mouse.click(...(await page.at(0.66, -0.55, -1.4)));
  ok('사람 깨우기', await page.evaluate('app.closeup.room.state.wake > 0'));

  await page.focus('#things button:first-child');
  await page.keyboard.press('Enter');
  await page.wait('app.closeup.room.lamp < .05 && app.closeup.room.moon > .8');
  ok('불을 끄면 달이 비춤', true);
  await page.keyboard.press('Escape');
  await page.phase('overview');
  ok('나가면 건물에서도 꺼짐', !(await page.evaluate('app.lights.laundry.on')));
});
