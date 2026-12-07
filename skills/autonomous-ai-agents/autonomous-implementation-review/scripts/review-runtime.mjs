import { checkRoleIndependence, validatePin } from "./role-config.mjs";
import { piReviewer } from "./agent-role-adapters.mjs";
import { checkExportHostPaths, checkPacketTurns, packetConcurrency, trustedJson } from "./review-preflight.mjs";
import { checkReviewSpend, writeReviewAdmission } from "./review-spend.mjs";
import { verifyHarnessSeal } from "./harness-result.mjs";
import { lstat, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { homedir, userInfo } from "node:os";
import { installedReviewer, invocation, reviewerAuthHome, reviewerAuthVariable, reviewerEnvironmentDigest, reviewerEnvironmentRoots, reviewerHelp,
  reviewerMetadataEnvironment, reviewerProvider } from "./review-direct-adapters.mjs";
import { checkPacketInputs, checkStaticAgyPackets, classifyNativeOutputError, directPacketPrompt, packetIdentity, sanitizeNative } from "./review-direct-receipt.mjs";
import { randomUUID } from "node:crypto";
import { observeSupervisor, reviewBackends, superviseReview, supervisorCommand, unavailableProcess } from "./review-direct-supervisor.mjs";
import { observeWorktree } from "./review-direct-worktree.mjs";
import { checkExport, digest, equal, fields, fileLimit, hash, jsonBytes, need, parseStrictJson, prepareExport, readJson, separate, uuid, validateReviewRequest } from "./review-inputs.mjs";
import { legacyReviewFields, legacyReviewIdentity, readClosed, safePath, writeClosed } from "./worker-handoff.mjs";
import { inspectPinnedFile, privatePath, privateTemporaryDirectory } from "./agent-configuration.mjs";
import { auditVersion, reportedVersion } from "./runtime-version.mjs";
import { usdMicros } from "./low-touch-policy.mjs";

const upstreamSignals = {
  "upstream-rate-limited": /rate.limit|\b429\b/i,
  "upstream-overloaded": /overload|\b529\b/i,
  "upstream-model-unavailable": /^(?:error:\s*|upstream\s+)?model [^\r\n]{1,80} (?:unavailable|not found)\s*$/i,
};
const authFailure = /\b40[13]\b|unauthenticated|authentication (?:required|failed)/i;
const directDiagnostic = (proc) => {
  const message = proc.stderr.toString("utf8").trim();
  if (authFailure.test(message)) return "upstream-auth-failed";
  const matches = Object.entries(upstreamSignals).filter(([, pattern]) => pattern.test(message));
  if (/\bmodel\b[^\n]{0,80}\b(?:unavailable|not found)\b/i.test(message) &&
      !upstreamSignals["upstream-model-unavailable"].test(message)) return "client-failed";
  return matches.length === 1 ? matches[0][0] : proc.outcome === "exit" ? "client-failed" : proc.outcome;
};

// Read private cost evidence before receipt projection can reject the stream.
export function extractCostTelemetry(stdout, format, maxBudgetUsd, session) {
  if (format !== "claude-read") return { state: "absent" };
  let lines;
  try { lines = new TextDecoder("utf-8", { fatal: true }).decode(stdout).trimEnd().split(/\r?\n/); }
  catch { return { state: "absent" }; }
  let result;
  for (const line of lines) {
    let event;
    try { event = parseStrictJson(Buffer.from(line)); }
    catch { if (line.includes('"total_cost_usd"')) return { state: "malformed" }; else continue; }
    if (event?.type !== "result") continue;
    if (result) return { state: "malformed" };
    result = { event, line };
  }
  if (!result || !Object.hasOwn(result.event, "total_cost_usd")) return { state: "absent" };
  const { event, line } = result;
  const match = /"total_cost_usd"\s*:\s*([^,}\s]+)/.exec(line);
  const value = event.total_cost_usd;
  if (event.session_id !== session || !match || !/^\d+(?:\.\d+)?$/.test(match[1]) ||
      typeof value !== "number" || !Number.isFinite(value) || Number(match[1]) !== value ||
      value < 0) return { state: "malformed" };
  let maxPacketMicros;
  try { maxPacketMicros = usdMicros(maxBudgetUsd); } catch { return { state: "malformed" }; }
  if (event.subtype === "error_max_budget_usd" && value >= maxBudgetUsd) return { state: "present", usdMicros: maxPacketMicros };
  if (value > maxBudgetUsd) return { state: "malformed" };
  const cost = Math.min(Math.ceil(value * 1_000_000), maxPacketMicros);
  return Number.isSafeInteger(cost) ? { state: "present", usdMicros: cost } : { state: "malformed" };
}

