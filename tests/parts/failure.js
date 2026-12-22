// 무언가 잘못되었을 때 알려 주는지
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const block = pattern => page => page.route(pattern, route => route.abort());
  let page = await open({ ready: false, quiet: true, before: block('**/vendor/three.core.js') });
  await page.waitForSelector('#sorry button', { timeout: 20000 });
  ok('핵심 파일을 못 받으면 안내와 다시 열기', (await page.textContent('#sorry p')).includes('불러오지 못했습니다'));
  await page.close();

  const noGL = () => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      return /webgl/.test(kind) ? null : get.call(this, kind, ...rest);
    };
  };
  page = await open({ ready: false, quiet: true, before: p => p.addInitScript(noGL) });
  await page.waitForSelector('#sorry p', { timeout: 60000 });
  ok('3D를 못 여는 기기', (await page.textContent('#sorry p')).includes('3D'));
  await page.close();

  page = await open({ quiet: true, before: p => p.route('**/sounds/*.mp3', route => route.abort()) });
  await page.begin('#with-sound');
  await page.waitForSelector('#notice.shown', { timeout: 20000 });
  ok('소리를 못 받으면 알림', (await page.textContent('#notice')).startsWith('비 소리를'));
  ok('비를 켜진 것으로 보이지 않음', (await page.getAttribute('.layer button', 'aria-pressed')) === 'false');
  await page.unroute('**/sounds/*.mp3');
  await page.click('#sound');
  await page.click('.layer button');
  await page.wait("document.querySelector('.layer button').getAttribute('aria-pressed') === 'true'");
  ok('이름을 누르면 다시 받음', true);
  await page.keyboard.press('Escape');

  await page.evaluate("window.lost = app.renderer.getContext().getExtension('WEBGL_lose_context'); lost.loseContext()");
  await page.waitForSelector('#sorry p', { timeout: 20000 });
  ok('그래픽이 끊기면 안내', (await page.textContent('#sorry p')).includes('끊겼습니다'));
  await Promise.all([page.waitForNavigation({ timeout: 60000 }), page.evaluate('lost.restoreContext()')]);
  await page.waitForSelector('canvas.ready', { timeout: 90000 });
  ok('되살아나면 다시 그림', !(await page.isVisible('#sorry')));
  await page.close();

  page = await open({ quiet: true, before: block('**/src/laundry.js') });
  await page.begin();
  await page.evaluate("location.hash = 'laundry'");
  await page.waitForSelector('#notice.shown', { timeout: 80000 });
  ok('방을 못 받으면 전경에 남고 알림', await page.evaluate("app.phase() === 'overview' && location.hash === ''"));
});
