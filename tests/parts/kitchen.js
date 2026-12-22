// 부엌: 눌러 들어가기, 주소로 들어가기, 앞으로와 뒤로 가기
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  let page = await open();
  await page.begin();
  await page.waitForTimeout(300);
  await page.mouse.click(...(await page.windowAt('kitchen')));
  await page.phase('room');
  ok('누르면 들어감', true);
  await page.goBack();
  await page.phase('overview');
  await page.goForward();
  await page.phase('room');
  await page.keyboard.press('Escape');
  await page.phase('overview');
  ok('뒤로, 앞으로, Esc', await page.evaluate("location.hash === ''"));
  await page.close();

  page = await open({ hash: '#kitchen', reducedMotion: 'reduce' });
  await page.phase('room');
  ok('주소로 바로 들어감', (await page.isVisible('#exit')) && !(await page.isVisible('#silent')));
  const frames = () => page.evaluate('app.renderer.info.render.frame');
  const first = await frames();
  await page.waitForTimeout(1500);
  ok('동작 줄이기 기기에서도 움직임', (await frames()) > first);
  await page.evaluate('app.closeup.room.acts.lamp()');
  await page.wait('app.closeup.room.lamp < .05');
  await page.click('#exit');
  await page.phase('overview');
  ok('불을 끄고 나가면 건물에서도 꺼짐', !(await page.evaluate('app.lights.kitchen.on')));
});
