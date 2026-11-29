#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export async function verifyPagesParity({ directory, base, retries = 2, delayMs = 250, timeoutMs = 10000, fetcher = fetch }) {
  if (!path.isAbsolute(directory) || !Number.isSafeInteger(retries) || retries < 0 || retries > 10 ||
      !Number.isSafeInteger(delayMs) || delayMs < 0 || delayMs > 10000 ||
      !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) throw new Error("Invalid parity bounds or directory");
  const root = new URL(base);
  if (!['http:', 'https:'].includes(root.protocol) || root.search || root.hash || root.username || root.password) throw new Error("Invalid base URL");
  if (!root.pathname.endsWith('/')) root.pathname += '/';
  const files = [];
  async function walk(dir, parts = []) {
    const entries = await readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    for (const entry of entries) {
      const next = [...parts, entry.name];
      if (entry.isDirectory()) await walk(path.join(dir, entry.name), next);
      else if (entry.isFile()) files.push(next);
      else throw new Error(`Unsupported distribution entry: ${next.join('/')}`);
    }
  }
  await walk(directory);
  if (!files.length) throw new Error("Distribution is empty");
  const failures = [];
  for (const parts of files) {
    const name = parts.join('/');
    const expected = await readFile(path.join(directory, ...parts));
    const url = new URL(parts.map(encodeURIComponent).join('/'), root);
    let failure;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await fetcher(url, { signal: AbortSignal.timeout(timeoutMs), redirect: 'error' });
        if (response.status !== 200) failure = `HTTP ${response.status}`;
        else if (!expected.equals(Buffer.from(await response.arrayBuffer()))) failure = 'bytes differ';
        else { failure = null; break; }
      } catch (error) { failure = `network: ${error.message}`; }
      if (attempt < retries && delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    if (failure) failures.push({ file: name, reason: failure });
  }
  return { ok: failures.length === 0, files: files.length, matched: files.length - failures.length, failures };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length < 2 || args.length > 4) throw new Error('Usage: verify-pages-parity.mjs ABSOLUTE_DIRECTORY BASE_URL [RETRIES] [DELAY_MS]');
    const result = await verifyPagesParity({ directory: args[0], base: args[1], ...(args[2] === undefined ? {} : { retries: Number(args[2]) }), ...(args[3] === undefined ? {} : { delayMs: Number(args[3]) }) });
    console.log(JSON.stringify(result));
    if (!result.ok) process.exitCode = 1;
  } catch (error) { console.log(JSON.stringify({ ok: false, error: error.message })); process.exitCode = 1; }
}
