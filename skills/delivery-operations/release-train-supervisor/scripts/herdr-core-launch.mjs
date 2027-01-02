#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, realpathSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lookupExecutable } from "./orca-driver-adapter.mjs";

import { parseRecordJson, publishBytes, readBytes, verifyPrivateDirectory, withPrivateRecordUpdate,
  privateRecordsRoot } from "./record-io.mjs";
import { coreScreenReady, renderDriverBrief, storeDriverBrief, verifyPlanningTransport, wikiHeader } from "./driver-prompt.mjs";
import { validStructure, admitRelay, publishRelay, launchHistoryReader, relayHistory,
  coreGrantBounds, privateEvidence, utc } from "./handover-write.mjs";
import { isDeepStrictEqual as equal } from "node:util";

const terminalAddress = /^t[0-9a-z]+$/;

function need(condition, message) {
  if (!condition) throw new Error(message);
}

function validSpaceLabel(value) {
  return typeof value === "string" && value.trim() === value && value.length > 0 &&
    value.length <= 256 && !/[\p{Cc}\u2028\u2029]/u.test(value);
}

export function regularSpace({ profile, callerId, space, direct }, lookup) {
  if (profile !== "regular") return { space: undefined, labelArgs: [] };
  need(space === undefined || (validSpaceLabel(space) && !space.startsWith("-")), "Invalid Herdr Core space override");
  let labels;
  if (callerId) {
    try {
      need(terminalAddress.test(callerId), "Invalid caller terminal address");
      const caller = lookup(callerId);
      need(caller.address === callerId && caller.state === "live" && caller.labels &&
        typeof caller.labels === "object" && !Array.isArray(caller.labels), "Herdr caller identity differs");
      for (const key of ["herdr.space", "ovis.workspace"]) {
        need(!Object.hasOwn(caller.labels, key) || validSpaceLabel(caller.labels[key]), "Invalid caller labels");
      }
      need(!caller.labels["herdr.space"]?.startsWith("-"), "Invalid caller space");
      labels = caller.labels;
    } catch {
      need(space !== undefined, "Cannot verify the Core caller terminal or its space");
    }
  }
  const inherited = labels?.["herdr.space"];
  const target = space ?? inherited;
  need(!direct || target !== undefined, "Interactive Core Driver requires a verified caller space or --space");
  const labelArgs = target === undefined ? [] : ["--label", "herdr.space=" + target];
  if (target !== undefined && target === inherited && labels["ovis.workspace"] !== undefined) {
    labelArgs.push("--label", "ovis.workspace=" + labels["ovis.workspace"]);
  }
  return { space: target, labelArgs };
}

export function verifyCoreSpace(observed, placement) {
  need(placement.space === undefined || observed.labels?.["herdr.space"] === placement.space,
    "Owned Herdr terminal is outside the resolved space");
}

export function coreRunArgs(placement, launch, { name, workspace, attempt }) {
  // The Windows lifecycle adds --json to every query before invoking Core.
  const identity = workspace ? ["--name", name, "--cwd", workspace.path] : [];
  return ["run", "--bg", ...identity, "--no-parent", "--no-notify",
    ...placement.labelArgs, "--label", "attempt=" + attempt, ...(workspace ? [] : ["--json"]), "--", ...launch];
}

export function windowsCoreExecutable(env, cwd, lookup = lookupExecutable) {
  const resolved = lookup("hc.exe", env, "win32");
  const relative = path.win32.relative(cwd, resolved);
  need(path.win32.isAbsolute(resolved) && /\.exe$/i.test(resolved) &&
    (path.win32.isAbsolute(relative) || relative.startsWith("..\\")),
    "Expected an absolute native Windows Core executable outside the Driver worktree");
  return resolved;
}

