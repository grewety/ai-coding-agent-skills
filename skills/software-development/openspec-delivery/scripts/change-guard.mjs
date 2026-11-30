#!/usr/bin/env node
// Read-only committed OpenSpec evidence checks. Not a lock or execution attestation.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, opendirSync, readSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { gitEnvironment, inspectAttributeFree, inspectImmutableStore, inspectSimpleRoot } from "./git-environment.mjs";
import { directReviewAdopted, readLowTouchPolicy, readReviewProofLevel } from "./low-touch-policy.mjs";
import { planningBudget, planningLayout, planningLimits, safePlanningPath } from "./planning-inventory.mjs";
import { readBounded, sha256, stableJson, verifyGateRun } from "./evidence-retention.mjs";
import { goalContractIdentity, readGoalContract, withinScope } from "./delivery-control.mjs";

const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const decode = (bytes, message) => {
  try { return decoder.decode(bytes); } catch { throw new Error(message); }
};
const text = (value) => typeof value === "string" && value.trim().length > 0;

const childEnv = () => gitEnvironment(process.env);
const MAX_EVIDENCE_BYTES = 1024 * 1024;
const MAX_CLOSURE_COMMITS = 200;

// Git subprocesses disable replacement objects, fsmonitor and hooks.
const immutableReads = new Map();
let immutableBytes = 0;
function rememberImmutable(key, bytes) {
  if (!key || bytes.length > 8 * 1024 * 1024) return;
  if (immutableReads.has(key)) immutableBytes -= immutableReads.get(key).length;
  immutableReads.delete(key); immutableReads.set(key, Buffer.from(bytes)); immutableBytes += bytes.length;
  while (immutableReads.size > 4096 || immutableBytes > 32 * 1024 * 1024) {
    const oldest = immutableReads.keys().next().value; immutableBytes -= immutableReads.get(oldest).length; immutableReads.delete(oldest);
  }
}
const fullOid = value => /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value ?? "");
function immutableArgs(args) {
  if (args[0] === "cat-file" && ["-s", "blob"].includes(args[1]) && args.length === 3) return fullOid(args[2]);
  if (args[0] === "rev-parse" && args.length === 3 && args[1] === "--verify") return /^(?:[a-f0-9]{40}|[a-f0-9]{64})\^\{commit\}$/.test(args[2]);
  if (args[0] === "rev-parse" && args.length === 2) return /^(?:[a-f0-9]{40}|[a-f0-9]{64})\^\{tree\}$/.test(args[1]);
  if (args[0] === "ls-tree") { const index = args.indexOf("--full-tree"); return index > 0 && fullOid(args[index + 1]); }
  if (args[0] === "merge-base" && args[1] === "--is-ancestor" && args.length === 4) return fullOid(args[2]) && fullOid(args[3]);
  if (args[0] === "diff-tree" && args.slice(1, 6).join(" ") === "--no-commit-id --no-renames --name-only -r -z" && args.length === 8) return fullOid(args[6]) && fullOid(args[7]);
  if (args[0] === "rev-list") {
    const revision = args.at(-1);
    return (args.length === 5 && args.slice(1, 4).join(" ") === "--parents -n 1" && fullOid(revision)) ||
      ([2, 4].includes(args.length) && /^(?:[a-f0-9]{40}|[a-f0-9]{64})\.\.(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(revision) &&
        (args.length === 2 || args[1] === "--reverse" && args[2] === "--max-count=17"));
  }
  return false;
}
const runGit = (repo, maxBuffer, args) => {
  const env = childEnv(); // Refuse forbidden environment names on every call.
  const store = immutableArgs(args) && inspectImmutableStore(repo, env);
  const key = store && `${store.key}\0${JSON.stringify(args)}`;
  if (key && immutableReads.has(key)) {
    const bytes = immutableReads.get(key);
    immutableReads.delete(key); immutableReads.set(key, bytes);
    if (bytes.length > maxBuffer) { const error = new Error("Git output exceeds its bound"); error.code = "ENOBUFS"; throw error; }
    return Buffer.from(bytes);
  }
  const result = execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, ...args], { env, stdio: ["ignore", "pipe", "pipe"], maxBuffer });
  if (key && inspectImmutableStore(repo, env)?.key === store.key) rememberImmutable(key, result);
  return result;
};
function prefetchBlobs(repo, oids, sizes) {
  const env = childEnv();
  const store = inspectImmutableStore(repo, env);
  if (!store) return;
  const pending = [...new Set(oids)].filter(oid => fullOid(oid) && !immutableReads.has(`${store.key}\0${JSON.stringify(["cat-file", "blob", oid])}`));
  if (pending.length < 2) return;
  const limit = pending.reduce((sum, oid) => sum + sizes.get(oid) + 128, 0);
  requireThat(Number.isSafeInteger(limit) && limit <= planningLimits.bytes + pending.length * 128, "Planning batch limit exceeded");
  const output = execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, "cat-file", "--batch"],
    { env, input: Buffer.from(pending.join("\n") + "\n"), maxBuffer: limit, stdio: ["pipe", "pipe", "pipe"] });
  if (inspectImmutableStore(repo, env)?.key !== store.key) return;
  let position = 0;
  for (const oid of pending) {
    const end = output.indexOf(10, position);
    requireThat(end >= 0, "Malformed Git batch header");
    const expected = sizes.get(oid);
    requireThat(output.toString("ascii", position, end) === `${oid} blob ${expected}`, "Git batch object identity differs");
    position = end + 1;
    requireThat(position + expected < output.length && output[position + expected] === 10, "Incomplete Git batch object");
    const slice = output.subarray(position, position + expected);
    requireThat(createHash(oid.length === 40 ? "sha1" : "sha256").update(`blob ${expected}\0`).update(slice).digest("hex") === oid, "Git batch object content differs");
    rememberImmutable(`${store.key}\0${JSON.stringify(["cat-file", "blob", oid])}`, slice);
    position += expected + 1;
  }
  requireThat(position === output.length, "Unexpected Git batch output");
}
function prefetchSizes(repo, entries) {
  const env = childEnv();
  const store = inspectImmutableStore(repo, env);
  if (!store) return;
  const oids = [...new Set(entries.filter(entry => entry.type === "blob" && fullOid(entry.oid)).map(entry => entry.oid))]
    .filter(oid => !immutableReads.has(`${store.key}\0${JSON.stringify(["cat-file", "-s", oid])}`));
  if (oids.length < 2 || oids.length > planningLimits.files) return;
  const bytes = execFileSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-C", repo, "cat-file", "--batch-check"],
    { env, input: Buffer.from(oids.join("\n") + "\n"), maxBuffer: oids.length * 128, stdio: ["pipe", "pipe", "pipe"] });
  if (inspectImmutableStore(repo, env)?.key !== store.key) return;
  const lines = decode(bytes, "Git output is not valid UTF-8").trimEnd().split("\n");
  requireThat(lines.length === oids.length, "Malformed Git batch inventory");
  for (const [index, oid] of oids.entries()) {
    const match = /^([a-f0-9]+) blob (\d+)$/.exec(lines[index]);
    requireThat(match && match[1] === oid && Number.isSafeInteger(Number(match[2])), "Invalid Git batch object");
    rememberImmutable(`${store.key}\0${JSON.stringify(["cat-file", "-s", oid])}`, Buffer.from(`${match[2]}\n`));
  }
}
const gitBytes = (repo, ...args) => runGit(repo, 64 * 1024 * 1024, args);
const git = (repo, ...args) => decode(gitBytes(repo, ...args), "Git output is not valid UTF-8");

