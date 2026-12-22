// 모든 검사를 세 개씩 나란히 돌린다. 이름을 주면 그것만: npm test -- laundry roof
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('./parts/', import.meta.url));
const wanted = process.argv.slice(2);
const queue = readdirSync(folder).filter(f => f.endsWith('.js') && (!wanted.length || wanted.includes(f.slice(0, -3))));
let failed = 0;

function run(file) {
  return new Promise(done => {
    const from = Date.now();
    const child = spawn(process.execPath, [folder + file], { stdio: ['ignore', 'pipe', 'pipe'] });
    const limit = setTimeout(() => child.kill('SIGKILL'), 240000);
    let text = '';
    child.stdout.on('data', data => (text += data));
    child.stderr.on('data', data => (text += data));
    child.on('close', code => {
      clearTimeout(limit);
      if (code !== 0) failed++;
      console.log(`${code === 0 ? '통과' : '실패'} ${file.slice(0, -3)} (${Math.round((Date.now() - from) / 1000)}초)`);
      if (code !== 0) console.log(text.replace(/^/gm, '    '));
      done();
    });
  });
}

await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (queue.length) await run(queue.shift());
  }),
);
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