function coreClient(env) {
  const executable = process.platform === "win32"
    ? windowsCoreExecutable(env, realpathSync.native(process.cwd())) : "hc";
  return (argv, timeout = 10000) => execFileSync(executable, argv, {
    env, encoding: "utf8", timeout, maxBuffer: 1024 * 1024, windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function coreIdentity(call) {
  let status;
  try {
    status = JSON.parse(call(["server", "status", "--json"]));
  } catch {
    throw new Error("Cannot verify Core attachment");
  }
  const id = status?.core?.id;
  const version = /^(\d+)\.(\d+)\.(\d+)$/.exec(status?.version);
  need(!status?.error && typeof id === "string" && /^[0-9a-f]{32}$/i.test(id) && version &&
    (+version[1] > 0 || +version[2] > 1 || (+version[2] === 1 && +version[3] >= 23)),
    "Invalid or unsupported Core attachment");
  return id;
}

function launchTerminal(call, placement, launch, callerId, attempt) {
  let address;
  try {
    const receipt = JSON.parse(call(coreRunArgs(placement, launch, { attempt })));
    address = typeof receipt === "string" ? receipt : receipt?.address ?? receipt?.terminal?.address;
    need(typeof address === "string" && terminalAddress.test(address) && address !== callerId &&
      !receipt.error && receipt.first_message?.sent !== false, "Invalid launch receipt");
    return address;
  } catch {
    const handle = typeof address === "string" && terminalAddress.test(address) ? " " + address : "";
    throw new Error("Core launch uncertain, reconcile before retrying. Check hc ls --json for attempt=" + attempt + handle);
  }
}

// Use the approved working directory. Send the brief separately after startup checks.
export function launchCoreDriver(args, { env = process.env, callerId = env.HC_TERMINAL_ID, runnerAttempt, call } = {}) {
  const override = args[0] === "--space";
  const offset = override ? 2 : 0;
  need(args.length === offset + 2 && args[offset] === "--",
    "Usage: herdr-core-launch.mjs [--space <id>] -- <codex|claude|agy>");
  const executable = args[offset + 1];
  need(["codex", "claude", "agy"].includes(executable), "Expected a qualified interactive Driver");
  const launch = executable === "codex" ? [executable, "--no-daemon", "-c", "tui.notifications=false"] : [executable];
  need(env.HERDR_ENV !== "1", "Herdr attachment is ambiguous");
  call ??= coreClient(env);
  const coreId = coreIdentity(call);
  const get = address => {
    const result = JSON.parse(call(["get", address, "--json"]));
    need(result && !result.error && result.address === address && result.state === "live",
      "Cannot verify live Core terminal");
    return result;
  };
  const placement = regularSpace({ profile: "regular", direct: true, callerId,
    space: override ? args[1] : undefined }, get);
  // A caller lookup failure can be overridden, a lost or replaced attachment cannot.
  need(coreIdentity(call) === coreId, "Core attachment changed before launch");
  const attempt = runnerAttempt ?? randomUUID();
  need(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(attempt), "Invalid Core attempt");
  const address = launchTerminal(call, placement, launch, callerId, attempt);
  try {
    const observed = get(address);
    need(observed.first_message?.sent !== false, "Core initial message was not sent");
    verifyCoreSpace(observed, placement);
    need(observed.labels.attempt === attempt, "Core launch attempt differs");
    if (runnerAttempt) {
      need(observed.id, "Missing Core terminal id");
      return { id: observed.id, address, attempt, space: placement.space };
    }
  } catch (error) {
    throw new Error("Reconcile Core terminal " + address + " attempt=" + attempt + " before further input or retry: " + error.message);
  }
  return { address, space: placement.space };
}

function isEntrypoint(file) {
  if (!file || !path.isAbsolute(file)) return false;
  const entry = realpathSync.native(file);
  const script = realpathSync.native(fileURLToPath(import.meta.url));
  return process.platform === "win32" ? path.win32.relative(entry, script) === "" : entry === script;
}

export function herdrAttention(route, card) {
  need(route?.qualified === true && typeof route.deliver === "function", "Unqualified Desktop transport");
  const metadata = { cardId: card.cardId, gateType: card.gateType, number: card.options[0].code[0] };
  need(/^card-[a-f0-9-]{36}$/.test(metadata.cardId) && /^[A-Z]$/.test(metadata.number) &&
    ["scope-drift", "cap-exhaustion", "security-disposition", "governance-stop"].includes(metadata.gateType),
  "Unsafe Desktop alert");
  return route.deliver(Object.freeze(metadata))?.delivered === true;
}

export function coreRecoveryPane(pane, placement) {
  return terminalAddress.test(pane.pane) && validSpaceLabel(placement) && pane.placement === placement &&
    pane.outliveParent === true && pane.firstMessage === true;
}

const shellAgents = new Set(["bash", "zsh", "sh", "fish", "dash", "cmd", "pwsh", "powershell"]);

export function terminalBinding(observed, request, identify) {
  need(observed.name === request.name && terminalAddress.test(observed.address) &&
    Number.isSafeInteger(observed.created_ms) && observed.created_ms > 0 &&
    Number.isSafeInteger(observed.pid) && observed.pid > 0 &&
    observed.labels?.attempt === request.attempt && identify(observed.cwd).id === request.workspace.id &&
    identify(request.workspace.path).id === request.workspace.id, "Herdr terminal or workspace identity differs");
  return { address: observed.address, name: observed.name, created_ms: observed.created_ms, pid: observed.pid,
    coreId: request.coreId, directoryId: request.workspace.id };
}

function coreExecutable(value) {
  const executable = typeof value === "string" ? path.win32.basename(value).toLowerCase().replace(/\.exe$/, "") : "";
  const aliases = { "claude-code": "claude", "grok-build": "grok", antigravity: "agy" };
  return Object.hasOwn(aliases, executable) ? aliases[executable] : executable;
}

export function liveRegularAgent(terminal, expected, message = true) {
  if (terminal.state !== "live" || message && terminal.first_message?.sent === false) return false;
  const foreground = coreExecutable(terminal.foreground?.name);
  const argv0 = coreExecutable(terminal.argv?.[0]);
  if (shellAgents.has(foreground) || shellAgents.has(argv0)) return false;
  const app = terminal.status?.app;
  if (app != null && coreExecutable(app) !== expected) return false;
  return foreground === expected || coreExecutable(app) === expected || argv0 === expected;
}


const changePattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-7][0-9a-hjkmnp-tv-z]{25}$/;
const token = /^[a-z0-9][a-z0-9_-]{0,90}$/;
const revision = /^[a-f0-9]{40}$/;
const hash = input => createHash("sha256").update(input).digest("hex");
const present = file => lstatSync(file, { throwIfNoEntry: false });
const safeText = value => typeof value === "string" && value.trim() === value && value.length &&
  !/[\p{Cc}\u2028\u2029]/u.test(value);

function exact(value, keys) {
  need(value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)), "Invalid fields");
}

function canonical(file) {
  need(safeText(file) && path.isAbsolute(file) && path.normalize(file) === file &&
    realpathSync.native(file) === file, "Noncanonical path");
  return file;
}

function outsideGit(directory) {
  for (let dir = canonical(directory); ; dir = path.dirname(dir)) {
    need(!present(path.join(dir, ".git")) && !(present(path.join(dir, "HEAD")) &&
      present(path.join(dir, "objects"))), "Private path inside Git");
    if (path.dirname(dir) === dir) break;
  }
}

function privateInput(file, preview) {
  canonical(file);
  outsideGit(path.dirname(file));
  // Windows ACL verification uses a PowerShell helper. Never start it for a preview.
  if (preview && process.platform === "win32") return parseRecordJson(readBytes(file, 65536));
  return privateEvidence(file);
}

