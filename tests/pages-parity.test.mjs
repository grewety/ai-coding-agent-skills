import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { MAX_PAGES_FILE_BYTES, verifyPagesParity } from '../scripts/verify-pages-parity.mjs';

const cli = fileURLToPath(new URL('../scripts/verify-pages-parity.mjs', import.meta.url));

const removeTempDirOptions = { recursive: true, force: true, maxRetries: 6, retryDelay: 50 };

test('Pages parity CLI help respects string option values and the terminator', () => {
  for (const flag of ['--help', '-h']) {
    const help = spawnSync(process.execPath, [cli, flag], { encoding: 'utf8' });
    assert.ifError(help.error);
    assert.equal(help.status, 0);
    assert.equal(help.stderr, '');
    assert.match(help.stdout, /^Usage: verify-pages-parity\.mjs .*--concurrency/);
    assert.match(help.stdout, /--help, -h/);
  }
  for (const [args, diagnostic] of [
    [['--', '--help'], /Invalid parity bounds/],
    [['--concurrency', '-h'], /Option '--concurrency' argument is ambiguous/],
    [['--concurrency', '--help'], /Option '--concurrency' argument is ambiguous/],
    [['--concurrency', '--', '--help'], /Option '--concurrency' argument is ambiguous/],
  ]) {
    const result = spawnSync(process.execPath, [cli, process.cwd(), 'https://example.invalid/', ...args],
      { encoding: 'utf8' });
    assert.ifError(result.error);
    assert.equal(result.status, 1, JSON.stringify(args));
    const report = JSON.parse(result.stdout);
    assert.equal(report.ok, false);
    assert.match(report.error, diagnostic);
  }
});

test('default Pages reader accepts an aliased distribution root', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'parity-alias-'));
  t.after(() => rm(dir, removeTempDirOptions));
  const site = path.join(dir, 'site');
  const alias = path.join(dir, 'alias');
  await mkdir(site);
  await writeFile(path.join(site, 'index.html'), 'expected');
  try {
    await symlink(site, alias, process.platform === 'win32' ? 'junction' : 'dir');
  } catch (error) {
    if (['EACCES', 'EPERM', 'ENOSYS', 'ENOTSUP'].includes(error.code)) return t.skip(error.code);
    throw error;
  }
  const result = await verifyPagesParity({
    directory: alias, base: 'https://example.invalid/',
    fetcher: async () => ({ status: 200, arrayBuffer: async () => Buffer.from('expected') }),
  });
  assert.deepEqual(result, { ok: true, files: 1, matched: 1, failures: [] });
});

test('default Pages reader rejects a file over the configured limit before fetching', async (t) => {
  assert.equal(MAX_PAGES_FILE_BYTES, 100 * 1024 * 1024);
  const directory = await mkdtemp(path.join(tmpdir(), 'parity-size-'));
  t.after(() => rm(directory, removeTempDirOptions));
  await writeFile(path.join(directory, 'oversized.zip'), Buffer.alloc(17));
  await assert.rejects(verifyPagesParity({
    directory, base: 'https://example.invalid/', retries: 0, maxFileBytes: 16,
    fetcher: () => assert.fail('Oversized artifact reached the fetcher'),
  }), { message: 'Unsafe or oversized artifact' });
});

test('Pages parity forwards the default 100 MiB limit to the reader', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'parity-default-limit-'));
  t.after(() => rm(directory, removeTempDirOptions));
  const file = path.join(directory, 'index.html');
  const limits = [];
  const bytes = Buffer.from('expected');
  await writeFile(file, bytes);
  const result = await verifyPagesParity({
    directory, base: 'https://example.invalid/',
    reader: async (_file, maxBytes) => {
      limits.push(maxBytes);
      return bytes;
    },
    fetcher: async () => ({ status: 200, arrayBuffer: async () => bytes }),
  });
  assert.equal(MAX_PAGES_FILE_BYTES, 100 * 1024 * 1024);
  assert.deepEqual(limits, [MAX_PAGES_FILE_BYTES]);
  assert.deepEqual(result, { ok: true, files: 1, matched: 1, failures: [] });
});

test('invalid API file size limits fail before parity work', async () => {
  const directory = path.resolve('unused');
  const base = 'https://example.invalid/';
  for (const maxFileBytes of [0, -1, 1.5, MAX_PAGES_FILE_BYTES + 1, '16', Number.NaN]) {
    await assert.rejects(verifyPagesParity({ directory, base, maxFileBytes }), /maxFileBytes/);
  }
});

