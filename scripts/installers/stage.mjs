import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, mkdtemp, mkdir, open, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs, TextDecoder } from "node:util";
import { inflateRawSync } from "node:zlib";

const starter = "delivery-wiki-starter.zip";
const pages = "https://grewety.github.io/ai-coding-agent-skills";
const releases = "https://github.com/grewety/ai-coding-agent-skills/releases/download";
const maxBytes = 8 * 1024 * 1024;
const usage = "Select --dir <path>, optionally --version <vX.Y.Z>, --dry-run, --yes, --no-hooks, " +
  "--project <key> --repo <owner/name> --repo-root <path> [--repo-host <host>], or --base-url <url>. " +
  "See the wiki bootstrap runbook for environment variables and PowerShell equivalents.";

async function download(url) {
  if (url.protocol === "file:") {
    const handle = await open(url, "r");
    try {
      const stat = await handle.stat();
      const { size } = stat;
      if (size > maxBytes || !stat.isFile()) throw new Error("Asset is not a bounded regular file");
      const bytes = Buffer.alloc(size);
      if ((await handle.read(bytes, 0, size, 0)).bytesRead !== size) throw new Error("Incomplete local asset");
      return bytes;
    } finally { await handle.close(); }
  }
  const signal = AbortSignal.timeout(60000);
  let response;
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (url.protocol !== "https:") throw new Error("Asset source must use HTTPS or a local file URL");
    response = await fetch(url, { signal, redirect: "manual" });
    const location = response.headers.get("location");
    if (![301, 302, 303, 307, 308].includes(response.status) || !location) break;
    await response.body?.cancel();
    url = new URL(location, url);
  }
  if (!response.ok || !response.body) {
    throw new Error(`Could not fetch ${url.pathname} (HTTP ${response.status})`);
  }
  let length = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    length += chunk.length;
    if (length > maxBytes) throw new Error("Asset exceeds size limit");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, length);
}

function verify(zip, sums) {
  const entries = sums.toString("utf8").split(/\r?\n/).flatMap((line) => {
    const row = /^(\S+)[ \t]+\*?(.+)$/.exec(line);
    return row && row[2] === starter ? [row[1]] : [];
  });
  if (entries.length !== 1 || !/^[a-f0-9]{64}$/i.test(entries[0])) throw new Error("Missing, malformed or ambiguous starter SHA-256 entry");
  if (createHash("sha256").update(zip).digest("hex") !== entries[0].toLowerCase()) {
    throw new Error("Starter SHA-256 mismatch");
  }
}

// The distributor emits a single-disk ZIP with no comments or directory records.
// Validate the full central directory and local headers before extracting any entries.
function zipEntries(zip) {
  const end = zip.length - 22;
  if (end < 0 || zip.readUInt32LE(end) !== 0x06054b50 || zip.readUInt32LE(end + 4) !== 0 ||
      zip.readUInt16LE(end + 20) !== 0) throw new Error("Invalid starter ZIP directory");
  const count = zip.readUInt16LE(end + 10);
  const central = zip.readUInt32LE(end + 16);
  if (!count || count > 256 || count !== zip.readUInt16LE(end + 8) ||
      central + zip.readUInt32LE(end + 12) !== end) throw new Error("Invalid starter ZIP size");
  let cursor = central;
  let total = 0;
  const seen = new Set();
  const entries = [];
  const decoder = new TextDecoder("utf-8", { fatal: true });
  for (let index = 0; index < count; index++) {
    if (cursor + 46 > end || zip.readUInt32LE(cursor) !== 0x02014b50) throw new Error("Invalid starter ZIP entry");
    const flags = zip.readUInt16LE(cursor + 8);
    const method = zip.readUInt16LE(cursor + 10);
    const packed = zip.readUInt32LE(cursor + 20);
    const size = zip.readUInt32LE(cursor + 24);
    const length = zip.readUInt16LE(cursor + 28);
    const next = cursor + 46 + length + zip.readUInt16LE(cursor + 30) + zip.readUInt16LE(cursor + 32);
    const mode = zip.readUInt32LE(cursor + 38) >>> 16;
    const offset = zip.readUInt32LE(cursor + 42);
    total += size;
    if (next > end || flags & ~0x800 || ![0, 8].includes(method) || total > maxBytes ||
        (mode & 0o170000) !== 0 && (mode & 0o170000) !== 0o100000 ||
        offset + 30 > central || zip.readUInt32LE(offset) !== 0x04034b50) {
      throw new Error("Unsafe starter ZIP entry");
    }
    const nameBytes = zip.subarray(cursor + 46, cursor + 46 + length);
    const name = decoder.decode(nameBytes);
    const key = name.toLowerCase();
    if (seen.has(key) || !name.split("/").every((part) => /^[a-z0-9_][a-z0-9_.-]*$|^\.[a-z0-9_][a-z0-9_.-]*$/i.test(part) &&
      !part.endsWith(".") && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part) && part.toLowerCase() !== ".git")) {
      throw new Error("Unsafe or duplicate starter ZIP path");
    }
    const data = offset + 30 + length + zip.readUInt16LE(offset + 28);
    if (data + packed > central || length !== zip.readUInt16LE(offset + 26) ||
        flags !== zip.readUInt16LE(offset + 6) || method !== zip.readUInt16LE(offset + 8) ||
        packed !== zip.readUInt32LE(offset + 18) || size !== zip.readUInt32LE(offset + 22) ||
        !nameBytes.equals(zip.subarray(offset + 30, offset + 30 + length))) throw new Error("Starter ZIP headers disagree");
    seen.add(key);
    entries.push({ name, size, method, bytes: zip.subarray(data, data + packed) });
    cursor = next;
  }
  if (cursor !== end || !seen.has("scripts/bootstrap.mjs") ||
      [...seen].some((name) => name.split("/").slice(0, -1).some((_, i, parts) => seen.has(parts.slice(0, i + 1).join("/"))))) {
    throw new Error("Invalid starter ZIP path inventory");
  }
  return entries;
}

