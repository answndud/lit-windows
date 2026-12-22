// 음악은 빨래방, 우주방, 수조 방 안에서만, 소리를 켰을 때만 나온다
import { check } from '../lib.js';

await check(async ({ open, ok }) => {
  const page = await open();
  const rows = () => page.$$eval('.layer:not([hidden]) button', list => list.map(b => b.textContent).join());
  await page.begin('#with-sound');
  await page.click('#sound');
  ok('전경에서는 음악 줄이 없음', (await rows()) === '비,장작,천둥,바람');
  await page.keyboard.press('Escape');
  await page.evaluate("location.hash = 'laundry'");
  await page.phase('room');
  await page.wait('app.sound.music?.playing && app.sound.music.bars > 1 && app.sound.music.level.gain.value > .9');
  ok('들어가면 연주', true);
  await page.click('#sound');
  ok('음악 줄이 보임', (await rows()) === '비,장작,천둥,바람,음악');
  const button = '.layer:nth-child(5) button';
  await page.click(button);
  await page.wait('!app.sound.music.playing');
  ok('음악만 끄기', await page.evaluate('app.sound.on'));
  await page.click(button);
  await page.wait('app.sound.music.playing');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.phase('overview');
  await page.wait('!app.sound.music.playing');
  ok('나오면 멈춤', true);
  const lofi = await page.evaluateHandle('app.sound.music');
  for (const id of ['space', 'aquarium']) {
    await page.evaluate(id => (location.hash = id), id);
    await page.phase('room');
    await page.wait('app.sound.music.playing && app.sound.music.level.gain.value > .5');
    ok(`${id}: 다른 음악`, await page.evaluate(m => app.sound.music !== m && !m.playing, lofi));
    await page.keyboard.press('Escape');
    await page.phase('overview');
  }
});
