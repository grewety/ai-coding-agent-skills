import { createHash } from "node:crypto";
import path from "node:path";
import { parseArgs } from "node:util";

export const samePath = (a, b) => path.relative(a, b) === "";

export function within(root, file) {
  const relative = path.relative(root, file);
  return relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}

export function matchingBranch(branch, expected) {
  if (expected !== undefined && expected !== branch) throw new Error("Requested branch does not match the worktree");
  return branch;
}

export const hookLimit = 64 * 1024;
export const hookStages = Object.freeze(["after_create", "before_run", "after_run", "before_remove"]);
export const hookKeys = (value, allowed) => value && typeof value === "object" && !Array.isArray(value) &&
  Object.keys(value).every(key => allowed.includes(key));
export const argvString = value => typeof value === "string" && !value.includes("\0");

export function boundedTimeout(value) {
  if (!Number.isInteger(value) || value < 1 || value > 300_000) {
    throw new Error("Hook timeout must be an integer from 1 to 300000 milliseconds");
  }
  return value;
}

const commonOptions = {
  repo: { type: "string" },
  worktree: { type: "string" },
  branch: { type: "string" },
  "skip-ff": { type: "boolean" },
  json: { type: "boolean" },
  help: { type: "boolean", short: "h" },
};

const hookOptions = {
  "hooks-file": { type: "string" }, "project-key": { type: "string" }, "change-id": { type: "string" },
  "hook-adapter": { type: "string" },
  "hooks-digest": { type: "string" },
  "hook-timeout-ms": { type: "string" },
};
const explicitHookOptions = { ...commonOptions, ...hookOptions, stage: { type: "string" } };
const lifecycleOptions = { ...commonOptions, ...hookOptions, "run-hooks": { type: "boolean" } };
const createOptions = {
  ...lifecycleOptions, base: { type: "string" }, "link-node-modules": { type: "boolean" },
  "copy-node-modules": { type: "boolean" },
};

export function hasActionHelp(args) {
  // Stop even if `--` follows a string option. Strict parsing rejects it as an ambiguous value.
  const terminator = args.indexOf("--");
  const end = terminator === -1 ? args.length : terminator;
  for (let index = 0; index < end; index++) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") return true;
    // Reserve known string-option values before strict parsing.
    if (arg.startsWith("--") && (createOptions[arg.slice(2)] ?? explicitHookOptions[arg.slice(2)])?.type === "string") index++;
  }
  return false;
}

export function parseLifecycleArgs([action, ...args]) {
  if (action === "--help" || action === "-h") return { help: true };
  if (!["create", "retire", "hook"].includes(action)) {
    throw new Error("Usage: worktree-lifecycle.mjs <create|retire|hook> --repo <path> --worktree <path>");
  }
  if (hasActionHelp(args)) return { help: true };
  const options = action === "create"
    ? createOptions
    : action === "hook" ? explicitHookOptions
    : { ...lifecycleOptions, "delete-branch": { type: "boolean" }, "force-branch": { type: "boolean" },
      "remove-copied-node-modules": { type: "boolean" } };
  const { values } = parseArgs({ args, options, allowNegative: true });
  if (values.help) return { help: true };
  if (action !== "hook" && !values["run-hooks"]) {
    const option = Object.keys(hookOptions).find(name => values[name] !== undefined);
    if (option) throw new Error(`--${option} requires --run-hooks on ${action}`);
  }
  const rawTimeout = values["hook-timeout-ms"];
  if (rawTimeout !== undefined && !/^\d+$/.test(rawTimeout)) throw new Error("Expected an integer --hook-timeout-ms");
  const shared = { repo: values.repo, worktree: values.worktree, branch: values.branch, skipFf: values["skip-ff"],
    hookAdapter: checkedAdapter(values["hook-adapter"]), hooksDigest: checkedDigest(values["hooks-digest"]),
    runHooks: values["run-hooks"], hooksFile: values["hooks-file"], projectKey: values["project-key"],
    changeId: values["change-id"], hookTimeoutMs: rawTimeout === undefined ? undefined : Number(rawTimeout) };
  return { action, values, shared };
}

export function formatResult(result) {
  return JSON.stringify(result);
}

export function formatError(error) {
  return JSON.stringify({ ok: false, error: error.message, ...(error.hook && { hook: error.hook }) });
}

const effects = ["observe", "annotate", "require_confirmation", "deny"];
const finalized = new WeakSet();
const oversizedVerdict = Symbol("oversized verdict");

