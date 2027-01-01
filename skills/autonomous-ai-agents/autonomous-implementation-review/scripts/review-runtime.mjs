import { planningRubric } from "./review-schemas.mjs";
import { checkRoleIndependence, validatePin } from "./role-config.mjs";
import { piReviewer } from "./agent-role-adapters.mjs";
import { checkExportHostPaths, checkPacketTurns, packetConcurrency, trustedJson, auditClaudeStream, auditPiStream, upstreamClasses } from "./review-preflight.mjs";
import { checkReviewSpend, writeReviewAdmission } from "./review-spend.mjs";
import { verifyHarnessSeal } from "./harness-result.mjs";
import { lstat, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { homedir, userInfo } from "node:os";
import { stageConfig, extractCostTelemetry, extractTokenTelemetry, installedReviewer, invocation, packetContent, secondConfig, reviewerAuthHome, reviewerAuthVariable, reviewerEnvironmentDigest, reviewerEnvironmentRoots, reviewerHelp,
  reviewerMetadataEnvironment, reviewerProvider } from "./review-direct-adapters.mjs";
import { admitReceipt, classifyNativeOutputError, describeFile, directPacketPrompt, checkPacketInputs, checkCommandLimit, verifyStaticStages, checkStaticAgyPackets, packetIdentity, receiptContext, sanitizeNative } from "./review-direct-receipt.mjs";
import { randomUUID } from "node:crypto";
import { quotaProof, observeSupervisor, reviewBackends, superviseReview, supervisorCommand, unavailableProcess } from "./review-direct-supervisor.mjs";
import { observeWorktree } from "./review-direct-worktree.mjs";
import { checkExport, digest, equal, fields, fileLimit, hash, jsonBytes, need, prepareExport, readJson, separate, totalLimit, uuid, validateReviewRequest } from "./review-inputs.mjs";
import { readFailoverKey, legacyReviewFields, legacyReviewIdentity, readClosed, safePath, writeClosed } from "./worker-handoff.mjs";
import { inspectPinnedFile, privatePath, privateTemporaryDirectory } from "./agent-configuration.mjs";
import { auditVersion, reportedVersion } from "./runtime-version.mjs";
export { extractCostTelemetry, extractTokenTelemetry } from "./review-direct-adapters.mjs";
export { checkPacketInputs, checkStaticAgyPackets };
export { checkConcurrencyQualification, qualifiedTokenLimits } from "./review-preflight.mjs";

const paidReservation = Symbol("durable USD reservation");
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

async function requireUnprivilegedExecutables(executable, python) {
  const modes = await Promise.all([lstat(executable), lstat(python)]);
  need(modes.every(({ mode }) => (mode & 0o6000) === 0), "macOS reviewer executables must be unprivileged");
}

const scratchRemoval = { recursive: true, force: true, maxRetries: 2 };
const privateScratch = (scratch, excluded) => excluded.every((root) => separate(scratch, root)) && privatePath(scratch);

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
  const { client } = config;
  const executable = installedReviewer(config, excluded);
  const python = supervisorCommand(excluded);
  const roots = reviewerEnvironmentRoots(executable, python);
  if (process.platform === "darwin") await requireUnprivilegedExecutables(executable, python);
  const pinFile = () => inspectPinnedFile({ path: executable }, { executable: true, excluded, discover: true });
  const executableSha256 = pinFile().sha256;
  const auth = probe || config.authentication?.home ? null : reviewerAuthVariable(config.reviewer);
  need(!auth || process.env[auth]?.trim(), `${client} requires ${auth} to avoid ambient profile fallback`);
  const supervisor = await observeSupervisor(python, excluded);
  const scratch = privateTemporaryDirectory("direct-review-probe-");
  let settled = true;
  try {
    need(privateScratch(scratch, excluded), "Native CLI help requires a private disposable directory");
    reviewerAuthHome(config, { excluded, scratch });
    await rejectAmbientConfiguration(client, scratch, roots);
    const home = path.join(scratch, "home");
    await mkdir(home, { mode: 0o700 });
    const env = reviewerMetadataEnvironment(roots, scratch);
    const metadata = async (args, label, expectedCode = 0) => {
      const timeoutMs = containedTimeout(5000, deadline);
      need(timeoutMs > 0, "Standalone probe metadata deadline exhausted");
      const proc = await superviseReview(python, { executable, args, env, input: "" },
        { cwd: scratch, timeoutMs, noFork: process.platform === "darwin", metadata: true,
          postLeaderGraceMs: expectedCode === 0 ? 250 : 0 });
      settled = proc.quiescent;
      need(proc.outcome === "exit" && proc.quiescent && proc.code === expectedCode,
        `${client} did not settle successfully while reporting native ${label}` +
        ` (outcome=${proc.outcome ?? "unknown"}, quiescent=${Boolean(proc.quiescent)}, code=${proc.code ?? "null"}` +
        `${proc.signal ? `, signal=${proc.signal}` : ""}` +
        `${proc.diagnostic ? `, supervisor=${JSON.stringify(proc.diagnostic)}` : ""})`);
      return proc;
    };
    const label = ({ grok: "grok-build", claude: "claude-code" })[client] ?? client;
    const versionArgs = client === "grok" ? ["--no-auto-update", "--version"] : ["--version"];
    const version = reportedVersion((await metadata(versionArgs, "version")).stdout.toString("utf8"), label);
    need(version, "Unable to bind native version for " + client);
    const { args, flags } = reviewerHelp(config.reviewer, version, config.proofLevel, config.authentication?.mode);
    const help = (await metadata(args, "help")).stdout.toString("utf8");
    const supported = new Set(help.match(/(?<![\w-])--[\w-]+/g));
    const claudeProbe = probe && client === "claude";
    const required = claudeProbe ? [...flags, "--max-budget-usd"] : flags;
    const missing = required.filter((flag) => !supported.has(flag));
    need(missing.length === 0, `${client} native help lacks required options: ${missing.join(", ")}`);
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
      ...(config.authentication?.mode === "api-key" && { authenticationMode: "api-key" }),
      ...(client === "agy" && config.authentication?.mode === "native-home" ? { authenticationMode: "native-home" } : {}),
      environmentRootsSha256: reviewerEnvironmentDigest(roots, config),
      capabilitySha256: hash(jsonBytes(capabilities)), supervisor } };
  } finally {
    if (settled) await rm(scratch, scratchRemoval);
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
  excluded, index, session, prompt, checkHostPin, supplement = "", begin, signal, probe = false, deadline, expectedBefore }) {
  const { runtime } = expect;
  const { client, maxBudgetUsd, timeoutMs, tokenAccounting } = config;
  const workspace = probe ? null : request.worker.identity.workspace;
  const checkSource = () => probe ? true : checkExport(exportDirectory, expect.exportSha256, request);
  const observeSource = () => probe ? { head: request.snapshot.target, statusSha256: hash("synthetic"),
    contentSha256: expect.exportSha256 } : observeWorktree(workspace);
  const files = new Map(prepared.manifest.packets[index].paths.map((name) => [name, prepared.files.get(name)]));
  const scratch = privateTemporaryDirectory("direct-review-");
  const cwd = path.join(scratch, "packet");
  const promptFile = path.join(scratch, "prompt.txt");
  const maxTurns = client === "claude" && config.maxRequests !== undefined ? Math.min(128, config.maxRequests) : undefined;
  const launch = { schemaVersion: client === "agy" ? 2 : 1, packet: index + 1, ...packetIdentity(prepared, index, session), invocationSha256: null,
    ...(request.mode === "approach" ? { planningRubric } : {}),
    ...(config[paidReservation] && { reservationDigest: config[paidReservation] }),
    ...(config.schemaVersion === 4 ? { canonicalCitations: true } : {}),
    ...(maxTurns === undefined ? {} : { maxTurns }),
    backend: reviewBackends[process.platform], runtime, timeoutMs: 0,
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
      need(privateScratch(scratch, excluded), "Disposable workspace is not separate and private");
      await safePath(scratch);
      const environmentRoots = reviewerEnvironmentRoots(executable, python);
      need(reviewerEnvironmentDigest(environmentRoots, config) === runtime.environmentRootsSha256, "Native reviewer environment roots changed");
      await rejectAmbientConfiguration(client, scratch, environmentRoots);
      await mkdir(cwd, { mode: 0o700 });
      for (const [name, bytes] of files) {
        const file = path.join(cwd, name);
        await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
        await writeClosed(file, bytes, true);
      }
      const command = invocation({ config, reservationDigest: launch.reservationDigest, executable, session, prompt,
        files, cwd, promptFile, environmentRoots, excluded, maxTurns, supplement });
      if (config.tokenLimit) checkCommandLimit(command, config.tokenLimit, config.reviewer, session,
        maxBudgetUsd, config.proofLevel, files, prompt);
      if (client === "agy" && expect.secondOpinionRuntime) {
        const stage = supplement ? 2 : 1;
        const pin = expect.staticAgyQualifications.find(record => record.stage === stage);
        const base = packetContent(prompt, files);
        need(pin.sessions[index] === session && pin.qualification.packets[index] === hash(Buffer.from(base)) &&
          command.input === JSON.stringify({ event: "user", message: { content: base + supplement } }) + "\n",
        "Unapproved AgY packet content");
        launch.promptSha256 = hash(Buffer.from(base + supplement));
      }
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
      if (noFork) await requireUnprivilegedExecutables(executable, python);
      verifyExecutable(executable, runtime.executableSha256);
      verifyExecutable(python, runtime.supervisor.executableSha256);
      need(launch.backend === runtime.supervisor.backend, "Native supervisor backend changed");
      launch.timeoutMs = Math.min(timeoutMs, begin());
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
        if (runtime.authenticationMode === "api-key") {
          need(digest(config[paidReservation]), "Missing paid reservation");
          await checkHostPin();
          command.env.ANTHROPIC_API_KEY = await readFailoverKey(config.authentication.envFile, excluded);
          need(!signal?.aborted, "Canceled paid launch");
        }
        const proc = await superviseReview(python, command, { cwd, timeoutMs: remaining, signal, noFork });
        costTelemetry = tokenAccounting && proc.quiescent && proc.outcome === "exit" && proc.code === 0
          ? extractTokenTelemetry(proc.stdout, command.format, session)
          : tokenAccounting ? { state: "absent" } : extractCostTelemetry(proc.stdout, command.format, maxBudgetUsd, session);
        if (tokenAccounting && (costTelemetry.state === "malformed" || costTelemetry.state === "present" &&
            costTelemetry.input + costTelemetry.output + costTelemetry.reasoning > tokenAccounting.maxInvocationTokens)) {
          costTelemetry = { state: "malformed" };
        }
        settlementUncertain = !proc.quiescent;
        const { code, quiescent, signal: processSignal, outcome } = proc;
        launch.process = { code, quiescent, signal: processSignal, outcome };
        const quota = config.captureQuota && !signal?.aborted && quotaProof(proc, launch, cwd);
        if (quota) {
          launch.diagnostic = "upstream-rate-limited";
          Object.assign(launch, quota);
          if (tokenAccounting) costTelemetry = { state: "absent" };
        } else if (tokenAccounting && costTelemetry.state === "malformed") launch.diagnostic = "invalid-native-output";
        else if (deadline !== undefined && performance.now() >= deadline) launch.diagnostic = "timeout";
        else if (outcome !== "exit" || code !== 0 || !quiescent) {
          launch.diagnostic = directDiagnostic(proc);
          if (config.fallbackReviewer && (client !== "claude" || !proc.stdout.length) && Object.hasOwn(upstreamSignals, launch.diagnostic)) {
            const message = proc.stderr.toString("utf8").trim();
            const expected = { "upstream-rate-limited": "upstream 429 rate limited", "upstream-overloaded": "upstream 529 overloaded",
              "upstream-model-unavailable": `upstream model ${config.reviewer.model} unavailable` }[launch.diagnostic];
            if (message.toLowerCase() === expected.toLowerCase())
              launch.diagnosticEvidence = { schemaVersion: 1, kind: "upstream-diagnostic", message: expected };
          }
        }
        else {
          try {
            const redactions = [
              ...(config[paidReservation] ? [config.authentication.envFile, command.env.ANTHROPIC_API_KEY] : []),
              workspace, scratch, homedir(), command.env.HOME, command.env.USERPROFILE, command.env.GROK_HOME,
              ...Object.entries(command.env)
              .filter(([key, value]) => /KEY|TOKEN|CREDENTIAL/.test(key) && value.length >= 8).map(([, value]) => value)];
            stdout = sanitizeNative({ stdout: proc.stdout, format: command.format, cwd, files, redactions,
              launch, maxBudgetUsd, proofLevel: expect.proofLevel });
          } catch (error) {
            launch.diagnostic = "invalid-native-output";
            launch.diagnosticReason = classifyNativeOutputError(error);
          }
        }
      }
    } catch {
      if (launch.timeoutMs === 0) {
        launch.timeoutMs = Math.min(timeoutMs, begin());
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
        delete launch.failureEvidence;
        delete launch.failureFrames;
        stdout = Buffer.alloc(0);
      }
    }
    if (tokenAccounting && costTelemetry.state === "present") {
      costTelemetry = { ...costTelemetry, packet: launch.packet, session: launch.session, attempt: supplement ? "secondOpinion" : expectedBefore ? "fallback" : "primary" };
    }
    return { launch, stdout, costTelemetry };
  } finally {
    if (!settlementUncertain) await rm(scratch, scratchRemoval);
  }
}

