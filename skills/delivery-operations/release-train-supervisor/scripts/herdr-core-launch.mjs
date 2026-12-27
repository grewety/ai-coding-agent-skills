#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

export function coreRunArgs(placement, launch, lifecycle) {
  const identity = lifecycle ? ["--name", lifecycle.name, "--cwd", lifecycle.workspace.path] : [];
  // The Windows lifecycle adds --json to every query before invoking Core.
  const options = lifecycle ? ["--label", "attempt=" + lifecycle.attempt] : ["--json"];
  return ["run", "--bg", ...identity, "--no-parent", "--no-notify",
    ...placement.labelArgs, ...options, "--", ...launch];
}

function callCore(argv) {
  return execFileSync(process.platform === "win32" ? "hc.exe" : "hc", argv, {
    encoding: "utf8", timeout: 10000, maxBuffer: 1024 * 1024, windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

// Use the approved working directory. Send the brief separately after startup checks.
export function launchCoreDriver(args, { callerId = process.env.HC_TERMINAL_ID, call = callCore } = {}) {
  const override = args[0] === "--space";
  const offset = override ? 2 : 0;
  need(args.length === offset + 2 && args[offset] === "--",
    "Usage: herdr-core-launch.mjs [--space <id>] -- <codex|claude|agy>");
  const executable = args[offset + 1];
  const agent = path.win32.basename(executable).toLowerCase().replace(/\.exe$/, "");
  need(["codex", "claude", "agy"].includes(agent), "Expected a qualified interactive Driver");
  const launch = agent === "codex" ? [executable, "--no-daemon", "-c", "tui.notifications=false"] : [executable];
  const get = address => {
    const result = JSON.parse(call(["get", address, "--json"]));
    need(result && !result.error && result.address === address && result.state === "live",
      "Cannot verify live Core terminal");
    return result;
  };
  const placement = regularSpace({ profile: "regular", direct: true, callerId,
    space: override ? args[1] : undefined }, get);
  const receipt = JSON.parse(call(coreRunArgs(placement, launch)));
  const address = typeof receipt === "string" ? receipt : receipt?.address ?? receipt?.terminal?.address;
  need(typeof address === "string" && terminalAddress.test(address) && address !== callerId,
    "Unverified Core launch handle. Reconcile before retrying");
  try {
    need(!receipt.error && receipt.first_message?.sent !== false, "Invalid launch receipt");
    verifyCoreSpace(get(address), placement);
  } catch (error) {
    throw new Error(`Reconcile Core terminal ${address} before further input or retry: ${error.message}`);
  }
  return { address, space: placement.space };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(JSON.stringify(launchCoreDriver(process.argv.slice(2))));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
