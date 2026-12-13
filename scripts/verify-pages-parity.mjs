#!/usr/bin/env node
import { readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { readClosed } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";

export const MAX_PAGES_FILE_BYTES = 100 * 1024 * 1024;

export async function verifyPagesParity({ directory, base, retries = 2, delayMs = 250, timeoutMs = 10000,
  concurrency = 8, fetcher = fetch, reader = readClosed, maxFileBytes = MAX_PAGES_FILE_BYTES }) {
  if (!Number.isSafeInteger(concurrency) || concurrency < 1 || concurrency > 32) throw new Error("Concurrency must be an integer from 1 to 32");
  if (!Number.isSafeInteger(maxFileBytes) || maxFileBytes < 1 || maxFileBytes > MAX_PAGES_FILE_BYTES) {
    throw new Error(`maxFileBytes must be an integer from 1 to ${MAX_PAGES_FILE_BYTES}`);
  }
  if (!path.isAbsolute(directory) || !Number.isSafeInteger(retries) || retries < 0 || retries > 10 ||
      !Number.isSafeInteger(delayMs) || delayMs < 0 || delayMs > 10000 ||
      !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) throw new Error("Invalid parity bounds or directory");
  const root = new URL(base);
  if (!['http:', 'https:'].includes(root.protocol) || root.search || root.hash || root.username || root.password) throw new Error("Invalid base URL");
  if (!root.pathname.endsWith('/')) root.pathname += '/';
  const rootDir = await realpath(directory);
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
  await walk(rootDir);
  const inventory = new Set(files.map(parts => parts.join("/")));
  if (inventory.has("llms.txt") || files.some(parts => parts[0] === "docs")) {
    for (const file of ["docs/index.html", "llms.txt"]) {
      if (!inventory.has(file)) throw new Error("Missing documentation endpoint: " + file);
    }
  }
  if (!files.length) throw new Error("Distribution is empty");
  const failures = [];
  async function verifyFile(parts) {
    const expected = await reader(path.join(rootDir, ...parts), maxFileBytes);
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
    if (failure) failures.push({ file: parts.join('/'), reason: failure });
  }
  let next = 0;
  let fatal;
  async function worker() {
    try {
      while (!fatal && next < files.length) await verifyFile(files[next++]);
    } catch (error) {
      fatal ??= { error };
      throw error;
    }
  }
  await Promise.allSettled(Array.from({ length: Math.min(concurrency, files.length) }, worker));
  if (fatal) throw fatal.error;
  failures.sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
  return { ok: failures.length === 0, files: files.length, matched: files.length - failures.length, failures };
}

const usage = 'Usage: verify-pages-parity.mjs ABSOLUTE_DIRECTORY BASE_URL [RETRIES] [DELAY_MS] [CONCURRENCY | --concurrency N]';
const options = { concurrency: { type: "string", multiple: true } };

function hasHelp(args) {
  // Stop even if `--` follows --concurrency. Strict parsing rejects it as an ambiguous value.
  const terminator = args.indexOf("--");
  const end = terminator === -1 ? args.length : terminator;
  for (let index = 0; index < end; index++) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") return true;
    if (arg === "--concurrency") index++;
  }
  return false;
}

async function main(args) {
  if (hasHelp(args)) {
    console.log(usage + '\n\n  --help, -h  Show this help');
    return;
  }
  try {
    const { positionals, values } = parseArgs({ args, allowPositionals: true, options });
    if (positionals.length < 2 || positionals.length > 5) throw new Error(usage);
    const [directory, base, retries, delayMs, positionalConcurrency] = positionals;
    const flags = values.concurrency ?? [];
    if (flags.length > 1 || (flags.length && positionalConcurrency !== undefined)) {
      throw new Error("Specify concurrency only once");
    }
    const concurrency = positionalConcurrency ?? flags[0];
    if (concurrency !== undefined && !/^[0-9]+$/.test(concurrency)) {
      throw new Error("Concurrency must be an integer from 1 to 32");
    }
    const result = await verifyPagesParity({
      directory, base, retries: retries === undefined ? undefined : Number(retries),
      delayMs: delayMs === undefined ? undefined : Number(delayMs),
      concurrency: concurrency === undefined ? undefined : Number(concurrency),
    });
    console.log(JSON.stringify(result));
    if (!result.ok) process.exitCode = 1;
  } catch (error) { console.log(JSON.stringify({ ok: false, error: error.message })); process.exitCode = 1; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main(process.argv.slice(2));
}
