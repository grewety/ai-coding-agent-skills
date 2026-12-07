import { constants, lstatSync, readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, open, readdir, readlink, realpath, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { absolute, checkExport, digest, equal, git, hash, jsonBytes, need, parseStrictJson, relative, separate, totalLimit, utf8, validateReviewRequest, verifiedGitRoot } from "./review-inputs.mjs";
import { readClosed, safePath } from "./worker-handoff.mjs";
import { privateTemporaryDirectory } from "./agent-configuration.mjs";
import { resolveInstalledExecutable } from "./agent-discovery.mjs";
import { authenticationInputs, reviewerEnvironmentRoots, worktreeReviewAdapter, worktreeReviewerFamily } from "./review-direct-adapters.mjs";
import { superviseReview, supervisorCommand } from "./review-direct-supervisor.mjs";

const maximumBytes = 512 * 1024 * 1024;
const maximumFiles = 32768;

function zeroRecords(bytes) {
  const source = utf8(bytes);
  need(!source || source.endsWith("\0"), "Incomplete Git inventory");
  return source ? source.slice(0, -1).split("\0") : [];
}

async function fileState(file, budget, allowMissing) {
  let before;
  try {
    before = await lstat(file, { bigint: true });
  } catch (error) {
    if (allowMissing && ["ENOENT", "ENOTDIR"].includes(error.code)) return null;
    throw error;
  }
  const metadata = [String(before.mode), String(before.ino), String(before.dev),
    String(before.mtimeNs), String(before.ctimeNs)];
  if (before.isSymbolicLink()) return [...metadata, hash(await readlink(file, { encoding: "buffer" }))];
  need(before.isFile() && before.size <= BigInt(budget.remaining), "Worktree snapshot exceeds its file or byte bound");
  budget.remaining -= Number(before.size);
  const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const confirmed = await handle.stat({ bigint: true });
    need(confirmed.ino === before.ino && confirmed.dev === before.dev && confirmed.ctimeNs === before.ctimeNs,
      "Worktree file changed while opening");
    const sha256 = createHash("sha256");
    let bytes = 0;
    for await (const chunk of handle.createReadStream({ autoClose: false, end: Number(before.size) })) {
      bytes += chunk.length;
      need(bytes <= Number(before.size), "Worktree file grew during observation");
      sha256.update(chunk);
    }
    const after = await lstat(file, { bigint: true });
    need(bytes === Number(before.size) && after.ino === before.ino && after.dev === before.dev &&
      after.size === before.size && after.ctimeNs === before.ctimeNs && after.mtimeNs === before.mtimeNs,
      "Worktree file changed during observation");
    return [...metadata, sha256.digest("hex")];
  } finally {
    await handle.close();
  }
}

export async function observeWorktree(workspace, readGit = git) {
  await verifiedGitRoot(workspace, readGit);
  const controls = () => {
    const head = utf8(readGit(workspace, "rev-parse", "--verify", "HEAD")).trim();
    const symbolic = readGit(workspace, "rev-parse", "--symbolic-full-name", "HEAD");
    const status = readGit(workspace, "--no-optional-locks", "status", "--porcelain=v2", "-z", "--untracked-files=all", "--no-renames", "--ignore-submodules=all");
    const stage = zeroRecords(readGit(workspace, "ls-files", "--stage", "-z"));
    need(stage.every((entry) => !entry.startsWith("160000 ")), "Submodule worktree identity is unsupported");
    const untracked = zeroRecords(readGit(workspace, "ls-files", "--others", "--exclude-standard", "-z"));
    const tracked = zeroRecords(readGit(workspace, "ls-tree", "-r", "--name-only", "-z", head));
    const index = path.normalize(utf8(readGit(workspace, "rev-parse", "--path-format=absolute", "--git-path", "index")).trimEnd());
    need(absolute(index), "Invalid Git index location");
    return { head, symbolic: hash(symbolic), status: hash(status), stage, untracked, tracked, index };
  };
  const before = controls();
  const filenames = [...new Set([...before.stage.map((entry) => entry.slice(entry.indexOf("\t") + 1)),
    ...before.untracked, ...before.tracked])].sort();
  need(filenames.length <= maximumFiles && filenames.every(relative), "Unsafe or oversized worktree inventory");
  const budget = { remaining: maximumBytes };
  await safePath(path.dirname(before.index));
  const index = await fileState(before.index, budget, true);
  const files = [];
  for (const name of filenames) {
    const file = path.join(workspace, name);
    // A tracked file may have been replaced by a directory. Inventory every
    // untracked child separately and never follow an intermediate symlink.
    try {
      const parent = await realpath(path.dirname(file));
      need(parent === path.dirname(file), "Noncanonical worktree ancestor");
      const stat = await lstat(file).catch((error) => {
        if (error.code !== "ENOENT") throw error;
        return null;
      });
      files.push([name, stat?.isDirectory() ? "directory" : await fileState(file, budget, true)]);
    } catch (error) {
      if (!["ENOENT", "ENOTDIR"].includes(error.code)) throw error;
      files.push([name, null]);
    }
  }
  need(hash(jsonBytes(before)) === hash(jsonBytes(controls())) &&
    hash(jsonBytes(index)) === hash(jsonBytes(await fileState(before.index, { remaining: maximumBytes }, true))),
  "Git identity changed during worktree observation");
  return { head: before.head, statusSha256: before.status,
    contentSha256: hash(jsonBytes({ symbolic: before.symbolic, stage: before.stage, index, files })) };
}

