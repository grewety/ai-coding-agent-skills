#!/usr/bin/env node
import limits from "./limits.json" with { type: "json" };
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs, {
  closeSync, constants, lstatSync, openSync, readdirSync, realpathSync, renameSync, statSync,
  unlinkSync, writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { git } from "../skills/software-development/openspec-delivery/scripts/git-environment.mjs";
import { validCapabilityPath } from "../skills/software-development/openspec-delivery/scripts/planning-inventory.mjs";
import { checkedPath, checkoutRoot, within } from "./worktree-lifecycle.mjs";

const specLimit = limits.specMaxBytes;
const specPath = /^openspec\/specs\/(.+)\/spec\.md$/;
const frontmatter = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;
const generatedPurpose = /^(## Purpose[ \t]*\r?\n(?:[ \t]*\r?\n)*)TBD - created by archiving change [a-z0-9-]+\. Update Purpose after archive\.[ \t]*(?=\r?$)/m;
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

async function loadArchiveDependencies() {
  const { stringify } = await import("yaml").catch(error => {
    if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
    throw new Error('Archive requires "yaml". Run npm ci in this checkout, or prepare a linked worktree with scripts/worktree-lifecycle.mjs create --link-node-modules.', { cause: error });
  });
  const { validateMetadata } = await import("./validate-openspec-metadata.mjs");
  return { stringify, validateMetadata };
}

function openSpecCommand() {
  if (process.platform !== "win32") return ["openspec"];
  const isFile = file => statSync(file, { throwIfNoEntry: false })?.isFile();
  for (const dir of (process.env.PATH ?? "").split(path.delimiter).filter(path.isAbsolute)) {
    const executable = path.join(dir, "openspec.exe");
    if (isFile(executable)) return [executable];
    if (!["openspec.cmd", "openspec.ps1"].some(name => isFile(path.join(dir, name)))) continue;
    const modules = path.basename(dir).toLowerCase() === ".bin" ? path.dirname(dir) : path.join(dir, "node_modules");
    const entry = path.join(modules, "@fission-ai", "openspec", "bin", "openspec.js");
    if (isFile(entry)) return [process.execPath, entry];
  }
  throw new Error("OpenSpec executable or npm Node entry point not found on PATH");
}

function nativeRunner(args, repo) {
  const [command, ...prefix] = openSpecCommand();
  return execFileSync(command, [...prefix, ...args], {
    cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000,
    env: { ...process.env, OPENSPEC_TELEMETRY: "0" },
  });
}

function bindNativeChange(repo, changeId, active) {
  const status = JSON.parse(nativeRunner(["status", "--change", changeId, "--json"], repo));
  if (status.planningHome?.kind !== "repo" || typeof status.root?.path !== "string" ||
      typeof status.changeRoot !== "string" || path.relative(repo, status.root.path) ||
      path.relative(active, status.changeRoot)) {
    throw new Error(`OpenSpec resolved ${changeId} outside the selected repository change directory`);
  }
}

function scopedChanges(repo, head) {
  if (git(repo, "rev-parse", "--verify", "HEAD").trimEnd() !== head) {
    throw new Error("Git HEAD changed during archive");
  }
  // Disable rename detection so moves across the scope expose both paths.
  const records = git(repo, "status", "--porcelain=v1", "-z", "--untracked-files=all",
    "--no-renames", "--ignore-submodules=none").split("\0").filter(Boolean);
  if (git(repo, "ls-files", "--others", "--ignored", "--exclude-standard", "-z", "--", "openspec")) {
    throw new Error("Ignored OpenSpec files cannot be included in the archive diff");
  }
  return records.map(record => {
    const name = record.slice(3);
    if (!name.startsWith("openspec/")) throw new Error(`Change outside openspec/: ${name}`);
    return name;
  });
}

function checkOpenSpecTree(directory) {
  const info = checkedPath(directory);
  if (info.isDirectory()) {
    for (const name of readdirSync(directory)) checkOpenSpecTree(path.join(directory, name));
  } else if (!info.isFile() || info.nlink !== 1) {
    throw new Error(`Expected an ordinary OpenSpec file: ${directory}`);
  }
}

function assertArchived(openspec, id) {
  const changes = path.join(openspec, "changes");
  const archive = path.join(changes, "archive");
  if (lstatSync(path.join(changes, id), { throwIfNoEntry: false }) ||
      !checkedPath(archive, { allowMissing: true })?.isDirectory() ||
      !readdirSync(archive).some(name => /^\d{4}-\d{2}-\d{2}-/.test(name) && name.slice(11) === id &&
        lstatSync(path.join(archive, name)).isDirectory())) {
    throw new Error(`OpenSpec did not move ${id} to a dated archive directory`);
  }
}

function promotedSource(source, capability, stringify) {
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  const header = frontmatter.exec(source)?.[0];
  if (!header && /^\uFEFF?---(?:\r?\n|$)/.test(source)) {
    throw new Error(`Malformed frontmatter on promoted spec: ${capability}`);
  }
  const identity = stringify({ metadata_version: 1, artifact: "spec", capability }).replaceAll("\n", eol);
  const purpose = `Define the requirements and acceptance scenarios for the ${capability} capability.`;
  let body = source.slice(header?.length ?? 0);
  if (!/^## Purpose[ \t]*\r?$/m.test(body)) {
    const title = /^# [^\r\n]+(?:\r?\n|$)/m.exec(body);
    if (!title) throw new Error(`Expected an OpenSpec title on promoted spec: ${capability}`);
    const position = title.index + title[0].length;
    body = body.slice(0, position) + `${eol}## Purpose${eol}${eol}${purpose}${eol}${eol}`
      + body.slice(position);
  } else {
    body = body.replace(generatedPurpose, (_, heading) => heading + purpose);
  }
  return (header ?? `---${eol}${identity}---${eol}`) + body;
}

function replaceFile(repo, file, source, mode) {
  if (!within(repo, file) || !checkedPath(file).isFile()) throw new Error("Unsafe promoted spec path");
  const temporary = path.join(path.dirname(file), `.archive-${randomUUID()}.tmp`);
  const flags = constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | (constants.O_NOFOLLOW ?? 0);
  const descriptor = openSync(temporary, flags, mode & 0o777);
  try {
    try { writeFileSync(descriptor, source); }
    finally { closeSync(descriptor); }
    checkedPath(file);
    renameSync(temporary, file);
  } finally {
    if (lstatSync(temporary, { throwIfNoEntry: false })) unlinkSync(temporary);
  }
}

export function readPromotedSpec(file, name, io = fs) {
  const info = checkedPath(file, { allowMissing: true });
  if (!info) return null; // Removed specs have no postimage.
  if (!info.isFile() || info.nlink !== 1) throw new Error(`Expected a spec file: ${name}`);
  const fd = io.openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0));
  try {
    const opened = io.fstatSync(fd);
    if (!opened.isFile() || opened.nlink !== 1 || opened.dev !== info.dev || opened.ino !== info.ino) {
      throw new Error(`Spec file changed during archive: ${name}`);
    }
    const bytes = Buffer.alloc(specLimit + 1);
    let used = 0;
    while (used < bytes.length) {
      const count = io.readSync(fd, bytes, used, bytes.length - used, null);
      if (!count) break;
      used += count;
    }
    if (used > specLimit) throw new Error(`${name} exceeds ${specLimit} bytes`);
    const after = io.fstatSync(fd);
    if (used !== opened.size || after.size !== used || after.mtimeMs !== opened.mtimeMs || after.ctimeMs !== opened.ctimeMs) {
      throw new Error(`Spec changed during read: ${name}`);
    }
    return { rawBytes: bytes.subarray(0, used), mode: opened.mode };
  } finally {
    io.closeSync(fd);
  }
}

