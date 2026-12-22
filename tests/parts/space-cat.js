// 옥상으로 가던 고양이가 우주방 창턱에 앉아 있을 때 들어가면, 가까이에서도 그대로 앉아 있다
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const page = await open();
  await page.begin();
  await page.wait("app.closeup?.peek('kitchen')");
  await page.evaluate(() => {
    app.closeup.peek('kitchen').gone();
    app.moveCat(3);
    app.city.seat(false);
    app.city.stray.place(3);
    location.hash = 'space';
  });
  await page.phase('room');
  ok('창턱에 고양이', await page.evaluate('app.closeup.room.guest'));
  ok('쓰다듬기 단추', (await page.$$eval('#things button', list => list.map(b => b.textContent))).includes('고양이 쓰다듬기'));
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.keyboard.press('Escape');
  await page.phase('overview');
  ok('나오면 건물의 고양이가 이어받음', await page.evaluate('!app.closeup.room.guest && app.city.stray.root.visible'));
  await page.evaluate("app.closeup.peek('kitchen').comeHome()");
  ok('부엌으로 돌아갈 수 있음', await page.evaluate("app.closeup.peek('kitchen').absent === null"));
});