function decodeBatch(args, report) {
  const [mode, file, ...flags] = args;
  const launch = mode === "--wave-launch";
  need((launch || mode === "--batch-grant") && flags.every(x => ["--json", "--dry-run"].includes(x)) &&
    flags.length === new Set(flags).size, "Batch arguments");
  const preview = flags.includes("--dry-run");
  const request = privateInput(file, preview);
  exact(request, ["schema_version", "project", "wave_id", "repository", "records_root", "slots"]);
  const { project, wave_id, repository, records_root: root, slots } = request;
  need(request.schema_version === 1 && [project, wave_id].every(v => safeText(v) && token.test(v)) &&
    Array.isArray(slots) && slots.length > 0 && slots.length <= 64, "Batch header");
  report.slots = slots.map((_, index) => ({ index, outcome: "unattempted" }));
  canonical(repository);
  outsideGit(root);
  const changes = new Set(), destinations = new Set(), decisions = new Set();
  for (const [index, slot] of slots.entries()) {
    report.slots[index].outcome = "invalid";
    exact(slot, ["change_id", "phase", "base", "destination", "agent", ...(launch ?
      ["branch", "brief"] : ["decision", "checkpoint", "session"])]);
    const { change_id: change, phase, base, destination, agent } = slot;
    need([change, phase, base, destination].every(safeText) && changePattern.test(change) &&
      token.test(phase) && revision.test(base) && ["codex", "claude", "agy"].includes(agent) &&
      !changes.has(change) && path.isAbsolute(destination) && path.normalize(destination) === destination &&
      path.basename(destination) === change && !destinations.has(destination.toLowerCase()), "Slot identity");
    canonical(path.dirname(destination));
    changes.add(change);
    destinations.add(destination.toLowerCase());
    const directory = path.join(root, change);
    if (launch) {
      need(slot.branch === "change/" + change && slot.brief === path.join(root, "changes", change,
        phase + "-instructions.md"), "Launch references");
      if (preview) {
        canonical(slot.brief);
        const windows = process.platform === "win32";
        if (!windows) verifyPrivateDirectory(path.dirname(slot.brief));
        const source = readBytes(slot.brief, 65536, { ownerOnly: !windows });
        renderDriverBrief(new TextDecoder("utf8", { fatal: true }).decode(source), briefOptions(root, change, "preview"));
      }
    } else {
      need(slot.checkpoint === path.join(directory, "driver-handover.json") &&
        slot.session === path.join(directory, "launch.json") &&
        slot.decision === path.join(directory, "operator-decision.json"), "Grant references");
      const decision = privateInput(slot.decision, preview);
      need(decision.change_id === change && validStructure("decision", decision) &&
        !decisions.has(decision.decision_id), "Duplicate or invalid decision");
      decisions.add(decision.decision_id);
    }
    const literal = launch ? renderDriverBrief("preview", briefOptions(root, change, "preview")).pointer :
      decisionPointer(directory);
    report.slots[index] = { index, length: literal.length, outcome: preview ? "preview" : "unattempted" };
  }
  return { request, file, launch, root, preview, digest: hash(readBytes(file, 65536)) };
}

function briefOptions(recordsRoot, change, request) {
  return { recordsRoot, change, request, quoting: process.platform === "win32" ? "powershell" : "posix" };
}

function decisionPointer(directory) {
  const file = path.join(directory, "supervisor-decision.json");
  const quoted = file.replaceAll("'", process.platform === "win32" ? "''" : "'\\''");
  const line = "Read '" + quoted + "' and independently verify the checkpoint and authority before acting.";
  need(safeText(line) && line.length <= 650, "Relay length");
  return line;
}

function identify(file) {
  const stat = lstatSync(canonical(file), { bigint: true });
  need(stat.isDirectory() && stat.ino !== 0n, "Directory identity");
  return { path: file, id: stat.dev + ":" + stat.ino };
}

function git(cwd, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  return execFileSync("git", ["--no-optional-locks", "-C", cwd, ...args], {
    env, timeout: 30000, encoding: "utf8", windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
  }).trimEnd();
}

function checkout(batch, slot, head, create = false, blocked = false) {
  const { repository } = batch.request;
  const { destination, base, change_id } = slot;
  const run = args => batch.git(repository, args);
  const nativePath = value => path.normalize(value);
  const repoIdentity = identify(repository);
  need(!batch.repoIdentity || equal(batch.repoIdentity, repoIdentity), "Repository replaced");
  batch.repoIdentity = repoIdentity;
  const branch = "change/" + change_id;
  const ref = "refs/heads/" + branch;
  need(revision.test(head) && nativePath(run(["rev-parse", "--show-toplevel"])) === repository &&
    run(["remote", "get-url", "origin"]) === batch.origin &&
    (!batch.launch || run(["rev-parse", "--verify", "refs/remotes/origin/main"]) === base) &&
    run(["rev-parse", "--verify", head + "^{commit}"]) === head, "Repository or revision drift");
  run(["merge-base", "--is-ancestor", base, head]);
  const trees = run(["worktree", "list", "--porcelain", "-z"]).split("\0\0").filter(Boolean);
  const owners = trees.filter(tree => tree.split("\0").includes("branch " + ref));
  const location = trees.filter(tree => nativePath(tree.split("\0")[0].slice(9)) === destination);
  const exists = present(destination);
  need(equal(batch.parents.get(change_id), identify(path.dirname(destination))), "Destination parent replaced");
  if (!exists) {
    const current = run(["for-each-ref", "--format=%(objectname)", ref]);
    need(batch.launch && !location.length && !owners.length && (!current || current === head), "Branch occupied");
    if (!create) return null;
    run(["worktree", "add", ...(current ? [destination, branch] : ["-b", branch, destination, head])]);
    need(present(destination), "Worktree creation failed");
    return checkout(batch, slot, head);
  }
  const workspace = identify(destination);
  const local = args => batch.git(destination, args);
  need(location.length === 1 && owners.length === 1 && owners[0] === location[0] &&
    !location[0].split("\0").some(row => /^(locked|prunable)/.test(row)) &&
    local(["symbolic-ref", "HEAD"]) === ref && local(["rev-parse", "HEAD"]) === head &&
    local(["rev-parse", "--path-format=absolute", "--git-common-dir"]) ===
      run(["rev-parse", "--path-format=absolute", "--git-common-dir"]) &&
    ((!batch.launch && blocked) || !local(["status", "--porcelain", "--untracked-files=all"])), "Unclean or foreign worktree");
  need(equal(workspace, identify(destination)), "Worktree replaced");
  return workspace;
}

