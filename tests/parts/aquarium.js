// 수조 방: 두드리면 모이고, 불을 끄면 어항 밖으로 헤엄쳐 나왔다가, 켜면 돌아온다
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const page = await open();
  await page.begin();
  await page.waitForTimeout(400);
  await page.mouse.click(...(await page.windowAt('aquarium')));
  await page.phase('room');
  const names = await page.$$eval('#things button', list => list.map(b => b.textContent).join());
  ok(`물건 단추: ${names}`, names === '어항 불 켜고 끄기,어항 두드리기,먹이 주기,보물 상자 열기');
  const inside =
    'app.closeup.room.fishes.filter(f => f.at.x > -.78 && f.at.x < .88 && f.at.y > -.48 && f.at.y < .28 && f.at.z > -1.75 && f.at.z < -1.12).length';
  const all = await page.evaluate('app.closeup.room.fishes.length');
  ok('물고기가 모두 어항 안에 있음', (await page.evaluate(inside)) === all);

  // 화면을 그리는 속도와 상관없게 시간을 직접 흘려 본다
  const run = seconds =>
    page.evaluate(seconds => {
      const { room } = app.closeup;
      window.T ??= 5000;
      for (let i = 0; i < seconds * 25; i++) room.update((T += 0.04), k => 1 - Math.exp(-0.04 * k), 0.04);
    }, seconds);
  await page.evaluate('window.requestAnimationFrame = () => 0');
  await page.waitForTimeout(500);
  await page.mouse.click(...(await page.at(-0.5, 0.05, -1.13)));
  ok('눌러서 두드리기', await page.evaluate('app.closeup.room.state.tap > 0'));
  await page.evaluate('app.closeup.room.state.tap = window.T = 5000');
  await run(4);
  const near = await page.evaluate('app.closeup.room.fishes.filter(f => Math.hypot(f.at.x + .5, f.at.y - .05) < .5).length');
  ok(`두드린 곳으로 모임 (${near}/${all})`, near > all * 0.7);
  await page.focus('#things button:first-child');
  await page.keyboard.press('Enter');
  await run(12);
  const out = all - (await page.evaluate(inside));
  ok(`불을 끄면 밖으로 나옴 (${out}/${all})`, out > all * 0.5);
  await page.evaluate('app.closeup.room.acts.lamp()');
  await run(25);
  ok('불을 켜면 모두 돌아옴', (await page.evaluate(inside)) === all);
});