function settledFailure(launch) {
  const { code, outcome, quiescent, signal } = launch.process;
  return outcome === "exit" && quiescent === true && signal === null && Number.isSafeInteger(code) &&
    (code > 0 || code === 0 && launch.failureEvidence) && launch.before && equal(launch.before, launch.after) &&
    launch.exportBefore && launch.exportAfter && launch.copyBefore && launch.copyAfter;
}

export async function runDirectWithFallback(options, context, clock) {
  const { expect, request, prepared, index, config, tokenLimits, usedSessions, signal } = options;
  const cross = options.fallbackObserved;
  const terminal = options.paidObserved;
  const first = await runDirectPacket({ ...options, config: { ...config, captureQuota: Boolean(cross || terminal) } });
  if (!first || !expect.fallbackRuntime && !terminal) return first;
  const { launch } = first;
  if (!settledFailure(launch)) return first;
  const telemetry = [first.costTelemetry];
  let previous = launch;
  const execute = (stage, observed, runtime) => {
    const session = randomUUID();
    need(!usedSessions?.has(session), "Reused reviewer session");
    usedSessions?.add(session);
    const prompt = directPacketPrompt(request, context, prepared, index, session, stage.reviewer, stage.maxBudgetUsd, expect.proofLevel);
    return runDirectPacket({ ...options, ...observed, config: stage, session, prompt, expectedBefore: previous.after,
      expect: { ...expect, runtime }, begin: () => signal?.aborted ? 0 : clock.remaining() });
  };
  if (expect.fallbackRuntime) {
    const eligible = launch.failureEvidence || launch.diagnosticEvidence &&
      ["upstream-rate-limited", "upstream-overloaded", ...(!cross ? ["upstream-model-unavailable"] : [])].includes(launch.diagnostic);
    if (!eligible) return first;
    const runtime = expect.fallbackRuntime;
    const { reasoningEffort, ...primary } = config.reviewer;
    const reviewer = { ...primary, ...config.fallbackReviewer };
    const stage = cross ? stageConfig(config, config.fallbackReviewer) : { ...config, ...reviewer, reviewer };
    const second = await execute({ ...stage, captureQuota: Boolean(terminal), tokenAccounting: config.tokenAccounting,
      tokenLimit: tokenLimits?.[1] }, cross, runtime);
    if (!second) return first;
    previous = launch.fallback = second.launch;
    telemetry.push(second.costTelemetry);
    first.costTelemetry = telemetry;
    first.stdout = second.stdout;
    const nativeSession = previous.failureFrames?.[0]?.conversation_id;
    if (nativeSession) {
      need(!usedSessions.has(nativeSession), "Reused AgY failure session");
      usedSessions.add(nativeSession);
    }
  }
  if (!terminal || !launch.failureEvidence || !previous.failureEvidence || !settledFailure(previous) ||
      signal?.aborted || clock.remaining() <= 0) return first;
  const paid = stageConfig(config, config.apiKeyFailover);
  await options.checkHostPin();
  let reservation;
  try { reservation = await options.failover.reserve(index + 1, hash(jsonBytes(launch))); }
  catch (error) {
    if (error.code === "USD_CAP") return first;
    throw error;
  }
  if (signal?.aborted || clock.remaining() <= 0) return first;
  const last = await execute({ ...paid, [paidReservation]: reservation.failoverLedgerDigest }, terminal, terminal.runtime);
  if (!last) return first;
  launch.paid = last.launch;
  if (last.launch.process.quiescent) {
    const measured = last.launch.diagnostic === null && last.costTelemetry.state === "present";
    await options.failover.settle(index + 1, measured ? last.costTelemetry : { state: "absent" });
  }
  return { launch, stdout: last.stdout, costTelemetry: telemetry };
}