// The operator pins the qualified read-only project integration independently of every request.
function hostReadback(env, query) {
  const file = canonical(env.HERDR_SUPERVISOR_READER);
  const started = Date.now();
  need(hash(readBytes(file, 1024 * 1024)) === env.HERDR_SUPERVISOR_READER_SHA256, "Reader pin");
  const nonce = randomUUID();
  const result = parseRecordJson(execFileSync(process.execPath, [file, "--read-only"], {
    input: JSON.stringify({ ...query, nonce }), timeout: 90000, maxBuffer: 1024 * 1024,
    windowsHide: true, stdio: ["pipe", "pipe", "pipe"],
  }));
  need(result.nonce === nonce && result.verified === true && utc(result.observed_at) >= started &&
    utc(result.observed_at) <= Date.now(), "Unverified observation");
  return result;
}

function selection(batch) {
  batch.reason = "custody";
  const { request, root, env, digest } = batch;
  const { project, repository, wave_id, slots } = request;
  need(equal(privateInput(batch.file, false), request) && hash(readBytes(batch.file, 65536)) === digest, "Changed request");
  const vault = canonical(env.HERDR_SUPERVISOR_VAULT);
  const local = path.join(vault, "_meta", "local.md");
  need(!batch.git(vault, ["ls-files", "--stage", "--", "_meta/local.md"]), "Tracked private settings");
  batch.git(vault, ["check-ignore", "--quiet", "--", "_meta/local.md"]);
  const binding = wikiHeader(local, true).projects.find(row => row.project_key === project);
  const native = key => binding[key + "_" + process.platform] ?? binding[key];
  need(native("repository_root") === repository && native("records_root") === root &&
    binding.project_path === "projects/" + project, "Project binding");
  const directory = path.join(vault, binding.project_path);
  const profile = path.join(directory, "PROJECT.md");
  const meta = wikiHeader(profile);
  batch.reason = "authority";
  const observed = batch.observe({ operation: "admission", project, wave_id, digest, launch: batch.launch });
  const now = Date.now();
  need(observed.project === project && observed.wave_id === wave_id && observed.request_sha256 === digest &&
    observed.confirmed === true && observed.paused === false && observed.ready === true &&
    observed.claim === true && observed.leases === true && observed.all_pr_pages_reconciled === true &&
    observed.inventory_complete === true && (!batch.launch || observed.history_complete === true) &&
    utc(observed.expires_at) > now && utc(observed.issued_at) <= now &&
    observed.profile_sha256 === hash(readBytes(profile, 1024 * 1024)) &&
    meta.type === "project" && (meta.project_key ?? project) === project &&
    (meta.repo ?? meta.repository) === binding.repository && safeText(binding.repository) &&
    safeText(observed.origin) && observed.repository === binding.repository, "Admission");
  const markers = slots.map(({ change_id }) => [change_id, observed.slots[change_id].ready_text]);
  const pins = [markers, observed.origin, observed.profile_sha256, observed.space, observed.claim_id,
    observed.grant_sha256, observed.wave_train, observed.claim_wave_train, observed.recovery_reference,
    hash(readBytes(local, 1024 * 1024)), identify(root).id];
  need(!batch.pins || equal(batch.pins, pins), "Project substitution");
  batch.pins = pins;
  batch.markers = new Map(markers);
  batch.origin = observed.origin;
  const nowDir = path.join(directory, "briefs", "now");
  const active = readdirSync(nowDir).filter(name => name.endsWith(".md")).map(name => name.slice(0, -3));
  const refs = new Set();
  for (const [index, slot] of slots.entries()) {
    batch.index = index;
    const change = slot.change_id;
    const brief = path.join(nowDir, change + ".md");
    const header = wikiHeader(brief, false, true);
    const proof = observed.slots[change];
    need(active.includes(change) && proof.destination === slot.destination, "Unapproved target");
    need(header.change_id === change && header.project === project && header.lane === "now" &&
      proof.brief_sha256 === hash(readBytes(brief, 1024 * 1024)) && proof.scope_paths === header.scope_paths &&
      safeText(proof.scope_paths) && proof.agent === slot.agent && proof.qualified === true &&
      safeText(proof.ready_text) && proof.ready_text.length <= 120 && !/^ready$/i.test(proof.ready_text) &&
      proof.phase === slot.phase && proof.change_id === change && proof.base === slot.base &&
      proof.authorized === true && proof.revoked === false && utc(proof.issued_at) <= now &&
      utc(proof.expires_at) > now && safeText(proof.reference) && !refs.has(proof.reference), "Phase authority");
    refs.add(proof.reference);
    checkPhaseRecords(root, slot, proof, now);
    for (const peer of active) {
      if (peer === change) continue;
      const pair = proof.overlap[peer];
      need(pair.primary_disjoint === true && pair.result === "pass" &&
        pair.peer_sha256 === hash(readBytes(path.join(nowDir, peer + ".md"), 1024 * 1024)) &&
        pair.shared.every(file => observed.parallel_companions.includes(file)), "Scope conflict");
    }
  }
  batch.index = undefined;
  return { observed, vault };
}