export function commit(repo, value) {
  // The simple-store inspection admits only format-0 repositories without
  // extensions; all other layouts ask Git live for their object format.
  const length = inspectImmutableStore(repo, childEnv()) ? 40 : git(repo, "rev-parse", "--show-object-format").trim() === "sha256" ? 64 : 40;
  requireThat(typeof value === "string" && new RegExp(`^[a-f0-9]{${length}}$`).test(value), "Expected a full literal commit SHA");
  requireThat(git(repo, "rev-parse", "--verify", `${value}^{commit}`).trim() === value, "Commit identity mismatch");
  return value;
}
function topology(repo) {
  requireThat(!git(repo, "for-each-ref", "--format=%(refname)", "refs/replace/").trim(), "Git replace refs are unsupported; preserve work and use an unmodified object graph");
  const grafts = path.resolve(repo, git(repo, "rev-parse", "--git-path", "info/grafts").trim());
  let bytes;
  try { bytes = readFileSync(grafts); }
  catch (error) { requireThat(error.code === "ENOENT", "Git graft file is unreadable"); }
  requireThat(!bytes || !bytes.toString("utf8").trim(), "Git graft files are unsupported; preserve work and use an unmodified object graph");
}
export function ancestor(repo, older, newer) {
  try { git(repo, "merge-base", "--is-ancestor", older, newer); }
  catch { throw new Error("Required commit ancestry is absent; preserve work"); }
}
function entries(repo, ref, paths, shallow = false) {
  let output;
  try {
    output = paths ? decode(runGit(repo, planningLimits.outputBytes,
      ["ls-tree", ...(shallow ? [] : ["-r", "-t"]), "-z", "--full-tree", ref, "--", ...paths]), "Git output is not valid UTF-8")
      : git(repo, "ls-tree", "-r", "-z", "--full-tree", ref);
  } catch (error) {
    if (paths && error.code === "ENOBUFS") throw new Error("Planning inventory output limit exceeded");
    throw error;
  }
  const tree = new Map();
  for (const line of output.split("\0").filter(Boolean)) {
    const separator = line.indexOf("\t");
    requireThat(separator > 0, "Malformed tree entry");
    const [mode, type, oid] = line.slice(0, separator).split(" ");
    requireThat(/^[0-7]{6}$/.test(mode ?? "") && /^[a-f0-9]{40,64}$/.test(oid ?? ""), "Malformed tree entry");
    const file = line.slice(separator + 1);
    requireThat(!tree.has(file), "Duplicate Git planning path");
    tree.set(file, { mode, type, oid });
  }
  return tree;
}
function customPlanningTree(repo, ref, layout, budget) {
  const tree = entries(repo, ref, ["openspec/config.yaml", layout.directory], true);
  function visit(prefix, entry) {
    requireThat(entry?.type === "tree", `Planning directory is not regular: ${prefix}`);
    budget.add(prefix, null);
    for (const [basename, child] of entries(repo, entry.oid, [], true)) {
      budget.visit();
      requireThat(!basename.includes("/") && safePlanningPath(basename), "Unsafe Git planning tree entry");
      const file = prefix + "/" + basename;
      if (!layout.includes(file)) continue;
      requireThat(!tree.has(file), "Duplicate Git planning path");
      tree.set(file, child);
      if (child.type === "tree" && !layout.required.includes(file)) visit(file, child);
    }
  }
  visit(layout.directory, tree.get(layout.directory));
  return tree;
}

