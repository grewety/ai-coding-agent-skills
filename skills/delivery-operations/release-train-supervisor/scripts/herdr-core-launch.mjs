#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lookupExecutable } from "./orca-driver-adapter.mjs";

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
  return argv => execFileSync(executable, argv, {
    env, encoding: "utf8", timeout: 10000, maxBuffer: 1024 * 1024, windowsHide: true,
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

if (isEntrypoint(process.argv[1])) {
  try {
    const args = process.argv.slice(2);
    const runnerAttempt = args[0] === "--runner-attempt" ? args.splice(0, 2)[1] : undefined;
    console.log(JSON.stringify(launchCoreDriver(args, { runnerAttempt })));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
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
