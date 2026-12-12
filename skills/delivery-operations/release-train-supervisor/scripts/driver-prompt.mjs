import { createHash } from "node:crypto";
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

export function prepareDriverPrompt(prompt, options) {
  verifyPrompt(prompt);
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