function checkPhaseRecords(root, slot, proof, now) {
  const change = slot.change_id;
  const direct = path.join(root, change, "grant.json");
  const continuation = path.join(root, "changes", change, "planning", "continuation.json");
  if (present(direct)) {
    const grant = readBound(direct, proof.phase_sha256);
    need(grant.change_id === change && grant.base === slot.base && grant.phase === slot.phase &&
      grant.brief_sha256 === proof.brief_sha256 && grant.revoked !== true &&
      utc(grant.issued_at) <= now && utc(grant.expires_at) > now, "Phase grant drift");
  }
  if (present(continuation)) {
    const result = readBound(continuation, proof.continuation_sha256);
    const { approval, grant } = result;
    need(approval.approved === true && grant.verified === true && approval.verified === true &&
      approval.reference === grant.approvalReference && grant.change === change &&
      approval.change === change && grant.workspace === slot.destination &&
      grant.plan === approval.plan && grant.planDigest === approval.planDigest &&
      (!proof.execution || result.executionAuthorized === true) &&
      (!proof.planCommit || (grant.plan === proof.planCommit && grant.planDigest === proof.planDigest)),
      "Continuation drift");
  }
  need(proof.phase_verified === true && safeText(proof.authority_sha256) &&
    /^[0-9a-f]{64}$/.test(proof.authority_sha256), "Unsealed phase authority");
}

function readBound(file, digest) {
  const value = privateEvidence(file);
  const bytes = readBytes(file, 65536, { ownerOnly: true });
  need(hash(bytes) === digest && equal(parseRecordJson(bytes), value), "Seal changed");
  return value;
}

function waveState(batch, observation) {
  batch.reason = "authority";
  const { root, request, launch } = batch;
  const { project, wave_id, slots } = request;
  const now = Date.now();
  need(typeof observation.wave_train === "boolean" && typeof observation.claim_wave_train === "boolean",
    "Unclear wave bounds");
  let grant;
  if (observation.wave_train || observation.claim_wave_train) {
    const raw = readBound(path.join(root, "grant.json"), observation.grant_sha256);
    grant = coreGrantBounds(root, raw, observation, launch);
    need(grant.project === project && grant.grant_id === observation.grant_id && safeText(grant.grant_id) &&
      utc(grant.deadline) === utc(observation.deadline) && utc(grant.deadline) > now && utc(grant.issued_at) <= now &&
      grant.revoked !== true && observation.grant_current === true && (!launch || observation.route_separated === true) &&
      ["auto_promote", "auto_approve"].every(key => typeof grant[key] === "boolean" &&
        grant[key] === observation[key]) && !["change_id", "phase", "action", "decision", "grants",
        "decision_id", "approval", "planCommit", "candidate"].some(key => Object.hasOwn(grant, key)),
      "Wave-Train authority");
    if (launch) need(Number.isSafeInteger(grant.waves_remaining) && grant.waves_remaining >= 0 &&
      observation.dedicated === true, "Wave ceiling");
  }
  if (!launch) return { grant };
  batch.reason = "history";
  const state = batch.readHistory(root, project, grant, now);
  const start = state.byWave.get(wave_id);
  if (start) {
    need(start.route !== "tick" && start.grant_id === (grant?.grant_id ?? null) && slots.every(slot => start.changes.includes(slot.change_id)) &&
      (batch.start ? equal(start, batch.start) : observation.recovery === true &&
        safeText(observation.recovery_reference) && observation.recovery_reference !== observation.reference &&
        observation.reconciled === true), "Wave already started");
  } else {
    need(!batch.start && !observation.recovery && (!grant || state.consumed < grant.waves_remaining),
      "No capacity or missing start");
  }
  if (grant) need(state.consumed <= grant.waves_remaining, "Contradictory balance");
  return { ...state, start, grant };
}

function save(file, value, replace = false, beforePublish) {
  verifyPrivateDirectory(path.dirname(file));
  publishBytes(file, Buffer.from(JSON.stringify(value) + "\n"), { replace, beforePublish });
  need(equal(privateEvidence(file), value), "Evidence readback");
}

function privateChild(parent, name) {
  verifyPrivateDirectory(parent);
  const dir = path.join(parent, name);
  if (!present(dir)) mkdirSync(dir, { mode: 0o700 });
  verifyPrivateDirectory(dir);
  return dir;
}

function startWave(batch, state) {
  if (state.start) return state.start;
  const { project, wave_id, slots } = batch.request;
  const file = path.join(privateChild(privateChild(batch.root, "waves"), wave_id), "wave-launch.json");
  const value = { project, wave_id, grant_id: state.grant?.grant_id ?? null,
    ...(!state.grant ? { route: "manual" } : {}),
    changes: slots.map(s => s.change_id), request_sha256: batch.digest, created_at: new Date().toISOString() };
  save(file, value, false, () => {
    const selected = selection(batch);
    const current = waveState(batch, selected.observed);
    currentWindow(selected.observed, slots, current.grant);
    need(!current.start && equal(current.grant, state.grant), "Grant changed before start");
  });
  return value;
}

function inventory(batch) {
  const { call, env } = batch;
  need(coreIdentity(call) === batch.core, "Core replaced");
  const result = JSON.parse(call(["ls", "--json"]));
  const rows = result.terminals ?? result;
  need(!result.error && Array.isArray(rows) && rows.every(row => safeText(row.address) &&
    terminalAddress.test(row.address) && safeText(row.cwd) && path.isAbsolute(row.cwd) && safeText(row.state)) && new Set(rows.map(r => r.address)).size === rows.length, "Inventory");
  const placement = regularSpace({ profile: "regular", direct: true, space: batch.space,
    callerId: env.HC_TERMINAL_ID }, address => JSON.parse(call(["get", address, "--json"])));
  need(!batch.placement || equal(batch.placement, placement), "Placement drift");
  batch.placement = placement;
  return rows;
}