export function reviewExportPreflight({ prepared, command, request, config, expect, options,
  excluded, hostFile, source, directory, configurationSha256 }) {
  const { proofLevel } = config;
  if (command === "--prepare" || request.reviewProtocol === "incremental-v1") {
    checkExportHostPaths(prepared, [...excluded, hostFile, config.apiKeyFailover?.authentication.envFile, source, process.env.USERPROFILE, process.env.HOME]);
  }
  if (config.client === "claude" && proofLevel !== "receipt-only") checkPacketTurns(prepared, 128);
  checkPacketInputs(request, prepared, config);
  if (request.mode !== "candidate") return;
  const { harness, target } = request.snapshot;
  if (config.localHarness) {
    const attachment = prepared.files.get("context/" + harness);
    need(harness && attachment, "Missing exact local harness result before candidate review");
    verifyHarnessSeal({ reference: expect.harness, binding: config.localHarness, configurationSha256,
      candidate: target, attachment, excluded: [...excluded, hostFile, directory, options.admission].filter(Boolean) });
  } else need(harness === undefined && expect.harness === undefined, "Unexpected harness result without a host binding");
}

export async function prepareDirectExport({ request, options, expect, hostFile, configurationSha256, exportDirectory,
  launchRoots, observed, secondObserved, stageExecutables, excluded, repositoryRoots, runtimeReadback, policy, config, autoWorkspace, preflight }) {
  const { python } = observed;
  let staticAgy;
  const stagePaths = [];
  if (secondObserved && options["static-agy"]) {
    const { value } = await trustedJson(options["static-agy"], [...excluded, ...repositoryRoots, hostFile], true);
    need(Array.isArray(value) && value.length > 0 && value.length <= 2, "Expected static AgY stages");
    runtimeReadback.staticAgyQualifications = [];
    for (const { settings, ...record } of value) {
      const selected = [observed, secondObserved][record.stage - 1];
      need(selected?.runtime.client === "agy", "Static qualification selects a non-AgY stage");
      const loaded = await trustedJson(settings, launchRoots, true);
      need(hash(jsonBytes(loaded.value)) === record.qualification?.settingsSha256, "Static AgY settings pin differs");
      stagePaths[record.stage - 1] = { settings, executable: selected.executable };
      runtimeReadback.staticAgyQualifications.push(record);
    }
  } else if (options["static-agy"]) {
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
    // Discovery supplies the runtime and export pins needed for a separate offline approval.
    const discovery = secondObserved && !options["static-agy"] && !options.admission &&
      expect.staticAgyQualifications === undefined;
    if (!discovery) verifyStaticStages(request, { ...expect, ...runtimeReadback }, prepared, stagePaths);
    if (staticAgy) checkStaticAgyPackets({ request, prepared, config, executable: observed.executable,
      settings: staticAgy.settings, qualification: staticAgy.qualification });
  });
  let control;
  if (options.admission) {
    const prepared = await checkExport(exportDirectory, exportSha256, request);
    const spendContext = { transport: "direct-cli", file: options.admission, policy, request,
      expect: { ...expect, ...runtimeReadback, exportSha256 }, prepared, config,
      excluded: [...excluded, ...repositoryRoots, hostFile, observed.executable, python, ...stageExecutables],
      extensionFiles: options["operator-key"] && { key: options["operator-key"], sha256: options["operator-key-sha256"],
        record: options["budget-extension"] } };
    const checkEnvironment = (spend) => {
      if (spend.tokenLimits) checkPacketInputs(request, prepared, config, spend.tokenLimits);
      reviewerAuthHome(config, { excluded: [...launchRoots, spend.root] });
      if (config.client === "claude" && config.fallbackReviewer) {
        reviewerAuthHome(stageConfig(config, config.fallbackReviewer), { excluded: [...launchRoots, spend.root] });
      }
      if (secondObserved) reviewerAuthHome(secondConfig(config), { excluded: [...launchRoots, spend.root] });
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

const supervisorFields = ["code", "signal", "outcome", "quiescent"];
const readSealed = (dir, name, limit) => readClosed(path.join(dir, name), limit, true);
const validateUpstreamStatus = (status) => {
  need(status === undefined || upstreamClasses.includes(status), "Invalid private upstream status");
};

export function attemptRuntime(runtime) {
  const client = runtime.explicit?.client ?? "claude-code";
  return { adapter: client, client, version: runtime.version,
    session: runtime.session, provider: runtime.explicit?.provider ?? "anthropic", model: runtime.model,
    ...legacyReviewIdentity(runtime), configurationSource: runtime.configurationSha256, configurationScope: "contained-review", readOnly: true };
}

export function attemptNames(index) {
  return ["stdout.jsonl", "stderr.txt", "capture.json"].map((name) => `${index}-${name}`);
}

export async function capture(dir, index, observation) {
  const [out, err, metadata] = attemptNames(index);
  const { runtime, proc } = observation;
  const supervisor = Object.fromEntries(supervisorFields.map((name) => [name, proc[name]]));
  const { upstreamStatus, runtimeFailure } = observation;
  validateUpstreamStatus(upstreamStatus);
  const captures = { [out]: proc.stdout, [err]: proc.stderr, [metadata]: jsonBytes({ runtime, supervisor,
    ...(upstreamStatus ? { upstreamStatus } : {}), ...(runtimeFailure ? { runtimeFailure } : {}) }) };
  for (const [name, bytes] of Object.entries(captures)) await writeClosed(path.join(dir, name), bytes, true);
}

export async function replayCapture(directory, index, expect) {
  const names = attemptNames(index);
  const limits = [totalLimit, 128 * 1024, 4096];
  const files = await Promise.all(names.map((name, i) => readSealed(directory, name, limits[i])));
  const value = await readJson(path.join(directory, names[2]), 4096, true);
  need(files[2].equals(jsonBytes(value)), "Noncanonical capture metadata");
  fields(value, ["runtime", "supervisor"], "capture metadata", ["upstreamStatus", "runtimeFailure"]);
  need(value.runtimeFailure === undefined || packetConcurrency(expect.packetConcurrency) > 1 && value.runtimeFailure === true,
    "Invalid private runtime failure");
  validateUpstreamStatus(value.upstreamStatus);
  fields(value.supervisor, supervisorFields, "supervisor observation");
  validateRuntime(value.runtime, expect);
  return { runtime: value.runtime, upstreamStatus: value.upstreamStatus, runtimeFailure: value.runtimeFailure,
    proc: { ...value.supervisor, stdout: files[0], stderr: files[1] },
    descriptors: names.map((name, i) => describeFile(directory, name, files[i])) };
}

export function audit(observation, paths, probe, files) {
  if (observation.upstreamStatus || observation.runtimeFailure) return null;
  const verifier = observation.runtime.explicit?.client === piReviewer.client ? auditPiStream : auditClaudeStream;
  try { return verifier(observation.proc, observation.runtime, paths, probe, files); }
  catch { return null; }
}

export function inspectPacket(observation, request, context, prepared, index, reference) {
  const packet = prepared.manifest.packets[index - 1];
  const report = audit(observation, packet.paths, false, prepared.files);
  if (report === null) return { failure: "runtime-failed" };
  try {
    return { report, receipt: admitReceipt(request, context, report, index - 1, reference, packet,
      { framedOnly: Boolean(observation.runtime.explicit) }) };
  } catch {
    if (request.mode === "approach") return { report, failure: "invalid-receipt" };
    return { report, failure: "receipt-invalid", rejection: { packet: index, packetSha256: hash(jsonBytes(packet)),
      target: context.target, session: observation.runtime.session } };
  }
}