function repairPromotedSpecs(repo, head, changes, stringify) {
  const tracked = new Set(git(repo, "ls-tree", "-r", "--name-only", "-z", head, "--", "openspec/specs").split("\0"));
  const repairs = [];
  const measured = new Map();
  for (const name of new Set(changes)) {
    const spec = specPath.exec(name);
    if (!spec) continue;
    const [, capability] = spec;
    if (!validCapabilityPath(capability)) throw new Error(`Invalid capability path: ${name}`);
    const file = path.resolve(repo, name);
    if (!within(path.join(repo, "openspec", "specs"), file)) throw new Error(`Unsafe spec path: ${name}`);
    const postimage = readPromotedSpec(file, name);
    if (!postimage) continue;
    const { rawBytes, mode } = postimage;
    const source = decoder.decode(rawBytes);
    if (tracked.has(name)) {
      measured.set(name, { before: rawBytes.length, after: rawBytes.length });
      continue;
    }
    const repaired = promotedSource(source, capability, stringify);
    const repairedBytes = Buffer.byteLength(repaired, "utf8");
    if (repairedBytes > specLimit) throw new Error(`${name} exceeds ${specLimit} bytes with metadata`);
    measured.set(name, { before: rawBytes.length, after: repairedBytes });
    if (repaired !== source) repairs.push({ name, file, repaired, mode });
  }
  for (const { file, repaired, mode } of repairs) replaceFile(repo, file, repaired, mode);
  const warnings = [...measured].flatMap(([name, sizes]) => {
    const value = Math.max(sizes.before, sizes.after);
    return value >= limits.specWarnBytes ? [{ spec: name, bytes: value, threshold: limits.specWarnBytes }] : [];
  }).sort((a, b) => a.spec.localeCompare(b.spec));
  return { repaired: repairs.map(({ name }) => name).sort(), warnings };
}