function binding(batch, slot, workspace, attempt, address, startup) {
  const rows = inventory(batch);
  const row = rows.find(item => item.address === address);
  if (startup && !row && !startup.identity) return null;
  need(address !== batch.env.HC_TERMINAL_ID && row?.state === "live" && row.cwd === workspace.path &&
    (row.agent == null || coreExecutable(row.agent) === slot.agent), "Live agent");
  const live = JSON.parse(batch.call(["get", address, "--json"]));
  need(!live.error && live.address === address && safeText(live.id) && live.cwd === workspace.path &&
    (!row.id || row.id === live.id) && (!row.pid || row.pid === live.pid) &&
    (!row.created_ms || row.created_ms === live.created_ms) && live.state === "live" &&
    (!live.agent || coreExecutable(live.agent) === slot.agent), "Terminal identity");
  verifyCoreSpace(live, batch.placement);
  const identity = terminalBinding(live, { attempt, name: slot.change_id, coreId: batch.core, workspace }, identify);
  const current = { ...identity, id: live.id, attempt, cwd: live.cwd, agent: slot.agent, space: batch.placement.space };
  const ready = row.agent != null && liveRegularAgent(live, slot.agent, false);
  if (startup) {
    startup.identity ??= current;
    need(equal(startup.identity, current), "Startup identity changed");
    if (!ready) return null;
  }
  need(ready, "Agent unavailable");
  const screen = JSON.parse(batch.call(["read", address, "--lines", "100", "--json"]));
  need(!screen.error && typeof screen.text === "string", "Missing agent screen");
  if (!coreScreenReady(screen.text, batch.markers.get(slot.change_id))) {
    if (startup) return null;
    throw new Error("Agent composer unavailable");
  }
  return current;
}

function waitForDriver(batch, slot, plan, address) {
  const startup = {};
  const deadline = performance.now() + 10000;
  const wait = new Int32Array(new SharedArrayBuffer(4));
  const probe = { ...batch, call(argv) {
    const remaining = Math.ceil(deadline - performance.now());
    need(remaining > 0, "Startup timeout");
    return batch.call(argv, remaining);
  } };
  for (let poll = 0; poll < 40 && performance.now() < deadline; poll++) {
    const current = binding(probe, slot, plan.workspace, plan.attempt, address, startup);
    const remaining = deadline - performance.now();
    if (current && remaining > 0) return current;
    if (remaining > 0) Atomics.wait(wait, 0, 0, Math.min(250, remaining));
  }
  throw new Error("Agent startup deadline exceeded");
}

function verifySession(batch, slot, record, workspace) {
  need(record.session === record.binding.id && record.attempt === record.binding.attempt &&
    equal(record.binding, binding(batch, slot, workspace, record.attempt, record.binding.address)), "Session changed");
}

function phaseBrief(batch, slot, proof, vault) {
  const dir = path.dirname(slot.brief);
  verifyPrivateDirectory(dir);
  const bytes = readBytes(slot.brief, 65536, { ownerOnly: true });
  need(hash(bytes) === proof.instructions_sha256, "Phase instructions");
  const prompt = new TextDecoder("utf8", { fatal: true }).decode(bytes);
  const { project } = batch.request;
  const admission = { project, change: slot.change_id, vault, recordsRoot: batch.root, online: true };
  batch.transport(prompt, { ...admission, admission: proof.intake ? admission : undefined,
    agent: slot.agent, openspec_mode: proof.openspec_mode });
  return prompt;
}