function root(change) {
  return `${planningLayout(change).directory}/`;
}
function archivePattern(change) {
  return new RegExp(`^openspec/changes/archive/\\d{4}-\\d{2}-\\d{2}-${change}/`);
}
const fenceMark = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const indentedCode = /^(?: {4,}|\t)/;
const bulletList = /^(?:[-*+]|\d{1,9}[.)])[ \t]+\[/;

// Strict task grammar excludes code and comments and rejects ambiguity.
function taskLines(source) {
  const bom = source.startsWith("\ufeff") ? "\ufeff" : "";
  source = source.slice(bom.length);
  const tasks = [];
  let fence = null;
  let comment = false;
  let offset = bom.length;
  const normalized = (source.match(/[^\n]*\n|[^\n]+$/g) ?? []).map((line) => {
    const start = offset;
    offset += line.length;
    const body = line.replace(/\r?\n$/, "");
    const eol = line.slice(body.length);
    const quote = /^(?: {0,3}> ?)*/.exec(body)[0];
    const content = body.slice(quote.length);
    if (fence) {
      const close = fenceMark.exec(content);
      if (close && close[2][0] === fence[0] && close[2].length >= fence.length && !close[3].trim()) fence = null;
      return line;
    }
    const mark = fenceMark.exec(content);
    if (mark && !(mark[2][0] === "`" && mark[3].includes("`"))) { fence = mark[2]; return line; }
    if (comment) { if (content.includes("-->")) comment = false; return line; }
    if (content.startsWith("<!--")) { comment = !content.slice(4).includes("-->"); return line; }
    requireThat(!(indentedCode.test(content) && bulletList.test(content.trimStart())), "Ambiguous indented task line; task items must start at no more than three spaces");
    const task = /^( {0,3})([-*+]|\d{1,9}[.)])([ \t]+)\[([^\]]*)\](.*)$/.exec(content);
    if (!task) return line;
    const state = task[4];
    const rest = task[5];
    if (!/^[ xX]$/.test(state)) {
      // Explicit Markdown links are ordinary list text, not task checkboxes.
      if (state.trim().length > 1 && /^[([]/.test(rest)) return line;
      throw new Error("Unknown task checkbox state");
    }
    requireThat(rest === "" || /^[ \t]/.test(rest), "Task text requires whitespace after the checkbox");
    const id = /^[ \t]+(\d+\.\d+)(?:[ \t]|$)/.exec(rest)?.[1] ?? null;
    tasks.push({ id, checked: state.toLowerCase() === "x", state, offset: start + quote.length + task[1].length + task[2].length + task[3].length + 1 });
    return `${quote}${task[1]}${task[2]}${task[3]}[ ]${rest}${eol}`;
  }).join("");
  requireThat(!fence, "Unclosed Markdown fence in task file");
  requireThat(!comment, "Unclosed HTML comment in task file");
  requireThat(tasks.length > 0, "Expected at least one real OpenSpec task");
  return { normalized: bom + normalized, complete: tasks.every(({ checked }) => checked), count: tasks.length, states: tasks };
}
export function planning(repo, ref, change, custom = false) {
  const layout = planningLayout(change, custom);
  const taskPath = `${layout.directory}/tasks.md`;
  const budget = planningBudget(custom);
  const tree = custom ? customPlanningTree(repo, ref, layout, budget) :
    entries(repo, ref, [...layout.required, layout.design, layout.specs]);
  for (const file of layout.required) requireThat(tree.has(file), `Missing planning file: ${file}`);
  prefetchSizes(repo, [...tree].filter(([file]) => layout.includes(file)).map(([, entry]) => entry));
  const sizes = new Map();
  for (const [file, entry] of tree) {
    if (custom && entry.type === "tree" && !layout.required.includes(file)) continue; // Charged during traversal.
    if (!custom && (file === layout.specs || entry.type === "tree" && file.startsWith(`${layout.specs}/`))) {
      requireThat(entry.type === "tree", `Planning specs must be a directory: ${file}`);
      budget.add(file, null);
    } else if (layout.includes(file)) {
      requireThat(entry.type === "blob" && ["100644", "100755"].includes(entry.mode), `Planning inputs must be regular files: ${file}`);
      const size = Number(git(repo, "cat-file", "-s", entry.oid).trim());
      budget.add(file, size);
      sizes.set(file, size);
    }
  }
  prefetchBlobs(repo, [...sizes.keys()].map(file => tree.get(file).oid),
    new Map([...sizes].map(([file, size]) => [tree.get(file).oid, size])));
  // Preserve the original normalized Task-Guided digest framing.
  const hash = createHash("sha256");
  const inputs = {};
  const modes = {};
  let tasks;
  for (const file of [...sizes.keys()].sort()) {
    const entry = tree.get(file);
    let bytes = runGit(repo, sizes.get(file) + 1, ["cat-file", "blob", entry.oid]);
    requireThat(bytes.length === sizes.get(file), `Incomplete planning input: ${file}`);
    modes[file] = entry.mode;
    inputs[file] = createHash("sha256").update(bytes).digest("hex");
    const source = !custom || file === taskPath ? decode(bytes, `Planning input is not valid UTF-8: ${file}`) : null;
    if (file === taskPath) {
      tasks = taskLines(source);
      bytes = Buffer.from(tasks.normalized, "utf8");
    }
    hash.update(JSON.stringify([file, entry.mode, bytes.length]));
    hash.update(Buffer.from([0]));
    hash.update(bytes);
    hash.update(Buffer.from([0]));
  }
  return { digest: hash.digest("hex"), complete: tasks.complete, taskCount: tasks.count, taskStates: tasks.states.map(({ id, checked }) => ({ id, checked })),
    normalizedTasksSha256: createHash("sha256").update(tasks.normalized).digest("hex"), inputs, inventory: budget.totals(), ...(custom ? { customPlanning: true, modes } : {}) };
}

function lstatOptional(file) {
  try { return lstatSync(file); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

export function planningWorktree(repo, change, custom = false) {
  repository(repo);
  const layout = planningLayout(change, custom);
  const prefix = `${layout.directory}/`;
  const budget = planningBudget(custom);
  const dirs = new Map();
  const recordDirectory = (file, info) => {
    const old = dirs.get(file);
    if (old) requireThat(old.dev === info.dev && old.ino === info.ino && old.mtimeMs === info.mtimeMs &&
      old.ctimeMs === info.ctimeMs, `Planning directory changed during inventory: ${file}`);
    else dirs.set(file, info);
  };
  const inspect = (relative) => {
    let current = repo;
    const parts = relative.split("/");
    for (const [index, part] of parts.entries()) {
      current = path.join(current, part);
      const info = lstatSync(current);
      requireThat(!info.isSymbolicLink(), `Planning symlink is unsupported: ${relative}`);
      if (index < parts.length - 1) {
        requireThat(info.isDirectory(), `Planning parent must be a directory: ${relative}`);
        recordDirectory(current, info);
      } else return info;
    }
  };
  const optional = (relative) => {
    try { return inspect(relative); }
    catch (error) { if (error.code === "ENOENT") return null; throw error; }
  };
  const files = new Map();
  const add = (file, info) => {
    requireThat(info.isFile() && (!custom || info.nlink === 1), `Planning input must be a bounded regular file: ${file}`);
    budget.add(file, info.size);
    files.set(file, info);
  };
  for (const file of layout.required) add(file, inspect(file));
  const design = custom ? null : optional(layout.design);
  if (design) add(layout.design, design);
  const walk = (relative) => {
    if (custom && relative !== layout.directory && !layout.includes(relative)) return;
    const info = inspect(relative);
    if (!info.isDirectory()) {
      if (!files.has(relative)) add(relative, info);
      return;
    }
    requireThat(!layout.required.includes(relative), "Expected regular native planning file");
    requireThat(!custom || !lstatOptional(path.join(repo, relative, ".git")), "Nested Git repositories are unsupported planning inputs");
    budget.add(relative, null);
    recordDirectory(path.join(repo, relative), info);
    const handle = opendirSync(path.join(repo, relative), { encoding: "buffer" });
    try {
      for (let entry; (entry = handle.readSync());) {
        if (custom) budget.visit();
        walk(`${relative}/${decode(entry.name, "Planning path is not valid UTF-8")}`);
      }
    } finally { handle.closeSync(); }
  };
  const specs = custom ? null : optional(layout.specs);
  if (custom) {
    walk(layout.directory);
  } else if (specs) {
    requireThat(specs.isDirectory(), "Planning specs must be a directory");
    walk(layout.specs);
  }
  const inputs = {};
  const modes = {};
  let taskCount;
  let normalizedTasksSha256;
  for (const file of [...files.keys()].sort()) {
    const before = files.get(file);
    const descriptor = openSync(path.join(repo, file),
      constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0));
    try {
      const info = fstatSync(descriptor);
      requireThat(info.isFile() && info.size === before.size && info.dev === before.dev && info.ino === before.ino &&
        info.mtimeMs === before.mtimeMs && info.ctimeMs === before.ctimeMs, `Planning input changed during open: ${file}`);
      const buffer = Buffer.alloc(info.size + 1);
      let total = 0;
      while (total < buffer.length) {
        const length = readSync(descriptor, buffer, total, buffer.length - total, null);
        if (!length) break;
        total += length;
      }
      const after = fstatSync(descriptor);
      requireThat(total === info.size && after.mtimeMs === info.mtimeMs && after.ctimeMs === info.ctimeMs, `Planning input changed during read: ${file}`);
      const bytes = buffer.subarray(0, total);
      if (!custom || file === `${prefix}tasks.md`) {
        const source = decode(bytes, `Planning input is not valid UTF-8: ${file}`);
        if (file === `${prefix}tasks.md`) {
          const tasks = taskLines(source);
          taskCount = tasks.count;
          normalizedTasksSha256 = sha256(tasks.normalized);
        }
      }
      modes[file] = info.mode & 0o100 ? "100755" : "100644";
      inputs[file] = createHash("sha256").update(bytes).digest("hex");
    } finally { closeSync(descriptor); }
  }
  for (const [relative, before] of files) {
    const after = inspect(relative);
    requireThat(after.dev === before.dev && after.ino === before.ino && after.size === before.size &&
      after.mtimeMs === before.mtimeMs && after.ctimeMs === before.ctimeMs, `Planning input changed during inventory: ${relative}`);
  }
  for (const dir of dirs.keys()) recordDirectory(dir, lstatSync(dir));
  return { ok: true, change, inputs, inventory: budget.totals(), taskCount, ...(custom ? { customPlanning: true, modes, normalizedTasksSha256 } : {}) };
}
export function repository(repo) {
  if (inspectSimpleRoot(repo, childEnv())) return;
  requireThat(path.isAbsolute(repo) && realpathSync(repo) === repo &&
    repo === realpathSync(git(repo, "rev-parse", "--show-toplevel").trim()), "Expected an absolute canonical repository-root path");
  if (inspectImmutableStore(repo, childEnv())) return;
  topology(repo);
}
export function checkoutObservation(repo, head, { detached = false, generated = [] } = {}) {
  repository(repo);
  commit(repo, head);
  requireThat(git(repo, "rev-parse", "HEAD").trim() === head, "Checkout HEAD changed");
  const branch = git(repo, "rev-parse", "--symbolic-full-name", "HEAD").trim();
  requireThat(detached ? branch === "HEAD" : branch.startsWith("refs/heads/"), detached ? "Expected a detached gate checkout" : "Expected an attached branch");
  requireThat(Array.isArray(generated) && generated.every(safePlanningPath), "Invalid generated output paths");
  const raw = git(repo, "status", "--porcelain=v1", "-z", "--untracked-files=all", "--ignored=matching", "--ignore-submodules=none");
  const ignoredGenerated = [];
  for (const entry of raw.split("\0").filter(Boolean)) {
    requireThat(entry.startsWith("!! "), "Dirty checkout; preserve uncommitted work");
    const relative = entry.slice(3).replace(/\/$/, "");
    requireThat(generated.some((root) => relative === root || relative.startsWith(`${root}/`)),
      `Dirty checkout; unclassified ignored input: ${relative}`);
    const file = path.join(repo, relative);
    requireThat(safePlanningPath(relative) && realpathSync(file) === file && !lstatSync(file).isSymbolicLink(),
      `Dirty checkout; unsafe generated path: ${relative}`);
    ignoredGenerated.push(relative);
  }
  // Hidden index flags can suppress tracked changes in status.
  const index = git(repo, "ls-files", "-v", "-z").split("\0").filter(Boolean);
  requireThat(index.every((entry) => entry.startsWith("H ")), "Dirty checkout; unsupported Git index entries or flags");
  return { head, tree: git(repo, "rev-parse", `${head}^{tree}`).trim(), ignoredGenerated: ignoredGenerated.sort() };
}

export function standaloneCheckoutObservation(repo, head) {
  const metadata = path.join(repo, ".git");
  const root = lstatSync(repo);
  const gitDir = lstatSync(metadata, { throwIfNoEntry: false });
  requireThat(root.isDirectory() && realpathSync(repo) === repo && gitDir?.isDirectory() && realpathSync(metadata) === metadata &&
    git(repo, "rev-parse", "--show-toplevel").trim() === repo &&
    git(repo, "rev-parse", "--absolute-git-dir").trim() === metadata &&
    git(repo, "rev-parse", "--path-format=absolute", "--git-common-dir").trim() === metadata,
  "Expected a standalone detached clone with its own Git directory");
  for (const name of ["objects", "objects/info", "objects/pack", "refs", "HEAD", "index", "config"]) {
    const file = path.join(metadata, name);
    const stat = lstatSync(file, { throwIfNoEntry: false });
    requireThat(!stat || !stat.isSymbolicLink() && realpathSync(file) === file,
      "Harness clone aliases external Git metadata or objects");
  }
  for (const name of ["commondir", "worktrees", "objects/info/alternates", "objects/info/http-alternates"]) {
    requireThat(!lstatSync(path.join(metadata, name), { throwIfNoEntry: false }),
      "Harness clone shares external Git metadata or objects");
  }
  const checkout = checkoutObservation(repo, head, { detached: true });
  return { ...checkout, root: [root.dev, root.ino], gitDir: [gitDir.dev, gitDir.ino] };
}
function clean(repo, head, requireBranch = true) {
  const detached = !requireBranch && git(repo, "rev-parse", "--symbolic-full-name", "HEAD").trim() === "HEAD";
  checkoutObservation(repo, head, { detached: !requireBranch && detached });
}
export function goalSnapshot(repo, ref, change, policyRevision, snapshot = planning(repo, ref, change, Boolean(integratedPolicyContext(repo, policyRevision, policyRevision).lowTouch))) {
  const proposal = `${root(change)}proposal.md`;
  const contract = readGoalContract(committedDocument(repo, ref, proposal));
  const { inputs: hashes, taskCount, customPlanning, modes, normalizedTasksSha256 } = snapshot;
  const inputs = { contract, inputs: hashes, taskCount, ...(customPlanning ? { customPlanning, modes, normalizedTasksSha256 } : {}) };
  return { ...inputs, digest: goalContractIdentity({ change, policyRevision, ...inputs }) };
}

// This digest does not change existing approval or evidence bindings.
export function goalContractContentDigest(repo, ref, change, policyRevision, target) {
  const policy = integratedPolicyContext(repo, policyRevision, target);
  requireThat(policy.ok && policy.goalFirstOptIn, "Content identity requires verified integrated Goal-First policy");
  ancestor(repo, policyRevision, ref);
  const snapshot = planning(repo, ref, change, Boolean(policy.lowTouch));
  const goal = goalSnapshot(repo, ref, change, policyRevision, snapshot);
  const layout = planningLayout(change);
  const proposal = `${layout.directory}/proposal.md`;
  const task = `${layout.directory}/tasks.md`;
  const paths = Object.keys(snapshot.inputs).filter((file) => file === proposal || file === task ||
    file.startsWith(`${layout.specs}/`)).sort();
  requireThat(paths.includes(proposal) && paths.includes(task) && paths.some((file) => file.startsWith(`${layout.specs}/`)),
    "Incomplete Goal Contract content inventory");
  const tree = entries(repo, ref, paths);
  const files = paths.map((file) => {
    const entry = tree.get(file);
    requireThat(entry?.type === "blob" && ["100644", "100755"].includes(entry.mode), "Invalid Goal Contract content file");
    return { path: file, mode: entry.mode, sha256: file === task ? snapshot.normalizedTasksSha256 : snapshot.inputs[file] };
  });
  const { contract } = goal;
  return sha256(stableJson({ domain: "openspec-goal-contract-content-v1", change, files, contract,
    policy: { goalFirstOptIn: policy.goalFirstOptIn, delegatedRuntime: policy.delegatedRuntime,
      proposeToFreeze: policy.proposeToFreeze, lowTouch: policy.lowTouch ?? null,
      directReviewer: policy.directReviewer ?? false, proofLevel: policy.proofLevel ?? null, markers: policy.contractMarkers } }));
}
export function committedDocument(repo, ref, file) {
  requireThat(safePlanningPath(file), "Invalid committed document path");
  const entry = entries(repo, ref, [file]).get(file);
  requireThat(entry?.type === "blob" && ["100644", "100755"].includes(entry.mode), `Missing or non-regular committed document: ${file}`);
  const size = Number(git(repo, "cat-file", "-s", entry.oid));
  requireThat(Number.isSafeInteger(size) && size >= 0 && size <= planningLimits.fileBytes, `Committed document too large: ${file}`);
  return decode(runGit(repo, size + 1, ["cat-file", "blob", entry.oid]), `Invalid UTF-8: ${file}`);
}
export function changedFiles(repo, before, after) {
  return git(repo, "diff-tree", "--no-commit-id", "--no-renames", "--name-only", "-r", "-z", before, after).split("\0").filter(Boolean).sort();
}

// The review reads every edge patch, including changes invisible in the final net diff.
export function prFixRange(repo, reviewedAncestor, head, acceptanceChild) {
  repository(repo);
  commit(repo, reviewedAncestor);
  commit(repo, head);
  ancestor(repo, reviewedAncestor, head);
  const fixBase = acceptanceChild ?? reviewedAncestor;
  if (acceptanceChild !== undefined) {
    commit(repo, acceptanceChild);
    requireThat(samePaths([reviewedAncestor], commitParents(repo, acceptanceChild)) &&
      samePaths([acceptanceChild], commitParents(repo, head)), "Targeted PR-fix requires exactly the acceptance child and one fix commit");
  }
  const revisions = git(repo, "rev-list", "--reverse", "--max-count=17", `${fixBase}..${head}`).trim().split(/\s+/);
  requireThat(revisions.length > 0 && revisions.length <= 16 && revisions.at(-1) === head, "Unbounded or empty PR-fix ancestry");
  let previous = fixBase;
  let bytes = 0;
  const edges = revisions.map((revision) => {
    const parents = commitParents(repo, revision);
    requireThat(parents.length === 1 && parents[0] === previous, "Ambiguous PR-fix ancestry");
    const files = changedFiles(repo, previous, revision);
    requireThat(files.length > 0 && files.length <= 256 && files.every(safePlanningPath), "Unsafe or empty PR-fix edge");
    const args = ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames",
      "--no-relative", "--diff-algorithm=myers", "--no-indent-heuristic", "--full-index",
      "--src-prefix=a/", "--dst-prefix=b/", "--unified=3", previous, revision, "--"];
    let before, after, store;
    if (fullOid(previous) && fullOid(revision) && inspectImmutableStore(repo, childEnv())) {
      try { before = entries(repo, previous); after = entries(repo, revision); store = inspectAttributeFree(repo, childEnv(), before, after); }
      catch { /* Unusual inventories retain the original live Git diff path. */ }
    }
    const key = store && `${store.key}\0${JSON.stringify(args)}`;
    const output = key && immutableReads.has(key) ? Buffer.from(immutableReads.get(key)) : runGit(repo, 65536, args);
    if (store && inspectAttributeFree(repo, childEnv(), before, after)?.key === store.key) rememberImmutable(key, output);
    const patch = decode(output, "Invalid PR-fix patch encoding");
    bytes += Buffer.byteLength(patch);
    requireThat(bytes <= 65536 && !/^Binary files .* differ$/m.test(patch), "PR-fix patches exceed the review boundary");
    previous = revision;
    return { revision, files, patch };
  });
  const files = changedFiles(repo, fixBase, head);
  requireThat(files.length > 0 && samePaths(files, edges.flatMap((edge) => edge.files)), "PR-fix edges escape the final fix scope");
  if (acceptanceChild !== undefined) {
    requireThat(files.length <= 3, "Targeted PR-fix requires one to three modified files");
    const before = committedPostimages(repo, fixBase, files);
    const after = committedPostimages(repo, head, files);
    requireThat(files.every((file) => before[file] && after[file] && before[file].mode === after[file].mode &&
      before[file].oid !== after[file].oid), "Targeted PR-fix cannot change file mode or topology");
  }
  return { reviewedAncestor, ...(acceptanceChild === undefined ? {} : { acceptanceChild }), head, files, edges };
}
function samePaths(files, all) {
  return JSON.stringify(files) === JSON.stringify([...new Set(all)].sort());
}

export function committedPostimages(repo, head, paths) {
  requireThat(paths.length <= 512 && paths.every(safePlanningPath), "Unsafe postimage inventory");
  if (!paths.length) return {};
  const tree = entries(repo, head, paths.map((file) => `:(literal)${file}`));
  return Object.fromEntries(paths.map((file) => {
    const entry = tree.get(file);
    requireThat(!entry || entry.type === "blob" && ["100644", "100755"].includes(entry.mode), "Non-regular postimage");
    return [file, entry ? { mode: entry.mode, oid: entry.oid } : null];
  }));
}

export function committedOutputHashes(repo, ref, paths, maxBytes) {
  if (!paths.length) return {};
  requireThat(paths.every(safePlanningPath), "Unsafe committed output path");
  const tree = entries(repo, ref, paths);
  return Object.fromEntries(paths.map((file) => {
    const entry = tree.get(file);
    if (!entry) return [file, null];
    requireThat(entry.type === "blob" && ["100644", "100755"].includes(entry.mode), "Non-regular committed worker output");
    return [file, sha256(runGit(repo, maxBytes, ["cat-file", "blob", entry.oid]))];
  }));
}

export function candidate(o, requireCheckout = true) {
  repository(o.repo);
  const base = commit(o.repo, o.base);
  const head = commit(o.repo, o.head);
  const plan = commit(o.repo, o.plan);
  const mode = o.mode ?? "task-guided";
  requireThat(["goal-first", "task-guided"].includes(mode), "Unknown candidate mode");
  root(o.change);
  ancestor(o.repo, base, head);
  ancestor(o.repo, plan, head);
  const parents = o.target ? commitParents(o.repo, plan) : [];
  const context = mode === "goal-first" || o.target && parents.length === 1
    ? policyContext({ repo: o.repo, change: o.change, plan, target: o.target }) : null;
  const custom = Boolean(context?.lowTouch);
  if (custom) {
    requireThat(context.parent === base, "Candidate base differs from the adopting plan parent");
    const prefix = root(o.change);
    requireThat(changedFiles(o.repo, plan, head).every((file) => !file.startsWith(prefix) || file === prefix + "tasks.md"),
      "Candidate changed the frozen planning package outside native task progress");
  }
  const approved = planning(o.repo, plan, o.change, custom);
  const current = planning(o.repo, head, o.change, custom);
  let planDigest = current.digest;
  let gates;
  if (mode === "goal-first") {
    requireThat(context?.goalFirstOptIn && context.parent === base, "Candidate lacks integrated Goal-First policy");
    const goal = goalSnapshot(o.repo, head, o.change, context.parent, current);
    const frozen = goalSnapshot(o.repo, plan, o.change, context.parent, approved);
    requireThat(goal.digest === frozen.digest, "Goal Contract changed after approval");
    requireThat(current.normalizedTasksSha256 === approved.normalizedTasksSha256, "Native outcome task changed after approval");
    const allowed = [...frozen.contract.scope, `${root(o.change)}tasks.md`];
    const outside = changedFiles(o.repo, plan, head).find((file) => !safePlanningPath(file) || !withinScope(file, allowed));
    requireThat(!outside, `Goal Contract scope drift: ${outside}`);
    requireThat(o["expect-plan"] !== undefined, "Goal-First requires an expected contract digest");
    planDigest = goal.digest;
    gates = frozen.contract.gates;
  } else requireThat(current.digest === approved.digest, "Planning content changed after approval");
  requireThat(Boolean(o["gate-run"]) === Boolean(o["gate-run-sha256"]), "Provide both --gate-run and --gate-run-sha256");
  if (o["expect-plan"] !== undefined) requireThat(o["expect-plan"] === planDigest, "Approved plan digest mismatch");
  if (requireCheckout) clean(o.repo, head);
  const tree = git(o.repo, "rev-parse", `${head}^{tree}`).trim();
  if (o["gate-run"]) {
    const options = { implementation: o.repo, head, tree, mode, plan, planDigest, change: o.change, gates };
    const bytes = readBounded(o["gate-run"]);
    requireThat(sha256(bytes) === o["gate-run-sha256"], "Retained gate evidence file identity mismatch");
    const attested = verifyGateRun(JSON.parse(decode(bytes, "Gate evidence is not valid UTF-8")), options);
    requireThat(attested.passed, "Failed exact-SHA disposable gate evidence");
  }
  return { base, head, plan, planDigest, tree, tasksComplete: current.complete, ...(custom ? { customPlanning: true } : {}) };
}
export function proveTaskCompletion(input, reviewedParent, acceptedTaskIds) {
  const { repo, head, change } = input;
  const child = candidate(input, false);
  const parent = candidate({ ...input, head: reviewedParent, "gate-run": undefined, "gate-run-sha256": undefined }, false);
  requireThat(child.customPlanning && parent.planDigest === child.planDigest, "Task completion exception lacks integrated authority or matching plan");
  const parents = commitParents(repo, head);
  requireThat(parents.length === 1 && parents[0] === reviewedParent, "Task completion requires the exact reviewed direct parent");
  const file = root(change) + "tasks.md";
  requireThat(JSON.stringify(changedFiles(repo, reviewedParent, head)) === JSON.stringify([file]),
    "Task completion may change only the native tasks.md");
  requireThat(entries(repo, reviewedParent, [file]).get(file).mode === entries(repo, head, [file]).get(file).mode,
    "Task completion changed the task file mode");
  requireThat(Array.isArray(acceptedTaskIds) && acceptedTaskIds.length && new Set(acceptedTaskIds).size === acceptedTaskIds.length &&
    acceptedTaskIds.every((id) => /^\d+\.\d+$/.test(id)), "Missing or ambiguous accepted native task IDs");
  const before = committedDocument(repo, reviewedParent, file);
  const after = committedDocument(repo, head, file);
  const { states } = taskLines(before);
  requireThat(states.every(({ id }) => id) && new Set(states.map(({ id }) => id)).size === states.length &&
    acceptedTaskIds.every((id) => states.some((task) => task.id === id)), "Ambiguous or unknown native task ID");
  const expected = before.split("");
  const taskIds = [];
  for (const { id, state, offset } of states) {
    if (before[offset] === after[offset]) continue;
    requireThat(state === " " && after[offset] === "x" && acceptedTaskIds.includes(id),
      "Task completion requires a lowercase unchecked-to-checked edit on an accepted native task");
    expected[offset] = "x";
    taskIds.push(id);
  }
  requireThat(taskIds.length && expected.join("") === after, "Task completion contains other byte changes");
  return { reviewedParent, acceptanceChild: head, taskIds };
}

function evidence(file, versions = [1]) {
  const absolute = path.resolve(file);
  const before = lstatSync(absolute);
  requireThat(before.isFile() && !before.isSymbolicLink() && before.size <= MAX_EVIDENCE_BYTES, "Expected a regular bounded evidence JSON file");
  // Read through one descriptor: the path cannot be swapped for a symlink or larger
  // file between inspection and use. O_NOFOLLOW is applied where the platform has it.
  let descriptor;
  try { descriptor = openSync(absolute, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0)); }
  catch { throw new Error("Expected a regular bounded evidence JSON file"); }
  try {
    const info = fstatSync(descriptor);
    requireThat(info.isFile() && info.size <= MAX_EVIDENCE_BYTES && info.dev === before.dev && info.ino === before.ino, "Evidence file changed while it was opened");
    const buffer = Buffer.alloc(info.size + 1);
    let total = 0;
    while (total < buffer.length) {
      const read = readSync(descriptor, buffer, total, buffer.length - total, null);
      if (read === 0) break;
      total += read;
    }
    requireThat(total === info.size, "Evidence file changed while it was read");
    const bytes = buffer.subarray(0, total);
    const source = decode(bytes, "Evidence file is not valid UTF-8");
    let value;
    try { value = JSON.parse(source); } catch { throw new Error("Evidence file is not valid JSON"); }
    requireThat(value && typeof value === "object" && !Array.isArray(value) && versions.includes(value.schemaVersion), "Unsupported evidence schema");
    return { value, bytes, sha256: createHash("sha256").update(bytes).digest("hex") };
  } finally { closeSync(descriptor); }
}
function identity(value, o) {
  requireThat(o.allowIssueAbsent === true && o.issue === null ||
    /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/issues\/[1-9][0-9]*$/.test(o.issue ?? ""), "Expected a canonical GitHub issue URL");
  requireThat(value.change === o.change && value.issueUrl === o.issue, "Evidence change/issue identity mismatch");
}
function gates(value, ref) {
  requireThat(Array.isArray(value) && value.length > 0, "Missing executed gate evidence");
  for (const gate of value) requireThat(gate && text(gate.command) && gate.commit === ref && gate.exitCode === 0 && text(gate.evidence), "Failed, missing or wrong-revision gate evidence");
}
function review(value, snapshot, o) {
  requireThat(value && typeof value === "object", "Missing review evidence");
  requireThat(value.schemaVersion === 1, "Unsupported review schema");
  identity(value, o);
  requireThat(value.head === snapshot.head && value.planDigest === snapshot.planDigest, "Review names a stale candidate or plan");
  requireThat(value.verdict === "pass" && Array.isArray(value.findings) && value.findings.length === 0, "Unresolved review findings");
  requireThat(text(value.reviewer) && text(value.reference), "Missing independent review references");
  if (!o.directGates) gates(value.gates, snapshot.head);
}
const sameEntry = (a, b) => Boolean(a && b && a.oid === b.oid && a.mode === b.mode && a.type === b.type);
const isEvidence = (relative) => relative.startsWith("evidence/") && /\.(?:json|md|txt|log)$/.test(relative);
const isRegular = (entry) => entry?.mode === "100644" && entry.type === "blob";
function archivesIn(tree, change) {
  const pattern = archivePattern(change);
  return [...new Set([...tree.keys()].filter((file) => pattern.test(file)).map((file) => file.match(pattern)[0]))];
}
// One commit edge may only add new evidence or move the package into one archive.
function delta(before, after, change, label) {
  const active = root(change);
  const pattern = archivePattern(change);
  for (const file of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(file);
    const current = after.get(file);
    if (sameEntry(old, current)) continue;
    const reject = () => { throw new Error(`Unverified target content: ${file} (${label})`); };
    if (file.startsWith(active)) {
      const relative = file.slice(active.length);
      if (!current) {
        requireThat(archivesIn(after, change).some((prefix) => sameEntry(old, after.get(prefix + relative))), `Unverified target content: ${file} (${label})`);
        continue;
      }
      requireThat(!old && isRegular(current) && isEvidence(relative), `Unverified target content: ${file} (${label})`);
      continue;
    }
    const archive = pattern.test(file) ? file.match(pattern)[0] : null;
    if (!archive) reject();
    const relative = file.slice(archive.length);
    requireThat(!old, `Unverified target content: ${file} (${label})`);
    requireThat((isRegular(current) && isEvidence(relative)) || sameEntry(current, before.get(active + relative)), `Unverified target content: ${file} (${label})`);
  }
}
// Check every in-range closure edge, not only the net diff.
function fresh(repo, verified, target, change, limit) {
  const commits = git(repo, "rev-list", `${verified}..${target}`).trim().split("\n").filter(Boolean);
  requireThat(commits.length <= limit, `Closure history is too large to verify (${commits.length} commits > ${limit})`);
  const known = new Set([verified, ...commits]);
  const trees = new Map([[verified, entries(repo, verified)]]);
  const tree = (ref) => {
    if (!trees.has(ref)) trees.set(ref, entries(repo, ref));
    return trees.get(ref);
  };
  for (const sha of commits) {
    const [current, ...parents] = git(repo, "rev-list", "--parents", "-n", "1", sha).trim().split(/\s+/);
    requireThat(current === sha && parents.length > 0, "Closure history contains an unrelated root commit");
    for (const parent of parents.filter((value) => known.has(value))) delta(tree(parent), tree(sha), change, `commit ${sha}`);
  }
  delta(tree(verified), tree(target), change, `verified..target ${target}`);
  const after = tree(target);
  const archives = archivesIn(after, change);
  requireThat(archives.length <= 1, "Duplicate canonical change archives");
  if (archives.length) requireThat(![...after.keys()].some((file) => file.startsWith(root(change))), "Both active and archived canonical change exist");
}
export async function verifyArchive({ repo, change, verified, head, archive, receiptSha256, receiptFile, committedReceiptPath,
  issue, policyTarget, integrationReference, prFixLineage, verifyHandover, finishCheckpoint, finishRemote, directEditCustody, directClosure }) {
  repository(repo);
  root(change);
  requireThat(archivePattern(change).test(archive + "/"), "Archive identity mismatch");
  ancestor(repo, commit(repo, verified), commit(repo, head));
  const tree = entries(repo, head);
  requireThat(archivesIn(tree, change)[0] === archive + "/", "Expected the exact containing archive");
  requireThat(typeof committedReceiptPath === "string" && committedReceiptPath.startsWith(archive + "/evidence/"),
    "Committed archive receipt path mismatch");
  const entry = tree.get(receiptPath(committedReceiptPath, change));
  requireThat(isRegular(entry) && sha256(runGit(repo, MAX_EVIDENCE_BYTES + 1, ["cat-file", "blob", entry.oid])) === receiptSha256,
    "Committed archive receipt identity mismatch");
  return receipt({ repo, change, target: head, receipt: receiptFile, issue, allowIssueAbsent: true,
    "receipt-path": committedReceiptPath, limit: MAX_CLOSURE_COMMITS, policyTarget, integrationReference, prFixLineage,
    verifyHandover, finishCheckpoint, finishRemote, directEditCustody, directClosure }, false);
}
export function exactTree(repo, head) {
  repository(repo);
  return git(repo, "rev-parse", `${commit(repo, head)}^{tree}`).trim();
}
function receiptPath(value, change) {
  requireThat(text(value), "Receipt path must name a committed evidence JSON file");
  requireThat(!path.isAbsolute(value) && !value.includes("\\"), "Receipt path must be a repository-relative POSIX path");
  requireThat(value.split("/").every((segment) => segment && segment !== "." && segment !== ".."), "Receipt path must not contain empty, '.' or '..' segments");
  const active = root(change);
  const owner = value.startsWith(active) ? active : (value.match(archivePattern(change)) ?? [null])[0];
  requireThat(owner, "Receipt path must be inside the selected change or its archive");
  const relative = value.slice(owner.length);
  requireThat(relative.startsWith("evidence/") && relative.endsWith(".json"), "Receipt path must name a committed evidence JSON file");
  return value;
}
async function receipt(o, requireCheckout = true) {
  const record = evidence(o.receipt, [1, 2]);
  identity(record.value, o);
  const mode = record.value.mode ?? "task-guided";
  const lineage = record.value.prFixLineage;
  const policyTarget = o.policyTarget ?? o["policy-target"] ?? lineage?.policyTarget ?? o.target;
  if (lineage) {
    requireThat(record.value.directEditCustody && o["receipt-path"] === undefined || archivePattern(o.change).test(o["receipt-path"] ?? ""), "PR-fix receipt requires archive custody");
    ancestor(o.repo, commit(o.repo, policyTarget), commit(o.repo, o.target));
  }
  const snapshot = candidate({ ...o, target: policyTarget, mode, base: record.value.base, head: record.value.head, plan: record.value.plan,
    "expect-plan": record.value.planDigest }, false);
  requireThat(snapshot.tasksComplete, "Incomplete implementation tasks cannot complete a change");
  const completion = record.value.taskCompletion;
  const direct = record.value.directEditCustody;
  requireThat(record.value.schemaVersion !== 2 || direct && record.value.bootstrapDisposition === undefined, "Receipt schema 2 requires direct-edit custody");
  requireThat(!(direct && (o.finishCheckpoint || o.finishRemote)) &&
    Boolean(direct) === Boolean(o.directEditCustody) && (!o.directClosure || direct), "Direct-edit custody conflicts or is missing");
  requireThat((direct || !(completion && lineage)) && Boolean(lineage) === Boolean(o.prFixLineage), "Receipt PR-fix custody is missing or conflicts with task completion");
  const integrated = commit(o.repo, record.value.integrated);
  const verified = commit(o.repo, record.value.verified);
  const target = commit(o.repo, o.target);
  ancestor(o.repo, snapshot.head, integrated);
  ancestor(o.repo, integrated, verified);
  ancestor(o.repo, verified, target);
  const policy = commitParents(o.repo, snapshot.plan).length === 1 ?
    policyContext({ repo: o.repo, change: o.change, plan: snapshot.plan, target: policyTarget }) : null;
  const replayRequest = { repo: o.repo, change: o.change, head: snapshot.head, base: snapshot.base,
    plan: snapshot.plan, mode, target: policyTarget, "expect-plan": snapshot.planDigest };
  const pullRequest = record.value.integrationReference;
  let replay;
  if (policy?.proofLevel) {
    if (direct) {
      requireThat(direct.schemaVersion === 1 && direct.kind === "direct-edit" &&
        Object.keys(direct).sort().join(",") === "custodySha256,integratedGateSha256,kind,schemaVersion" &&
        direct.custodySha256 === o.directEditCustody.sha256, "Invalid direct-edit receipt disposition");
      const { replayDirectEditCustody } = await import("./protected-finish.mjs");
      replay = await replayDirectEditCustody(replayRequest, { ...o, pullRequest, integrated, verified,
        archiveHead: archivePattern(o.change).test(o["receipt-path"] ?? "") ? target : null, receiptSha256: record.sha256 });
      requireThat(direct.integratedGateSha256 === replay.integratedGateSha256, "Direct-edit integrated gate hash differs");
    } else {
      requireThat(o.finishCheckpoint && o.finishRemote, "Receipt is missing independently retained review proof custody");
      const { replayFinishReviewProvenance } = await import("./protected-finish.mjs");
      replay = await replayFinishReviewProvenance(replayRequest,
        { ...o, pullRequest, integrated, verified, archiveHead: target });
    }
  } else requireThat(!direct, "Direct-edit custody requires an adopting review policy");
  let fix;
  let gateAuthority;
  if (lineage) {
    const verifier = await import("./pr-fix-lineage.mjs");
    if (replay?.prFix) {
      ({ proof: fix, gateAuthority } = replay.prFix);
    } else if (mode === "task-guided" || lineage.schemaVersion === 2) {
      const { replayPrFixFinish } = await import("./protected-finish.mjs");
      ({ proof: fix, gateAuthority } = await replayPrFixFinish(replayRequest, { ...o, pullRequest, integrated, verified }));
    } else {
      ({ proof: fix } = await verifier.verifyPrFixLineage(replayRequest, o.prFixLineage, o.verifyHandover, { pullRequest }));
    }
    requireThat(stableJson(fix) === stableJson(lineage), "Receipt PR-fix lineage differs from replay");
    requireThat(record.value.review?.reference === fix.ancestorReview.reference &&
      record.value.review?.reviewer === fix.ancestorReview.session, "Receipt review does not identify the independently reviewed ancestor");
    verifier.verifyPrFixIntegration(replayRequest, fix, integrated, verified);
  }
  if (completion) {
    const proof = proveTaskCompletion({ repo: o.repo, change: o.change, head: direct && lineage ? completion.acceptanceChild : snapshot.head, base: snapshot.base, plan: snapshot.plan,
      mode, target: o.policyTarget ?? o.target, "expect-plan": snapshot.planDigest }, completion.reviewedParent, completion.taskIds);
    requireThat(proof.acceptanceChild === completion.acceptanceChild && JSON.stringify(proof.taskIds) === JSON.stringify(completion.taskIds),
      "Receipt task completion differs from Git proof");
  }
  const reviewedHead = completion?.reviewedParent ?? fix?.reviewedAncestor ?? snapshot.head;
  review(record.value.review, { ...snapshot, head: reviewedHead }, { ...o, directGates: Boolean(direct) });
  let reviewProof;
  let closureReviewProof;
  if (replay) {
    ({ reviewProof, closureReviewProof } = replay);
    const anchoredCompletion = replay.completion;
    requireThat(Boolean(completion) === Boolean(anchoredCompletion) &&
      (!completion || completion.reviewedParent === anchoredCompletion.reviewedParent &&
        completion.acceptanceChild === anchoredCompletion.acceptanceChild && stableJson(completion.taskIds) === stableJson(anchoredCompletion.taskIds)) &&
      stableJson(reviewProof) === stableJson(record.value.reviewProof) && reviewProof.reviewedHead === reviewedHead &&
      record.value.review.reference === reviewProof.reference && record.value.review.reviewer === reviewProof.session,
    "Receipt review proof differs from the independently sealed review");
  } else requireThat(record.value.reviewProof === undefined, "Unexpected review proof for an earlier parent");
  const prPrefix = o.issue === null ? null : o.issue.split("/issues/")[0] + "/pull/";
  requireThat((o.integrationReference === undefined || record.value.integrationReference === o.integrationReference) &&
    (prPrefix === null ? text(o.integrationReference) : typeof record.value.integrationReference === "string" &&
      record.value.integrationReference.startsWith(prPrefix) && /^[1-9][0-9]*$/.test(record.value.integrationReference.slice(prPrefix.length))),
  "Missing canonical integration PR reference");
  for (const ref of [integrated, verified]) {
    const current = planning(o.repo, ref, o.change, snapshot.customPlanning);
    const digest = mode === "goal-first" ? goalSnapshot(o.repo, ref, o.change, snapshot.base, current).digest : current.digest;
    requireThat(digest === snapshot.planDigest && current.complete, "Integrated planning content changed or tasks incomplete");
  }
  if (direct) (await import("./finish-readiness.mjs")).verifyDirectReceiptRows(record.value, o.directEditCustody, replayRequest, replay);
  else gates(record.value.gates, verified);
  if (replay?.hermes) requireThat(record.value.hermes?.command === "npm run test:security" &&
    record.value.hermes.commit === verified && record.value.hermes.exitCode === 1 &&
    record.value.hermes.baselineDisposition?.baselineSha === snapshot.base &&
    stableJson(record.value.hermes.baselineDisposition) === stableJson(replay.hermes),
    "Receipt Hermes disposition differs from independently verified gates");
  else if (direct) requireThat(record.value.hermes === undefined, "Unexpected Hermes baseline disposition");
  if (gateAuthority) {
    const { gates: approved } = gateAuthority;
    for (const rows of [record.value.review.gates, record.value.gates]) {
      requireThat(stableJson(rows.map(({ argv }) => argv)) === stableJson(approved) &&
        rows.every(({ command }, index) => command === approved[index].join(" ")), "Receipt gate commands differ from approved acceptance");
    }
  }
  fresh(o.repo, verified, target, o.change, o.limit);
  if (o["receipt-path"] !== undefined) {
    const published = receiptPath(o["receipt-path"], o.change);
    const entry = entries(o.repo, target).get(published);
    requireThat(entry && isRegular(entry), "Published receipt must be a committed regular file");
    requireThat(runGit(o.repo, MAX_EVIDENCE_BYTES + 1, ["cat-file", "blob", entry.oid]).equals(record.bytes), "Published receipt bytes differ from the supplied evidence file");
  }
  // Integrated verification may run detached at this exact target SHA. Candidate
  // and review checks still require an attached implementation branch.
  if (requireCheckout) clean(o.repo, target, false);
  return { ...snapshot, integrated, verified, target, receiptSha256: record.sha256, ...(reviewProof ? { reviewProof } : {}),
    ...(closureReviewProof ? { closureReviewProof } : {}), ...(completion ? { taskCompletion: completion } : {}), ...(fix ? { prFixLineage: fix } : {}) };
}
export { receipt as verifyReceiptEvidence };

