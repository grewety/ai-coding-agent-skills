import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { execFileSync } from "node:child_process";
import { closeSync, constants, fsyncSync, lstatSync, openSync, readdirSync, realpathSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseRecordJson, publishBytes, readBytes, readPrivateJson, recoverPublishedStage, verifyPrivateDirectory } from "./record-io.mjs";
import { privateFolder, requireClean, vaultState, withVaultLock } from "./wiki-vault-lock.mjs";
import { briefNew, readLaneBriefs, readShippedBriefs, requireProject } from "./wiki-briefs.mjs";
import { generateChangeId, git, safeVaultPath, sha256Hex, validChangeId } from "./lib.mjs";

const encode = value => Buffer.from(JSON.stringify(value) + "\n");
const load = file => readPrivateJson(file, 32768);
const exists = file => Boolean(lstatSync(file, { throwIfNoEntry: false }));
const filenamePattern = /^[0-7][0-9a-hjkmnp-tv-z]{25}\.json$/;
function check(ok, reason = "Invalid bus data") {
  if (!ok) throw new Error(reason);
}

function shape(value, fields) {
  check(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).sort().join() === fields.split(" ").sort().join() &&
    fields.split(" ").every(name => Object.hasOwn(value, name)));
}

function safeText(value, limit) {
  check(typeof value === "string" && value.length <= limit && value.trim() === value &&
    /^[\p{L}\d][\p{L}\p{N} ,_-]*$/u.test(value) &&
    !/(?:token|secret|password|credential|bearer|private[ _-]?key|(?:^|[^a-z0-9])(?:gh[pousr]_|github_pat_|sk-|akia)|[a-z0-9]{32})/i.test(value));
  return value;
}

function normalize(value) {
  return value.normalize("NFKC").toLowerCase().trim().replace(/[\s,._-]+/gu, "-");
}

function key(value) {
  const result = normalize(safeText(value, 120));
  check(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(result));
  return result;
}

function payload(input) {
  shape(input, "friction_key title summary");
  return { friction_key: key(input.friction_key), title: safeText(input.title, 160), summary: safeText(input.summary, 500) };
}