function inspectSlot(batch, slot, state, selected, running) {
  const { observed, vault } = selected;
  const { change_id: change, destination } = slot;
  const proof = observed.slots[change];
  const directory = path.join(batch.root, change);
  batch.reason = "history";
  const history = batch.launch ? state.records.filter(record => record.change_id === change) :
    relayHistory(batch.root, batch.request.project, change, Date.now());
  batch.reason = "authority";
  const head = proof.head;
  const authority = [proof.authority_sha256, proof.brief_sha256, proof.instructions_sha256, proof.checkpoint_sha256,
    proof.session_sha256, proof.decision_sha256, proof.phase_sha256, proof.continuation_sha256];
  need(Number.isSafeInteger(proof.literal_limit) && proof.literal_limit > 0 &&
    (proof.initial === true ? head === slot.base : proof.checkpoint_verified === true), "Phase checkpoint");
  batch.reason = "custody";
  const checkpoint = batch.launch ? null : readBound(slot.checkpoint, proof.checkpoint_sha256);
  const workspace = checkout(batch, slot, head, false, checkpoint?.state === "blocked");
  if (running && !running.workspace) need(!workspace, "Worktree appeared");
  if (!batch.launch) {
    const record = readBound(slot.session, proof.session_sha256);
    const value = readBound(slot.decision, proof.decision_sha256);
    const file = path.join(directory, "supervisor-decision.json");
    const prior = privateEvidence(file, true);
    need(checkpoint.change_id === change && checkpoint.head === head && value.change_id === change &&
      record.change_id === change && record.wave_id === batch.request.wave_id &&
      record.base === slot.base && record.phase === slot.phase && !record.retired &&
      history.some(h => h.attempt === record.attempt && !h.retired) &&
      ["decision", "brief-continue"].includes(proof.route) && proof.delivery_verified === true, "Decision identity");
    batch.reason = "authority";
    admitRelay(value, checkpoint, proof, Date.now());
    if (running?.published) need(equal(prior, value) &&
      readBytes(file, 65536, { ownerOnly: true }).equals(Buffer.from(JSON.stringify(value) + "\n")),
      "Published bytes changed");
    else need((!prior || (validStructure("decision", prior) && prior.change_id === change &&
      prior.decision_id !== value.decision_id && utc(prior.issued_at) < utc(value.issued_at))) &&
      (running?.publishing || !present(path.join(batch.root, "decision-" + hash(value.decision_id) + ".json"))),
      "Replayed decision");
    batch.reason = "custody";
    verifySession(batch, slot, record, workspace);
    const line = decisionPointer(directory);
    need(line.length <= proof.literal_limit && (!state.grant || !proof.automatic ||
      !value.action.startsWith("approve") || state.grant.auto_approve), "Decision limits");
    return { value, record, workspace, line, head, authority, reference: proof.reference, grant: proof.grantReference };
  }

  batch.reason = "authority";
  need(!state.grant || !proof.promoted || state.grant.auto_promote, "Automatic promotion disabled");
  const prompt = phaseBrief(batch, slot, proof, vault);
  const attempt = running?.attempt ?? randomUUID();
  const options = briefOptions(batch.root, change, attempt);
  const { pointer: line } = renderDriverBrief(prompt, options);
  need(line.length <= proof.literal_limit && safeText(line), "Brief limit");
  batch.reason = "custody";
  const rows = inventory(batch);
  for (const prior of history) {
    if (prior.attempt === running?.attempt) {
      need(!prior.retired && prior.request_sha256 === batch.digest, "Attempt replaced");
      continue;
    }
    need(prior.retired === true && proof.retired_attempts.includes(prior.attempt) &&
      !rows.some(row => row.id === prior.session || row.labels?.attempt === prior.attempt ||
        row.address === prior.binding?.address), "Prior Driver");
  }
  if (!running?.record) {
    need(proof.unoccupied === true && !rows.some(row => row.name === change ||
      path.relative(destination, row.cwd) === "" || row.labels?.change_id === change), "Occupied slot");
  } else {
    need(equal(privateEvidence(path.join(directory, "launch.json")), running.record), "Launch changed");
    verifySession(batch, slot, running.record, workspace);
  }
  return { prompt, options, attempt, workspace, head, authority, line, reference: proof.reference };
}

function preflight(batch) {
  const selected = selection(batch);
  if (!batch.core) {
    batch.reason = "custody";
    batch.core = coreIdentity(batch.call);
    batch.space = selected.observed.space;
  }
  const state = waveState(batch, selected.observed);
  const plans = batch.request.slots.map((slot, index) => {
    batch.index = index;
    return inspectSlot(batch, slot, state, selected);
  });
  batch.index = undefined;
  batch.reason = "authority";
  currentWindow(selected.observed, batch.request.slots, state.grant);
  if (!batch.launch) {
    for (const key of ["reference", "grant", "session"]) {
      const ids = plans.map(plan => key === "session" ? plan.record.session : plan[key]);
      need(new Set(ids).size === plans.length, "Shared authority or session");
    }
  }
  return { state, plans };
}

function currentWindow(observed, slots, grant) {
  const now = Date.now();
  need(utc(observed.expires_at) > now && (!grant || utc(grant.deadline) > now) &&
    slots.every(slot => utc(observed.slots[slot.change_id].expires_at) > now), "Expired evidence");
}

function recheck(batch, slot, plan) {
  const selected = selection(batch);
  const state = waveState(batch, selected.observed);
  const current = inspectSlot(batch, slot, state, selected, plan);
  batch.reason = "authority";
  for (const key of ["head", "authority", "line", "prompt", "value", "reference", "grant"]) {
    need(equal(plan[key], current[key]), "Phase drift");
  }
  batch.reason = "custody";
  if (plan.workspace) need(equal(plan.workspace, current.workspace), "Directory replaced");
  if (!batch.launch) need(equal(plan.record, current.record), "Binding replaced");
  need(coreIdentity(batch.call) === batch.core, "Replaced Core");
  batch.reason = "authority";
  currentWindow(selected.observed, [slot], state.grant);
  batch.reason = "custody";
}

function launchSlot(batch, slot, plan, dir) {
  const { agent, change_id, phase } = slot;
  const { attempt } = plan;
  const record = { change_id, phase, attempt, base: slot.base, wave_id: batch.request.wave_id,
    ...(batch.start.grant_id === null ? { route: "manual" } : {}),
    grant_id: batch.start.grant_id, created_at: new Date().toISOString(), request_sha256: batch.digest };
  const intent = path.join(dir, "attempt-" + attempt + ".json");
  save(intent, record);
  recheck(batch, slot, plan);
  plan.workspace ??= checkout(batch, slot, plan.head, true);
  need(plan.workspace, "No worktree");
  recheck(batch, slot, plan);
  const stored = storeDriverBrief(plan.prompt, plan.options);
  need(stored.pointer === plan.line, "Transport changed");
  plan.stored = stored.file;
  const launch = agent === "codex" ? [agent, "--no-daemon", "-c", "tui.notifications=false"] : [agent];
  const args = coreRunArgs(batch.placement, launch, { name: change_id, workspace: plan.workspace, attempt });
  args.splice(1, 0, "--json");
  recheck(batch, slot, plan);
  batch.reason = "startup";
  const receipt = JSON.parse(batch.call(args));
  if (typeof receipt?.address === "string" && terminalAddress.test(receipt.address)) save(intent, { ...record, address: receipt.address }, true);
  need(!receipt.error && typeof receipt.address === "string" && terminalAddress.test(receipt.address) && receipt.address !== batch.env.HC_TERMINAL_ID &&
    receipt.name === change_id && receipt.cwd === slot.destination && Object.hasOwn(receipt, "agent") &&
    (receipt.agent === null || coreExecutable(receipt.agent) === agent) &&
    receipt.state === "live" && (receipt.turn === null || safeText(receipt.turn) || Number.isSafeInteger(receipt.turn)), "Idle receipt");
  const live = waitForDriver(batch, slot, plan, receipt.address);
  batch.reason = "custody";
  plan.record = { ...record, session: live.id, binding: live };
  const file = path.join(dir, "launch.json");
  const prior = privateEvidence(file, true);
  if (prior) {
    const history = privateChild(dir, "launch-history");
    save(path.join(history, hash(prior.attempt) + ".json"), prior);
  }
  save(file, plan.record, !!prior);
}

