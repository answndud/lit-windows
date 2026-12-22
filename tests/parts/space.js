// 우주방: 별하늘, 로켓, 망원경, 별자리
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const page = await open();
  await page.begin();
  await page.waitForTimeout(400);
  await page.mouse.click(...(await page.windowAt('space')));
  ok('누르면 주소가 바뀜', await page.evaluate("location.hash === '#space'"));
  await page.phase('room');
  const names = await page.$$eval('#things button', list => list.map(b => b.textContent).join());
  ok(`물건 단추: ${names}`, names === '해 모양 전등 켜고 끄기,로켓 쏘기,망원경 보기,아이에게 말 걸기');

  await page.mouse.click(...(await page.at(0.79, -0.44, -0.38)));
  ok('눌러서 로켓', await page.evaluate('app.closeup.room.state.launch > 0'));
  await page.focus('#things button:nth-child(4)');
  await page.keyboard.press('Enter');
  ok('키보드로 아이', await page.evaluate('app.closeup.room.state.point > 0'));
  await page.mouse.click(...(await page.at(0.1, 0.32, -1.7)));
  await page.wait('app.closeup.room.lamp < .05 && app.closeup.room.dark > .8');
  ok('해를 끄면 우주가 열림', true);
  await page.keyboard.press('Escape');
  await page.phase('overview');
  ok('나가면 건물에서도 꺼짐', !(await page.evaluate('app.lights.space.on')));
});