async function main(args) {
  if (Number(process.versions.node.split(".")[0]) < 22) throw new Error("Install Node.js 22 or newer and retry");
  if (args.some((arg) => arg === "--help" || arg === "-h")) return console.log(usage);
  const git = spawnSync("git", ["--version"], { stdio: "ignore" });
  if (git.status !== 0) throw new Error("Install Git, add it to PATH and retry");
  const textFlags = ["version", "base-url", "dir", "root", "project", "repository", "repo", "repository-root",
    "repo-root", "repository-host", "repo-host"];
  const { values, tokens, positionals } = parseArgs({ args, tokens: true, allowPositionals: true, options: {
    ...Object.fromEntries(textFlags.map((name) => [name, { type: "string" }])),
    yes: { type: "boolean", short: "y" }, "dry-run": { type: "boolean" }, "no-hooks": { type: "boolean" },
  } });
  if (positionals.length + Number(values.dir !== undefined) + Number(values.root !== undefined) > 1) {
    throw new Error("Supply one target vault directory");
  }
  let dir = values.dir ?? values.root ?? positionals[0] ?? process.env.DELIVERY_WIKI_DIR;
  if (!dir && process.stdin.isTTY && !values.yes && process.env.DELIVERY_WIKI_YES !== "1") {
    const prompt = createInterface({ input: process.stdin, output: process.stderr });
    try { dir = (await prompt.question("New delivery wiki directory: ")).trim(); }
    finally { prompt.close(); }
  }
  if (!dir) throw new Error("Set --dir or DELIVERY_WIKI_DIR to select a vault");
  const root = path.resolve(dir);
  const parent = path.dirname(root);
  const rootInfo = await lstat(root).catch((error) => { if (error.code !== "ENOENT") throw error; });
  if (parent === root || await realpath(parent) !== parent || rootInfo && (!rootInfo.isDirectory() || await realpath(root) !== root)) {
    throw new Error("Select a canonical vault directory with an existing parent");
  }
  const temp = await realpath(tmpdir());
  const relative = path.relative(root, temp);
  if (!relative || !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep)) {
    throw new Error("Temporary root overlaps the selected vault");
  }
  const prefix = "delivery-wiki-assets-";
  const sourceArgs = new Set();
  for (const token of tokens.filter(({ name }) => name === "version" || name === "base-url")) {
    sourceArgs.add(token.index);
    if (!token.inlineValue) sourceArgs.add(token.index + 1);
  }
  const version = values.version ?? process.env.DELIVERY_WIKI_VERSION;
  if (version !== undefined && !/^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version)) {
    throw new Error("Expected an exact release tag such as v1.7.0");
  }
  const override = values["base-url"] ?? process.env.DELIVERY_WIKI_BASE_URL;
  const base = (override ?? (version ? `${releases}/${version}` : pages)).replace(/\/+$/, "");
  const sums = await download(new URL(`${base}/SHA256SUMS.txt`));
  const zip = await download(new URL(`${base}/${!version && !override ? "downloads/" : ""}${starter}`));
  verify(zip, sums);
  const entries = zipEntries(zip);
  const scratch = await mkdtemp(path.join(temp, path.basename(root).toLowerCase().startsWith(prefix) ? "wiki-assets-" : prefix));
  try {
    for (const { name, size, method, bytes } of entries) {
      const contents = method === 8 ? inflateRawSync(bytes, { maxOutputLength: Math.max(size, 1) }) : bytes;
      if (contents.length !== size) throw new Error("Invalid starter ZIP payload size");
      const destination = path.join(scratch, name);
      await mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
      await writeFile(destination, contents, { flag: "wx", mode: 0o600 });
    }
    const result = spawnSync(process.execPath, [path.join(scratch, "scripts/bootstrap.mjs"),
      ...args.filter((_, index) => !sourceArgs.has(index))],
    { stdio: "inherit", env: { ...process.env, DELIVERY_WIKI_DIR: root } });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  } finally { await rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }); }
}

try { await main(process.argv.slice(1)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