function deliver(batch, slot, plan, dir) {
  const { binding: terminal } = plan.record;
  const key = hash(plan.value?.decision_id ?? plan.attempt);
  const intent = { change_id: slot.change_id, request_sha256: batch.digest, attempt: terminal.attempt,
    line_sha256: hash(plan.line), created_at: new Date().toISOString() };
  const check = () => {
    if (batch.launch) need(readBytes(plan.stored, 65536, { ownerOnly: true }).equals(Buffer.from(plan.prompt)),
      "Brief changed");
    recheck(batch, slot, plan);
  };
  const readback = () => {
    const proof = batch.observe({ operation: "native-input", ...intent, terminal });
    need(proof.attempt === terminal.attempt && proof.session === terminal.id &&
      proof.line_sha256 === intent.line_sha256 && proof.request_sha256 === batch.digest &&
      utc(proof.observed_at) >= utc(intent.created_at) && utc(proof.observed_at) <= Date.now(), "Native readback");
    return proof.status;
  };
  save(path.join(dir, "input-" + key + ".json"), intent);
  check();
  verifySession(batch, slot, plan.record, plan.workspace);
  batch.reason = "delivery";
  const response = JSON.parse(batch.call(["send", terminal.address, plan.line, "--json"]));
  need(response && !response.error && response.sent !== false, "Send failed");
  let status = readback();
  if (status === "pending-exact-draft") {
    check();
    batch.reason = "delivery";
    need(readback() === status, "Pending draft changed");
    verifySession(batch, slot, plan.record, plan.workspace);
    const entered = JSON.parse(batch.call(["keys", terminal.address, "enter", "--json"]));
    need(entered && !entered.error, "Enter failed");
    status = readback();
  }
  need(status === "delivered", "Delivery uncertain");
  save(path.join(dir, "delivered-" + key + ".json"), { ...intent, verified_at: new Date().toISOString() });
}

export async function runCoreBatch(args, adapters = {}) {
  const report = { ok: false, code: "invalid-request", slots: [] };
  let batch;
  try {
    batch = decodeBatch(args, report);
    batch.reason = "custody";
    if (batch.preview) return { ...report, ok: true, code: "preview",
      pending: ["custody", "authority", "project", "history", "git", "core", "delivery"] };
    report.code = "admission-held";
    if (batch.launch) batch.readHistory = await launchHistoryReader();
    const env = adapters.env ?? process.env;
    need(env.HERDR_ENV !== "1" && privateRecordsRoot(batch.root) === batch.root, "Attachment or custody");
    Object.assign(batch, { env, git: adapters.git ?? git, call: adapters.call ?? coreClient(env),
      transport: adapters.transport ?? verifyPlanningTransport,
      observe: adapters.observe ?? (query => hostReadback(env, query)) });
    batch.parents = new Map(batch.request.slots.map(slot => [slot.change_id, identify(path.dirname(slot.destination))]));
    preflight(batch);
    batch.reason = "custody";
    withPrivateRecordUpdate(path.join(batch.root, "wave-dispatch"), () => {
      const { state, plans } = preflight(batch);
      report.code = "dispatch-held";
      if (batch.launch) {
        batch.reason = "history";
        report.slots[0].outcome = "held";
        batch.start = startWave(batch, state);
      }
      for (const [index, slot] of batch.request.slots.entries()) {
        const plan = plans[index];
        const active = report.slots[index];
        active.outcome = "held";
        recheck(batch, slot, plan);
        batch.reason = "custody";
        const dir = privateChild(batch.root, slot.change_id);
        active.monitor = "arm-and-verify-one-same-turn";
        if (batch.launch) launchSlot(batch, slot, plan, dir);
        else {
          plan.publishing = true;
          publishRelay(batch.root, plan.value, () => recheck(batch, slot, plan));
          plan.published = true;
        }
        deliver(batch, slot, plan, dir);
        active.outcome = "completed";
      }
    });
    return { ...report, code: "completed", ok: true };
  } catch {
    const allowed = ["authority", "history", "custody", "startup", "delivery"];
    const reason = allowed.includes(batch?.reason) ? batch.reason : "invalid-request";
    for (const slot of report.slots) {
      if (slot.outcome === "invalid") slot.reason_code = "invalid-request";
      if (slot.outcome === "held" || (report.code === "admission-held" &&
        (batch.index === undefined || batch.index === slot.index))) {
        slot.outcome = "held";
        slot.reason_code = reason;
      }
    }
    return report;
  }
}

if (isEntrypoint(process.argv[1])) {
  const args = process.argv.slice(2);
  if (args.some(arg => ["--wave-launch", "--batch-grant", "--dry-run", "--json"].includes(arg))) {
    runCoreBatch(args).then(result => {
      console.log(JSON.stringify(result));
      if (!result.ok) process.exitCode = 1;
    });
  } else try {
    const runnerAttempt = args[0] === "--runner-attempt" ? args.splice(0, 2)[1] : undefined;
    console.log(JSON.stringify(launchCoreDriver(args, { runnerAttempt })));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