test('Pages parity checks encoded paths, missing responses and byte mismatches', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'parity-'));
  t.after(() => rm(dir, removeTempDirOptions));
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
  for (const extra of [[], ['1'], ['--concurrency', '1']]) {
    const { stdout } = await promisify(execFile)(process.execPath, [cli, dir, options.base, '0', '0', ...extra]);
    assert.deepEqual(JSON.parse(stdout), { ok: true, files: 2, matched: 2, failures: [] });
  }
  mode = 'different';
  assert.equal((await verifyPagesParity(options)).failures[0].reason, 'bytes differ');
  mode = 'missing';
  assert.equal((await verifyPagesParity(options)).failures[0].reason, 'HTTP 404');
});

test('parallel parity keeps complete file checks bounded and reports failures in path order', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'parity-pool-'));
  t.after(() => rm(directory, removeTempDirOptions));
  const names = ['a', 'b', 'c', 'd'];
  await Promise.all(names.map(name => writeFile(path.join(directory, name), 'expected')));
  const completed = [];
  let markFirstStarted;
  const firstStarted = new Promise(resolve => { markFirstStarted = resolve; });
  let releaseFirst;
  const first = new Promise(resolve => { releaseFirst = resolve; });
  let active = 0;
  let maxActive = 0;
  const attempts = new Map();
  const fetcher = async (url, { signal, redirect }) => {
    assert.equal(redirect, 'error');
    assert.ok(signal instanceof AbortSignal);
    const name = url.pathname.slice(1);
    const attempt = (attempts.get(name) ?? 0) + 1;
    attempts.set(name, attempt);
    maxActive = Math.max(maxActive, ++active);
    return {
      status: 200,
      async arrayBuffer() {
        if (name === 'a') {
          markFirstStarted();
          await first;
        } else {
          await firstStarted;
        }
        if (attempt === 2) completed.push(name);
        if (name === 'd' && attempt === 2) releaseFirst();
        active--;
        return Buffer.from('different');
      },
    };
  };
  const result = await verifyPagesParity({ directory, base: 'https://example.invalid/', fetcher,
    retries: 1, delayMs: 0, concurrency: 2 });
  assert.equal(maxActive, 2);
  assert.equal(active, 0);
  assert.equal(completed.at(-1), 'a');
  assert.deepEqual(names.map(name => attempts.get(name)), [2, 2, 2, 2]);
  assert.deepEqual(result, { ok: false, files: 4, matched: 0,
    failures: names.map(file => ({ file, reason: 'bytes differ' })) });
});

test('invalid API and CLI concurrency fails before parity work', async () => {
  const directory = path.resolve('unused');
  const base = 'https://example.invalid/';
  for (const concurrency of [0, -1, 33, 1.5, NaN, '', '2']) {
    await assert.rejects(verifyPagesParity({ directory, base, concurrency }), /concurrency/i);
  }
  for (const args of [
    ['0'], ['33'], ['1.5'], ['NaN'], [''], ['--concurrency'], ['--concurrency='],
    ['--concurrency', '-1'], ['--concurrency', ''], ['2', '--concurrency', '2'],
    ['--concurrency', '2', '--concurrency', '3'],
  ]) {
    const result = spawnSync(process.execPath, [cli, directory, base, '0', '0', ...args], { encoding: 'utf8' });
    assert.ifError(result.error);
    assert.equal(result.status, 1, JSON.stringify(args));
    const report = JSON.parse(result.stdout);
    assert.equal(report.ok, false);
    assert.match(report.error, /concurrency/i);
  }
});

test('a fatal file read stops new work and waits for an active worker', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'parity-fatal-'));
  t.after(() => rm(directory, removeTempDirOptions));
  await Promise.all(['a', 'b', 'c', 'd'].map(name => writeFile(path.join(directory, name), 'expected')));

  const attemptedReads = [];
  const fatal = new Error('fixture file read failed');
  let markSiblingStarted;
  const siblingStarted = new Promise(resolve => { markSiblingStarted = resolve; });
  const reader = async (file, maxBytes) => {
    assert.equal(maxBytes, 100 * 1024 * 1024);
    const name = path.basename(file);
    attemptedReads.push(name);
    if (name === 'a') {
      await siblingStarted;
      throw fatal;
    }
    return readFile(file);
  };
  let siblingSettled = false;
  const fetcher = async () => {
    markSiblingStarted();
    await new Promise(resolve => setImmediate(resolve));
    siblingSettled = true;
    return { status: 200, arrayBuffer: async () => Buffer.from('expected') };
  };
  await assert.rejects(verifyPagesParity({
    directory, base: 'https://example.invalid/', concurrency: 2, retries: 0, fetcher, reader,
  }), error => error === fatal);
  assert.equal(siblingSettled, true);
  assert.deepEqual(attemptedReads, ['a', 'b']);
});