function checkedAdapter(adapter = "native") {
  if (!["native", "cursor", "claude", "codex"].includes(adapter)) throw new Error("Unsupported --hook-adapter");
  return adapter;
}

function checkedDigest(value) {
  if (value === undefined) return;
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/i.test(value)) throw new Error("Invalid --hooks-digest");
  return value.toLowerCase();
}

function invalidBinding(adapter, source, binding, reason, code = "INVALID_HOOK") {
  throw Object.assign(new Error(`${source}: ${reason}`), {
    code, hook: { code, adapter, source, binding, reason },
  });
}

function blockedExecutable(command) {
  const name = command.split(/[\\/]/).at(-1).replace(/\.exe$/i, "").toLowerCase();
  const wrappers = [
    "sh", "bash", "dash", "ash", "zsh", "ksh", "csh", "tcsh", "fish", "busybox", "mksh", "yash", "toybox",
    "cmd", "powershell", "pwsh", "env", "command", "exec", "sudo", "xargs", "wsl", "shell", "nohup",
    "su", "doas", "setsid", "stdbuf", "rbash", "cscript", "wscript", "mshta",
    "timeout", "nice", "runas", "git-bash", "powershell_ise",
  ];
  return !name || wrappers.includes(name) || /\.(cmd|bat|ps1|vbs|wsf|com)$/.test(name);
}

function directCommand(command, native) {
  if (blockedExecutable(command)) return false;
  if (!native || !path.win32.isAbsolute(command)) return !/[\s;&|<>`$"'(){}*?!]/.test(command);
  // A native absolute path is passed verbatim to spawn, including spaces in the filename.
  if (command !== command.trim() || /[;&|<>`$"{}*?!\t\r\n]|\s-\S/.test(command)) return false;
  const [firstToken, ...rest] = command.split(/\s+/);
  if (!rest.length) return true;
  return !blockedExecutable(firstToken) && !/(?:^|[\\/])node$|\.exe$/i.test(firstToken) &&
    !rest.some(token => path.win32.isAbsolute(token));
}

function validEffects(values) {
  return Array.isArray(values) && values.length > 0 && [...values].every(effect => effects.includes(effect));
}

function normalizeHooks(config, adapter, hookTimeoutMs) {
  const native = adapter === "native";
  const cursor = adapter === "cursor";
  const keys = native ? ["schemaVersion", "hooks"] : cursor ? ["version", "hooks"] : ["hooks"];
  const stages = {};
  const fallback = boundedTimeout(hookTimeoutMs ?? 30_000);
  if (!hookKeys(config, keys) || (native && config.schemaVersion !== 1) || (cursor && config.version !== 1) ||
      !config.hooks || typeof config.hooks !== "object" || Array.isArray(config.hooks)) {
    invalidBinding(adapter, adapter, null, native ? "Expected schemaVersion 1 and known lifecycle hook stages" :
      "Invalid hooks configuration");
  }
  const fields = ["command", "args", "allowedEffects", "strict"];
  if (native) fields.push("timeoutMs", "source");
  else {
    fields.push("stage", "timeout");
    if (!cursor) fields.push("type");
  }

  function add(entry, event, index) {
    const item = native && Array.isArray(entry) ? { command: entry[0], args: entry.slice(1) } : entry;
    const source = native ? `native:${event}` : `${adapter}:${event}:${index}`;
    const fail = (reason, code) => invalidBinding(adapter, source, { event, index }, reason, code);
    if (!hookKeys(item, fields) || (!native && !cursor && item.type !== "command")) {
      fail("Unsupported hook fields or type");
    }
    const mapped = event === (cursor ? "sessionStart" : "SessionStart") ? "before_run" :
      event === (cursor ? "stop" : "Stop") ? "after_run" : undefined;
    const { command, args = [], allowedEffects = ["observe"], strict = false,
      stage = native ? event : mapped, source: identifier = source } = item;
    if (!hookStages.includes(stage)) fail("Expected known lifecycle hook stages or explicit stage");
    if (Object.hasOwn(stages, stage)) fail(`Duplicate hook stage ${stage}`, "DUPLICATE_STAGE");
    if (!argvString(command) || !command.trim() || !Array.isArray(args) || !args.every(argvString)) {
      fail(`Expected a command and string arguments for ${stage}`);
    }
    if (!directCommand(command, native)) fail(`Use a direct executable or a Node script for ${stage}`);
    if (!argvString(identifier) || !identifier.trim() || typeof strict !== "boolean" ||
        !validEffects(allowedEffects)) {
      fail("Invalid source, strict flag or allowedEffects");
    }
    let timeoutMs = fallback;
    if (native && item.timeoutMs !== undefined) timeoutMs = item.timeoutMs;
    if (!native && item.timeout !== undefined) {
      if (typeof item.timeout !== "number") fail("Expected numeric timeout in seconds");
      // Round-trip seconds so 1.001 is valid but fractions of a millisecond are not.
      timeoutMs = Math.round(item.timeout * 1000);
      if (timeoutMs / 1000 !== item.timeout) fail("Expected whole milliseconds");
    }
    try {
      boundedTimeout(timeoutMs);
    } catch (error) {
      fail(error.message);
    }
    stages[stage] = { stage, source: identifier, command, args, timeoutMs, allowedEffects, strict, adapter };
  }

  for (const [event, entries] of Object.entries(config.hooks)) {
    if (native) {
      add(entries, event, 0);
      continue;
    }
    let index = 0;
    const invalidGroup = () => invalidBinding(adapter, `${adapter}:${event}:${index}`, { event, index },
      "Expected a nonempty hook list without matchers");
    if (!event.trim() || !Array.isArray(entries) || !entries.length) invalidGroup();
    for (const group of entries) {
      if (cursor) add(group, event, index++);
      else {
        if (!hookKeys(group, ["hooks"]) || !Array.isArray(group.hooks) || !group.hooks.length) invalidGroup();
        for (const item of group.hooks) add(item, event, index++);
      }
    }
  }
  return stages;
}

export function validateHooks(config, hookTimeoutMs) {
  const stages = normalizeHooks(config, "native", hookTimeoutMs);
  return new Map(Object.values(stages).map(({ stage, command, args, timeoutMs }) =>
    [stage, { command, args, timeout: timeoutMs }]));
}

function freezeSnapshot(value) {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freezeSnapshot(child);
    Object.freeze(value);
  }
  return value;
}

