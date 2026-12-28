import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { privateRecordsRoot, readBytes, readPrivateJson, verifyPrivateDirectory } from "./record-io.mjs";
import { grantDigest } from "./wave-train.mjs";
import { recordExtension, validateReceipt } from "./wave-train-extensions.mjs";

const lanes = ["now", "next", "later", "shipped", "parked", "contributed"];
const size = 128 * 1024;
const hash = /^[a-f0-9]{64}$/i;
const slug = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const suffix = /-[0-7][0-9a-hjkmnp-tv-z]{25}$/;
const controls = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));

function check(condition, message = "Invalid feedback input") {
  if (!condition) throw new Error(message);
}

function safePart(name) {
  check(typeof name === "string" && name && !controls.test(name) && !/[\\/:*?"<>|]|[. ]$/.test(name) &&
    !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name), "Unsafe path");
  return name;
}

function samePath(a, b) {
  return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
}

function directory(root) {
  check(typeof root === "string" && path.isAbsolute(root) && path.resolve(root) === root &&
    !root.startsWith("\\\\") && samePath(realpathSync.native(root), root), "Expected canonical directory");
  for (let current = root; current !== path.dirname(current); current = path.dirname(current)) {
    safePart(path.basename(current));
    check(lstatSync(current).isDirectory(), "Linked directory");
  }
  return root;
}

function git(root, args) {
  return spawnSync("git", ["--no-replace-objects", "--no-optional-locks", "-c", "core.fsmonitor=false", "-C", root, ...args],
    { encoding: "utf8", env: { ...gitEnv, LC_ALL: "C" }, timeout: 15000, windowsHide: true });
}

function clean(root) {
  const top = git(root, ["rev-parse", "--show-toplevel"]);
  if (top.error || top.status !== 0 || !samePath(realpathSync.native(path.resolve(top.stdout.trimEnd())), root)) return false;
  const filters = git(root, ["config", "--show-scope", "--null", "--name-only", "--get-regexp", "^filter\\..*\\.(clean|process)$"]);
  if (filters.error || ![0, 1].includes(filters.status) || filters.stderr) return false;
  // With --null and --name-only Git emits alternating scope and key fields.
  const fields = filters.stdout.split("\0");
  if (fields.some((field, i) => i % 2 === 0 && (field === "local" || field === "worktree"))) return false;
  const status = git(root, ["status", "--porcelain", "--untracked-files=all", "--ignore-submodules=none"]);
  return !status.error && status.status === 0 && !status.stdout && !status.stderr;
}

function revision(root) {
  const head = git(root, ["rev-parse", "--verify", "HEAD"]);
  check(!head.error && head.status === 0 && /^[a-f0-9]{40,64}$/.test(head.stdout.trim()), "Missing Git revision");
  return head.stdout.trim();
}

function header(file, strict = false) {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(readBytes(file, size));
  const lines = text.split(/\r?\n/);
  const delimiter = strict ? /^---$/ : /^---[ \t]*$/;
  const end = lines.findIndex((line, i) => i > 0 && delimiter.test(line));
  check(delimiter.test(lines[0]) && end > 1);
  const fields = Object.create(null);
  let listKey;
  let indent;
  for (const line of lines.slice(1, end)) {
    if (!strict) {
      check(!/(?!\t)[\p{Cc}\p{Zl}\p{Zp}]/u.test(line));
      if (!line.trim() || /^ *#/.test(line)) continue;
      const item = /^( *)-[ \t]+(.*)$/.exec(line);
      if (item && listKey) {
        indent ??= item[1];
        check(indent === item[1]);
        fields[listKey] ??= [];
        fields[listKey].push(item[2]);
        continue;
      }
      if (listKey === "custom_review_gates" && line.startsWith(" ") && fields[listKey]?.length) continue;
    }
    const pair = strict ? /^([a-z][a-z0-9_]*): *(.*)$/.exec(line) :
      /^([\p{L}\p{N}_][\p{L}\p{N}_. -]*):(?:[ \t]+(.*))?$/u.exec(line);
    check(pair);
    const key = pair[1].trimEnd();
    check(!Object.hasOwn(fields, key));
    const value = strict ? pair[2] : pair[2]?.trim();
    listKey = value ? undefined : key;
    indent = undefined;
    if (!strict && (!value || value === "null" || value === "~")) {
      fields[key] = null;
    } else if (value.startsWith("'")) {
      check(/^'(?:[^']|'')*'$/.test(value));
      fields[key] = value.slice(1, -1).replaceAll("''", "'");
    } else {
      fields[key] = value.startsWith('"') ? JSON.parse(value) : value;
    }
  }
  return fields;
}