// Only terminal usage from supported, settled native streams can reduce a hold.
export function extractTokenTelemetry(stdout, format, session) {
  const absent = { state: "absent" };
  const malformed = { state: "malformed" };
  if (!["codex-json", "claude-read"].includes(format) || !stdout.length) return absent;
  let events;
  try {
    events = new TextDecoder("utf-8", { fatal: true }).decode(stdout).trimEnd().split(/\r?\n/)
      .map((line) => parseStrictJson(Buffer.from(line)));
  } catch { return malformed; }
  if (events.some((event) => !event || typeof event !== "object")) return malformed;
  const codex = format === "codex-json";
  const terminal = events.filter(({ type }) => type === (codex ? "turn.completed" : "result"));
  if (!terminal.length) return absent;
  if (terminal.length !== 1 || terminal[0] !== events.at(-1)) return malformed;
  const event = terminal[0];
  const nativeSession = codex ? events[0]?.thread_id : session;
  if (codex ? events[0]?.type !== "thread.started" || typeof nativeSession !== "string" || !nativeSession.trim() ||
      events.filter(({ type }) => type === "thread.started").length !== 1 : event.session_id !== session) return malformed;
  if (!Object.hasOwn(event, "usage")) return absent;
  const usage = event.usage;
  if (!usage || Object.getPrototypeOf(usage) !== Object.prototype) return malformed;
  const fields = codex
    ? ["input_tokens", "output_tokens", "cached_input_tokens", "reasoning_output_tokens"]
    : ["input_tokens", "output_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"];
  const valid = (value) => Number.isSafeInteger(value) && value >= 0;
  if (!valid(usage.input_tokens) || !valid(usage.output_tokens) ||
    !fields.every((name) => !Object.hasOwn(usage, name) || valid(usage[name]))) return malformed;
  const reasoning = codex ? usage.reasoning_output_tokens ?? 0 : 0;
  const input = codex ? usage.input_tokens :
    usage.input_tokens + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0);
  const output = usage.output_tokens - reasoning;
  if (!valid(output) || !valid(input + output + reasoning) ||
      codex && (usage.cached_input_tokens ?? 0) > input) return malformed;
  return { state: "present", format, nativeSession, sha256: hash(jsonBytes({ nativeSession, event })), input, output, reasoning };
}

async function rejectAmbientConfiguration(client, scratch, { SystemRoot }) {
  const names = {
    grok: [".grok", "AGENTS.md"],
    opencode: [".opencode", "opencode.json", "opencode.jsonc", ".agents", "AGENTS.md"],
  }[client];
  if (!names) return;
  const found = [];
  for (let parent = path.dirname(scratch); ; parent = path.dirname(parent)) {
    found.push(...names.map((name) => path.join(parent, name)));
    if (parent === path.dirname(parent)) break;
  }
  if (client === "grok" || client === "opencode") {
    const programData = SystemRoot && path.join(path.parse(SystemRoot).root, "ProgramData");
    found.push(programData ? path.join(programData, client) : path.join("/etc", client));
    if (client === "opencode" && process.platform === "darwin") {
      found.push("/Library/Application Support/opencode", "/Library/Managed Preferences/ai.opencode.managed.plist",
        path.join("/Library/Managed Preferences", userInfo().username, "ai.opencode.managed.plist"));
    }
  }
  for (const file of found) {
    try { await lstat(file); }
    catch (error) {
      if (error.code === "ENOENT") continue;
      throw new Error(`${client} cannot verify the absence of ambient review configuration`);
    }
    throw new Error(`${client} discovered an unmanaged configuration source outside the disposable review profile`);
  }
}