function syncDirectory(directory) {
  if (process.platform === "win32") return;
  const fd = openSync(directory, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try { fsyncSync(fd); }
  finally { closeSync(fd); }
}

export function submit(incoming, input) {
  check(path.isAbsolute(incoming) && realpathSync.native(incoming) === incoming &&
    path.basename(incoming) === "incoming" && path.basename(path.dirname(incoming)) === "inbox");
  const data = payload(input);
  const id = generateChangeId("message").slice(8);
  const envelope = { schema_version: 1, id, payload: data, payload_sha256: sha256Hex(JSON.stringify(data)) };
  const file = path.join(incoming, id + ".json");
  const temporary = path.join(incoming, id + ".tmp");
  writeFileSync(temporary, encode(envelope), { flag: "wx", mode: 0o600, flush: true });
  check(!exists(file) && readBytes(temporary, 32768).equals(encode(envelope)));
  renameSync(temporary, file);
  syncDirectory(incoming);
  return { id, payload_sha256: envelope.payload_sha256 };
}

function verified(snapshot, name) {
  const item = parseRecordJson(snapshot);
  shape(item, "schema_version id payload payload_sha256");
  check(item.schema_version === 1 && name === item.id + ".json" && typeof item.id === "string");
  const data = payload(item.payload);
  check(data.friction_key === item.payload.friction_key && sha256Hex(JSON.stringify(data)) === item.payload_sha256);
  return item;
}

export function broadcast(directory, notice) {
  shape(notice, "schema_version version git_sha released_at resolved_friction_keys requires_skill_sync requires_wiki_runtime_sync");
  check(notice.schema_version === 1 && typeof notice.version === "string" && /^\d+\.\d+\.\d+$/.test(notice.version) &&
    typeof notice.git_sha === "string" && /^[0-9a-f]{40}$/.test(notice.git_sha) &&
    new Date(notice.released_at).toISOString() === notice.released_at &&
    typeof notice.requires_skill_sync === "boolean" && typeof notice.requires_wiki_runtime_sync === "boolean");
  const keys = notice.resolved_friction_keys;
  check(Array.isArray(keys) && keys.every(value => key(value) === value) && new Set(keys).size === keys.length);
  verifyPrivateDirectory(directory);
  publishBytes(path.join(directory, "release.json"), encode(notice), { replace: true });
  syncDirectory(directory);
  return notice;
}

function storedId(value) {
  check(typeof value === "string" && /^[a-z0-9][a-z0-9._-]{0,127}$/i.test(value), "Invalid stored friction ID");
  return normalize(value);
}

export function matchBriefs(briefs, data, retained) {
  const matches = [];
  for (const { data: brief, invalid } of briefs) {
    check(!invalid && validChangeId(brief.change_id), "Unreadable lane");
    const [intakeKey, journalKey, intakeId] = retained(brief.change_id);
    const present = value => value !== undefined && value !== null;
    const keys = [brief.friction_key, intakeKey, journalKey].filter(present).map(key);
    keys.push(...[brief.friction_id, intakeId].filter(present).map(storedId));
    check(new Set(keys).size <= 1, "Conflicting friction identity");
    const aliases = [brief.slug, brief.title?.replace(/^Change Brief\s*—\s*/i, "")].filter(Boolean).map(normalize);
    check(keys.length || aliases.length, "Unidentifiable brief");
    if (keys.length ? keys[0] === data.friction_key :
      aliases.some(alias => [data.friction_key, normalize(data.title)].includes(alias))) matches.push(brief);
  }
  check(matches.length <= 1, "Ambiguous friction identity");
  return matches[0];
}

function inventory(root, project) {
  const lane = name => readLaneBriefs(root, project, name, { includeInvalid: true });
  const shipped = safeVaultPath(root, "projects/" + project + "/briefs/shipped");
  for (const month of readdirSync(shipped, { withFileTypes: true })) {
    if (month.name === ".gitkeep" && month.isFile()) continue;
    check(month.isDirectory() && /^\d{4}-(0[1-9]|1[0-2])$/.test(month.name), "Unsafe shipped month");
    for (const entry of readdirSync(path.join(shipped, month.name), { withFileTypes: true })) {
      check(entry.isFile() && (entry.name === ".gitkeep" || entry.name.endsWith(".md")), "Unsafe shipped entry");
    }
  }
  return [...lane("now"), ...lane("next"), ...lane("later"), ...readShippedBriefs(root, project),
    ...lane("parked"), ...lane("contributed")];
}

export function outsideVault(root, cli, paths = path) {
  const relative = paths.relative(root, cli);
  return relative.startsWith(".." + paths.sep) || paths.isAbsolute(relative);
}

export function extensionCredit(result) {
  const applied = result?.applied === true && !result.replayed;
  const replayed = result?.applied === false && result.replayed === true;
  const capped = result?.applied === false && result.capped === true && !result.replayed;
  check(capped || ((applied || replayed) && !result.capped && Boolean(result.receipt)), "Invalid extension response");
  return { status: capped ? "capped" : "credited", receipt: result.receipt };
}

function extension(options, changeId, friction) {
  const cli = options["feedback-cli"];
  if (!cli) return { status: "unauthorized" };
  const directory = options["records-root"];
  verifyPrivateDirectory(directory);
  check(path.isAbsolute(cli) && realpathSync.native(cli) === cli && path.basename(cli) === "feedback-loop.mjs" &&
    outsideVault(options.root, cli), "Select trusted Supervisor CLI outside vault");
  const auth = load(path.join(directory, "extension-authority.json"));
  if (!auth || auth.friction_key !== friction || auth.project !== options.project ||
      (auth.change_id !== undefined && auth.change_id !== changeId) || !auth.authorized || auth.revoked !== false ||
      (auth.daily_waves ?? 12) > 12 || (auth.daily_hours ?? 12) > 12) return { status: "unauthorized" };
  const args = [cli, "extend-inbox", "--project", options.project, "--friction-key", friction, "--records-root", directory, "--change-id", changeId];
  const receipt = options["expected-receipt"];
  if (receipt) args.push("--expected-receipt", receipt);
  const result = JSON.parse(execFileSync(process.execPath, args, { timeout: 10000, encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"] }));
  return extensionCredit(result);
}

function accept(options, item, journal) {
  const { root, project, owner } = options;
  const data = item.payload;
  const file = path.join(journal, sha256Hex(data.friction_key) + ".json");
  let entry = load(file);
  if (entry) {
    check(entry.friction_key === data.friction_key && validChangeId(entry.change_id));
    if (entry.credit && entry.id === item.id) {
      check(entry.payload_sha256 === item.payload_sha256);
      return { status: "committed", ...entry };
    }
    if (entry.id !== item.id) {
      check(entry.credit, "Reconcile pending intake before duplicate");
      return { status: "duplicate", change_id: entry.change_id };
    }
    check(entry.payload_sha256 === item.payload_sha256);
  }
  const byId = id => path.join(journal, id + ".json");
  const records = options["records-root"] ?? process.env.RECORDS_ROOT;
  const match = matchBriefs(inventory(root, project), data, id => {
    const intake = records && path.join(records, "intake", project, id + ".json");
    let stored;
    if (intake && exists(intake)) {
      verifyPrivateDirectory(records);
      const note = load(intake);
      check(note.project === project && note.change_id === id, "Retained intake mismatch");
      stored = note;
    }
    const prior = load(byId(id));
    check(!prior || prior.change_id === id, "Bus journal identity mismatch");
    return [stored?.friction_key, prior?.friction_key, stored?.friction_id];
  });
  if (match && !entry) return { status: "duplicate", change_id: match.change_id };
  if (!entry) {
    const slug = "feedback-" + data.friction_key;
    entry = { id: item.id, payload_sha256: item.payload_sha256, friction_key: data.friction_key,
      change_id: generateChangeId(slug), slug };
    publishBytes(file, encode(entry));
    syncDirectory(journal);
  }
  if (!exists(byId(entry.change_id))) publishBytes(byId(entry.change_id), encode(entry));
  check(load(byId(entry.change_id)).id === item.id);
  if (!match) {
    check(!entry.commit, "Missing committed brief");
    briefNew(root, { project, owner, lane: "later", slug: entry.slug, title: data.title, commitTransition: true },
      { mint: () => entry.change_id, feedback: data });
  }
  const written = readLaneBriefs(root, project, "later").find(row => row.data.change_id === entry.change_id);
  check(written?.data.friction_key === data.friction_key, "Reconcile interrupted intake");
  requireClean(root);
  const commit = git(root, ["log", "-1", "--format=%H", "--", path.relative(root, written.file)]).stdout.trim();
  check(/^[a-f0-9]{40}$/.test(commit) && (!entry.commit || entry.commit === commit));
  entry.commit = commit;
  publishBytes(file, encode(entry), { replace: true });
  entry.credit = extension(options, entry.change_id, data.friction_key);
  publishBytes(file, encode(entry), { replace: true });
  syncDirectory(journal);
  return { status: "committed", ...entry };
}

function retirePending(source, destination, snapshot) {
  syncDirectory(destination);
  check(snapshot.equals(readBytes(source, 32768)), "Envelope changed");
  unlinkSync(source);
  syncDirectory(path.dirname(source));
}

function finish(source, destination, name, result, snapshot) {
  let target = path.join(destination, name);
  if (result.status === "rejected" && (exists(target) || exists(target + ".receipt"))) {
    target += "." + randomUUID();
  }
  const receipt = target + ".receipt";
  if (!exists(receipt)) publishBytes(receipt, encode(result));
  check(readBytes(receipt, 32768).equals(encode(result)), "Conflicting bus receipt");
  syncDirectory(destination);
  if (snapshot) {
    publishBytes(target, snapshot);
    retirePending(source, destination, snapshot);
  } else {
    check(!exists(target));
    renameSync(source, target);
    syncDirectory(destination);
    syncDirectory(path.dirname(source));
  }
  return result;
}

// Remove sender access to the pathname before validation. Staged messages
// survive interruption and never share a path with a later submission.
function stage(incoming, pending) {
  const files = readdirSync(pending).filter(file => filenamePattern.test(file.slice(37)));
  for (const name of readdirSync(incoming).filter(name => filenamePattern.test(name))) {
    const file = randomUUID() + "-" + name;
    try { renameSync(path.join(incoming, name), path.join(pending, file)); }
    catch (error) { if (error.code === "ENOENT") continue; throw error; }
    files.push(file);
  }
  syncDirectory(pending);
  syncDirectory(incoming);
  return files.sort((a, b) => {
    const left = a.slice(37);
    const right = b.slice(37);
    return left === right ? 0 : left < right ? -1 : 1;
  });
}

export function drain(options) {
  const { root, project } = options;
  check(options.commit === true && /^[a-z][a-z0-9-]{0,99}$/.test(project ?? ""), "Require --project and --commit");
  if (options["records-root"]) verifyPrivateDirectory(options["records-root"]);
  const state = vaultState(root);
  const bus = privateFolder(state, "bus");
  requireProject(root, project, "inbox-drain");
  const target = path.join(bus, "target.json");
  if (!exists(target)) publishBytes(target, encode({ project }));
  check(load(target)?.project === project, "This inbox belongs to another project");
  const inbox = privateFolder(bus, "inbox");
  const incoming = privateFolder(inbox, "incoming");
  const processed = privateFolder(inbox, "processed");
  const rejected = privateFolder(inbox, "rejected");
  const journal = privateFolder(privateFolder(bus, "journal"), project);
  const held = privateFolder(inbox, "held");
  const pending = privateFolder(inbox, "pending");
  const results = [];
  for (const staged of stage(incoming, pending)) {
    const name = staged.slice(37);
    const file = path.join(pending, staged);
    const archived = path.join(processed, name);
    const hold = () => {
      const result = { status: "held", id: name.slice(0, -5), reason: "reconciliation-required" };
      publishBytes(path.join(held, name + ".receipt"), encode(result), { replace: true });
      syncDirectory(held);
      return result;
    };
    const reject = (reason = "invalid-envelope") => {
      const info = lstatSync(file, { throwIfNoEntry: false });
      if (!info) return;
      if (!info.isFile() || info.nlink !== 1) return hold();
      try { return finish(file, rejected, name, { status: "rejected", reason }); }
      catch { if (exists(file)) return hold(); }
    };
    let snapshot;
    try {
      snapshot = readBytes(file, 32768);
      verified(snapshot, name);
    } catch {
      const result = reject();
      if (result) results.push(result);
      continue;
    }
    const result = withVaultLock(root, () => {
      if (!exists(file)) return;
      requireClean(root);
      try {
        check(snapshot.equals(readBytes(file, 32768)), "Envelope changed");
        const item = verified(snapshot, name);
        // The receipt is published first, so it may be the only surviving record.
        for (const target of [archived + ".receipt", archived]) {
          if (recoverPublishedStage(target)) syncDirectory(processed);
        }
        if (exists(archived)) {
          if (!snapshot.equals(readBytes(archived, 32768))) return reject("replayed-envelope");
          const stored = load(archived + ".receipt");
          check(stored && validChangeId(stored.change_id) && (stored.status === "duplicate" ||
            (stored.status === "committed" && stored.id === item.id && stored.payload_sha256 === item.payload_sha256)),
          "Missing or conflicting processed receipt");
          retirePending(file, processed, snapshot);
          return stored;
        }
        const receipt = accept(options, item, journal);
        return finish(file, processed, name, receipt, snapshot);
      } catch {
        requireClean(root);
        return hold();
      }
    });
    if (result) results.push(result);
  }
  return results;
}

export function busCommand([command, ...args]) {
  const fields = { "inbox-submit": ["incoming", "input"], "broadcast-release": ["root", "input", "commit"],
    "inbox-drain": ["root", "project", "owner", "commit", "feedback-cli", "records-root", "expected-receipt"] };
  const options = Object.fromEntries([...fields[command], "json"].map(name =>
    [name, { type: ["commit", "json"].includes(name) ? "boolean" : "string" }]));
  const { values, tokens } = parseArgs({ args, options, tokens: true });
  if (values["feedback-cli"]) check(values["records-root"], "Select the grant records directory");
  if (values["expected-receipt"]) check(values["feedback-cli"], "Select a Supervisor adapter");
  check(tokens.length === Object.keys(values).length);
  if (command === "inbox-submit") return submit(values.incoming, load(values.input));
  check(values.commit && path.isAbsolute(values.root) && realpathSync.native(values.root) === values.root);
  if (command === "inbox-drain") return drain(values);
  const bus = privateFolder(vaultState(values.root), "bus");
  return broadcast(privateFolder(bus, "broadcast"), load(values.input));
}