function friction(data) {
  const result = {};
  for (const [key, pattern] of [["friction_id", /^[a-z0-9][a-z0-9._-]{0,127}$/i], ["friction_hash", hash]]) {
    if (!Object.hasOwn(data, key)) continue;
    check(typeof data[key] === "string" && pattern.test(data[key]));
    result[key] = data[key].toLowerCase();
  }
  return result;
}

function keys(data, brief = false) {
  check(typeof data.slug === "string" && slug.test(data.slug));
  const result = ["slug:" + data.slug];
  if (!brief || Object.hasOwn(data, "title")) {
    check(typeof data.title === "string");
    const title = brief ? data.title.replace(/^Change Brief — /, "") : data.title;
    const normalized = title.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
    check(normalized.length > 0);
    result.push("title:" + normalized);
  }
  return result.concat(Object.entries(friction(data)).map(([key, value]) => key + ":" + value));
}

function remember(index, identity, lane) {
  for (const key of identity) {
    if (!index.has(key)) index.set(key, new Set());
    index.get(key).add(lane);
  }
}

function indexBriefs(root, project, recordsRoot) {
  const index = new Map();
  const ids = new Set();
  function visit(folder, lane) {
    for (const name of readdirSync(directory(folder)).sort()) {
      if (name === ".gitkeep") continue;
      const file = path.join(folder, safePart(name));
      if (lane === "shipped" && lstatSync(file).isDirectory()) {
        visit(file, lane);
        continue;
      }
      check(name.endsWith(".md"), "Unexpected lane entry");
      const data = header(file);
      for (const key of ["title", "friction_id", "friction_hash"]) {
        if (data[key] === null) delete data[key];
      }
      const id = name.slice(0, -3);
      check(data.change_id === id && data.project === project && data.lane === lane &&
        suffix.test(id) && id.replace(suffix, "") === data.slug && !ids.has(id), "Invalid brief identity");
      ids.add(id);
      const retained = path.join(recordsRoot, "intake", project, name.slice(0, -3) + ".json");
      if (lstatSync(retained, { throwIfNoEntry: false })) {
        const evidence = readPrivateJson(retained, size);
        check(evidence && Object.getPrototypeOf(evidence) === Object.prototype &&
          Object.keys(evidence).every(key => ["project", "change_id", "friction_id", "friction_hash"].includes(key)) &&
          evidence.project === project && evidence.change_id === id);
        const stored = friction(evidence);
        check(Object.keys(stored).length);
        for (const [key, value] of Object.entries(stored)) {
          check(!Object.hasOwn(data, key) || friction(data)[key] === value);
          data[key] = value;
        }
      }
      remember(index, keys(data, true), lane);
    }
  }
  for (const lane of lanes) {
    visit(path.join(root, "projects", project, "briefs", lane), lane);
  }
  return index;
}

function scaffoldOnly(hub, ref) {
  if (!["refs/heads/claims", "refs/remotes/origin/claims"].includes(ref)) return false;
  const tree = git(hub, ["ls-tree", "-rtz", "--full-tree", ref]);
  if (tree.error || tree.status !== 0 || tree.stderr || !tree.stdout.endsWith("\0")) return false;
  let scaffold = false;
  for (const entry of tree.stdout.slice(0, -1).split("\0")) {
    const file = entry.slice(entry.indexOf("\t") + 1);
    if (entry.startsWith("040000 tree ") &&
        (file === "claims" || file === "claims/_probe" || file.startsWith("claims/_probe/"))) continue;
    if (!/^100(?:644|755) blob /.test(entry) ||
        (file !== "claims/README.md" && !file.startsWith("claims/_probe/"))) return false;
    scaffold = true;
  }
  return scaffold;
}

function intakeOwner(hub, project, readOwner) {
  const profile = header(path.join(hub, "projects", project, "PROJECT.md"));
  const remote = git(hub, ["config", "--get", "wiki.claimRemote"]);
  const refs = git(hub, ["for-each-ref", "--format=%(refname)", "refs/wiki-claims/", "refs/heads/claims",
    "refs/remotes/origin/claims"]);
  check(!remote.error && [0, 1].includes(remote.status) && !refs.error && !refs.stderr && refs.status === 0);
  if (!Object.hasOwn(profile, "owners") && remote.status === 1 &&
      refs.stdout.split("\n").filter(Boolean).every(ref => scaffoldOnly(hub, ref))) return {};
  const owner = readOwner?.(hub, project);
  check(typeof owner === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(owner), "Verified roster owner required");
  return { owner };
}