// Reserve room for the existing supervisor watchdog and its close observation.
function containedTimeout(limit, deadline) {
  return deadline === undefined ? limit : Math.min(limit, Math.floor(deadline - performance.now()) - 15_100);
}

export async function observeDirectRuntime(config, excluded, { probe = false, deadline } = {}) {
  const executable = installedReviewer(config, excluded);
  const python = supervisorCommand(excluded);
  const roots = reviewerEnvironmentRoots(executable, python);
  if (process.platform === "darwin") {
    const modes = await Promise.all([lstat(executable), lstat(python)]);
    need(modes.every(({ mode }) => (mode & 0o6000) === 0), "macOS reviewer executables must be unprivileged");
  }
  const pinFile = () => inspectPinnedFile({ path: executable }, { executable: true, excluded, discover: true });
  const executableSha256 = pinFile().sha256;
  const auth = probe || config.authentication?.home ? null : reviewerAuthVariable(config.reviewer);
  need(!auth || process.env[auth]?.trim(), `${config.client} requires ${auth ?? "its configured environment credential"} to avoid ambient profile fallback`);
  const supervisor = await observeSupervisor(python, excluded);
  const scratch = privateTemporaryDirectory("direct-review-probe-");
  let settled = true;
  try {
    need(excluded.every((root) => separate(scratch, root)) && privatePath(scratch), "Native CLI help requires a private disposable directory");
    reviewerAuthHome(config, { excluded, scratch });
    await rejectAmbientConfiguration(config.client, scratch, roots);
    const home = path.join(scratch, "home");
    await mkdir(home, { mode: 0o700 });
    const env = reviewerMetadataEnvironment(roots, scratch);
    const metadata = async (args, label, expectedCode = 0) => {
      const timeoutMs = containedTimeout(5000, deadline);
      need(timeoutMs > 0, "Standalone probe metadata deadline exhausted");
      const proc = await superviseReview(python, { executable, args, env, input: "" },
        { cwd: scratch, timeoutMs, noFork: process.platform === "darwin" });
      settled = proc.quiescent;
      need(proc.outcome === "exit" && proc.quiescent && proc.code === expectedCode,
        `${config.client} did not settle successfully while reporting native ${label}`);
      return proc;
    };
    const label = ({ grok: "grok-build", claude: "claude-code" })[config.client] ?? config.client;
    const versionArgs = config.client === "grok" ? ["--no-auto-update", "--version"] : ["--version"];
    const version = reportedVersion((await metadata(versionArgs, "version")).stdout.toString("utf8"), label);
    need(version, "Unable to bind native version for " + config.client);
    const { args, flags } = reviewerHelp(config.reviewer, version, config.proofLevel);
    const help = (await metadata(args, "help")).stdout.toString("utf8");
    const supported = new Set(help.match(/(?<![\w-])--[\w-]+/g));
    const claudeProbe = probe && config.client === "claude";
    const required = claudeProbe ? [...flags, "--max-budget-usd"] : flags;
    const missing = required.filter((flag) => !supported.has(flag));
    need(missing.length === 0, `${config.client} native help lacks required options: ${missing.join(", ")}`);
    const capabilities = { args, flags };
    if (claudeProbe && !supported.has("--max-turns")) {
      // Claude can report its version even when it ignores an unknown option.
      const parserArgs = ["--max-turns", "SYNTHETIC_NONINTEGER", "--version"];
      const parser = await metadata(parserArgs, "--max-turns parser", 1);
      const diagnostic = parser.stderr.toString("utf8").match(
        /^error: option ['"]--max-turns(?: <[^>\r\n]+>)?['"] argument ['"]SYNTHETIC_NONINTEGER['"] is invalid\b[^\r\n]*/m);
      need(diagnostic, "claude native --max-turns parser did not reject the synthetic invalid value");
      capabilities.turnCapParser = { args: parserArgs, code: parser.code, diagnostic: diagnostic[0] };
    }
    need(pinFile().sha256 === executableSha256, "Installed reviewer changed during native capability preflight");
    return { executable, python, runtime: { ...config.reviewer, provider: reviewerProvider(config.reviewer), version, executableSha256,
      ...(config.client === "agy" && config.authentication?.mode === "native-home" ? { authenticationMode: "native-home" } : {}),
      environmentRootsSha256: reviewerEnvironmentDigest(roots, config),
      capabilitySha256: hash(jsonBytes(capabilities)), supervisor } };
  } finally {
    if (settled) await rm(scratch, { recursive: true, force: true, maxRetries: 2 });
  }
}

async function packetCopyStatus(root, files) {
  const found = new Set();
  const allowedDirectories = new Set([...files.keys()].flatMap((name) => {
    const pieces = name.split("/");
    return pieces.slice(0, -1).map((_, index) => pieces.slice(0, index + 1).join("/"));
  }));
  async function walk(directory, prefix) {
    await safePath(directory);
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const name = prefix + entry.name;
      const file = path.join(directory, entry.name);
      if (entry.isDirectory() && allowedDirectories.has(name)) {
        await walk(file, name + "/");
      } else {
        need(entry.isFile() && files.has(name) &&
          (await readClosed(file, fileLimit, true)).equals(files.get(name)), "Disposable packet copy changed");
        found.add(name);
      }
    }
  }
  await walk(root, "");
  need(found.size === files.size, "Disposable packet copy is incomplete");
  return true;
}

export async function runDirectPacket({ request, expect, prepared, config, executable, python, exportDirectory,
  excluded, index, session, prompt, begin, signal, probe = false, deadline, expectedBefore }) {
  const workspace = probe ? null : request.worker.identity.workspace;
  const checkSource = () => probe ? true : checkExport(exportDirectory, expect.exportSha256, request);
  const observeSource = () => probe ? { head: request.snapshot.target, statusSha256: hash("synthetic"),
    contentSha256: expect.exportSha256 } : observeWorktree(workspace);
  const files = new Map(prepared.manifest.packets[index].paths.map((name) => [name, prepared.files.get(name)]));
  const scratch = privateTemporaryDirectory("direct-review-");
  const cwd = path.join(scratch, "packet");
  const promptFile = path.join(scratch, "prompt.txt");
  const maxTurns = config.client === "claude" && config.maxRequests !== undefined ? Math.min(128, config.maxRequests) : undefined;
  const launch = { schemaVersion: 1, packet: index + 1, ...packetIdentity(prepared, index, session), invocationSha256: null,
    ...(config.schemaVersion === 4 ? { canonicalCitations: true } : {}),
    ...(maxTurns === undefined ? {} : { maxTurns }),
    backend: reviewBackends[process.platform], runtime: expect.runtime, timeoutMs: 0,
    before: null, after: null, exportBefore: false, exportAfter: false, copyBefore: false, copyAfter: false,
    process: { ...unavailableProcess, outcome: "not-started", quiescent: true }, diagnostic: null };
  let stdout = Buffer.alloc(0);
  let costTelemetry = { state: "absent" };
  let settlementUncertain = false;
  try {
    const supportFiles = new Map();
    try {
      launch.before = await observeSource();
      need(expectedBefore === undefined || equal(launch.before, expectedBefore), "Fallback workspace differs from primary postflight");
      await checkSource();
      launch.exportBefore = true;
      need(excluded.every((root) => separate(scratch, root)) && privatePath(scratch), "Disposable workspace is not separate and private");
      await safePath(scratch);
      const environmentRoots = reviewerEnvironmentRoots(executable, python);
      need(reviewerEnvironmentDigest(environmentRoots, config) === expect.runtime.environmentRootsSha256, "Native reviewer environment roots changed");
      await rejectAmbientConfiguration(config.client, scratch, environmentRoots);
      await mkdir(cwd, { mode: 0o700 });
      for (const [name, bytes] of files) {
        const file = path.join(cwd, name);
        await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
        await writeClosed(file, bytes, true);
      }
      const command = invocation({ config, executable, session, prompt, files, cwd, promptFile, environmentRoots, excluded, maxTurns });
      launch.invocationSha256 = command.fingerprint;
      if (command.attachment) supportFiles.set(promptFile, Buffer.from(command.attachment));
      if (command.home) await mkdir(command.home, { mode: 0o700 });
      for (const [name, value] of Object.entries(command.config ?? {})) {
        supportFiles.set(path.join(command.home, name), jsonBytes(value));
      }
      for (const [file, bytes] of supportFiles) {
        await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
        await writeClosed(file, bytes, true);
      }
      launch.copyBefore = await packetCopyStatus(cwd, files);
      const verifyExecutable = (file, sha256) => inspectPinnedFile({ path: file, sha256 }, {
        executable: true, excluded: excluded.filter((root) => root !== file), discover: true,
      });
      const noFork = process.platform === "darwin";
      if (noFork) {
        const modes = await Promise.all([lstat(executable), lstat(python)]);
        need(modes.every(({ mode }) => (mode & 0o6000) === 0), "macOS reviewer executables must be unprivileged");
      }
      verifyExecutable(executable, expect.runtime.executableSha256);
      verifyExecutable(python, expect.runtime.supervisor.executableSha256);
      need(launch.backend === expect.runtime.supervisor.backend, "Native supervisor backend changed");
      launch.timeoutMs = Math.min(config.timeoutMs, begin());
      if (launch.timeoutMs <= 0) return null;
      const auth = reviewerAuthHome(config, { excluded, scratch });
      need(Object.entries(auth).every(([name, value]) => command.env[name] === value), "Native authentication home changed before launch");
      const remaining = containedTimeout(launch.timeoutMs, deadline);
      if (remaining < 1) {
        launch.diagnostic = "timeout";
      } else if (signal?.aborted) {
        launch.diagnostic = "canceled";
      } else {
        launch.timeoutMs = remaining;
        const proc = await superviseReview(python, command, { cwd, timeoutMs: remaining, signal, noFork });
        costTelemetry = config.tokenAccounting && proc.quiescent && proc.outcome === "exit" && proc.code === 0
          ? extractTokenTelemetry(proc.stdout, command.format, session)
          : config.tokenAccounting ? { state: "absent" } : extractCostTelemetry(proc.stdout, command.format, config.maxBudgetUsd, session);
        if (config.tokenAccounting && (costTelemetry.state === "malformed" || costTelemetry.state === "present" &&
            costTelemetry.input + costTelemetry.output + costTelemetry.reasoning > config.tokenAccounting.maxInvocationTokens)) {
          costTelemetry = { state: "malformed" };
        }
        settlementUncertain = !proc.quiescent;
        const { code, quiescent, signal: processSignal, outcome } = proc;
        launch.process = { code, quiescent, signal: processSignal, outcome };
        if (config.tokenAccounting && costTelemetry.state === "malformed") launch.diagnostic = "invalid-native-output";
        else if (deadline !== undefined && performance.now() >= deadline) launch.diagnostic = "timeout";
        else if (outcome !== "exit" || code !== 0 || !quiescent) {
          launch.diagnostic = directDiagnostic(proc);
          if (config.fallbackReviewer && Object.hasOwn(upstreamSignals, launch.diagnostic)) {
            const message = proc.stderr.toString("utf8").trim();
            const expected = { "upstream-rate-limited": "upstream 429 rate limited", "upstream-overloaded": "upstream 529 overloaded",
              "upstream-model-unavailable": `upstream model ${config.reviewer.model} unavailable` }[launch.diagnostic];
            if (message.toLowerCase() === expected.toLowerCase())
              launch.diagnosticEvidence = { schemaVersion: 1, kind: "upstream-diagnostic", message: expected };
          }
        }
        else {
          try {
            const redactions = [workspace, scratch, homedir(), command.env.HOME, command.env.USERPROFILE, command.env.GROK_HOME,
              ...Object.entries(command.env)
              .filter(([key, value]) => /KEY|TOKEN|CREDENTIAL/.test(key) && value.length >= 8).map(([, value]) => value)];
            stdout = sanitizeNative({ stdout: proc.stdout, format: command.format, cwd, files, redactions,
              launch, maxBudgetUsd: config.maxBudgetUsd, proofLevel: expect.proofLevel });
          } catch (error) {
            launch.diagnostic = "invalid-native-output";
            launch.diagnosticReason = classifyNativeOutputError(error);
          }
        }
      }
    } catch {
      if (launch.timeoutMs === 0) {
        launch.timeoutMs = Math.min(config.timeoutMs, begin());
        if (launch.timeoutMs <= 0) return null;
      }
      launch.diagnostic = "preflight-failed";
    } finally {
      try { launch.after = await observeSource(); } catch { /* Missing postflight is a stop. */ }
      try {
        await checkSource();
        launch.exportAfter = true;
      } catch { /* Preserve changed originals. */ }
      try {
        launch.copyAfter = await packetCopyStatus(cwd, files) &&
          (await Promise.all([...supportFiles].map(async ([file, bytes]) => (await readClosed(file, undefined, true)).equals(bytes))))
            .every(Boolean);
      } catch { /* Preserve the failed disposition. */ }
      if (!launch.before || !launch.after || !equal(launch.before, launch.after) || !launch.exportAfter || !launch.copyAfter) {
        launch.diagnostic = "integrity-failed";
        delete launch.diagnosticReason;
        delete launch.diagnosticDetail;
        delete launch.diagnosticEvidence;
        stdout = Buffer.alloc(0);
      }
    }
    if (config.tokenAccounting && costTelemetry.state === "present") {
      costTelemetry = { ...costTelemetry, packet: launch.packet, session: launch.session, attempt: expectedBefore ? "fallback" : "primary" };
    }
    return { launch, stdout, costTelemetry };
  } finally {
    if (!settlementUncertain) await rm(scratch, { recursive: true, force: true, maxRetries: 2 });
  }
}

export async function runDirectWithFallback(options, context, clock) {
  const first = await runDirectPacket(options);
  if (!first || !options.expect.fallbackRuntime ||
      !["upstream-rate-limited", "upstream-overloaded", "upstream-model-unavailable"].includes(first.launch.diagnostic) ||
      !first.launch.diagnosticEvidence ||
      first.launch.process.quiescent !== true || first.launch.process.outcome !== "exit" ||
      !Number.isSafeInteger(first.launch.process.code) || first.launch.process.code <= 0 || first.launch.process.signal !== null ||
      !equal(first.launch.before, first.launch.after) ||
      !first.launch.exportBefore || !first.launch.exportAfter || !first.launch.copyBefore || !first.launch.copyAfter) return first;
  const runtime = options.expect.fallbackRuntime;
  const settings = Object.fromEntries(["client", "model", "reasoningEffort", "timeoutMs", "packetConcurrency"]
    .filter((name) => Object.hasOwn(runtime, name)).map((name) => [name, runtime[name]]));
  const config = { ...options.config, ...settings, reviewer: settings };
  const session = randomUUID();
  const prompt = directPacketPrompt(options.request, context, options.prepared, options.index, session,
    settings, config.maxBudgetUsd, options.expect.proofLevel);
  const second = await runDirectPacket({ ...options, config, session, prompt, expectedBefore: first.launch.after,
    expect: { ...options.expect, runtime }, begin: () => options.signal?.aborted ? 0 : clock.remaining() });
  if (!second) return first;
  first.launch.fallback = second.launch;
  return { launch: first.launch, stdout: second.stdout, costTelemetry: [first.costTelemetry, second.costTelemetry] };
}

export function reviewExportPreflight({ prepared, command, request, config, expect, options,
  excluded, hostFile, source, directory, configurationSha256 }) {
  const { proofLevel } = config;
  if (command === "--prepare" || request.reviewProtocol === "incremental-v1") {
    checkExportHostPaths(prepared, [...excluded, hostFile, source, process.env.USERPROFILE, process.env.HOME]);
  }
  if (config.client === "claude" && proofLevel !== "receipt-only") checkPacketTurns(prepared, 128);
  checkPacketInputs(request, prepared, config);
  if (request.mode !== "candidate") return;
  if (config.localHarness) {
    const attachment = prepared.files.get("context/" + request.snapshot.harness);
    need(request.snapshot.harness && attachment, "Missing exact local harness result before candidate review");
    verifyHarnessSeal({ reference: expect.harness, binding: config.localHarness, configurationSha256: configurationSha256,
      candidate: request.snapshot.target, attachment, excluded: [...excluded, hostFile, directory, options.admission].filter(Boolean) });
  } else need(request.snapshot.harness === undefined && expect.harness === undefined, "Unexpected harness result without a host binding");
}

export async function prepareDirectExport({ request, options, expect, hostFile, configurationSha256, exportDirectory,
  launchRoots, observed, excluded, repositoryRoots, runtimeReadback, policy, config, autoWorkspace, preflight }) {
  const { python } = observed;
  let staticAgy;
  if (options["static-agy"]) {
    need(config.client === "agy" && config.proofLevel === "receipt-only",
      "Static AgY packet checks require a pinned receipt-only AgY host");
    const { value } = await trustedJson(options["static-agy"], [...excluded, ...repositoryRoots, hostFile], true);
    fields(value, ["settings", "configurationSha256", "runtimeSha256", "qualification"], "Static AgY preparation");
    need(value.configurationSha256 === configurationSha256 && value.runtimeSha256 === hash(jsonBytes(observed.runtime)),
      "Static AgY qualification differs from the exact host or runtime");
    const settings = await trustedJson(value.settings, launchRoots, true);
    need(hash(jsonBytes(settings.value)) === value.qualification?.settingsSha256, "Static AgY settings pin differs");
    staticAgy = value;
  }
  const exportSha256 = await prepareExport(exportDirectory, request, expect.exportSha256, (prepared) => {
    preflight(prepared);
    if (staticAgy) checkStaticAgyPackets({ request, prepared, config, executable: observed.executable,
      settings: staticAgy.settings, qualification: staticAgy.qualification });
  });
  let control;
  if (options.admission) {
    const prepared = await checkExport(exportDirectory, exportSha256, request);
    const spendContext = { transport: "direct-cli", file: options.admission, policy, request,
      expect: { ...expect, ...runtimeReadback, exportSha256 }, prepared, config,
      excluded: [...excluded, ...repositoryRoots, hostFile, observed.executable, python],
      extensionFiles: options["operator-key"] && { key: options["operator-key"], sha256: options["operator-key-sha256"],
        record: options["budget-extension"] } };
    const checkEnvironment = (spend) => {
      if (spend.tokenLimits) checkPacketInputs(request, prepared, config, spend.tokenLimits);
      reviewerAuthHome(config, { excluded: [...launchRoots, spend.root] });
    };
    if (options.template) {
      try { await lstat(options.admission); }
      catch (error) {
        if (error.code !== "ENOENT") throw error;
        control = await writeReviewAdmission({ ...spendContext, template: options.template,
          costControl: options["cost-control"] }, checkEnvironment);
      }
    }
    checkEnvironment(await checkReviewSpend(spendContext));
  }
  return { exportSha256, ...runtimeReadback, ...(control ? { costControl: control } : {}),
    ...(autoWorkspace ? { autoDetachedWorkspace: autoWorkspace } : {}) };
}

const claudeVersion = "2.1.330";
const bubblewrapVersion = "0.9.0";

export function validateRuntime(runtime, expect) {
  fields(runtime, ["session", "model", "version", "bubblewrapVersion", "maxTurns", "maxBudgetUsd",
    "configurationSha256", "route"], "retained runtime", ["explicit", ...legacyReviewFields]);
  need(equal(legacyReviewIdentity(runtime), legacyReviewIdentity(expect)), "Retained runtime tier or driver differs");
  const pi = expect.explicit?.client === piReviewer.client;
  if (expect.explicit) {
    need(equal(runtime.explicit, expect.explicit) && runtime.version === expect.explicit.version.observedVersion &&
      runtime.bubblewrapVersion === expect.explicit.bubblewrap.observedVersion &&
      runtime.route === (pi ? piReviewer.relay : "same-uid-key") &&
      (!pi || runtime.maxTurns === expect.explicit.requestLimit), "Explicit review runtime pins or version audit differ");
  } else need(runtime.explicit === undefined && runtime.version === claudeVersion &&
    runtime.bubblewrapVersion === bubblewrapVersion && runtime.route !== piReviewer.relay, "Legacy review runtime versions differ");
  need(uuid(runtime.session) &&
    runtime.model === expect.model && runtime.configurationSha256 === expect.configurationSha256 &&
    ["same-uid-key", "dedicated-uid-broker", piReviewer.relay].includes(runtime.route) &&
    Number.isSafeInteger(runtime.maxTurns) && runtime.maxTurns >= 1 && runtime.maxTurns <= 128 &&
    Number.isFinite(runtime.maxBudgetUsd) && runtime.maxBudgetUsd > 0 && runtime.maxBudgetUsd <= 10, "Runtime binding mismatch");
}

function validateExplicit(expect, request) {
  if (expect.qualification === undefined && expect.generator === undefined && expect.explicit === undefined) return;
  validatePin(expect.qualification);
  fields(expect.generator, ["provider", "session"], "independently retained generating role");
  need(expect.generator.session === (request.worker.identity.implementerSession ?? request.worker.authority.authorSession),
    "Generating session differs from the review request");
  checkRoleIndependence(expect.generator, { provider: expect.explicit?.provider ?? (expect.model === piReviewer.model ? piReviewer.provider : "anthropic"), session: request.session });
  if (expect.explicit === undefined) return;
  const explicit = expect.explicit;
  const pins = ["executableSha256", "relaySha256", "runtimeSha256", "qualificationSha256"];
  const pi = explicit.client === piReviewer.client;
  fields(explicit, ["provider", "reasoningEffort", "version", "bubblewrap", ...pins,
    ...(pi ? ["client", "requestLimit", "timeoutMs", "piReleaseSha256"] : [])], "independent explicit runtime");
  need((pi ? explicit.provider === piReviewer.provider && explicit.reasoningEffort === piReviewer.effort &&
    explicit.version?.versionPolicy === "exact" && explicit.version.versionCheck === true &&
    explicit.version.exactVersion === piReviewer.version && explicit.requestLimit === 96 && digest(explicit.piReleaseSha256) &&
    Number.isSafeInteger(explicit.timeoutMs) && explicit.timeoutMs >= 1000 && explicit.timeoutMs <= (expect.osDriver ? 600000 : 300000) :
    explicit.provider === "anthropic" && ["low", "medium", "high", "max"].includes(explicit.reasoningEffort)) &&
    pins.every((key) => digest(explicit[key])) && explicit.qualificationSha256 === expect.qualification.sha256,
  "Invalid independently retained explicit reviewer pins");
  for (const [record, floor] of [[explicit.version, pi ? undefined : claudeVersion], [explicit.bubblewrap, bubblewrapVersion]]) {
    need(equal(record, auditVersion(record, record.observedVersion, floor)), "Explicit runtime version audit differs");
  }
}

export async function loadInputs(requestFile, expectFile) {
  const request = await readJson(requestFile);
  validateReviewRequest(request);
  const expect = await readJson(expectFile);
  fields(expect, ["schemaVersion", "requestSha256", "exportSha256", "configurationSha256", "model"],
    "independent expectation", ["statusSha256", "harness", "qualification", "generator", "explicit", "packetConcurrency", ...legacyReviewFields]);
  legacyReviewIdentity(expect);
  packetConcurrency(expect.packetConcurrency);
  need(expect.schemaVersion === 1 && expect.requestSha256 === hash(jsonBytes(request)) &&
    (expect.exportSha256 === null || digest(expect.exportSha256)) && digest(expect.configurationSha256) &&
    (expect.explicit?.client === piReviewer.client ? expect.model === piReviewer.model :
      typeof expect.model === "string" && (/^claude-[a-z0-9-]{2,100}$/.test(expect.model) ||
        expect.qualification && expect.model === piReviewer.model)) &&
    (expect.statusSha256 === undefined || digest(expect.statusSha256)), "Request differs from independently retained binding");
  if (request.mode === "approach") need(expect.model === request.snapshot.record.binding.model, "Approach model differs from fixed binding");
  validateExplicit(expect, request);
  return { request, expect };
}
