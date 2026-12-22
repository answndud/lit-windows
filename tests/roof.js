// 옥상의 끝 장면과 내려오기. how: 단추(button), 고양이 누르기(cat), 저절로(auto)
import { check } from './lib.js';

export const roof = how =>
  check(async ({ open, ok }) => {
    const page = await open({ width: 300, height: 220 });
    await page.wait('app.loaded');
    await page.begin();
    await page.evaluate("app.closeup.peek('kitchen').gone(); app.summit()");
    await page.wait('app.city.shared.clear.value > .99');
    ok('하늘이 개도 비는 내림', await page.evaluate('app.city.shared.pour.value > .9'));
    await page.waitForTimeout(500);
    const first = await page.lit();

    if (how === 'button') {
      ok('내려가기 단추', (await page.textContent('#exit')) === '내려가기');
      await page.click('#exit');
    } else {
      await page.evaluate('app.finish(); app.skip(14)');
      await page.wait('Object.values(app.lights).every(l => l.on)');
      ok('온 창문에 불이 번짐', true);
      if (how === 'cat') await page.mouse.click(...(await page.catAt()));
      else await page.evaluate('app.skip(45.9)');
    }
    await page.wait('app.story().step === 7');
    ok('한순간에 바뀌지 않음', await page.evaluate('app.city.shared.clear.value > .8'));
    await page.wait('app.story().step === 0');
    ok('내려가기 단추 사라짐', !(await page.isVisible('#exit')));
    ok('고양이 집으로', await page.evaluate("app.closeup.peek('kitchen').state.cat && !app.city.stray.root.visible"));
    await page.wait(`Object.values(app.lights).filter(l => l.on).length === ${first}`);
    ok('불빛도 처음대로', true);
  });
