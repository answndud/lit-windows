// 검사에 함께 쓰는 것: 작은 웹 서버, 브라우저 열기, 결과 세기
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
};

export function serve() {
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
    const file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path);
    if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  return new Promise(done => server.listen(0, '127.0.0.1', () => done(server)));
}

const ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--autoplay-policy=no-user-gesture-required',
];

// body({ open, ok }): open은 새 화면을, ok(이름, 참거짓)는 결과를 남긴다
export async function check(body) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const own = process.env.SITE ? null : await serve();
  const site = process.env.SITE || `http://127.0.0.1:${own.address().port}/`;
  const browser = await chromium.launch({ args: ARGS });
  let failed = 0;
  const ok = (name, value) => {
    if (!value) failed++;
    console.log(value ? '통과' : '실패', name);
  };

  // ready: 첫 화면이 그려질 때까지 기다릴지, quiet: 콘솔 오류를 실패로 세지 않을지
  async function open({ hash = '', width = 480, height = 300, ready = true, quiet = false, before, ...options } = {}) {
    const page = await browser.newPage({ viewport: { width, height }, ...options });
    if (!quiet) {
      page.on('pageerror', error => ok(`오류 ${error.message}`, false));
      page.on('console', message => message.type() === 'error' && ok(`콘솔 ${message.text().slice(0, 300)}`, false));
    }
    page.wait = (expression, timeout = 90000) => page.waitForFunction(expression, null, { timeout });
    page.phase = name => page.wait(`window.app && app.phase() === '${name}'`);
    page.lit = () => page.evaluate('Object.values(app.lights).filter(l => l.on).length');
    // 건물 좌표가 화면의 어디에 보이는지
    page.at = (x, y, z = 0) =>
      page.evaluate(
        async ([x, y, z]) => {
          const { camera, V } = await import('./src/stage.js');
          const p = V(x, y, z).project(camera);
          return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight];
        },
        [x, y, z],
      );
    page.windowAt = async id => {
      const w = await page.evaluate(async id => {
        const { x, y, z = 0 } = (await import('./src/city.js')).WINDOWS.find(w => w.id === id);
        return [x, y, z];
      }, id);
      return page.at(...w);
    };
    page.catAt = async () => page.at(...(await page.evaluate('(({ x, y, z }) => [x, y + .3, z])(app.city.stray.root.position)')));
    // 시작 단추를 누르고 전경으로 바로 간다
    page.begin = async (button = '#silent') => {
      await page.click(button);
      await page.evaluate('app.jump()');
    };
    await before?.(page);
    await page.goto(`${site}?perf${hash}`);
    if (ready) await page.waitForSelector('canvas.ready', { timeout: 90000 });
    return page;
  }

  try {
    await body({ open, ok });
  } catch (error) {
    ok(error.message.split('\n')[0], false);
  }
  await browser.close();
  own?.close();
  process.exit(failed ? 1 : 0);
}