export function integratedPolicyContext(repo, parent, target, allowUnintegratedParent = false) {
  repository(repo);
  commit(repo, parent);
  commit(repo, target);
  let integrated = true;
  try { ancestor(repo, parent, target); }
  catch (error) {
    if (!allowUnintegratedParent) throw error;
    integrated = false;
  }
  const contractInputs = {};
  const budget = planningBudget();
  let rootContractSource = "";
  for (const [file, entry] of entries(repo, parent)) {
    if (!["AGENTS.md", "CLAUDE.md"].includes(file.split("/").at(-1))) continue;
    requireThat(entry.type === "blob" && ["100644", "100755"].includes(entry.mode), `Contributor contract must be a regular file: ${file}`);
    const size = Number(git(repo, "cat-file", "-s", entry.oid));
    budget.add(file, size);
    const bytes = runGit(repo, size + 1, ["cat-file", "blob", entry.oid]);
    contractInputs[file] = sha256(bytes);
    if (file === "AGENTS.md" || (file === "CLAUDE.md" && !contractInputs["AGENTS.md"])) {
      rootContractSource = decode(bytes, `Invalid contributor contract UTF-8: ${file}`);
    }
  }
  const source = rootContractSource.replace(/^ {0,3}(`{3,}|~{3,}).*\r?\n[\s\S]*?^ {0,3}\1[ \t]*\r?$/gm, "");
  const contractMarkers = source.split(/\r?\n/).filter((line) => /^<!-- openspec-[^\r\n]* -->$/.test(line));
  const markers = [...source.matchAll(/^<!-- openspec-delivery-mode: ([a-z-]+) -->\r?$/gm)];
  const goalFirstOptIn = markers.length === 1 && markers[0][1] === "goal-first";
  const workers = [...source.matchAll(/^<!-- openspec-worker-runtime: ([^\r\n]*?) -->\r?$/gm)];
  requireThat(!integrated || !workers.length || workers.length === 1 && workers[0][1] === "exclusive",
    "Ambiguous or unsupported exclusive worker runtime selection");
  const delegatedRuntime = integrated && workers.length === 1;
  const proposals = [...source.matchAll(/^<!-- openspec-proposal: ([^\r\n]*?) -->\r?$/gm)];
  const proposeToFinishReady = integrated && proposals.length === 1 && proposals[0][1] === "propose-to-finish-ready";
  const proposeToFreeze = integrated && proposals.length === 1 && ["propose-to-freeze", "propose-to-finish-ready"].includes(proposals[0][1]);
  const lowTouch = integrated ? readLowTouchPolicy(rootContractSource) : null;
  const directReviewer = Boolean(lowTouch && directReviewAdopted(rootContractSource));
  const proofLevel = integrated ? readReviewProofLevel(rootContractSource, directReviewer) : undefined;
  return { ok: integrated, parent, target, contractInputs, contractMarkers, ...(lowTouch ? { lowTouch } : {}), ...(proofLevel ? { proofLevel } : {}),
    ...(directReviewer ? { directReviewer } : {}), goalFirstOptIn: integrated && goalFirstOptIn, delegatedRuntime, proposeToFreeze,
    ...(proposeToFinishReady ? { proposeToFinishReady: true } : {}) };
}

function commitParents(repo, ref) {
  return git(repo, "rev-list", "--parents", "-n", "1", ref).trim().split(/\s+/).slice(1);
}

export function policyContext(o, { allowUnintegratedParent = false } = {}) {
  repository(o.repo);
  const plan = commit(o.repo, o.plan);
  const parents = commitParents(o.repo, plan);
  requireThat(parents.length === 1, "Plan must have one integrated parent");
  const context = integratedPolicyContext(o.repo, parents[0], o.target, allowUnintegratedParent);
  const result = planning(o.repo, plan, o.change, Boolean(context.lowTouch));
  return { ...context, change: o.change, plan, planDigest: result.digest, inputs: result.inputs, ...(context.lowTouch ? { modes: result.modes } : {}),
    inventory: result.inventory, changedPaths: changedFiles(o.repo, context.parent, plan) };
}
export function draftPolicyContext(o) {
  const context = integratedPolicyContext(o.repo, o.parent, o.target);
  const draftHead = o.draftHead ?? context.parent;
  requireThat(git(o.repo, "rev-parse", "HEAD").trim() === draftHead, "Draft checkout is not at the declared integrated parent or predecessor");
  if (o.draftHead) requireThat(policyContext({ ...o, plan: draftHead }).parent === context.parent,
    "Superseded plan does not share the integrated draft parent");
  const draft = planningWorktree(o.repo, o.change, Boolean(context.lowTouch));
  const changes = git(o.repo, "diff", "--name-only", "-z", "--no-renames", "--ignore-submodules=none", context.parent, "--");
  const untracked = git(o.repo, "ls-files", "--others", "--exclude-standard", "-z");
  const staged = git(o.repo, "diff", "--cached", "--name-only", "-z", "--no-renames", context.parent, "--");
  const changedPaths = [...new Set([changes, untracked, staged].flatMap((list) => list.split("\0").filter(Boolean)))].sort();
  return { ...context, ...draft, plan: null, planDigest: null, changedPaths };
}

async function main() {
  childEnv();
  const command = process.argv[2];
  requireThat(["planning", "planning-worktree", "policy-context", "candidate", "review", "receipt"].includes(command), "Expected planning, planning-worktree, policy-context, candidate, review or receipt command");
  const args = process.argv.slice(3);
  const receiptRefs = ["pr-fix-lineage", "finish-checkpoint", "finish-readback", "direct-edit-custody", "direct-edit-closure"];
  const receiptOptions = receiptRefs.flatMap((key) => [key, `${key}-sha256`]);
  const names = ["repo", "change", ...(command === "planning-worktree" ? ["parent", "target"] : command === "policy-context" ? ["plan", "target"] : command === "planning" ? ["head", "plan", "target"] : command === "receipt" ? ["target", "receipt", "issue", "receipt-path", "policy-target", "max-closure-commits", ...receiptOptions] : ["base", "head", "plan", "expect-plan", "gate-run", "gate-run-sha256", "mode", "target", ...(command === "review" ? ["issue", "review"] : [])])];
  const seen = new Set();
  for (const arg of args) {
    const match = /^--([A-Za-z][A-Za-z-]*)(?:=|$)/.exec(arg);
    if (!match) continue;
    requireThat(!seen.has(match[1]), `Duplicate option --${match[1]}`);
    seen.add(match[1]);
  }
  const { values: o } = parseArgs({ args, options: Object.fromEntries(names.map((key) => [key, { type: "string" }])), strict: true, allowPositionals: false });
  for (const key of names.filter((key) => !["parent", ...(command === "planning" ? ["plan"] : []), "expect-plan", "gate-run", "gate-run-sha256", "mode", "target", "receipt-path", "policy-target", "max-closure-commits", ...receiptOptions].includes(key))) requireThat(text(o[key]), `Missing --${key}`);
  if (o["expect-plan"] !== undefined) requireThat(/^[a-f0-9]{64}$/.test(o["expect-plan"]), "Expected a full plan digest");
  repository(o.repo);
  if (command === "planning-worktree") {
    requireThat(Boolean(o.parent) === Boolean(o.target), "Provide both draft parent and integrated target");
    const custom = o.parent && integratedPolicyContext(o.repo, o.parent, o.target).lowTouch;
    return writeFileSync(1, `${JSON.stringify(planningWorktree(o.repo, o.change, Boolean(custom)))}\n`);
  }
  if (command === "policy-context") return writeFileSync(1, `${JSON.stringify(policyContext(o))}\n`);
  if (command === "planning") {
    const head = commit(o.repo, o.head);
    requireThat(Boolean(o.plan) === Boolean(o.target), "Provide both exact plan and integrated target");
    const context = o.plan && policyContext(o);
    if (context) ancestor(o.repo, context.plan, head);
    const result = planning(o.repo, head, o.change, Boolean(context?.lowTouch));
    return writeFileSync(1, `${JSON.stringify({ ok: true, head, change: o.change, planDigest: result.digest, inputs: result.inputs, inventory: result.inventory })}\n`);
  }
  if (command === "candidate") return writeFileSync(1, `${JSON.stringify({ ok: true, ...candidate(o) })}\n`);
  if (command === "review") {
    requireThat(o.mode !== "goal-first", "Use the packaged delivery result decision for Goal-First review");
    const snapshot = candidate(o);
    if (o.target && commitParents(o.repo, snapshot.plan).length === 1) {
      const context = policyContext({ repo: o.repo, change: o.change, plan: snapshot.plan, target: o.target });
      requireThat(!context.proofLevel, "Use sealed Direct-CLI handover for governed review admission");
    }
    review(evidence(o.review).value, snapshot, o);
    return writeFileSync(1, `${JSON.stringify({ ok: true, ...snapshot })}\n`);
  }
  const limit = o["max-closure-commits"] === undefined ? MAX_CLOSURE_COMMITS : Number(o["max-closure-commits"]);
  requireThat(Number.isInteger(limit) && limit > 0 && limit <= MAX_CLOSURE_COMMITS, `--max-closure-commits must be an integer from 1 to ${MAX_CLOSURE_COMMITS}`);
  const [prFixLineage, finishCheckpoint, finishRemote, directEditCustody, directClosure] = receiptRefs.map((key) => {
    const file = o[key];
    const sha256 = o[`${key}-sha256`];
    requireThat(Boolean(file) === Boolean(sha256), `Supply both --${key} and --${key}-sha256`);
    return file && { file, sha256 };
  });
  const verifyHandover = prFixLineage || finishCheckpoint || directEditCustody ? (await import("./delivery-cli.mjs")).verifyHandover : undefined;
  writeFileSync(1, `${JSON.stringify({ ok: true, ...await receipt({ ...o, limit, prFixLineage, verifyHandover, finishCheckpoint, finishRemote, directEditCustody, directClosure }) })}\n`);
}
function isMain() {
  try { return realpathSync(process.argv[1]) === realpathSync(new URL(import.meta.url)); }
  catch { return false; }
}
if (isMain()) {
  main().catch((error) => { writeFileSync(1, `${JSON.stringify({ ok: false, error: error.message })}\n`); process.exitCode = 1; });
}
