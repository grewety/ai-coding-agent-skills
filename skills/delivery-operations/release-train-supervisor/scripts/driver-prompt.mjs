import { stripVTControlCharacters } from "node:util";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { lstatSync, readdirSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { privateRecordsRoot, readPrivateJson, parseRecordJson, publishBytes, readBytes, verifyPrivateDirectory } from "./record-io.mjs";

const promptLimit = 500;
const recordLimit = 64 * 1024;
const changeId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-7][0-9a-hjkmnp-tv-z]{25}$/;

const sha = /^[0-9a-f]{40}$/;
const control = /[\p{Cc}]/u;
const agents = new Set(["codex", "claude", "agy", "grok", "hermes"]);

// The host qualifies an idle footer for the selected client. Earlier output is never readiness.
export function coreScreenReady(text, marker) {
  if (typeof text !== "string" || typeof marker !== "string" || !marker.trim() || control.test(marker)) return false;
  const lines = stripVTControlCharacters(text).trimEnd().split(/\r?\n/);
  if (lines.pop().trim() !== marker.trim()) return false;
  // Only inspect the bottom prompt and adjacent menu rows. Checkpoint prose is transcript history.
  const prompt = lines.slice(-12).map(line => line.replace(/^[\s│┃]+/u, "").trimEnd());
  const cursor = /^[›❯>]\s*/u;
  const option = /^(?:\d+[.)]\s*)?(?:yes|no|allow|deny|approve|decline|confirm|trust)\b/i;
  const composer = prompt.findLastIndex(row => cursor.test(row) && !option.test(row.replace(cursor, "")));
  // A working agent can keep the composer and idle footer visible below its status.
  const busy = /^(?:[•✻✶✳✽✢·*](?:.*[•·(])?\s*)?esc to (?:interrupt|cancel)\b/i;
  const busyHint = /\([^()\n]*\besc to (?:interrupt|cancel)\b/i;
  const modalHeaders = [
    /^(?:do you trust|i trust|yes,? i trust|workspace trust|trust and continue|untrusted)\b/i,
    /^trust\b.{0,100}\b(?:folder|directory|workspace|files?|project|repository|authors?|contents?)\b/i,
    /^(?:permission required|grant permission|requesting permission|confirmation required)\b/i,
    /^(?:allow (?:once|always|this)|always allow|press enter to (?:confirm|proceed))\b/i,
    /^allow\b.*\?/i,
  ];
  const activeControls = [
    option,
    /\besc to (?:interrupt|cancel)\b/i,
    /^(?:would you like to|do you want to)\b.*\?/i,
    /\by\s*\/\s*n\b/i,
  ];
  return !prompt.some((row, index) => {
    const line = row.replace(cursor, "");
    return busy.test(line) || busyHint.test(line) || modalHeaders.some(pattern => pattern.test(line)) ||
      (index >= composer && activeControls.some(pattern => pattern.test(line)));
  });
}

function need(condition, message) {
  if (!condition) throw new Error(message);
}

const gateId = value => typeof value === "string" && /^[a-z][a-z0-9_-]{0,63}$/.test(value);
const sandboxKinds = new Set(["build", "lint", "typecheck", "unit", "static"]);
const hostKinds = new Set(["e2e", "wcag", "preview"]);

// The inventory comes from verified project and change policy, never the Driver's proposed assignment.
export function formatVerificationManifest(inventory, { driver, host }) {
  need(Array.isArray(inventory) && inventory.length && Array.isArray(driver) && Array.isArray(host),
    "Expected a gate inventory and both verification tiers");
  const remaining = new Map();
  for (const { id, kind, listener, argv } of inventory) {
    need(gateId(id) && !remaining.has(id) && (sandboxKinds.has(kind) || hostKinds.has(kind)) &&
      typeof listener === "boolean", "Invalid or duplicate verification gate");
    need(Array.isArray(argv) && argv.length && [...argv].every((arg, index) =>
      typeof arg === "string" && /^[a-zA-Z0-9_@./:=-]+$/.test(arg) &&
      (index > 0 || !arg.includes("="))), "Unsafe gate arguments");
    remaining.set(id, { onHost: listener || hostKinds.has(kind), argv });
  }
  const lines = ["Driver sandbox (workspace-write, no loopback binds)"];
  function assign(id, onHost) {
    const gate = remaining.get(id);
    need(gate && gate.onHost === onHost, "Unknown, repeated or misplaced gate");
    remaining.delete(id);
    if (!gate.onHost) lines.push(id + ": " + gate.argv.join(" "));
  }
  for (const id of driver) assign(id, false);
  for (const id of host) assign(id, true);
  need(!remaining.size, "Missing verification gate");
  if (!driver.length) lines.push("none declared");
  lines.push("Supervisor host only (do not run): " + (host.join(", ") || "none declared"));
  const block = lines.join("\n");
  need(Buffer.byteLength(block) <= recordLimit, "Verification manifest exceeds private brief limit");
  return block;
}

const ciText = value => typeof value === "string" && value.length > 0 && value.trim() === value && !control.test(value);
const ciPath = value => ciText(value) && value.split("/").every(part =>
  /^[a-zA-Z0-9_.@-]+$/.test(part) && !part.endsWith(".") && !/^\.git$/i.test(part));
const positive = value => Number.isSafeInteger(value) && value > 0;

function indexCiResults(run, role, revision) {
  need(typeof revision === "string" && sha.test(revision) && run.sha === revision && run.role === role &&
    run.complete === true && run.stable === true && gateId(run.gate) && ciText(run.matrix) &&
    ciText(run.inventory) && Array.isArray(run.results) && run.results.length, "Unverified CI observation");
  const index = new Map();
  for (const row of run.results) {
    need(ciText(row.id) && !index.has(row.id) && ciPath(row.file) && positive(row.line),
      "Missing or ambiguous CI test identity");
    if (row.count === 0) {
      need(row.signature === undefined && row.severity === undefined && row.paths === undefined,
        "Conflicting CI pass evidence");
    } else {
      need(positive(row.count) && ciText(row.signature) && ciText(row.severity) &&
        Array.isArray(row.paths) && row.paths.length && [...row.paths].every(ciPath), "Incomplete CI failure");
    }
    index.set(row.id, row);
  }
  return index;
}

function debtReason(evidence, scope, allowDebt, dispositions) {
  const affected = [evidence.file, ...evidence.paths].map(file => file.toLowerCase());
  if (affected.some(file => scope.some(root => file === root || file.startsWith(root + "/") ||
    root.startsWith(file + "/")))) return "in-scope";
  if (allowDebt !== true) return "policy-blocked";
  const recorded = dispositions.some(record =>
    Object.entries(evidence).every(([key, value]) => JSON.stringify(record[key]) === JSON.stringify(value)) &&
    ((ciPath(record.brief) && /^briefs\/later\/[^/]+\.md$/.test(record.brief)) ||
      ciText(record.operatorDisposition)));
  return recorded ? "base-debt" : "disposition-required";
}

// Compare one equivalent gate/matrix pair. A thrown validation error always holds advancement.
export function compareCiFailures({ base, candidate, integrated, baseline, head, scope_paths,
  allowDebt = false, dispositions = [] }) {
  need(["candidate", "integrated"].includes(head.role) && Array.isArray(dispositions) &&
    Array.isArray(scope_paths) && scope_paths.length, "Missing CI role, scope or records");
  const scope = [...scope_paths].map(entry => {
    const root = entry.replace(/\/$/, "");
    need(ciPath(root), "Unresolved scope path");
    return root.toLowerCase();
  });
  const before = indexCiResults(baseline, "base", base);
  const after = indexCiResults(head, head.role, head.role === "candidate" ? candidate : integrated);
  const { gate, matrix, inventory, role } = head;
  need(gate === baseline.gate && matrix === baseline.matrix && inventory === baseline.inventory &&
    [...before.keys()].every(id => after.has(id)), "Incomparable CI coverage");
  const baseFailures = [];
  const failures = [];
  const resolved = [];
  for (const id of [...after.keys()].sort()) {
    const prior = before.get(id);
    const { file, line, count, signature, severity, paths } = after.get(id);
    if (prior?.count) baseFailures.push(id);
    if (!count) {
      if (prior?.count) resolved.push(id);
      continue;
    }
    const evidence = { base, head: head.sha, role, gate, matrix, inventory, id, file, line,
      count, signature, severity, paths: [...paths].sort() };
    let reason = "new";
    if (prior?.count) {
      const identical = prior.file === file && prior.line === line && prior.count === count &&
        prior.signature === signature && prior.severity === severity &&
        JSON.stringify([...prior.paths].sort()) === JSON.stringify(evidence.paths);
      reason = identical ? debtReason(evidence, scope, allowDebt, dispositions) : "regressed";
    }
    failures.push({ reason, evidence });
  }
  return { base, head: head.sha, role, gate, matrix, inventory, baseFailures, failures, resolved,
    blocked: failures.some(item => item.reason !== "base-debt") };
}


export function validateCorePrompt(request, profile) {
  need(agents.has(request.agent) && sha.test(request.head) && Number.isSafeInteger(request.timeoutSeconds) &&
    request.timeoutSeconds >= 10 && request.timeoutSeconds <= 600, "Expected agent, exact checkout head and 10–600 second deadline");
  need(typeof request.authority === "string" && request.authority.trim() && !control.test(request.authority),
    "Expected the verified operator grant reference");
  need((typeof request.prompt === "string") !== (typeof request.promptFile === "string"),
    "Supply exactly one literal prompt or private prompt file");
  need(request.probe === undefined || profile === "test" && ["echo", "timeout"].includes(request.probe),
    "Deterministic probes use only the test profile");
  need(profile !== "test" || ["codex", "claude"].includes(request.agent),
    "This agent has no qualified test-profile isolation route");
  need(request.agent === "codex" || request.agent === "claude" && request.route === "plain" ||
    request.probe || request.qualification === true, "This client route requires explicit qualification");
  need(request.probe || typeof request.completion === "string" && /^[A-Za-z0-9_-]{10,100}$/.test(request.completion),
    "Expected an attempt-specific completion marker");
  need(request.requireHandover === undefined || profile === "regular" && request.requireHandover === true,
    "Handover completion is available only in the regular profile");
  need(request.grantHandoverWrite === undefined || profile === "regular" && request.agent === "codex" &&
    request.requireHandover === true && request.grantHandoverWrite === true &&
    typeof request.handoverWriteRoot === "string" && path.isAbsolute(request.handoverWriteRoot),
    "Handover write access requires explicit regular Codex authority");
  need(request.grantHandoverWrite === true || request.handoverWriteRoot === undefined,
    "Handover attachment needs explicit authority");
  const route = ["codex", "claude"].includes(request.agent) && request.route === "plain" ? "plain" : "terminal";
  return coreLiteralPromptMode(request.prompt, request.completion, profile, route);
}

export function coreLiteralPromptMode(prompt, completion, profile, route) {
  if (prompt === undefined) return null;
  need(typeof prompt === "string" && prompt.trim() && !prompt.includes("\0") &&
    (typeof completion !== "string" || !prompt.includes(completion)),
    "Use a nonempty prompt with an independent completion marker");
  if (prompt.length <= promptLimit && !control.test(prompt)) return "literal";
  need(profile !== "test", "Use an isolated test prompt file for multiline or oversized requests");
  return route === "plain" ? "stdin" : "private-brief";
}

export function observeAgentCompletion({ profile, route, attempt, head, marker, requireHandover }, transcript, handover, exit) {
  if (profile === "test" && !["plain", "probe"].includes(route)) return false;
  const reported = transcript.split(/\r?\n/).some(line => line.trim() === marker);
  if (route === "plain") {
    if (!exit) return false;
    need(exit.attempt === attempt && exit.code === 0, "Agent exited without a successful bounded turn");
  }
  if (requireHandover || profile === "regular" && route !== "plain") {
    if (!reported || !handover) return false;
    need(handover.attempt === attempt && handover.head === head && handover.state === "completed",
      "Agent handover identity or status differs");
  }
  return reported;
}

function verifyPrompt(prompt) {
  if (typeof prompt !== "string" || !prompt.trim() || prompt.includes("\0")) {
    throw new Error("Expected a nonempty Driver prompt");
  }
}

export function reviewedPlanningPrompt(result) {
  const { project, repository, change_id, evidence_sha256, reviewed_brief_sha256,
    admission_policy_sha256, decision_revision, outcome, scope } = result;
  need(changeId.test(change_id) && /^[a-z][a-z0-9-]*$/.test(project) &&
    /^[\w.-]+\/[\w.-]+$/.test(repository) && Number.isSafeInteger(decision_revision) && decision_revision > 0 &&
    [evidence_sha256, reviewed_brief_sha256, admission_policy_sha256].every(pin => /^[a-f0-9]{64}$/.test(pin)),
  "Unverified planning identity");
  const { requirements, criteria, exclusions, effects } = outcome;
  need(Array.isArray(scope) && scope.length && [requirements, criteria, exclusions, effects, ...scope]
    .every(value => typeof value === "string" && value.trim() && !control.test(value)), "Invalid reviewed fields");
  const prompt = "Prepare only the OpenSpec proposal for the reviewed outcome. No side effects are authorized.\n" +
    JSON.stringify({ project, repository, change_id, requirements, criteria, exclusions, effects, scope,
      evidence_sha256, reviewed_brief_sha256, admission_policy_sha256, decision_revision });
  // Admission projects the reviewed outcome. Dispatch binds the verified store before approval.
  return result.storeGuard || result.openspec_mode ? guardDriverPrompt(prompt, result) : prompt;
}

// Unknown-project discovery is advisory until a matching record is found.
// Explicit roots and a selected project's stores must always be readable.
function probeStore(optional, read) {
  try {
    return read();
  } catch (error) {
    if (!optional) throw error;
    return undefined;
  }
}

function intakeAssociation(records, change, optional) {
  if (!records || !changeId.test(change)) return false;
  if (optional && (typeof records !== "string" || !path.isAbsolute(records))) return false;
  const base = path.join(records, "intake");
  const present = file => probeStore(optional, () => lstatSync(file, { throwIfNoEntry: false }));
  if (!present(base)) return false;
  if (!optional) verifyPrivateDirectory(base);
  if (present(path.join(base, "decisions", change + ".json"))) return true;
  const snapshots = path.join(base, "snapshots");
  if (!present(snapshots)) return false;
  if (!optional) verifyPrivateDirectory(snapshots);
  const names = probeStore(optional, () => readdirSync(snapshots)) ?? [];
  for (const name of names) {
    if (!name.endsWith(".refs.json")) continue;
    const bytes = probeStore(optional, () => readBytes(path.join(snapshots, name), 1024 * 1024));
    if (!bytes) continue;
    const matches = probeStore(optional && !bytes.includes(change), () =>
      JSON.parse(bytes).refs.some(row => row.change_id === change));
    if (matches) return true;
  }
  return false;
}

function projectDirectories(home, project) {
  const base = path.join(home, "openspec-delivery");
  if (project !== undefined) {
    need(typeof project === "string" && /^[a-z][a-z0-9-]*$/.test(project), "Invalid admission project");
    return [path.join(base, project)];
  }
  const names = probeStore(true, () => readdirSync(base)) ?? [];
  return names.filter(name => /^[a-z][a-z0-9-]*$/.test(name)).map(name => path.join(base, name));
}

function signalledBrief(vault, project, change) {
  if (!vault || !project || !changeId.test(change)) return false;
  return ["now", "next", "later", "parked", "contributed"].some(lane => {
    const file = path.join(vault, "projects", project, "briefs", lane, change + ".md");
    return lstatSync(file, { throwIfNoEntry: false }) &&
      /^(?:intake[-_]|source_issue_sha256:|evidence_sha256:|analysis_sha256:|reviewed_outcome:|review_revoked:)/m
        .test(readBytes(file, 256 * 1024).toString("utf8"));
  });
}

function intakeMarkers(brief) {
  return Object.keys(brief ?? {}).some(key =>
    /^(?:intake[-_]|source_issue_sha256$|evidence_sha256$|analysis_sha256$|reviewed_outcome$|review_revoked$)/.test(key));
}

// Keep this inventory check identical in the independently installed Supervisor and wiki.
function optionalDirectory(directory) {
  let current = path.parse(directory).root;
  for (const part of directory.slice(current.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    const info = lstatSync(current, { throwIfNoEntry: false });
    if (!info) return false;
    if (!info.isDirectory() || (process.platform !== "win32" && !(info.mode & 0o111))) {
      throw new Error("Unverified records ancestor");
    }
  }
  return true;
}

function wikiAbsence(vault, brief, records, legacy, config, explicit, structural = false) {
  function verify(ok, message = "Unverified intake inventory") {
    if (!ok) throw new Error(message);
  }
  const id = brief.change_id;
  const source = brief.source_ref;
  if (source !== undefined) verify(typeof source === "string" && source.trim());
  const pinFile = path.join(config, "intake-runtime.json");
  const validId = value => typeof value === "string" && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-7][0-9a-hjkmnp-tv-z]{25}$/.test(value);
  // A pre-creation source lookup has no change ID. Never accept a malformed supplied ID.
  const sourceOnly = id === undefined && brief.type === undefined && brief.lane === undefined &&
    (source !== undefined || brief.github_issue !== undefined);
  verify(sourceOnly || validId(id), "Unverified brief identity");
  const pinned = optionalDirectory(config) && lstatSync(pinFile, { throwIfNoEntry: false });
  if (pinned) {
    privateRecordsRoot(config);
    const pin = readPrivateJson(pinFile, 65536);
    if (!structural) verify(pin?.project === "wiki" && pin.vault === vault && pin.recordsRoot === records,
      "Unverified records binding");
  }
  const absent = ok => verify(ok, "Missing intake markers");
  if (!sourceOnly) for (const suffix of [".json", ".history.jsonl"]) {
    absent(!lstatSync(path.join(config, "decision-" + id + suffix), { throwIfNoEntry: false }));
  }
  function checkSource(value) {
    if (!sourceOnly) absent(value.change_id !== id);
    if (value.source_ref !== undefined) {
      verify(typeof value.source_ref === "string" && value.source_ref.trim());
      absent(value.source_ref !== source);
    }
    if (["issue", "pr"].includes(value.kind)) {
      verify(typeof value.repository === "string" && Number.isSafeInteger(value.number));
      const url = "https://github.com/" + value.repository + (value.kind === "issue" ? "/issues/" : "/pull/") + value.number;
      absent(![url, String(value.number)].includes(String(brief.github_issue)) &&
        ![url, value.repository + "/" + value.kind + "/" + value.number].includes(source));
    }
  }
  verify(legacy && records);
  for (const root of new Set([records, legacy])) {
    if (!optionalDirectory(root)) {
      verify(root !== records || (!explicit && !pinned), "Unverified records root");
      continue;
    }
    privateRecordsRoot(root);
    const intake = path.join(root, "intake");
    if (!optionalDirectory(intake)) {
      verify(root !== records || !pinned, "Unverified intake inventory");
      continue;
    }
    privateRecordsRoot(intake);
    const collections = readdirSync(intake);
    if (!collections.length && root !== records) continue;
    verify(collections.every(name => ["decisions", "snapshots", "analyses"].includes(name)));
    const snapshots = new Set();
    const analyses = [];
    for (const collection of collections) {
      const dir = path.join(intake, collection);
      privateRecordsRoot(dir);
      const names = new Set(readdirSync(dir));
      for (const name of names) {
        const file = path.join(dir, name);
        if (process.platform !== "win32") verify(lstatSync(file).mode & 0o444);
        if (collection === "decisions") {
          absent(name !== id + ".json");
          const decision = readPrivateJson(file, 65536);
          verify(decision?.project === "wiki" && validId(decision.change_id) &&
            name === decision.change_id + ".json" && ["approved", "revoked"].includes(decision.status) &&
            typeof decision.source_ref === "string");
          checkSource(decision);
          continue;
        }
        verify(/^[a-f0-9]{64}(\.refs)?\.json$/.test(name));
        const digest = name.slice(0, 64);
        if (name.endsWith(".refs.json")) {
          verify(collection === "snapshots" && names.has(digest + ".json"));
          const index = readPrivateJson(file, 1024 * 1024);
          verify(index?.digest === digest && Array.isArray(index.refs) && index.refs.length);
          const identities = new Set();
          for (const row of index.refs) {
            verify(/^[a-f0-9]{64}$/.test(row?.vault) && typeof row.project === "string" &&
              validId(row.change_id) && Number.isFinite(Date.parse(row.observed_at)));
            const identity = JSON.stringify([row.vault, row.project, row.change_id]);
            verify(!identities.has(identity));
            identities.add(identity);
            checkSource(row);
          }
          continue;
        }
        const bytes = readBytes(file, 256 * 1024);
        verify(createHash("sha256").update(bytes).digest("hex") === digest);
        const value = parseRecordJson(bytes);
        verify(value?.schema_version === 1);
        checkSource(value);
        if (collection === "analyses") {
          verify(Array.isArray(value.evidence_refs) && value.evidence_refs.length);
          analyses.push(value.snapshot_sha256);
        } else {
          verify(names.has(digest + ".refs.json") && ["manual", "issue", "pr"].includes(value.kind) &&
            (value.kind !== "manual" || typeof value.source_ref === "string") && /^[a-f0-9]{64}$/.test(value.body_sha256));
          snapshots.add(digest);
        }
      }
    }
    verify(analyses.every(digest => snapshots.has(digest)));
    if (!structural && root === records) verify(pinned, "Unverified records binding");
  }
}

export function wikiHeader(file, privateNote = false, brief = false) {
  const bytes = readBytes(file, 1024 * 1024);
  const text = new TextDecoder("utf8", { fatal: true }).decode(bytes);
  const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  need(header, "Unverified wiki header");
  const fields = Object.create(null);
  let rows;
  let section;
  for (const line of header[1].split(/\r?\n/)) {
    const field = /^(  - |    |)([a-z_0-9]+):\s*(.*)$/.exec(line);
    if (brief) {
      if (!line.trim() || /^ *#/.test(line)) continue;
      if (fields[section] === "" && /^ *- +\S/.test(line)) continue;
      if (section === "custom_review_gates" && /^ +[a-z0-9_]+: +\S/.test(line)) continue;
      need(field && !field[1] && /^[a-z_0-9]+:(?:[ \t]|$)/.test(line) &&
        !/[\p{Zl}\p{Zp}\x00-\x08\x0b-\x1f]/u.test(line), "Malformed wiki brief");
    }
    if (!field && !privateNote) {
      need(!/^\s*(?:intake[-_]|source_ref|github_issue|project_key|type|repo(?:sitory)?)\b/.test(line),
        "Ambiguous wiki identity");
      continue;
    }
    if (privateNote && line.startsWith(" ") && ["roles", "downstream_wikis"].includes(section)) continue;
    need(field, "Invalid private wiki settings");
    const [, indent, name, raw] = field;
    if (!indent) {
      section = name;
      if (privateNote) need(/^(projects|roles|downstream_wikis|hub_wiki|vault_id|wiki_records_root(?:_win32|_linux|_darwin)?)$/.test(name),
        "Unknown private wiki setting");
    }
    if (indent && section !== "projects") {
      need(!privateNote, "Invalid private wiki settings");
      continue;
    }
    if (indent === "  - ") rows.push(Object.create(null));
    const target = indent ? rows.at(-1) : fields;
    need(target && !Object.hasOwn(target, name) && name !== "__proto__", "Duplicate wiki field");
    if (name === "projects" && !indent) {
      rows = raw ? parseRecordJson(Buffer.from(raw)) : [];
      need(Array.isArray(rows) && (!raw || JSON.stringify(rows) === raw), "Invalid wiki bindings");
      fields.projects = rows;
    } else {
      target[name] = raw.startsWith('"') ? JSON.parse(raw) :
        raw.startsWith("'") && raw.endsWith("'") ? raw.slice(1, -1).replaceAll("''", "'") : raw;
    }
  }
  if (privateNote) {
    need(rows && rows.every(row => typeof row?.project_key === "string") &&
      new Set(rows.map(row => row.project_key)).size === rows.length, "Unverified wiki bindings");
    if (Object.keys(fields).length > 1) {
      need(readBytes(file, 1024 * 1024, { ownerOnly: true }).equals(bytes), "Private settings changed");
    }
  }
  return fields;
}

export function nativePathKey(value, paths = path) {
  const canonical = paths.resolve(value);
  return paths === path.win32 ? canonical.replace(/^[a-z](?=:)/,(drive)=>drive.toUpperCase()) : canonical;
}

function validRecordsRoot(value, paths = path) {
  return typeof value === "string" && paths.isAbsolute(value) && !/[\p{Cc}`]/u.test(value) &&
    (paths !== path.win32 || /^(?:[a-z]:[\\/]|[\\/]{2}[^\\/]+[\\/][^\\/]+)/i.test(value)) &&
    !value.split(paths === path.win32 ? /[\\/]/ : "/").some(part => part === "." || part === "..");
}

// Mirrored in both portable packages. Compare identity before checking link custody.
function recordsIdentity(value, paths) {
  const resolved = paths.resolve(value);
  return paths === path && lstatSync(resolved, { throwIfNoEntry: false })
    ? nativePathKey(realpathSync.native(resolved), paths) : nativePathKey(resolved, paths);
}

function checkWikiBinding(row, repository, vault, paths, platform) {
  function check(ok) {
    if (!ok) throw new Error("Invalid wiki self-binding");
  }
  const fields = ["project_key", "project_path", "repository", "repository_host", "hermes_profile",
    "openspec_store", "trusted_lifecycle_sha256", "lifecycle_policy"];
  const active = name => row[Object.hasOwn(row, name + "_" + platform) ? name + "_" + platform : name];
  check(row.project_path === "projects/wiki" && typeof repository === "string" &&
    /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository) && row.repository === repository);
  for (const [key, value] of Object.entries(row)) {
    if (fields.includes(key)) continue;
    check(/^(repository_root|openspec_store_root|records_root)(?:_linux|_darwin|_win32)?$/.test(key));
    if (!key.startsWith("records_root")) check(typeof value === "string" && value.trim());
  }
  if ("repository_host" in row) {
    const host = row.repository_host;
    check(typeof host === "string" && host.length <= 253 &&
      host.split(".").every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)));
  }
  if ("hermes_profile" in row) check(typeof row.hermes_profile === "string" &&
    /^[a-z0-9][a-z0-9_-]{0,63}$/.test(row.hermes_profile) && row.hermes_profile !== "default");
  if ("openspec_store" in row) check(typeof row.openspec_store === "string" &&
    row.openspec_store.length <= 128 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.openspec_store));
  const repo = active("repository_root");
  const store = active("openspec_store_root");
  const roots = [vault];
  for (const root of store === undefined ? [repo] : [repo, store]) {
    check(validRecordsRoot(root, paths) && paths.resolve(root) === root);
    for (const parent of roots) {
      for (const relative of [paths.relative(parent, root), paths.relative(root, parent)]) {
        check(paths.isAbsolute(relative) || relative.split(paths.sep)[0] === "..");
      }
    }
    if (platform === process.platform) {
      let current = paths.parse(root).root;
      for (const part of root.slice(current.length).split(paths.sep)) {
        current = paths.join(current, part);
        const info = lstatSync(current, { throwIfNoEntry: false });
        if (!info && root === store) break;
        check(info?.isDirectory());
      }
      if (root === repo) check(nativePathKey(realpathSync.native(root)) === nativePathKey(root));
    }
    roots.push(root);
  }
}

function wikiRoot(sources, fallback, kind) {
  const values = sources.filter(value => value !== undefined);
  const paths = (values.length ? values : [fallback]).map(value => {
    need(validRecordsRoot(value) && path.normalize(value) === value, "Invalid admission root");
    return recordsIdentity(value, path);
  });
  need(paths.every(value => paths[0] === value), kind + "-root-ambiguous");
  for (const value of values.length ? values : [fallback]) optionalDirectory(value);
  return paths[0];
}

function wikiStores(options, state, config) {
  const { admission, change } = options;
  const vault = options.vault ?? admission?.vault;
  need(typeof vault === "string" && path.isAbsolute(vault) && realpathSync.native(vault) === vault &&
    (!admission || vault === admission.vault), "Missing or unverified wiki vault");
  const profile = wikiHeader(path.join(vault, "projects/wiki/PROJECT.md"));
  need(profile.type === "project" && [undefined, "wiki"].includes(profile.project_key) &&
    (!profile.repo || !profile.repository || profile.repo === profile.repository), "Invalid wiki profile");
  const local = path.join(vault, "_meta/local.md");
  const present = optionalDirectory(path.dirname(local)) && lstatSync(local, { throwIfNoEntry: false });
  if (present && lstatSync(path.join(vault, ".git"), { throwIfNoEntry: false })) {
    const git = args => execFileSync("git", ["-C", vault, ...args, "--", "_meta/local.md"], {
      encoding: "utf8", timeout: 5000, windowsHide: true,
      env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
    });
    try {
      need(!git(["ls-files", "--stage"]), "Unverified private settings");
      git(["check-ignore", "--quiet"]);
    } catch {
      throw new Error("Unverified private settings");
    }
  }
  const settings = present ? wikiHeader(local, true) : {};
  const row = settings.projects?.find(item => item.project_key === "wiki") ?? {};
  if (row.project_key) {
    const keys = Object.keys(row);
    const recordsOnly = keys.some(name => name.startsWith("records_root")) &&
      keys.every(name => /^(project_key|project_path|records_root(?:_linux|_win32|_darwin)?)$/.test(name));
    if (recordsOnly) need([undefined, "projects/wiki"].includes(row.project_path), "Invalid wiki self-binding");
    else checkWikiBinding(row, profile.repo ?? profile.repository, vault, path, process.platform);
  }
  const env = process.env;
  const explicit = [options.recordsRoot, admission?.recordsRoot, env.RECORDS_ROOT, env.OPENSPEC_DELIVERY_RECORDS_ROOT];
  for (const [source, key] of [[row, "records_root"], [settings, "wiki_records_root"]]) {
    if (!Object.keys(source).some(name => name === key || name.startsWith(key + "_"))) continue;
    const native = key + "_" + process.platform;
    const value = source[Object.hasOwn(source, native) ? native : key];
    need(typeof value === "string", "Unavailable wiki records binding");
    explicit.push(value);
    break;
  }
  const supplied = explicit.some(value => value !== undefined);
  const id = settings.vault_id;
  need(supplied || id === undefined || (typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id)), "Invalid vault_id");
  const seed = id === undefined ? nativePathKey(vault) : "wiki-vault-id\0" + id;
  const key = "wiki-" + createHash("sha256").update(seed).digest("hex").slice(0, 12);
  const xdg = env.XDG_STATE_HOME;
  const useXdg = xdg && path.isAbsolute(xdg);
  const base = path.join(useXdg ? xdg : state, "openspec-delivery");
  const store = name => path.join(base, name, process.platform === "win32" && !useXdg ? "state" : "");
  const records = wikiRoot(explicit, store(key), "records");
  const fallback = path.join(env.XDG_CONFIG_HOME ?? config, "openspec-delivery", "wiki");
  const configRoot = wikiRoot([options.configRoot, admission?.configRoot, env.OPENSPEC_DELIVERY_CONFIG_ROOT,
    env.XDG_CONFIG_HOME === undefined ? undefined : fallback], fallback, "config");
  let found = false;
  let signal = false;
  const brief = { ...options.brief, change_id: change };
  for (const lane of ["now", "next", "later", "parked", "contributed"]) {
    const dir = path.join(vault, "projects/wiki/briefs", lane);
    const file = path.join(dir, change + ".md");
    if (!optionalDirectory(dir) || !lstatSync(file, { throwIfNoEntry: false })) continue;
    const data = wikiHeader(file, false, true);
    need(!found && lane !== "contributed" && data.type === "brief" && data.project === "wiki" &&
      data.change_id === change && data.slug === change.slice(0, -27) && data.lane === lane &&
      !["shipped", "contributed"].includes(data.status), "Unverified wiki brief");
    found = true;
    for (const key of ["type", "project", "change_id", "slug", "lane"]) {
      need(options.brief?.[key] === undefined || options.brief[key] === data[key], "Conflicting wiki identity");
    }
    if (data.source_ref !== undefined) need(typeof data.source_ref === "string" &&
      data.source_ref !== "null" && /^[A-Za-z0-9][A-Za-z0-9._:#/-]{0,255}$/.test(data.source_ref),
      "Invalid wiki source");
    if (data.github_issue !== undefined) need(typeof data.github_issue === "string" &&
      /^(?:null|(?:https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/)?[1-9]\d*)$/.test(data.github_issue),
      "Invalid wiki issue");
    signal ||= intakeMarkers(data);
    for (const name of ["source_ref", "github_issue"]) {
      need(brief[name] === undefined || String(brief[name]) === data[name], "Conflicting wiki source");
      if (data[name] === undefined) continue;
      brief[name] = data[name];
    }
  }
  need(found, "Missing active wiki brief");
  if (!admission) wikiAbsence(vault, brief, records, store("wiki"), configRoot, supplied);
  return { signal, roots: admission ? [records] : [], configRoot };
}

function associatedRoots(options) {
  const { change, recordsRoot, admission } = options;
  const env = process.env;
  const windows = process.platform === "win32";
  const local = windows ? env.LOCALAPPDATA ?? path.join(homedir(), "AppData", "Local") : path.join(homedir(), ".local", "state");
  const config = windows ? env.APPDATA ?? path.join(homedir(), "AppData", "Roaming") : path.join(homedir(), ".config");
  const project = options.project ?? admission?.project;
  need(!admission?.project || project === admission.project, "Conflicting admission project");
  if (project === "wiki") return wikiStores(options, local, config);
  const explicit = new Set([recordsRoot, env.RECORDS_ROOT, env.OPENSPEC_DELIVERY_RECORDS_ROOT, admission?.recordsRoot]);
  const candidates = new Set(explicit);
  for (const dir of projectDirectories(env.XDG_STATE_HOME ?? local, project)) {
    candidates.add(dir);
    candidates.add(path.join(dir, "state"));
  }
  const configured = new Set([env.OPENSPEC_DELIVERY_CONFIG_ROOT, options.configRoot, admission?.configRoot]);
  const configs = new Set([...configured, ...projectDirectories(env.XDG_CONFIG_HOME ?? config, project)]);
  let signal = signalledBrief(options.vault, project, change);
  for (const dir of configs) {
    if (!dir) continue;
    const optional = project === undefined && !configured.has(dir);
    const pin = probeStore(optional, () => {
      const file = path.join(dir, "intake-runtime.json");
      if (!lstatSync(file, { throwIfNoEntry: false })) return;
      verifyPrivateDirectory(dir);
      return JSON.parse(readBytes(file, recordLimit));
    });
    if (!pin) continue;
    if (!optional) explicit.add(pin.recordsRoot);
    candidates.add(pin.recordsRoot);
    signal ||= probeStore(optional, () => signalledBrief(pin.vault, pin.project, change));
  }
  const roots = [...candidates].filter(root => intakeAssociation(root, change, project === undefined && !explicit.has(root)));
  return { signal, roots };
}

export function verifyPlanningTransport(prompt, options = {}) {
  if (requiresStoreGuard(options)) {
    need(Buffer.from(prompt).subarray(0, storeInvariant.length + 1).equals(Buffer.from(storeInvariant + " ")),
      "Missing OpenSpec store invariant in approved Driver prompt");
  }
  const { change, admission, agent } = options;
  const required = admission !== undefined || intakeMarkers(options.brief) ||
    /^(?:github-(?:issue|pr)-\d+-|external-manual-|intake-)/.test(change);
  if ((options.project ?? admission?.project) === "wiki") need(changeId.test(change), "Missing wiki change identity");
  if (!required && !changeId.test(change)) return;
  const { signal, roots, configRoot } = associatedRoots(options);
  if (!required && !signal && !roots.length) return;
  need(admission && changeId.test(change) && admission.change === change && admission.project &&
    typeof admission.vault === "string" && path.isAbsolute(admission.vault), "Missing contribution admission context");
  const records = admission.recordsRoot ?? roots[0] ?? options.recordsRoot;
  need(roots.every(root => root === records), "records-root-ambiguous");
  const args = [fileURLToPath(new URL("./contribution-admission.mjs", import.meta.url)), "--preflight",
    "--change", change, "--project", admission.project, "--vault", admission.vault];
  if (records) args.push("--records-root", records);
  if (admission.configRoot ?? configRoot) args.push("--config-root", admission.configRoot ?? configRoot);
  if (admission.online === true) args.push("--online");
  let input;
  if (admission.manualConfirmation !== undefined) {
    input = Buffer.from(JSON.stringify(admission.manualConfirmation));
    need(input.length <= 2 * 1024 * 1024, "Oversized manual confirmation");
    args.push("--manual-confirmation", "-");
  }
  if (agent === "hermes" || admission.hermesProfile !== undefined) args.push("--agent", "hermes");
  if (admission.hermesProfile !== undefined) args.push("--hermes-profile", admission.hermesProfile);
  const result = JSON.parse(execFileSync(process.execPath, args, { timeout: 90000, maxBuffer: recordLimit,
    windowsHide: true, input, stdio: [input ? "pipe" : "ignore", "pipe", "ignore"] }));
  need(result.change === change && typeof result.prompt === "string" &&
    Buffer.from(guardDriverPrompt(result.prompt, options)).equals(Buffer.from(prompt)),
    "Reviewed planning bytes differ");
}

const storeInvariant = "Subject to AGENTS.md and operator phase grants, never create an openspec/ directory inside the product repository. Keep all OpenSpec specs in the wiki or external store. This grants no writes.";

function requiresStoreGuard({ project, admission, brief, storeGuard, openspec_mode }) {
  const selected = project ?? admission?.project;
  const modes = [openspec_mode, brief?.openspec_mode].filter(mode => mode !== undefined);
  for (const guard of [storeGuard, brief?.storeGuard]) {
    if (guard === undefined) continue;
    need(typeof selected === "string" && guard?.project === selected && guard.blocked === false,
      "Unverified or blocked OpenSpec store guard");
    modes.push(guard.mode);
  }
  need(selected === undefined || modes.length > 0, "Missing project OpenSpec store guard");
  need(modes.every(mode => mode === modes[0] && ["none", "shadow-store", "external-store"].includes(mode)),
    "Unknown or conflicting OpenSpec store guard");
  return modes.length > 0 && modes[0] !== "none";
}

export function guardDriverPrompt(prompt, options = {}) {
  verifyPrompt(prompt);
  if (!requiresStoreGuard(options)) return prompt;
  return prompt.startsWith(storeInvariant + " ") ? prompt : storeInvariant + " " + prompt;
}

export function prepareDriverPrompt(prompt, options) {
  verifyPrompt(prompt);
  verifyPlanningTransport(prompt, options);
  if (prompt.length <= promptLimit && !/\p{Cc}/u.test(prompt)) return prompt;
  return storeDriverBrief(prompt, options).pointer;
}

export function renderDriverBrief(prompt, { recordsRoot, change, request, quoting } = {}) {
  verifyPrompt(prompt);
  if (!["powershell", "posix"].includes(quoting)) throw new Error("Private prompt transport qualification is missing");
  const directory = driverBriefDirectory({ recordsRoot, change, request });
  const requestId = createHash("sha256").update(request).digest("hex");
  const filename = path.join(directory, "brief-" + requestId + ".txt");
  if (/\p{Cc}/u.test(filename)) throw new Error("Invalid private prompt path");
  const escaped = quoting === "powershell" ? filename.replaceAll("'", "''") :
    filename.replaceAll("'", "'\\''");
  const pointer = "Read and follow the private brief at '" + escaped + "'";
  const bytes = Buffer.from(prompt);
  if (pointer.length > promptLimit || bytes.length > recordLimit) {
    throw new Error("Private brief or rendered pointer exceeds its limit");
  }
  return { file: filename, pointer };
}

export function storeDriverBrief(prompt, options = {}) {
  const { file: filename, pointer } = renderDriverBrief(prompt, options);
  const bytes = Buffer.from(prompt);
  const verify = () => verifyPrivateDirectory(path.dirname(filename), options.verifyWindows);
  verify();
  try {
    publishBytes(filename, bytes, { beforePublish: verify });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  verify();
  if (!readBytes(filename, recordLimit).equals(bytes)) throw new Error("Private brief retry bytes differ");
  return { file: filename, pointer };
}

export function driverBriefDirectory({ recordsRoot, change, request }) {
  if (typeof recordsRoot !== "string" || !path.isAbsolute(recordsRoot) || typeof change !== "string" ||
      !changeId.test(change) || typeof request !== "string" || !request.trim()) {
    throw new Error("Private prompt binding is missing");
  }
  return path.join(recordsRoot, "changes", change);
}

function argumentValue(options, index, names) {
  const option = options[index];
  if (names.includes(option)) {
    if (!options[index + 1] || options[index + 1].startsWith("-")) throw new Error("Missing Codex option value");
    return options[index + 1];
  }
  for (const name of names) {
    if (option.startsWith(name + "=")) return option.slice(name.length + 1);
    if (name.length === 2 && option.startsWith(name)) return option.slice(name.length);
  }
  return null;
}

function overlaps(a, b) {
  const relative = path.win32.relative(a, b);
  return !relative || (relative !== ".." && !relative.startsWith("..\\") && !path.win32.isAbsolute(relative));
}

const safeSandbox = value => ["read-only", "workspace-write"].includes(value);
const unsafeFlag = /^(?:--(?:dangerously-bypass-approvals-and-sandbox|dangerously-bypass-hook-trust|yolo|full-auto|approve-for-me))(?:=|$)/;

function windowsWritableRoots(setting) {
  if (/^\s*check_for_update_on_startup\s*=\s*(?:true|false)\s*$/.test(setting) ||
      /^\s*(?:model|model_reasoning_effort|cli_auth_credentials_store)\s*=\s*["']?[\w.-]+["']?\s*$/.test(setting) ||
      /^\s*sandbox_mode\s*=\s*["']?(?:read-only|workspace-write)["']?\s*$/.test(setting) ||
      /^\s*sandbox_workspace_write\.(?:network_access\s*=\s*(?:true|false)|(?:exclude_tmpdir_env_var|exclude_slash_tmp)\s*=\s*true)\s*$/.test(setting)) return [];
  const match = /^\s*sandbox_workspace_write\.writable_roots\s*=\s*(\[.*\])\s*$/.exec(setting);
  if (!match) throw new Error("Unverified Windows Codex configuration override");
  return JSON.parse(match[1]);
}

export function codexArguments(options, {
  platform = process.platform, cwd, privateRoots = [], canonicalize,
} = {}) {
  if (platform === "win32") {
    if (!cwd || !path.win32.isAbsolute(cwd) || !canonicalize || privateRoots.length === 0) {
      throw new Error("Unverified Windows Codex workspace and attachment custody");
    }
    const roots = privateRoots.map(root => canonicalize(root));
    const check = (value, base = cwd) => {
      if (typeof value !== "string" || !value.trim() || /\p{Cc}/u.test(value)) {
        throw new Error("Invalid Windows Codex writable path");
      }
      const target = canonicalize(path.win32.resolve(base, value));
      if (!path.win32.isAbsolute(target) || roots.some(root => !path.win32.isAbsolute(root) ||
        overlaps(target, root) || overlaps(root, target))) {
        throw new Error("Windows Codex writable path overlaps a private root");
      }
      return target;
    };
    let workingDirectory = check(cwd);
    for (const [index, option] of options.entries()) {
      const sandbox = argumentValue(options, index, ["-s", "--sandbox"]);
      if (unsafeFlag.test(option) || sandbox !== null && !safeSandbox(sandbox) ||
        argumentValue(options, index, ["-p", "--profile", "--enable", "--disable"]) !== null) {
        throw new Error("Unverified Windows Codex sandbox override");
      }
      const value = argumentValue(options, index, ["-C", "--cd"]);
      if (value !== null) workingDirectory = check(value);
    }
    for (const [index] of options.entries()) {
      const attachment = argumentValue(options, index, ["--add-dir"]);
      if (attachment !== null) {
        check(attachment, cwd);
        check(attachment, workingDirectory);
      }
      const setting = argumentValue(options, index, ["-c", "--config"]);
      if (setting === null) continue;
      for (const root of windowsWritableRoots(setting)) {
        check(root, cwd);
        check(root, workingDirectory);
      }
    }
  }
  const key = /^\s*check_for_update_on_startup\s*=/;
  const override = options.some((option, index) => {
    if (option === "-c" || option === "--config") return key.test(options[index + 1] ?? "");
    if (option.startsWith("--config=")) return key.test(option.slice("--config=".length));
    if (option.startsWith("-c") && !option.startsWith("--")) return key.test(option.slice(2).replace(/^=/, ""));
    return false;
  });
  return override ? [...options] : ["-c", "check_for_update_on_startup=false", ...options];
}