export function verifyHookSnapshot(snapshot, { hooksDigest, hookAdapter } = {}) {
  if (!finalized.has(snapshot)) throw new Error("Invalid hook snapshot");
  if (hookAdapter !== undefined && snapshot.adapter !== hookAdapter) throw new Error("Conflicting snapshot adapter");
  if (hooksDigest !== undefined && checkedDigest(hooksDigest) !== snapshot.hooksDigest) {
    throw new Error("Hooks digest mismatch");
  }
  return snapshot;
}

export function finalizeHookConfig(bytes, options = {}) {
  const adapter = checkedAdapter(options.hookAdapter);
  const raw = Buffer.from(bytes);
  if (raw.length > hookLimit) throw new Error("Hooks file exceeds the size limit");
  const config = JSON.parse(raw.toString("utf8"));
  const stages = normalizeHooks(config, adapter, options.hookTimeoutMs);
  const hooksDigest = createHash("sha256").update(raw).digest("hex");
  const snapshot = freezeSnapshot({ adapter, hooksDigest, stages });
  finalized.add(snapshot);
  return verifyHookSnapshot(snapshot, options);
}

function windowsPath(value) {
  return /^(?:[A-Za-z]:\/|\/\/)/.test(value);
}

function canonicalPath(value, allowUnc = true) {
  const slashes = value.replaceAll("\\", "/");
  const windows = windowsPath(slashes) && (allowUnc || !value.startsWith("//"));
  const normalized = windows ? path.win32.normalize(slashes).replaceAll("\\", "/") : path.posix.normalize(slashes);
  const trimmed = normalized === "/" || /^[A-Za-z]:\/$/.test(normalized) ? normalized : normalized.replace(/\/$/, "");
  return windows || process.platform === "win32" ? trimmed.toLowerCase() : trimmed;
}

// Without a worktree, a forward-slash UNC spelling can also name a POSIX path.
function directPaths(paths = []) {
  return paths.flatMap(value => value.startsWith("//")
    ? [canonicalPath(value), canonicalPath(value, false)]
    : canonicalPath(value));
}

function matchesPaths(targets, entries) {
  return entries.some(entry => targets.some(candidate =>
    candidate === entry || candidate.startsWith(entry.endsWith("/") ? entry : entry + "/") ||
    (entry === "." && !path.posix.isAbsolute(candidate) && !windowsPath(candidate) &&
      candidate !== ".." && !candidate.startsWith("../"))));
}

