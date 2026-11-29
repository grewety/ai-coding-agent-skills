import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { verifyPagesParity } from '../scripts/verify-pages-parity.mjs';

test('Pages parity checks encoded paths, missing responses and byte mismatches', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'parity-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'sub dir'));
  await writeFile(path.join(dir, 'sub dir', 'a#.txt'), 'abc');
  await writeFile(path.join(dir, 'other'), 'xyz');
  let mode = 'pass';
  const server = createServer((req, res) => {
    if (req.url === '/base/sub%20dir/a%23.txt') res.end(mode === 'different' ? 'bad' : 'abc');
    else if (req.url === '/base/other' && mode !== 'missing') res.end('xyz');
    else { res.statusCode = 404; res.end(); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const options = { directory: dir, base: `http://127.0.0.1:${server.address().port}/base/`, retries: 0 };
  assert.deepEqual(await verifyPagesParity(options), { ok: true, files: 2, matched: 2, failures: [] });
  mode = 'different';
  assert.equal((await verifyPagesParity(options)).failures[0].reason, 'bytes differ');
  mode = 'missing';
  assert.equal((await verifyPagesParity(options)).failures[0].reason, 'HTTP 404');
});
