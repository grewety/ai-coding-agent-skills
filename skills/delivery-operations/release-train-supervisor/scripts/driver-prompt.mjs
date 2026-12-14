import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { lstatSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { publishBytes, readBytes, verifyPrivateDirectory } from "./record-io.mjs";

const promptLimit = 500;
const recordLimit = 64 * 1024;
const changeId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-7][0-9a-hjkmnp-tv-z]{25}$/;

const sha = /^[0-9a-f]{40}$/;
const control = /[\p{Cc}]/u;
const agents = new Set(["codex", "claude", "agy", "grok", "hermes"]);

function need(condition, message) {
  if (!condition) throw new Error(message);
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
  return "Prepare only the OpenSpec proposal for the reviewed outcome. No side effects are authorized.\n" +
    JSON.stringify({ project, repository, change_id, requirements, criteria, exclusions, effects, scope,
      evidence_sha256, reviewed_brief_sha256, admission_policy_sha256, decision_revision });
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

function associatedRoots(options) {
  const { change, recordsRoot, admission } = options;
  const env = process.env;
  const windows = process.platform === "win32";
  const local = windows ? env.LOCALAPPDATA ?? path.join(homedir(), "AppData", "Local") : path.join(homedir(), ".local", "state");
  const config = windows ? env.APPDATA ?? path.join(homedir(), "AppData", "Roaming") : path.join(homedir(), ".config");
  const project = options.project ?? admission?.project;
  need(!admission?.project || project === admission.project, "Conflicting admission project");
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
  const { change, admission, agent } = options;
  const required = admission !== undefined || intakeMarkers(options.brief) ||
    /^(?:github-(?:issue|pr)-\d+-|external-manual-|intake-)/.test(change);
  if (!required && !changeId.test(change)) return;
  const { signal, roots } = associatedRoots(options);
  if (!required && !signal && !roots.length) return;
  need(admission && changeId.test(change) && admission.change === change && admission.project &&
    typeof admission.vault === "string" && path.isAbsolute(admission.vault), "Missing contribution admission context");
  const records = admission.recordsRoot ?? roots[0] ?? options.recordsRoot;
  need(roots.every(root => root === records), "records-root-ambiguous");
  const args = [fileURLToPath(new URL("./contribution-admission.mjs", import.meta.url)), "--preflight",
    "--change", change, "--project", admission.project, "--vault", admission.vault];
  if (records) args.push("--records-root", records);
  if (admission.configRoot) args.push("--config-root", admission.configRoot);
  if (admission.online === true) args.push("--online");
  if (admission.manualConfirmation) {
    const { source_text, body, title, ...confirmation } = admission.manualConfirmation;
    if (title !== undefined) {
      need(typeof title === "string" && confirmation.title_sha256 === undefined, "Invalid manual title");
      confirmation.title_sha256 = createHash("sha256").update(title).digest("hex");
    }
    need(source_text === undefined || body === undefined, "Use a single manual source");
    if (source_text !== undefined || body !== undefined) {
      const text = source_text === undefined ? body : source_text;
      need(typeof text === "string" && confirmation.source_file === undefined, "Invalid manual source");
      const digest = createHash("sha256").update(text).digest("hex");
      need(confirmation.source_bytes_sha256 === undefined || confirmation.source_bytes_sha256 === digest,
        "Manual source changed");
      confirmation.source_bytes_sha256 = digest;
    }
    args.push("--manual-confirmation", JSON.stringify(confirmation));
  }
  if (agent === "hermes" || admission.hermesProfile !== undefined) args.push("--agent", "hermes");
  if (admission.hermesProfile !== undefined) args.push("--hermes-profile", admission.hermesProfile);
  const result = JSON.parse(execFileSync(process.execPath, args, { timeout: 90000, maxBuffer: recordLimit,
    windowsHide: true, stdio: ["ignore", "pipe", "ignore"] }));
  need(result.change === change && typeof result.prompt === "string" && Buffer.from(result.prompt).equals(Buffer.from(prompt)),
    "Reviewed planning bytes differ");
}

export function prepareDriverPrompt(prompt, options) {
  verifyPrompt(prompt);
  verifyPlanningTransport(prompt, options);
  if (prompt.length <= promptLimit && !/\p{Cc}/u.test(prompt)) return prompt;
  return storeDriverBrief(prompt, options).pointer;
}

export function storeDriverBrief(prompt, { recordsRoot, change, request, quoting, verifyWindows } = {}) {
  verifyPrompt(prompt);
  if (!["powershell", "posix"].includes(quoting)) throw new Error("Private prompt transport qualification is missing");
  const directory = driverBriefDirectory({ recordsRoot, change, request });
  const verify = () => verifyPrivateDirectory(directory, verifyWindows);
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