const decisions = ["allow", "require_confirmation", "deny"];

export function validatePolicy(basePolicy = {}, binding, targetPaths) {
  const fail = reason => invalidBinding(binding?.adapter, binding?.source ?? "policy", binding, reason);
  if (!basePolicy || typeof basePolicy !== "object" ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(basePolicy))) {
    fail("Expected a plain basePolicy object");
  }
  if (!validEffects(binding?.allowedEffects)) fail("Invalid allowedEffects");
  const { decision = "allow", protectedPaths, denylist } = basePolicy;
  if (!decisions.includes(decision)) fail("Invalid base decision");
  for (const [field, paths] of Object.entries({ protectedPaths, denylist, targetPaths })) {
    if (paths !== undefined && (!Array.isArray(paths) || ![...paths].every(value => argvString(value) && value))) {
      fail("Invalid hook policy path list for " + field);
    }
  }
}

export function evaluateHookVerdict(basePolicy = {}, hookVerdict, { binding, strict, targetPaths = [] } = {}) {
  validatePolicy(basePolicy, binding, targetPaths);
  return evaluateValidated(basePolicy, hookVerdict, binding, strict ?? binding.strict, targetPaths, directPaths);
}

function evaluateValidated(basePolicy, hookVerdict, binding, strict, targetPaths, resolvePaths) {
  const { decision = "allow", protectedPaths, denylist, reason } = basePolicy;
  const targets = resolvePaths(targetPaths);
  const reasons = reason === undefined ? [] : [reason];
  let floor = decision;
  if (matchesPaths(targets, resolvePaths(denylist))) {
    floor = "deny";
    reasons.push("Target matches denylist");
  } else if (matchesPaths(targets, resolvePaths(protectedPaths))) {
    if (floor === "allow") floor = "require_confirmation";
    reasons.push("Target matches protectedPaths");
  }

  const missing = hookVerdict === undefined;
  const valid = hookKeys(hookVerdict, ["effect", "reason", "annotations"]) &&
    effects.includes(hookVerdict.effect) && binding.allowedEffects.includes(hookVerdict.effect) &&
    (hookVerdict.reason === undefined || typeof hookVerdict.reason === "string") &&
    (hookVerdict.annotations === undefined || (Array.isArray(hookVerdict.annotations) &&
      hookVerdict.annotations.every(item => typeof item === "string")));
  let effect = "observe";
  if (valid) {
    effect = hookVerdict.effect;
    if (hookVerdict.reason !== undefined) reasons.push(hookVerdict.reason);
  } else if (!missing || strict) {
    effect = "deny";
    if (hookVerdict === oversizedVerdict) reasons.push("Hook verdict exceeds 16 KiB");
    else reasons.push(missing ? "Missing or unparseable hook verdict" : "Invalid or undeclared hook verdict");
  }
  const tightened = decisions.indexOf(effect) > decisions.indexOf(floor);
  return { decision: tightened ? effect : floor, tightened, effect,
    annotations: valid ? hookVerdict.annotations ?? [] : [], reasons };
}

function parseVerdict(stdout) {
  if (Buffer.byteLength(stdout) > 16 * 1024) return oversizedVerdict;
  const last = stdout.trimEnd().split("\n").at(-1);
  const prefix = "WORKTREE_HOOK_VERDICT ";
  try {
    return JSON.parse(last.startsWith(prefix) ? last.slice(prefix.length) : stdout);
  } catch {
    return undefined;
  }
}

export function hookPolicy(binding, stdout, { worktree, basePolicy = {}, targetPaths = [worktree] }) {
  validatePolicy(basePolicy, binding, targetPaths);
  const isWinWorktree = process.platform === "win32" || /^(?:[A-Za-z]:[\\/]|\\\\)/.test(worktree);
  const resolver = isWinWorktree ? path.win32 : path.posix;
  const resolvePaths = (paths = []) => paths.map(value => {
    const normalized = canonicalPath(value, isWinWorktree);
    return windowsPath(normalized) ? normalized : canonicalPath(resolver.resolve(worktree, normalized));
  });
  const enabled = binding.allowedEffects.some(effect => effect !== "observe");
  const parsed = enabled ? parseVerdict(stdout) : undefined;
  const verdict = evaluateValidated(basePolicy, parsed, binding, enabled && binding.strict, targetPaths, resolvePaths);
  if (enabled || verdict.decision !== "allow") return verdict;
}