export async function archiveChanges({
  repo: repoInput, changeIds, skipOpenSpecCli = false, runOpenSpec = nativeRunner,
}) {
  if (!Array.isArray(changeIds) || !changeIds.length || new Set(changeIds).size !== changeIds.length ||
      changeIds.some(id => typeof id !== "string" || id.length > 200 ||
        !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id) || id === "archive")) {
    throw new Error("Expected one or more distinct OpenSpec change IDs");
  }
  const repo = checkoutRoot(repoInput);
  const { stringify, validateMetadata } = await loadArchiveDependencies();
  const openspec = path.join(repo, "openspec");
  const head = git(repo, "rev-parse", "--verify", "HEAD").trimEnd();
  let changes = scopedChanges(repo, head);
  checkOpenSpecTree(openspec);
  if (!skipOpenSpecCli) {
    // Validate all selected directories before archiving the first change.
    for (const id of changeIds) {
      const active = path.join(openspec, "changes", id);
      if (!checkedPath(active).isDirectory()) throw new Error(`Expected an active change directory: ${id}`);
      if (runOpenSpec === nativeRunner) bindNativeChange(repo, id, active);
    }
    for (const id of changeIds) {
      await runOpenSpec(["archive", id, "--yes"], repo);
      changes = scopedChanges(repo, head);
      checkOpenSpecTree(openspec);
      assertArchived(openspec, id);
    }
  }
  const { repaired, warnings } = repairPromotedSpecs(repo, head, changes, stringify);
  if (!skipOpenSpecCli) await runOpenSpec(["validate", "--all", "--strict"], repo);
  await validateMetadata({ root: repo, requireIssue: true });
  scopedChanges(repo, head);
  return { ok: true, changeIds, repaired, skippedOpenSpecCli: skipOpenSpecCli, warnings };
}

async function main(args) {
  const { values } = parseArgs({ args, options: {
    help: { type: "boolean" },
    repo: { type: "string" },
    "change-id": { type: "string", multiple: true },
    "skip-openspec-cli": { type: "boolean" },
    json: { type: "boolean" },
  } });
  if (values.help) {
    console.log("Usage: node scripts/archive-change.mjs --change-id NAME [--change-id NAME ...] [--repo PATH] [--skip-openspec-cli] [--json]\n" +
      "       --repo defaults to the current working directory.");
    return;
  }
  const result = await archiveChanges({
    repo: values.repo ?? process.cwd(), changeIds: values["change-id"], skipOpenSpecCli: values["skip-openspec-cli"],
  });
  console.log(values.json ? JSON.stringify(result) : result.skippedOpenSpecCli
    ? "Validated the existing OpenSpec diff"
    : `Archived and validated: ${result.changeIds.join(", ")}`);
  if (!values.json) for (const warning of result.warnings) {
    console.error(`${warning.spec}: ${warning.bytes} UTF-8 bytes (headroom warning at ${warning.threshold}); consider splitting the capability by domain`);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    console.error(process.argv.includes("--json") ? JSON.stringify({ ok: false, error: error.message }) : error.message);
    process.exitCode = 1;
  });
}