export function intake({ recordsRoot, hub, project, readOwner }) {
  check(typeof project === "string" && project.length <= 100 && slug.test(safePart(project)));
  const root = privateRecordsRoot(directory(recordsRoot));
  const queues = [];
  for (const name of ["inbox", "feedback"]) {
    const candidate = path.join(root, name);
    if (lstatSync(candidate, { throwIfNoEntry: false })) queues.push(directory(candidate));
  }
  check(queues.length > 0, "Missing intake directory");
  const unavailable = reason => ({ status: "unavailable", reason, candidates: [] });
  try {
    if (!clean(directory(hub))) return unavailable("checkout_unverified");
    const head = revision(hub);
    const owner = intakeOwner(hub, project, readOwner);
    const index = indexBriefs(hub, project, root);
    const result = { status: "preview", candidates: [], reports: [] };
    for (const queue of queues) readQueue(queue, project, owner, index, result);
    return clean(hub) && revision(hub) === head ? result : unavailable("checkout_changed");
  } catch {
    return unavailable("inventory_unverified");
  }
}

function readQueue(queue, project, owner, index, { candidates, reports }) {
  for (const name of readdirSync(queue).sort()) {
    if (!/\.(json|md)$/.test(name)) continue;
    const note_sha256 = createHash("sha256").update(name).digest("hex");
    try {
      const file = path.join(queue, safePart(name));
      const note = name.endsWith(".json") ? readPrivateJson(file, size) : header(file, true);
      check(note && Object.keys(note).every(key =>
        ["title", "slug", "status", "friction_id", "friction_hash"].includes(key)));
      if (note.status === "resolved") continue;
      check(note.status === "pending" && typeof note.title === "string" && note.title.length <= 160 &&
        note.title === note.title.trim() && !controls.test(note.title) &&
        /^[\p{L}\p{N}][\p{L}\p{N} .,'()_-]*$/u.test(note.title) &&
        safePart(note.slug).length <= 173 && !suffix.test(note.slug) && note.slug !== "archive" && !lanes.includes(note.slug));
      const identity = keys(note);
      const matches = new Set(identity.flatMap(key => [...(index.get(key) ?? [])]));
      if (matches.size) {
        const duplicate = ["now", "next", "later", "shipped", "batch"].find(lane => matches.has(lane));
        const lane = duplicate ?? (matches.has("parked") ? "parked" : "contributed");
        reports.push({ note_sha256, status: duplicate ? "duplicate" : "review", lane,
          reason: duplicate ? "already_indexed" : "manual_review" });
        continue;
      }
      candidates.push({ project, lane: "later", slug: note.slug, title: note.title, ...owner });
      remember(index, identity, "batch");
      reports.push({ note_sha256, status: "candidate", reason: "unique" });
    } catch {
      reports.push({ note_sha256, status: "invalid", reason: "invalid_note" });
    }
  }
}

export function extend(options) {
  return recordExtension(options, grantDigest(options.grant));
}

function verifyWikiCli(cli, roots) {
  check(typeof cli === "string" && path.isAbsolute(cli) && path.resolve(cli) === cli &&
    path.basename(cli) === "wiki.mjs" && lstatSync(cli).isFile() && samePath(realpathSync.native(cli), cli),
  "Select a canonical wiki CLI");
  directory(path.dirname(cli));
  for (const root of roots) {
    const relative = path.relative(root, cli);
    check(path.isAbsolute(relative) || relative.startsWith(".." + path.sep),
      "Select a trusted wiki CLI outside discovery roots");
  }
}

function previewUpgrade(root, cli, release) {
  const result = JSON.parse(execFileSync(process.execPath,
    [cli, "upgrade", "--root", root, "--replace-runtime", "--dry-run", "--json"],
    { encoding: "utf8", timeout: 30000, env: gitEnv, stdio: ["ignore", "pipe", "pipe"] }));
  check(result.dryRun === true && !result.conflicts.length && result.baseline.recorded &&
    hash.test(result.previewId) && Array.isArray(result.changes));
  check(release.replace(/^v/, "") === result.baseline?.installed?.skill_version);
  return { previewId: result.previewId, changes: result.changes.length,
    baselineAction: result.baselineAction ?? null };
}

function notice(root, release, readSessions) {
  if (!readSessions) return;
  const sessions = readSessions(root);
  if (!Array.isArray(sessions) || !sessions.every(item => item && typeof item === "object" && !Array.isArray(item))) return;
  const matches = sessions.filter(session => session.wiki === root && session.bound === true);
  if (matches.length !== 1) return;
  const [session] = matches;
  if (session.live !== true || session.verified !== true || session.idle !== true ||
      session.midTurn !== false || session.sensitive !== false ||
      typeof session.id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(session.id)) return;
  const message = "Delivery wiki runtime " + release + " is available. Review the managed upgrade preview.";
  check(!controls.test(message) && message.length <= 500);
  return { session: session.id, message };
}

export function propagate({ roots, wikiCli, release, readSessions }) {
  check(Array.isArray(roots) && roots.length && typeof release === "string" &&
    /^v?\d{1,8}\.\d{1,8}\.\d{1,8}$/.test(release));
  verifyWikiCli(wikiCli, roots);
  const targets = new Set();
  const results = [];
  for (const root of roots) {
    directory(root);
    if (path.basename(root).endsWith("-delivery-wiki")) targets.add(root);
    for (const name of readdirSync(root).sort()) {
      if (!name.endsWith("-delivery-wiki")) continue;
      try {
        targets.add(path.join(root, safePart(name)));
      } catch {
        results.push({ status: "skipped", reason: "unsafe_path" });
      }
    }
  }
  const seen = new Set();
  for (const target of [...targets].sort()) {
    let root;
    let reason = "unsafe_path";
    try {
      root = realpathSync.native(directory(target));
      const key = process.platform === "win32" ? root.toLowerCase() : root;
      if (seen.has(key)) continue;
      seen.add(key);
      reason = "checkout_unverified";
      check(clean(root));
      const head = revision(root);
      reason = "upgrade_unverified";
      const preview = previewUpgrade(root, wikiCli, release);
      let notification;
      if (preview.changes || preview.baselineAction) {
        try { notification = notice(root, release, readSessions); }
        catch { /* Missing live evidence withholds only the notice. */ }
      }
      reason = "checkout_changed";
      check(clean(root) && revision(root) === head);
      results.push({ root, status: "preview", ...preview, ...(notification && { notification }) });
    } catch {
      results.push({ ...(reason !== "unsafe_path" && { root }), status: "skipped", reason });
    }
  }
  return results;
}

function main([command, ...args]) {
  const names = { "extend-inbox": ["records-root", "change-id", "friction-key", "project", "expected-receipt"],
    intake: ["records-root", "hub", "project"], extend: ["records-root", "change-id",
    "extend-waves", "extend-hours", "expected-receipt"], propagate: ["root", "wiki-cli", "release"] };
  check(Object.hasOwn(names, command));
  const options = Object.fromEntries(names[command].map(key => [key, { type: "string", multiple: key === "root" }]));
  const { values, tokens } = parseArgs({ args, options, tokens: true });
  const seen = new Set();
  for (const token of tokens) {
    check(token.kind === "option" && (token.name === "root" || !seen.has(token.name)));
    seen.add(token.name);
  }
  const recordsRoot = values["records-root"] ?? process.env.RECORDS_ROOT;
  if (command === "intake") return intake({ recordsRoot, hub: values.hub, project: values.project });
  if (command === "propagate") return propagate({ roots: values.root, wikiCli: values["wiki-cli"], release: values.release });
  const root = privateRecordsRoot(directory(recordsRoot));
  const load = name => readPrivateJson(path.join(root, name), size);
  const count = key => {
    const value = values[key] ?? "3";
    check(/^[1-9]\d*$/.test(value));
    return Number(value);
  };
  const grant = load("grant.json");
  let expectedReceipt;
  if (values["expected-receipt"] !== undefined) {
    const file = values["expected-receipt"];
    verifyPrivateDirectory(directory(path.dirname(file)));
    expectedReceipt = validateReceipt(readPrivateJson(file, 1024));
  }
  if (command === "extend-inbox") {
    const friction = values["friction-key"];
    const changeId = values["change-id"];
    check(grant.project === values.project && slug.test(friction) && friction.length <= 120 &&
      changeId?.replace(suffix, "") === "feedback-" + friction);
    return extend({ directory: root, grant, expectedReceipt, changeId, inbox: true,
      readAuthority() {
        check(grantDigest(load("grant.json")) === grantDigest(grant));
        const auth = load("extension-authority.json");
        check(auth.friction_key === friction && auth.project === grant.project &&
          (auth.change_id === undefined || auth.change_id === changeId) &&
          ["daily_hours", "daily_waves"].every(field => !Object.hasOwn(auth, field) ||
            (Number.isSafeInteger(auth[field]) && auth[field] >= 1 && auth[field] <= 12)));
        return { ...auth, change_id: changeId };
      } });
  }
  return extend({ directory: root, grant, expectedReceipt, changeId: values["change-id"],
    extendWaves: count("extend-waves"), extendHours: count("extend-hours"),
    readAuthority() {
      check(grantDigest(load("grant.json")) === grantDigest(grant));
      return load("extension-authority.json");
    } });
}

if (process.argv[1] && lstatSync(process.argv[1], { throwIfNoEntry: false }) &&
    realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(main(process.argv.slice(2)))); }
  catch { console.error("Feedback operation refused. Verify inputs, authority and records."); process.exitCode = 1; }
}
