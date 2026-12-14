import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lstatSync, realpathSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { privateRecordsRoot, readBytes, readPrivateJson } from "./record-io.mjs";
import { reviewedPlanningPrompt } from "./driver-prompt.mjs";

const self = fileURLToPath(import.meta.url);
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const modes = ["preview", "approve", "revoke", "preflight"];
const switches = [...modes, "security-ack", "online", "preview-revocation"];
const strings = ["project", "change", "vault", "operator-key-config", "records-root", "config-root",
  "signature", "bridge-proof", "decided-at", "hermes-profile", "agent", "manual-confirmation", "manual-source-file"];

function need(ok, message) {
  if (!ok) throw new Error(message);
}

export function parseAdmission(args, env = process.env, interactive = process.stdin.isTTY && process.stdout.isTTY) {
  const options = Object.fromEntries([...switches, ...strings].map(name =>
    [name, { type: switches.includes(name) ? "boolean" : "string" }]));
  const { values, tokens } = parseArgs({ options, args, tokens: true });
  const names = tokens.filter(token => token.kind === "option").map(token => token.name);
  need(new Set(names).size === names.length && modes.filter(name => values[name]).length === 1,
    "Select exactly one admission mode without duplicate options");
  need(values.agent === undefined || ["codex", "claude", "agy", "grok", "hermes"].includes(values.agent), "Invalid agent");
  const writing = values.approve || values.revoke;
  if (writing) {
    need(interactive && !Object.keys(env).some(name =>
      /^(?:CODEX_|CLAUDE|AGY_|HERMES_|ORCA_TERMINAL_HANDLE$|HC_TERMINAL_ID$)/i.test(name)),
    "Direct interactive operator required");
  }
  need(!values["security-ack"] || values.approve, "Security acknowledgment is for approval only");
  need(!values["preview-revocation"] || values.preview, "Expected preview");
  need(!(values.signature && values["bridge-proof"]) && (writing || !(values.signature || values["bridge-proof"])),
    "Unexpected proof input");
  need(typeof values.project === "string" && /^[a-z][a-z0-9-]*$/.test(values.project) &&
    values.change && path.isAbsolute(values.vault ?? ""), "Supply project, change and absolute vault");
  return values;
}

function verifyLocation(directory, primary) {
  need(path.isAbsolute(directory) && realpathSync.native(directory) === directory, "Unverified runtime location");
  for (let cursor = directory; ; cursor = path.dirname(cursor)) {
    need(!lstatSync(cursor).isSymbolicLink(), "Linked runtime");
    const marker = lstatSync(path.join(cursor, ".git"), { throwIfNoEntry: false });
    if (marker) {
      need(marker.isDirectory() && cursor === primary, "Foreign or linked checkout");
      const head = execFileSync("git", ["-C", cursor, "rev-parse", "--show-toplevel"], {
        encoding: "utf8", timeout: 5000, windowsHide: true,
        env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
      });
      need(realpathSync.native(head.trimEnd()) === primary, "Unverified primary checkout");
      return;
    }
    if (cursor === path.dirname(cursor)) return;
  }
}

export function scriptsDigest(directory) {
  const files = readdirSync(directory).filter(name => name.endsWith(".mjs")).sort();
  return digest(JSON.stringify(files.map(name => [name, digest(readBytes(path.join(directory, name), 512 * 1024))])));
}

function trustedRuntime(values) {
  const { project, vault } = values;
  const xdg = process.env.XDG_CONFIG_HOME;
  const home = xdg ?? (process.platform === "win32" ? process.env.APPDATA : path.join(homedir(), ".config"));
  const fallback = path.join(home, "openspec-delivery", project);
  const roots = [values["config-root"], process.env.OPENSPEC_DELIVERY_CONFIG_ROOT, xdg === undefined ? undefined : fallback]
    .filter(value => value !== undefined);
  const configRoot = privateRecordsRoot(roots[0] ?? fallback);
  need(roots.every(value => value === configRoot), "config-root-ambiguous");
  const pin = readPrivateJson(path.join(configRoot, "intake-runtime.json"), 65536);
  need(pin && pin.project === project && pin.vault === vault &&
    pin.supervisorScripts === path.dirname(self), "Unverified project or Supervisor");
  for (const [dir, expected] of [[pin.supervisorScripts, pin.supervisor_sha256], [pin.wikiScripts, pin.scripts_sha256]]) {
    verifyLocation(dir, pin.primary);
    need(scriptsDigest(dir) === expected, "Unverified installed scripts");
  }
  return { pin, configRoot };
}

async function readConfirmation(values) {
  const value = values["manual-confirmation"];
  if (value === undefined) return undefined;
  if (value !== "-") return JSON.parse(value);
  need(values.preflight && !process.stdin.isTTY, "Expected private preflight input");
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    need(size <= 2 * 1024 * 1024, "Oversized manual confirmation");
    chunks.push(chunk);
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
}

export async function admissionCommand(args) {
  const values = parseAdmission(args);
  const { pin, configRoot } = trustedRuntime(values);
  const load = name => import(pathToFileURL(path.join(pin.wikiScripts, name + ".mjs")).href);
  const { contributionAdmission } = await load("wiki-issue-intake");
  const { project, vault, change } = values;
  const proof = values.signature ? { signature: readBytes(values.signature, 1024).toString("ascii").trim() } :
    values["bridge-proof"] ? readPrivateJson(values["bridge-proof"], 16384) : undefined;
  const manualConfirmation = await readConfirmation(values);
  if (values["manual-source-file"] !== undefined) {
    need(manualConfirmation && manualConfirmation.source_file === undefined, "Supply one source file and manual confirmation");
    manualConfirmation.source_file = values["manual-source-file"];
  }
  const result = contributionAdmission(vault, project, change, {
    configRoot, recordsRoot: values["records-root"], operatorKeyConfig: values["operator-key-config"],
    manualConfirmation,
    preview: values.preview, approve: values.approve, revoke: values.revoke || values["preview-revocation"],
    securityAck: values["security-ack"], decidedAt: values["decided-at"], proof, online: values.online,
  });
  if (!values.preflight) return result;
  const selected = values["hermes-profile"] ?? pin.hermes_profile;
  if (values.agent === "hermes" || selected !== undefined) {
    need(typeof selected === "string" && selected.length && (!pin.hermes_profile || pin.hermes_profile === selected),
      "Hermes binding drift");
    const { verifyHermes, readBindings } = await load("scaffold-paths");
    const observed = verifyHermes(vault, project);
    need(observed.status === "pass" && observed.profile === selected &&
      (observed.vault === undefined || observed.vault === vault) &&
      (observed.project === undefined || observed.project === project) &&
      (observed.repository === undefined || observed.repository === pin.repository), "Hermes binding drift");
    if (project !== "wiki") {
      const note = readBytes(path.join(vault, "_meta", "local.md"), 1024 * 1024).toString("utf8");
      const binding = readBindings(note, vault).find(row => row.project_key === project);
      need(binding?.repository?.toLowerCase() === pin.repository, "Hermes binding drift");
    }
  }
  return { change, prompt: reviewedPlanningPrompt(result) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === self) {
  try {
    process.stdout.write(JSON.stringify(await admissionCommand(process.argv.slice(2))) + "\n");
  } catch (error) {
    const safe = /^(Admission drift:|Unverified |Missing admission|Invalid operator|Direct interactive|Hermes binding|Renew approval|Decision revoked|Check security|held$|(?:records|config)-root-ambiguous)/;
    console.error(safe.test(error.message) ? error.message : "Contribution admission refused");
    process.exitCode = 1;
  }
}
