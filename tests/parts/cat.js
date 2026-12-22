// 부엌의 고양이가 창밖으로 나가고, 표시를 따라 누르면 다음 자리로 간다
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const page = await open({ hash: '#kitchen', width: 420, height: 280 });
  await page.phase('room');
  await page.locator('#things button', { hasText: '고양이' }).focus();
  await page.keyboard.press('Enter');
  await page.wait('app.story().step === 1');
  ok('부르면 달아남', (await page.locator('#things button').count()) === 3);
  await page.click('#exit');
  await page.phase('overview');
  ok('창턱에서 실외기로 뛰는 중', await page.evaluate('app.city.stray.busy'));
  await page.wait('!app.city.stray.busy');
  await page.wait("[...document.querySelectorAll('.mark.shown')].some(m => m.textContent === '고양이')");
  ok('고양이 표시', true);
  await page.mouse.click(...(await page.catAt()));
  await page.wait('app.story().step === 2 && !app.city.stray.busy');
  ok('누르면 다음 자리', true);
  await page.locator('button', { hasText: '고양이 따라가기' }).focus();
  await page.keyboard.press('Enter');
  await page.wait('app.story().step === 3 && !app.city.stray.busy');
  ok('키보드로 따라가기', true);
});