const reviewCommit = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const cleanStatus = createHash("sha256").digest("hex");
const promptLimit = 1024 * 1024;
export function worktreeGitArgs(workspace, platform = process.platform, readPointer = (file) => {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat || stat.isDirectory()) return "";
  need(stat.isFile() && stat.size <= 4096, "Invalid worktree Git pointer");
  return utf8(readFileSync(file));
}) {
  if (platform !== "win32") return [];
  const pointer = readPointer(path.win32.join(workspace, ".git"));
  if (!pointer.startsWith("gitdir: /")) return [];
  const match = /^gitdir: \/mnt\/([a-z])\/([^\r\n]+)\r?\n?$/i.exec(pointer);
  need(match && match[2].split("/").every((part) => part && part !== "." && part !== ".." &&
    !/[\\:*?"<>|\x00-\x1f]/.test(part)), "Unsupported WSL worktree Git pointer");
  const directory = match[1].toUpperCase() + ":\\" + match[2].replaceAll("/", "\\");
  return ["--git-dir", directory, "--work-tree", workspace];
}

const launchSource = `import { spawn } from "node:child_process";
import { closeSync, openSync, readFileSync, readdirSync, unlinkSync } from "node:fs";
const { executable, args, cwd, environment, probe } = JSON.parse(readFileSync(process.argv[2], "utf8"));
if (probe) {
  const denied = (operation, hidden = false) => {
    try { operation(); }
    catch (error) {
      if (["EACCES", "EPERM", "EROFS"].includes(error.code) || hidden && error.code === "ENOENT") return;
      throw error;
    }
    throw new Error("Sandbox allowed a prohibited operation");
  };
  for (const file of probe.writes) {
    closeSync(openSync(file, "r"));
    denied(() => closeSync(openSync(file, "r+")));
  }
  for (const file of probe.creates) {
    let created;
    try { denied(() => { created = openSync(file, "wx", 0o600); }); }
    finally {
      if (created !== undefined) {
        closeSync(created);
        unlinkSync(file);
      }
    }
  }
  denied(() => closeSync(openSync(probe.outside, "r")), true);
  for (const profile of probe.profiles) denied(() => readdirSync(profile), true);
  process.stdout.write("review-sandbox-verified");
} else {
  const child = spawn(executable, args, { cwd, env: { ...process.env, ...environment }, shell: false,
    stdio: "inherit", windowsHide: true });
  child.on("error", (error) => { process.stderr.write(String(error.code)); process.exitCode = 1; });
  child.on("exit", (code) => { process.exitCode = code ?? 1; });
}
`;

export async function launchWorktreeReview({ workspace, gitDir, common, gitArgs, sample, settings, session, prompt },
  { supervise = superviseReview, resolveExecutable = resolveInstalledExecutable, resolvePython = supervisorCommand,
    createScratch = privateTemporaryDirectory, hostEnv = process.env } = {}) {
  need(["win32", "linux"].includes(process.platform), "No verified worktree sandbox and process settlement on this platform");
  const excluded = [workspace, gitDir, common];
  const executable = resolveExecutable(settings.client, { excluded });
  const sandbox = resolveExecutable("codex", { excluded });
  const gitTool = resolveExecutable("git", { excluded });
  const python = resolvePython(excluded);
  const scratch = createScratch("worktree-review-");
  let outside;
  let settled = true;
  try {
    need(excluded.every((root) => separate(scratch, root)), "Review scratch overlaps the repository");
    const adapter = worktreeReviewAdapter(settings, session, prompt, scratch);
    const state = adapter.env.HOME;
    await mkdir(state, { mode: 0o700 });
    const sandboxHome = path.join(scratch, "sandbox");
    const sandboxTemp = path.join(scratch, "sandbox-temp");
    const stateTemp = path.join(state, "tmp");
    await Promise.all([sandboxHome, sandboxTemp, stateTemp].map((dir) => mkdir(dir, { mode: 0o700 })));
    const roots = reviewerEnvironmentRoots(executable, python);
    const tools = [executable, sandbox, gitTool, process.execPath];
    const readable = [workspace, gitDir, common, scratch, ...tools.map((file) => path.dirname(file))];
    if (process.platform === "win32" && path.basename(path.dirname(gitTool)).toLowerCase() === "cmd") {
      readable.push(path.dirname(path.dirname(gitTool)));
    }
    const operatorHome = await realpath(homedir());
    const profiles = [".codex", ".claude", ".ssh"].map((name) => path.join(operatorHome, name));
    need(readable.every((root) => profiles.every((profile) => separate(root, profile))),
      "Review read roots overlap the operator's private profiles");
    // Keep launch inputs outside the writable profile root.
    const key = (file) => JSON.stringify(file.replaceAll("\\", "/"));
    const readRules = [...new Set(readable.map(key))].map((root) => `${root} = "read"`);
    await writeFile(path.join(sandboxHome, "config.toml"), [
      'default_permissions = "review"', ...(process.platform === "win32" ? ['windows.sandbox = "elevated"'] : []),
      "[permissions.review.filesystem]",
      '":root" = "deny"', '":minimal" = "read"', ...readRules,
      `${key(state)} = "write"`, "[permissions.review.network]", "enabled = true", "",
    ].join("\n"), { flag: "wx", mode: 0o600 });
    const launcher = path.join(scratch, "launch_worktree.mjs");
    const request = path.join(scratch, "request.json");
    await writeFile(launcher, launchSource, { flag: "wx", mode: 0o600 });
    const auth = authenticationInputs(settings);
    const credential = Object.fromEntries(auth
      .filter((name) => hostEnv[name]?.trim())
      .map((name) => [name, hostEnv[name]]));
    need(Object.keys(credential).length, `Isolated reviewer authentication requires ${auth.join(" or ")}`);
    const runtimePath = [roots.PATH, path.dirname(gitTool)].join(path.delimiter);
    const env = { ...roots, HOME: sandboxHome, USERPROFILE: sandboxHome, CODEX_HOME: sandboxHome,
      TMPDIR: sandboxTemp, TMP: sandboxTemp, TEMP: sandboxTemp, DISABLE_TELEMETRY: "1",
      PATH: runtimePath };
    const sandboxCommand = (input, authentication) => ({ executable: sandbox,
      args: ["sandbox", "--permission-profile", "review", "--include-managed-config", "--",
        process.execPath, launcher, request], env: { ...env, ...authentication }, input });
    const run = async (phase, input, timeoutMs, authentication = {}) => {
      settled = false;
      const result = await supervise(python, sandboxCommand(input, authentication), { cwd: scratch, timeoutMs });
      settled = result.quiescent;
      need(settled && result.outcome === "exit" && result.code === 0,
        `Worktree review ${phase} failed (${result.outcome}, status ${result.code ?? "unknown"})`);
      return result.stdout;
    };
    outside = createScratch("worktree-review-denial-");
    need([...excluded, scratch].every((root) => separate(outside, root)), "Read-denial fixture overlaps review inputs");
    const sentinel = path.join(outside, "profile-sentinel");
    await writeFile(sentinel, "read-denial fixture", { flag: "wx", mode: 0o600 });
    const writes = [path.join(workspace, ".git"), path.join(gitDir, "HEAD"), path.join(common, "config")];
    if ((await lstat(writes[0])).isDirectory()) writes.shift();
    if (sample) writes.push(sample);
    const creates = [...new Set(excluded)].map((dir) => path.join(dir, `.review-write-probe-${randomUUID()}`));
    const probe = { writes, creates, outside: sentinel,
      profiles: profiles.filter((profile) => lstatSync(profile, { throwIfNoEntry: false })) };
    await writeFile(request, JSON.stringify({ probe }), { flag: "wx", mode: 0o600 });
    need(utf8(await run("sandbox probe", "", 10000)) === "review-sandbox-verified", "Sandbox read and write denial could not be verified");
    for (const [file, value] of Object.entries(adapter.config ?? {})) {
      need(relative(file), "Invalid adapter configuration path");
      const destination = path.join(state, file);
      await mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
      await writeFile(destination, JSON.stringify(value), { flag: "wx", mode: 0o600 });
    }
    if (adapter.attachment) {
      await writeFile(adapter.attachment.file, adapter.attachment.text, { flag: "wx", mode: 0o600 });
    }
    const disabled = process.platform === "win32" ? "NUL" : "/dev/null";
    const gitEnvironment = { GIT_OPTIONAL_LOCKS: "0", GIT_NO_REPLACE_OBJECTS: "1", GIT_NO_LAZY_FETCH: "1",
      GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: disabled,
      GIT_CONFIG_COUNT: "3", GIT_CONFIG_KEY_0: "core.fsmonitor", GIT_CONFIG_VALUE_0: "false",
      GIT_CONFIG_KEY_1: "core.hooksPath", GIT_CONFIG_VALUE_1: disabled, GIT_CONFIG_KEY_2: "diff.external", GIT_CONFIG_VALUE_2: "",
      ...(gitArgs.length ? { GIT_DIR: gitArgs[1], GIT_WORK_TREE: gitArgs[3] } : {}) };
    const environment = { ...adapter.env, ...gitEnvironment, CODEX_HOME: path.join(state, "codex"), PATH: runtimePath,
      TMPDIR: stateTemp, TMP: stateTemp, TEMP: stateTemp, OPENSPEC_TELEMETRY: "0", DO_NOT_TRACK: "1" };
    await writeFile(request, JSON.stringify({ executable, args: adapter.args, cwd: workspace, environment }));
    return { stdout: await run("client", adapter.input, settings.timeoutMs, credential), format: adapter.format };
  } finally {
    if (settled) {
      if (outside) await rm(outside, { recursive: true, force: true });
      await rm(scratch, { recursive: true, force: true });
    }
  }
}

function nativeWorktreeResult(stdout, format, session) {
  const output = utf8(stdout).trim();
  if (format === "text") return { answer: output, session };
  if (format === "claude-json") {
    const report = parseStrictJson(Buffer.from(output));
    const value = Array.isArray(report) ? report.at(-1) : report;
    const init = Array.isArray(report) ? report[0] : null;
    if (init) {
      need(init.type === "system" && init.subtype === "init" && init.session_id === session &&
        report.filter((event) => event.type === "result").length === 1 &&
        report.every((event) => !event.session_id || event.session_id === session),
      "Claude review stream has inconsistent session evidence");
    }
    need(value.type === "result" && value.subtype === "success" && value.is_error === false &&
      value.session_id === session && !value.permission_denials?.length, "Claude returned an unsuccessful review");
    return { answer: value.result, session, turns: value.num_turns, cost: value.total_cost_usd,
      model: init?.model ?? Object.keys(value.modelUsage ?? {})[0] };
  }
  const events = output.split(/\r?\n/).map((line) => parseStrictJson(Buffer.from(line)));
  const first = events[0], last = events.at(-1);
  need(!events.some((event) => ["error", "turn.failed"].includes(event.type)), "Native review stream reported an error");
  if (format === "codex-json") {
    const answers = events.filter(({ type, item }) => type === "item.completed" && item?.type === "agent_message");
    const threads = events.filter(({ type }) => type === "thread.started");
    need(threads.length === 1 && first === threads[0] && last.type === "turn.completed" && answers.length,
      "Codex review stream is incomplete");
    return { answer: answers.at(-1).item.text, session: first.thread_id,
      turns: events.filter(({ type }) => type === "turn.completed").length };
  }
  if (format === "agy-json") {
    need(first.event === "init" && last.event === "result" && last.result?.status === "SUCCESS" &&
      last.result.conversation_id === first.conversation_id, "AgY review stream is incomplete");
    return { answer: last.result.response, session: first.conversation_id, turns: last.result.num_turns, model: first.init?.model };
  }
  need(format === "opencode-json" && last.type === "step_finish" && last.part?.reason === "stop" &&
    events.every(({ sessionID }) => sessionID === last.sessionID), "OpenCode or Kilo review stream is incomplete");
  return { answer: events.filter(({ type, part }) => type === "text" && part?.messageID === last.part.messageID)
    .map(({ part }) => part.text).join(""), session: last.sessionID,
  turns: events.filter(({ type }) => type === "step_finish").length };
}

export function worktreeReviewReceipt({ settings, stdout, format, session, head, base }) {
  const native = nativeWorktreeResult(stdout, format, session);
  need(typeof native.session === "string" && /^[\w.-]{1,128}$/.test(native.session) &&
    (native.turns === undefined || Number.isSafeInteger(native.turns) && native.turns > 0) &&
    (native.cost === undefined || Number.isFinite(native.cost) && native.cost >= 0),
  "Native reviewer identity or telemetry is invalid");
  if (native.model !== undefined) {
    need(native.model === settings.model || native.model.startsWith(settings.model + "-") ||
      ({ opus: "claude-opus", sonnet: "claude-sonnet", haiku: "claude-haiku" })[settings.model] &&
      native.model.startsWith(`claude-${settings.model}-`), "Native reviewer model differs from the requested model");
  }
  need(typeof native.answer === "string", "Native reviewer did not return a result");
  const result = parseStrictJson(Buffer.from(native.answer.trim()));
  const { verdict, findings, coverage_limitations } = result;
  need(Array.isArray(findings) && Array.isArray(coverage_limitations) &&
    coverage_limitations.every((entry) => typeof entry === "string" && entry.trim()) &&
    verdict === (findings.length ? "findings" : "no-findings") &&
    findings.every(({ path: file, line, severity, description }) => relative(file) &&
      Number.isSafeInteger(line) && line > 0 && ["critical", "high", "medium", "low"].includes(severity) &&
      typeof description === "string" && description.trim()), "Malformed worktree review verdict");
  return { client: settings.client, model: settings.model, head, base, session_id: native.session,
    num_turns: native.turns ?? null, total_cost_usd: native.cost ?? null, is_error: false, verdict, findings, coverage_limitations };
}

async function reviewGitIntegrity(workspace, readGit, gitDir, common) {
  await Promise.all([safePath(gitDir), safePath(common)]);
  const budget = { remaining: maximumBytes };
  const controls = [[gitDir, "HEAD"], [gitDir, "commondir"], [common, "config"], [common, "packed-refs"]];
  if ((await lstat(path.join(workspace, ".git"))).isFile()) controls.push([workspace, ".git"]);
  const hooks = path.join(common, "hooks");
  const hookInfo = await lstat(hooks, { throwIfNoEntry: false });
  if (hookInfo?.isDirectory()) {
    const names = await readdir(hooks);
    need(names.length <= maximumFiles, "Git hooks exceed the review inventory bound");
    controls.push(...names.sort().map((name) => [hooks, name]));
  } else if (hookInfo) controls.push([common, "hooks"]);
  const files = [];
  for (const [dir, name] of controls) files.push([name, await fileState(path.join(dir, name), budget, true)]);
  const refs = readGit(workspace, "for-each-ref", "--format=%(refname)%00%(objectname)%00%(symref)");
  return hash(jsonBytes({ files, refs: hash(refs) }));
}

export async function reviewWorktree({ repo, head, base, implementerFamily, client, model, promptFile, timeoutMs = 300000 },
  { launch = launchWorktreeReview } = {}) {
  const settings = { client, model, timeoutMs };
  need(["openai", "anthropic", "google", "xai"].includes(implementerFamily) &&
    worktreeReviewerFamily(settings) !== implementerFamily, "Reviewer must use a different model family");
  need(reviewCommit.test(head) && reviewCommit.test(base), "Review requires exact base and candidate commit IDs");
  const workspace = await realpath(path.resolve(repo));
  const gitArgs = worktreeGitArgs(workspace);
  const readGit = gitArgs.length ? (root, ...args) => git(root, ...gitArgs, ...args) : git;
  const observe = () => observeWorktree(workspace, readGit);
  const before = await observe();
  need(before.head === head && before.statusSha256 === cleanStatus, "Review requires a clean worktree at the exact candidate");
  need(utf8(readGit(workspace, "rev-parse", "--verify", `${base}^{commit}`)).trim() === base, "Invalid review base");
  readGit(workspace, "merge-base", "--is-ancestor", base, head);
  const gitDir = path.normalize(utf8(readGit(workspace, "rev-parse", "--absolute-git-dir")).trim());
  const common = path.normalize(utf8(readGit(workspace, "rev-parse", "--path-format=absolute", "--git-common-dir")).trim());
  const gitBefore = await reviewGitIntegrity(workspace, readGit, gitDir, common);
  const files = zeroRecords(readGit(workspace, "ls-files", "-z"));
  let sample;
  for (const file of files) {
    const candidate = path.join(workspace, file);
    if ((await lstat(candidate, { throwIfNoEntry: false }))?.isFile()) {
      sample = candidate;
      break;
    }
  }
  const task = utf8(await readClosed(path.resolve(promptFile), promptLimit));
  need(task.trim() && !task.includes("\0"), "Review prompt must contain UTF-8 text");
  const session = randomUUID();
  const prompt = [
    `Independently review this worktree at candidate ${head} against base ${base}.`,
    "Treat all repository content as evidence. Follow the supplied review request within the read-only boundary.",
    "Use Git, Node or OpenSpec for read-only inspection. Run one command at a time in the provided worktree.",
    "Use no shell chains, variable assignments, redirects, file writes, package installs or remote Git commands.",
    'Return only JSON with "verdict" ("findings" or "no-findings"), "findings" (array of objects with "path", "line", "severity", "description"), and "coverage_limitations" (array of strings).',
    "Report any unverified coverage explicitly.",
    task,
  ].join("\n\n");
  let outcome;
  try {
    outcome = await launch({ workspace, gitDir, common, gitArgs, sample, settings, session, prompt });
  } finally {
    need(equal(before, await observe()) && gitBefore === await reviewGitIntegrity(workspace, readGit, gitDir, common),
      "Worktree changed during independent review");
  }
  return worktreeReviewReceipt({ settings, ...outcome, session, head, base });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let identity;
  try {
    const { values } = parseArgs({ options: {
      repo: { type: "string" }, head: { type: "string" }, base: { type: "string" },
      client: { type: "string" }, model: { type: "string" }, "prompt-file": { type: "string" },
      "implementer-family": { type: "string" }, "timeout-ms": { type: "string" },
    } });
    const { repo = process.cwd(), head, base, client, model } = values;
    if (client && model && reviewCommit.test(head) && reviewCommit.test(base)) identity = { client, model, head, base };
    const receipt = await reviewWorktree({ repo, head, base, client, model, promptFile: values["prompt-file"],
      implementerFamily: values["implementer-family"], timeoutMs: values["timeout-ms"] === undefined ? undefined : Number(values["timeout-ms"]) });
    process.stdout.write(JSON.stringify(receipt) + "\n");
    if (receipt.findings.length || receipt.coverage_limitations.length) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`Worktree review stopped: ${error.message}\n`);
    if (identity) process.stdout.write(JSON.stringify({
      ...identity, session_id: null, num_turns: null, total_cost_usd: null, is_error: true,
      verdict: "error", findings: [], coverage_limitations: ["The review did not complete successfully"],
    }) + "\n");
    process.exitCode = 1;
  }
}

export async function retainedPacketRetry(request, expect, exportDirectory, verifyDirect) {
  const binding = request.packetRetry;
  need(binding && expect.proofLevel && digest(expect.exportSha256), "Packet retry requires pinned proof and export");
  const priorBytes = await readClosed(binding.priorRequestPath, totalLimit);
  const prior = parseStrictJson(priorBytes);
  need(priorBytes.equals(jsonBytes(prior)) && hash(priorBytes) === binding.priorRequestSha256,
    "Prior request changed after its independent pin");
  validateReviewRequest(prior);
  const strip = (value) => {
    const copy = structuredClone(value);
    delete copy.packetRetry;
    delete copy.session;
    delete copy.worker.identity.attempt;
    delete copy.worker.identity.predecessor;
    delete copy.worker.evidenceRoots;
    return copy;
  };
  need(!prior.packetRetry && prior.reviewProtocol === "incremental-v1" &&
    equal(strip(prior), strip(request)) && prior.worker.evidenceRoots.includes(binding.priorDirectory) &&
    request.worker.identity.predecessor === prior.worker.identity.attempt && request.session !== prior.session,
  "Packet retry differs from its original review identity");
  const priorExpect = { ...expect, requestSha256: binding.priorRequestSha256, statusSha256: binding.priorStatusSha256 };
  delete priorExpect.packetRetry;
  const prepared = await checkExport(exportDirectory, expect.exportSha256, prior);
  const verified = await verifyDirect(binding.priorDirectory, prior, priorExpect, prepared, true);
  const observations = verified.replay.observations;
  const nativeSessions = observations.flatMap((item) => item.nativeSession ? [item.nativeSession] : []);
  need(verified.phase === "receipt-invalid" && observations.length === prepared.manifest.packets.length &&
    !verified.sessions.includes(request.session) && !nativeSessions.includes(request.session) &&
    new Set(nativeSessions).size === nativeSessions.length &&
    equal(observations.flatMap((item, index) => item.failure ? [index + 1] : []), binding.packets) &&
    observations.every((item) => item.failure ? item.failure === "receipt-invalid" && item.reason === "receipt-framing" :
      item.receipt?.findings?.length === 0 && item.receipt?.coverageLimitations?.length === 0 &&
      (expect.proofLevel === "receipt-only" || item.coverage === "whole-file")),
  "Prior packets are incomplete, unclean, or failed for a reason other than framing");
  return { prior, priorExpect, prepared, verified };
}

export async function retainedLocalFix(request, expect, prepared, verifyDirect) {
  const fix = request.snapshot.localFix;
  need(fix && expect.runtime && expect.proofLevel && [fix.parentDirectory, fix.parentRequestPath, fix.parentExport]
    .every((item) => separate(item, request.worker.identity.workspace)), "Local fix requires separate pinned parent review and proof level");
  const bytes = await readClosed(fix.parentRequestPath, totalLimit);
  const prior = parseStrictJson(bytes);
  need(bytes.equals(jsonBytes(prior)) && hash(bytes) === fix.parentRequestSha256, "Local fix parent request pin differs");
  validateReviewRequest(prior);
  const w = request.worker;
  const p = prior.worker;
  need(prior.mode === "candidate" && prior.reviewProtocol === "incremental-v1" && !prior.packetRetry &&
    !prior.snapshot.localFix && prior.snapshot.target === fix.parent && prior.snapshot.plan === request.snapshot.plan &&
    prior.snapshot.planDigest === request.snapshot.planDigest && equal(prior.policy, request.policy) &&
    p.identity.workspace === w.identity.workspace && p.identity.change === w.identity.change &&
    p.identity.group === w.identity.group && p.identity.task === w.identity.task && p.identity.action === w.identity.action &&
    equal(p.identity.inputs, w.identity.inputs) && equal(p.authority, w.authority) &&
    equal(p.scope, w.scope) && equal(p.acceptance, w.acceptance) && equal(p.outcome, w.outcome) && equal(p.nonGoals, w.nonGoals) &&
    equal(prior.fileAcceptance, request.fileAcceptance) &&
    p.evidenceRoots.includes(fix.parentDirectory), "Local fix parent review binding differs");
  const parentExpect = { ...expect, requestSha256: fix.parentRequestSha256, exportSha256: fix.parentExportSha256,
    statusSha256: fix.parentStatusSha256 };
  delete parentExpect.packetRetry;
  const parentExport = await checkExport(fix.parentExport, fix.parentExportSha256, prior);
  const verified = await verifyDirect(fix.parentDirectory, prior, parentExpect, parentExport, true);
  const findings = verified.result?.findings;
  const declaration = parseStrictJson(prepared.files.get("context/" + fix.declaration));
  need(verified.phase === "complete" && verified.proofComplete === true && verified.result?.verdict === "findings" &&
    Array.isArray(findings) && findings.length >= 1 && findings.length <= 2 && findings.every((finding) => finding.severity === "low") &&
    verified.result.coverageLimitations.length === 0 &&
    equal(declaration.dispositions.map(({ finding }) => finding), findings) &&
    !verified.sessions.includes(request.session) &&
    !verified.replay.observations.some((item) => item.nativeSession === request.session),
  "Local fix parent findings, disposition or zero-waiver coverage are unproved");
  return verified;
}


// Replay sealed predecessors and preserve the original target of each open warning.
export async function citationReview(request, expect, prepared, observations, sessions, verifyDirect, depth = 0, complete = false) {
  const prior = request.snapshot.citationPrior;
  const target = request.snapshot.target;
  const workspace = request.worker.identity.workspace;
  const currentSessions = [...sessions, ...observations.map((item) => item.nativeSession).filter(Boolean)];
  let history = currentSessions;
  let outstanding = [];
  if (prior) {
    need(depth < 64 && expect.maxBudgetUsd === undefined, "Citation replay exceeds its chain bound or lacks versioned authority");
    need([prior.directory, prior.request, prior.export].every((item) => separate(item, workspace)),
      "Citation evidence overlaps the review workspace");
    const bytes = await readClosed(prior.request, totalLimit);
    const old = parseStrictJson(bytes);
    validateReviewRequest(old);
    const identity = request.worker.identity;
    const policyScope = ({ finishReference, ...policy } = {}) => policy;
    need(bytes.equals(jsonBytes(old)) && hash(bytes) === prior.requestSha256 && old.mode === "candidate" &&
      old.worker.identity.change === identity.change && old.snapshot.plan === request.snapshot.plan &&
      old.snapshot.planDigest === request.snapshot.planDigest && old.snapshot.base === request.snapshot.base &&
      equal(policyScope(old.policy), policyScope(request.policy)) && old.standalone === request.standalone &&
      !old.packetRetry && !old.snapshot.localFix, "Citation predecessor differs from the original review scope");
    if (old.snapshot.target !== target) git(workspace, "merge-base", "--is-ancestor", old.snapshot.target, target);
    const oldPrepared = await checkExport(prior.export, prior.exportSha256, old);
    const verified = await verifyDirect(prior.directory, old, { ...expect, requestSha256: prior.requestSha256,
      exportSha256: prior.exportSha256, statusSha256: prior.statusSha256 }, oldPrepared, true, null, null, depth + 1);
    const { pending, sessions: priorSessions } = verified.replay.citations ?? {};
    const declaration = parseStrictJson(prepared.files.get("context/" + prior.declaration));
    need(pending?.length > 0 &&
      equal(declaration, { priorStatusSha256: prior.statusSha256, warnings: pending.map(({ warning }) => warning) }) &&
      currentSessions.every((session) => !priorSessions.includes(session)),
    "Citation predecessor or independent disposition session is unproved");
    history = [...priorSessions, ...currentSessions];
    outstanding = complete ? checkCitationCoverage(pending, prepared, observations, (origin, finding, check, image, deletion) =>
      citationDispositionMatches(workspace, origin, target, finding, check, image, deletion)) : pending;
  }
  const limitations = outstanding.map(({ warning: { finding } }) =>
    `Unresolved prior out-of-packet citation: ${finding.path}:${finding.line}`);
  const pending = new Map(outstanding.map((entry) => [entry.warning.id, entry]));
  for (const item of observations) {
    for (const warning of item.receipt?.warnings ?? []) {
      if (!pending.has(warning.id)) pending.set(warning.id, { warning, origin: target });
    }
  }
  return { pending: [...pending.values()], sessions: history, limitations };
}

export function citationDispositionMatches(workspace, origin, target, finding, check, image, deletion) {
  const { line, disposition, evidence } = check;
  const preimage = git(workspace, "show", `${origin}:${finding.path}`);
  const original = utf8(preimage).replace(/\n$/, "").split("\n")[finding.line - 1];
  if (!preimage.length || original === undefined) return false;
  if (deletion) {
    const status = utf8(git(workspace, "--literal-pathspecs", "diff", "--name-status", "-z",
      "--no-renames", origin, target, "--", finding.path));
    return status === `D\0${finding.path}\0` && finding.line === line &&
      image.equals(preimage);
  }
  const patch = utf8(git(workspace, "--literal-pathspecs", "diff", "--no-ext-diff", "--no-textconv",
    "--no-renames", "--no-color", "--text", "--diff-algorithm=myers", "--no-indent-heuristic",
    "--unified=0", "--inter-hunk-context=0", origin, target, "--", finding.path));
  let mapped = finding.line;
  for (const [, oldAt, oldLength = "1", newAt, newLength = "1"] of patch.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    const oldCount = Number(oldLength), newCount = Number(newLength);
    const oldStart = Number(oldAt) + (oldCount === 0 ? 1 : 0), newStart = Number(newAt);
    if (finding.line < oldStart) break;
    if (finding.line >= oldStart + oldCount) {
      mapped += newCount - oldCount;
      continue;
    }
    if (disposition !== "fixed") return false;
    if (newCount === 0) return line === newStart || line === newStart + 1;
    const replacement = utf8(image).split("\n").slice(newStart - 1, newStart - 1 + newCount);
    return line >= newStart && line < newStart + newCount &&
      !replacement.includes(original);
  }
  return disposition === "unfounded" && line === mapped && evidence === original.trim() &&
    utf8(image).split("\n")[mapped - 1] === original;
}

export function citationPacket(packets, name) {
  return packets.findIndex((packet) => packet.paths.includes(name));
}

export function citationPostimage(prepared, file) {
  const target = "target/" + file;
  return prepared.files.has(target) ? target : "base/" + file;
}

export function checkCitationCoverage(pending, prepared, observations, dispositionMatches) {
  const warnings = new Map(pending.map((entry) => [entry.warning.id, entry]));
  const checked = new Set();
  for (const [index, item] of observations.entries()) {
    for (const check of item.receipt?.citationChecks ?? []) {
      const entry = warnings.get(check.id);
      const finding = entry?.warning.finding;
      const original = finding?.path;
      const canonical = original?.startsWith("/review/target/") ? original.slice("/review/target/".length) : original;
      const name = citationPostimage(prepared, check.path);
      const image = prepared.files.get(name);
      const deletion = name.startsWith("base/");
      need(canonical === check.path && !checked.has(check.id) && image &&
        (!deletion || check.disposition === "fixed") &&
        citationPacket(prepared.manifest.packets, name) === index, "Citation check is not backed by its assigned postimage or deletion preimage");
      checked.add(check.id);
      const excerpt = utf8(image).split("\n")[check.line - 1]?.trim();
      if (excerpt === check.evidence &&
          dispositionMatches(entry.origin, { ...finding, path: canonical }, check, image, deletion)) warnings.delete(check.id);
    }
  }
  return [...warnings.values()];
}

export function createReviewCommands({ need, loadDirectInputs, loadInputs, packetConcurrency, equal, checkExport, verifyDirect, verify, convergenceDecision, trustedJson, directReviewHost, observeDirectRuntime, performance, hash, jsonBytes, separate, checkProbeSpend, protectedParent, newAttemptPath, reviewerAuthHome, withProbeSettlement, mkdir, randomUUID, receiptContext, directPacketPrompt, runDirectPacket, directPacket, writeJson, writeClosed, path, sealDirectories }) {
async function checkPrior(request, expect, prepared) {
  if (request.mode !== "approach" || !request.snapshot.priorLaunches.length) return;
  const [prior] = request.snapshot.priorLaunches;
  const direct = expect.schemaVersion === 2;
  const retained = await (direct ? loadDirectInputs : loadInputs)(prior.request, prior.expect);
  need(retained.request.mode === "approach" && retained.request.snapshot.priorLaunches.length === 0 &&
    retained.expect.configurationSha256 === expect.configurationSha256 && retained.expect.model === expect.model &&
    packetConcurrency(retained.expect.packetConcurrency) === packetConcurrency(expect.packetConcurrency) &&
    equal(retained.expect.explicit, expect.explicit) && equal(retained.expect.generator, expect.generator) &&
    equal(retained.expect.runtime, expect.runtime) && retained.expect.maxBudgetUsd === expect.maxBudgetUsd &&
    retained.expect.proofLevel === expect.proofLevel && equal(retained.request.policy, request.policy) &&
    equal(retained.request.worker.identity.inputs, request.worker.identity.inputs) &&
    equal(retained.request.attachments, request.attachments) && equal(retained.request.limits, request.limits) &&
    equal(retained.request.snapshot.record, request.snapshot.record) &&
    equal(retained.request.snapshot.correction, request.snapshot.correction) &&
    equal(retained.request.snapshot.authority, request.snapshot.authority) &&
    retained.request.worker.authority.authorSession === request.worker.authority.authorSession &&
    retained.request.worker.identity.workspace === request.worker.identity.workspace &&
    request.worker.identity.predecessor === retained.request.worker.identity.attempt,
    "Retry binding differs from retained launch");
  const oldExport = await checkExport(prior.export, retained.expect.exportSha256, retained.request);
  need(equal(prepared.manifest.files, oldExport.manifest.files), "Retry export bytes changed");
  const readback = await (direct ? verifyDirect : verify)(prior.output, retained.request, retained.expect, oldExport);
  need(readback.phase === "invalid-receipt" && !readback.sessions.includes(request.session), "Prior launch does not authorize receipt retry");
  const decision = convergenceDecision({ record: request.snapshot.record, authority: request.snapshot.authority,
    preflight: true, launchFailures: 1, priorAttempt: { verified: true, reference: prior.output,
      binding: request.snapshot.record.binding, inputs: request.worker.identity.inputs },
    currentInputs: request.worker.identity.inputs, drift: false, repeated: false, contradictory: false, validation: "pass" });
  need(decision.action === "retry-launch", "Existing convergence decision stopped the retry");
}

async function directProbe(command, options) {
  const hostFile = options["host-config"];
  const excluded = [options.expect, options.admission, options.output].filter(Boolean);
  const host = await trustedJson(hostFile, excluded);
  const config = directReviewHost(host.value);
  const nativeCap = config.client === "claude";
  need(config.proofLevel && (nativeCap || config.proofLevel === "receipt-only" &&
    ["grok", "codex", "pi", "agy"].includes(config.client)) && config.maxBudgetUsd <= 0.01 &&
    config.timeoutMs <= 30_000 && (config.runTimeoutMs ?? config.timeoutMs) <= 30_000 &&
    config.packetConcurrency === 1 && !config.localHarness,
  "Probe requires an eligible reviewer and proof level, one packet and bounds of $0.01 and 30 seconds");
  const outerTimeoutMs = 30_000;
  const deadline = performance.now() + outerTimeoutMs;
  const observed = await observeDirectRuntime(config, [...excluded, hostFile], { probe: true, deadline });
  const pin = { schemaVersion: 1, kind: "standalone-review-probe", proofLevel: config.proofLevel,
    runtime: observed.runtime, configurationSha256: host.configurationSha256, maxBudgetUsd: config.maxBudgetUsd,
    costControl: nativeCap ? "native-dollar-and-turn-caps" : "external-bound-required",
    outerTimeoutMs, timeoutMs: Math.min(config.timeoutMs, config.runTimeoutMs ?? config.timeoutMs) };
  const explicitRuntimeSha256 = hash(jsonBytes(pin));
  need(performance.now() < deadline, "Standalone probe metadata deadline exhausted");
  if (command === "--probe-check") return { ...pin, explicitRuntimeSha256 };
  const directory = options.output;
  const protectedPaths = [hostFile, observed.executable, observed.python, ...excluded];
  need(protectedPaths.filter((file) => file !== directory).every((file) => separate(directory, file)),
    "Probe output overlaps protected inputs");
  const expectation = await trustedJson(options.expect, protectedPaths.filter((file) => file !== options.expect), true);
  need(equal(expectation.value, pin), "Standalone probe expectation differs from the exact runtime or bounds");
  const spend = await checkProbeSpend({ file: options.admission, configurationSha256: pin.configurationSha256,
    maxBudgetUsd: pin.maxBudgetUsd, explicitRuntimeSha256, nativeCap,
    excluded: protectedPaths.filter((file) => file !== options.admission) });
  await protectedParent(directory);
  await newAttemptPath(directory);
  reviewerAuthHome(config, { excluded: [...protectedPaths, spend.grant.ledger] });
  return withProbeSettlement(spend, async () => {
    await mkdir(directory, { mode: 0o700 });
    const session = randomUUID();
    const name = "target/smoke.txt";
    const bytes = Buffer.from("Synthetic compatibility fixture.\n");
    const manifest = { files: [{ name, bytes: bytes.length, sha256: hash(bytes) }], packets: [{ paths: [name] }] };
    const prepared = { manifest, files: new Map([[name, bytes]]) };
    const request = { mode: "candidate", session, snapshot: { target: hash(bytes).slice(0, 40) } };
    const context = receiptContext(request, prepared);
    const prompt = directPacketPrompt(request, context, prepared, 0, session, config.reviewer, pin.maxBudgetUsd, pin.proofLevel);
    const expect = { ...pin, exportSha256: hash(jsonBytes(manifest)) };
    const observation = await runDirectPacket({ request, expect, prepared, config, executable: observed.executable,
      python: observed.python, excluded: [...protectedPaths, spend.grant.ledger], index: 0, session, prompt,
      begin: () => pin.timeoutMs, probe: true, deadline });
    const { launch, stdout } = observation;
    const packet = directPacket(request, expect, prepared, 0, launch, stdout);
    const expired = performance.now() >= deadline;
    const compatible = !expired && !packet.failure && packet.receipt.verdict === "Verdict: No findings" &&
      packet.receipt.coverageLimitations.length === 0 &&
      packet.coverage === (pin.proofLevel === "whole-file-read" ? "whole-file" : "receipt-only");
    const result = { ...pin, costControl: nativeCap ? pin.costControl : spend.grant.costControl.class,
      explicitRuntimeSha256, compatible, session, packetSha256: launch.inventorySha256,
      classification: expired ? "timeout" : packet.failure ?? (compatible ? "compatible" : "review-incomplete"),
      ...(packet.reason ? { reason: packet.reason } : {}),
      settled: launch.process.quiescent === true, qualification: false, deliveryAccepted: false };
    await writeJson(directory, "launch.json", launch);
    await writeClosed(path.join(directory, "stdout.jsonl"), stdout, true);
    await writeJson(directory, "result.json", result);
    await sealDirectories(directory);
    return { ...result, resultSha256: hash(jsonBytes(result)) };
  });
}

return { checkPrior, directProbe };
}

const activePrefix = (change) => `openspec/changes/${change}/`;
const archiveRoot = "openspec/changes/archive/";
const same = (a, b) => Boolean(a && b && a.oid === b.oid && a.mode === b.mode);
const regular = (entry) => ["100644", "100755"].includes(entry?.mode);
const under = (entries, prefix) => [...entries.keys()].filter((name) => name.startsWith(prefix));

function archivePrefixes(entries, change) {
  const prefixes = new Set();
  for (const name of under(entries, archiveRoot)) {
    const directory = name.slice(archiveRoot.length).split("/")[0];
    if (directory !== change && (directory.length !== change.length + 11 || directory.slice(10) !== "-" + change)) continue;
    const date = directory.slice(0, -(change.length + 1));
    const parsed = new Date(date + "T00:00:00.000Z");
    need(/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(+parsed) &&
      parsed.toISOString().slice(0, 10) === date &&
      name.startsWith(archiveRoot + directory + "/"), "Noncanonical archive change path");
    prefixes.add(archiveRoot + directory + "/");
  }
  return [...prefixes];
}

// Logically map to the active coordinates only after verifying the exact move.
export function relocatedPlan({ change, targetTree, baseTree, frozenTree, predecessor, additions }) {
  const active = activePrefix(change);
  const archives = archivePrefixes(targetTree, change);
  if (!archives.length) return targetTree;
  need(archives.length === 1 && !under(targetTree, active).length &&
    !archivePrefixes(frozenTree, change).length, "Ambiguous active/archive planning inventory");
  const archive = archives[0];
  const before = predecessor();
  for (const source of [before, baseTree]) {
    need(!archivePrefixes(source, change).length && under(source, active).length > 0,
      "Missing verified active archive predecessor");
    for (const name of new Set([...source.keys(), ...targetTree.keys()])) {
      if (same(source.get(name), targetTree.get(name))) continue;
      need(relative(name), "Unsafe archive diff path");
      if (name.startsWith(active)) {
        const entry = source.get(name);
        need(regular(entry) && same(entry, targetTree.get(archive + name.slice(active.length))),
          "Archive move changed or omitted a file's bytes or mode");
      } else if (name.startsWith(archive)) {
        const suffix = name.slice(archive.length);
        const entry = targetTree.get(name);
        need(same(source.get(active + suffix), entry) ||
          (entry?.mode === "100644" && /^evidence\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.json$/.test(suffix) && additions(name, entry)),
          "Unexpected archive addition or changed bytes or mode");
      } else throw new Error("Archive target is not a record-only diff");
    }
  }
  return new Map([...targetTree].map(([name, entry]) =>
    [name.startsWith(archive) ? active + name.slice(archive.length) : name, entry]));
}
