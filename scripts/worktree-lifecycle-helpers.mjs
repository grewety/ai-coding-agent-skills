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

export const hookStages = ["after_create", "before_run", "after_run", "before_remove"];
export const hookKeys = (value, allowed) => value && typeof value === "object" && !Array.isArray(value) &&
  Object.keys(value).every(key => allowed.includes(key));
export const argvString = value => typeof value === "string" && !value.includes("\0");

export function boundedTimeout(value) {
  if (!Number.isInteger(value) || value < 1 || value > 300_000) {
    throw new Error("Hook timeout must be an integer from 1 to 300000 milliseconds");
  }
  return value;
}

export function validateHooks(config, hookTimeoutMs) {
  if (!hookKeys(config, ["schemaVersion", "hooks"]) || config.schemaVersion !== 1 ||
      !hookKeys(config.hooks, hookStages)) throw new Error("Expected schemaVersion 1 and known lifecycle hook stages");
  const fallback = boundedTimeout(hookTimeoutMs ?? 30_000);
  return new Map(Object.entries(config.hooks).map(([stage, entry]) => {
    const hook = Array.isArray(entry) ? { command: entry[0], args: entry.slice(1) } : entry;
    if (!hookKeys(hook, ["command", "args", "timeoutMs"])) throw new Error(`Invalid hook for ${stage}`);
    const { command, args = [], timeoutMs = fallback } = hook;
    if (!argvString(command) || !command.trim() || !Array.isArray(args) || !args.every(argvString)) {
      throw new Error(`Expected a command and string arguments for ${stage}`);
    }
    const executable = command.split(/[\\/]/).at(-1);
    if (/^(?:(?:ba|da|z|k|c|tc|fi|a)?sh|busybox|cmd|powershell|pwsh)(?:\.exe)?$|\.(?:cmd|bat)$/i.test(executable)) {
      throw new Error(`Use a direct executable or a Node script for ${stage}`);
    }
    return [stage, { command, args, timeout: boundedTimeout(timeoutMs) }];
  }));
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
