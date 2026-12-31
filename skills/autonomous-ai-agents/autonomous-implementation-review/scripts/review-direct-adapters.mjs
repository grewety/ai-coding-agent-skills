import { lstatSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { hashBytes as hash, privatePath, trustedHostPath } from "./agent-configuration.mjs";
import { resolveInstalledExecutable } from "./agent-discovery.mjs";
import { directReviewSettings } from "./agent-role-adapters.mjs";
import { opinionFamily, validatedReviewHost } from "./agent-role-config.mjs";
import { need } from "./role-config.mjs";
import { absolute, equal, jsonBytes, separate, utf8, within, fields, text, uuid } from "./review-schemas.mjs";
export { auditClaudeStream, auditPiStream, extractCostTelemetry, extractTokenTelemetry } from "./review-stream-audit.mjs";

const noMcp = '{"mcpServers":{}}';

export function directReviewHost(value) {
  const config = validatedReviewHost(value);
  if (config.secondOpinionReviewer) checkReviewFamilies(config.reviewer, config.secondOpinionReviewer.reviewer);
  return config;
}

const provider = {
  claude: "anthropic", codex: "openai", grok: "xai", hermes: "hermes",
  agy: "google", pi: "pi",
};

const effort = (flag, value) => value === undefined ? [] : [flag, value];
const isolatedClients = new Set(["grok", "opencode", "kilo", "agy"]);
const denyAll = { "*": "deny" };
const agySettings = { toolPermission: "strict", agentMode: "", allowNonWorkspaceAccess: false, modelProvider: "gemini",
  permissions: { allow: [], ask: [], deny: ["read_file(*)", "write_file(*)", "command(*)", "read_url(*)", "mcp(*)"] } };
const nativeHome = (authentication) => authentication?.mode === "native-home";
const agyConfiguration = (authentication) => nativeHome(authentication) ?
  Object.fromEntries(Object.entries(agySettings).filter(([key]) => key !== "modelProvider")) : agySettings;

export function verifyAgyCommandDenial(config, observation) {
  fields(observation, ["reference", "settingsSha256", "outcome", "commandStarted"], "AgY command denial");
  need(text(observation.reference) && observation.outcome === "denied" && observation.commandStarted === false &&
    observation.settingsSha256 === hash(jsonBytes(agyConfiguration(config.authentication))),
  "AgY command denial was not verified under the exact static settings");
}

export function staticAgyArgv({ config, executable, settings, prompt, qualification, platform = process.platform }) {
  const { maxCommandLine, promptSha256, ...denial } = qualification ?? {};
  verifyAgyCommandDenial(config, denial);
  const { client, model } = config.reviewer;
  need(client === "agy" && config.proofLevel === "receipt-only" &&
    absolute(executable) && absolute(settings) && typeof prompt === "string" && !prompt.includes("\0") &&
    promptSha256 === hash(Buffer.from(prompt)) && Number.isSafeInteger(maxCommandLine) && maxCommandLine > 0,
  "Static AgY argv requires exact read-only settings, prompt approval and a qualified command bound");
  const args = ["--model", model, "--mode", "plan", "--disable-slash-commands",
    "--settings", settings, "--input-format", "stream-json", "--output-format", "stream-json",
    "--continue=false", "--conversation=", ...effort("--effort", config.reviewer.reasoningEffort)];
  // Match CreateProcess quoting of embedded quotes and closing backslashes.
  const quote = (arg) => '"' + arg.replace(/(\\*)"/g, '$1$1\\"').replace(/\\+$/, '$&$&') + '"';
  const argv = [executable, ...args];
  const windows = platform === "win32";
  const size = windows ? argv.map(quote).join(" ").length + 1 :
    argv.reduce((length, arg) => length + Buffer.byteLength(arg) + 1, 0);
  need(size <= Math.min(maxCommandLine, windows ? 32767 : 131072),
    "Static AgY invocation exceeds the qualified command-line bound");
  return args;
}
const openCodeFile = "config/opencode/opencode.json";
const kiloSettings = (permission) => JSON.stringify({ permission, share: "disabled", autoupdate: false });

const openCodeSettings = { permissions: [{ action: "*", resource: "*", effect: "deny" }],
  policies: ["tool.use", "mcp.use", "plugin.use", "skill.use"].map((action) => ({ action, resource: "*", effect: "deny" })) };

// Tokenize fixed arguments only.
const literalArgs = (source) => source.trim().split(/\s+/);

export function directAdapter(settings, session, maxBudgetUsd, proofLevel, authentication, maxTurns = 128, packetVersion = 1) {
  const { client, model, reasoningEffort } = directReviewSettings(settings);
  const modelArgs = ["--model", model];
  const effortArgs = [...modelArgs, ...effort("--effort", reasoningEffort)];
  const command = (args, format, transport, options) => ({ args, format, transport, ...options });
  switch (client) {
    case "claude":
      return command(["--print", "--output-format", "stream-json", "--verbose", "--session-id", session,
        ...effortArgs, ...literalArgs("--no-session-persistence --no-chrome --safe-mode --restricted"),
        "--setting-sources", "", "--strict-mcp-config", "--mcp-config", noMcp, "--permission-mode", "dontAsk", "--permission-prompts", "none", "--disable-slash-commands",
        "--tools", "Read", "--allowedTools", "Read", "--max-turns", String(maxTurns), ...(maxBudgetUsd === undefined ? [] : ["--max-budget-usd", String(maxBudgetUsd)])], "claude-read", "stdin");
    case "codex":
      return command(["--ask-for-approval", "never", "--disable", "shell_tool", "-c", 'web_search="disabled"',
        ...literalArgs("exec --sandbox read-only --ignore-user-config --ignore-rules --json --ephemeral --skip-git-repo-check"),
        ...modelArgs, ...(reasoningEffort ? ["-c", "model_reasoning_effort=" + JSON.stringify(reasoningEffort)] : []), "-"], "codex-json", "inline");
    case "grok":
      return command([...literalArgs("--no-auto-update --no-plan --no-subagents --no-memory --disable-web-search"),
        ...effortArgs, "--tools", "Read", "--allow", "Read",
        "--session-id", session, "--output-format", "plain", ...(proofLevel === "receipt-only" ? [] : ["--single"])], "text", proofLevel === "receipt-only" ? "file" : "argument", {
      env: Object.fromEntries(["CURSOR", "CLAUDE"].flatMap((source) => ["SKILLS", "RULES", "AGENTS", "MCPS", "HOOKS"]
        .map((feature) => [`GROK_${source}_${feature}_ENABLED`, "0"]))) });
    case "pi":
      return command(["--print", "--mode", "json", "--no-session", "--session-id", session, ...literalArgs(`--no-extensions --no-mcp --no-skills --no-prompt-templates
          --no-context-files --no-tools --offline`),
        ...modelArgs, ...effort("--thinking", reasoningEffort)], "pi-json", "inline");
    case "hermes":
      return command(["chat", "--oneshot", "--safe-mode", "--toolsets", "none", ...modelArgs,
        "--format", "stream-json", "--query-file", "-"], "hermes-json", "inline");
    case "opencode":
    case "kilo": {
      const openCode = client === "opencode";
      const modelFlags = openCode ? ["--model", model + (reasoningEffort ? "#" + reasoningEffort : "")] :
        [...modelArgs, ...effort("--variant", reasoningEffort)];
      return command(["run", ...(openCode ? ["--standalone"] : []), "--format", "json", ...modelFlags, "--file"],
        "opencode-json", "file", openCode ? {
          config: { [openCodeFile]: openCodeSettings },
          env: { OPENCODE_DISABLE_CLAUDE_CODE: "1", OPENCODE_DISABLE_EXTERNAL_SKILLS: "1", OPENCODE_DISABLE_AUTOUPDATE: "1" },
        } : {
          env: { KILO_NO_DAEMON: "1", KILO_CONFIG_CONTENT: kiloSettings(denyAll), KILO_DISABLE_DEFAULT_PLUGINS: "1",
            KILO_DISABLE_EXTERNAL_SKILLS: "1", KILO_DISABLE_PROJECT_CONFIG: "1", KILO_PURE: "1", KILO_TELEMETRY_LEVEL: "off" },
        });
    }
    case "agy":
      return command(["--input-format", "stream-json", "--output-format", "stream-json", "--disable-slash-commands",
        ...(packetVersion === 2 || nativeHome(authentication) ? ["--continue=false", "--conversation="] : []),
        ...effortArgs], "agy-json", "agy", {
      config: { [settingsFile]: agyConfiguration(authentication) } });
  }
}

export function worktreeReviewAdapter(settings, session, prompt, scratch) {
  const { client } = directReviewSettings(settings);
  need(["claude", "codex", "grok", "agy", "opencode", "kilo"].includes(client),
    "Unsupported worktree review client");
  const adapter = directAdapter(settings, session, undefined, "receipt-only");
  let { args, format, config } = adapter;
  const env = { ...packetEnvironment(client, adapter.env, scratch), ...scratchProfile(path.join(scratch, "home")) };
  let input = prompt;
  let attachment;
  if (client === "claude") {
    args[args.indexOf("stream-json")] = "json";
    args[args.indexOf("--tools") + 1] = "Read,Glob,Grep,Bash";
    args.splice(args.indexOf("--allowedTools"), 2, "--disallowedTools", "Edit,Write,NotebookEdit",
      "--allowedTools", "Read", "Glob", "Grep", "Bash(git *)", "Bash(node *)",
      "Bash(npm run validate:openspec *)");
    format = "claude-json";
  } else if (client === "codex") {
    args = args.filter((arg, index) => arg !== "shell_tool" && (arg !== "--disable" || args[index + 1] !== "shell_tool"));
    args.unshift("--disable", "hooks", "--disable", "plugins");
  } else if (client === "agy") {
    args.push("--mode", "plan", "--settings", path.join(env.HOME, settingsFile));
    config = { [settingsFile]: { ...agySettings, permissions: {
      allow: ["read_file(*)"], ask: [], deny: agySettings.permissions.deny.filter((rule) => rule !== "read_file(*)"),
    } } };
    input = agyInput(prompt);
  } else {
    const file = path.join(scratch, "prompt.txt");
    attachment = { file, text: prompt };
    input = "";
    if (client === "grok") args.push("--prompt-file", file);
    else args.push(file, "--", "Follow the review instructions in the attached prompt.");
    if (client === "kilo") env.KILO_CONFIG_CONTENT = kiloSettings({ ...denyAll, read: "allow", glob: "allow", grep: "allow" });
    if (client === "opencode") config = { [openCodeFile]: {
      ...openCodeSettings,
      policies: ["read", "glob", "grep"].map((resource) => ({ action: "tool.use", resource, effect: "allow" }))
        .concat(openCodeSettings.policies),
    } };
  }
  return { args, format, config, env, input, attachment, shell: false };
}

export function worktreeReviewerFamily(settings) {
  const { client, model } = directReviewSettings(settings);
  const family = /(?:^|\/)claude[-.]/i.test(model) ? "anthropic" :
    /(?:^|\/)(?:gpt[-.]|o[134](?:-|$))/i.test(model) ? "openai" :
    /(?:^|\/)grok[-.]/i.test(model) ? "xai" : /(?:^|\/)gemini[-.]/i.test(model) ? "google" : null;
  const routed = reviewerProvider(settings);
  const native = ["claude", "codex", "grok"].includes(client);
  if (!native && (client === "agy" || ["openrouter", "opencode", "opencode-go"].includes(routed))) {
    need(family, "Routed reviewer model has no recognized independent family");
    return family;
  }
  need(native && !family || family === routed, native ?
    "Reviewer client and model family differ" : "Reviewer provider and model family differ");
  return native ? routed : family;
}

export function checkReviewFamilies(primary, second, implementer) {
  const families = [primary, second].map(settings => {
    const family = opinionFamily(settings);
    need(worktreeReviewerFamily(settings) === family, "Ambiguous reviewer model family");
    return family;
  });
  need(families[0] !== families[1] && !families.includes(implementer),
    "Second opinion requires three independent model families");
}

export function secondConfig(config) {
  const { reviewer, authentication } = config.secondOpinionReviewer;
  return { schemaVersion: config.schemaVersion, maxBudgetUsd: config.maxBudgetUsd,
    proofLevel: config.proofLevel, reviewer, ...reviewer, authentication };
}

const unboundedHermes = "Hermes chat --oneshot delegates to an independently owned gateway without bounded turn settlement";

export function installedReviewer(config, excluded) {
  need(!["hermes", "hermes-dev"].includes(config.client), unboundedHermes);
  return resolveInstalledExecutable(config.client, { excluded });
}

export function reviewerHelp(settings, version, proofLevel, authenticationMode) {
  const { client, reasoningEffort } = settings;
  need(client !== "hermes", unboundedHermes);
  if (client === "opencode") need(/^2\./.test(version), "OpenCode requires V2 standalone supervision and V2 tool policies");
  const fileFlags = "--model --format --file";
  const probes = {
    claude: [[], "--print --session-id --safe-mode --restricted --strict-mcp-config --permission-prompts --no-session-persistence --tools"],
    codex: [["--ask-for-approval", "never", "exec"], "--sandbox --json --ephemeral --ignore-user-config --ignore-rules"],
    grok: [["--no-auto-update"], "--single --session-id --tools --allow --no-subagents --disable-web-search"],
    pi: [["--offline", "--no-extensions", "--no-mcp"], "--mode --no-session --session-id --no-tools --no-mcp"],
    opencode: [["run"], "--standalone " + fileFlags],
    kilo: [["run"], fileFlags],
    agy: [[], "--settings --input-format --output-format --disable-slash-commands --continue --conversation"],
  };
  const [args, inventory] = probes[client];
  const flags = literalArgs(inventory);
  if (authenticationMode === "api-key") flags.push("--max-budget-usd");
  if (client === "grok" && proofLevel === "receipt-only") flags.push("--prompt-file");
  const effortFlag = ["claude", "grok", "agy"].includes(client) ? "--effort" : { pi: "--thinking", kilo: "--variant" }[client];
  return { args: [...args, "--help"], flags: reasoningEffort && effortFlag ? [...flags, effortFlag] : flags };
}

const providerKeys = { anthropic: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY", openrouter: "OPENROUTER_API_KEY",
  xai: "XAI_API_KEY", google: "GEMINI_API_KEY", opencode: "OPENCODE_API_KEY", "opencode-go": "OPENCODE_API_KEY" };

const providerQualified = new Set(["opencode", "kilo"]);

function modelProvider(model) {
  const slash = model.indexOf("/");
  return slash > 0 && model[slash + 1] && model[slash + 1] !== "/" ? model.slice(0, slash) : null;
}

export function reviewerProvider({ client, model }) {
  if (!providerQualified.has(client)) return provider[client];
  const prefix = modelProvider(model);
  need(Object.hasOwn(providerKeys, prefix), `${client} requires a provider/model with supported environment authentication`);
  return prefix;
}

export function reviewerAuthVariable(settings) {
  const { client } = settings;
  if (client === "grok" || client === "agy") return providerKeys[provider[client]];
  if (providerQualified.has(client)) return providerKeys[reviewerProvider(settings)];
  return null;
}

export function authenticationInputs(settings) {
  const required = reviewerAuthVariable(settings);
  if (required) return [required];
  const { client, model } = settings;
  if (client === "claude") return ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"];
  if (client === "codex") return ["OPENAI_API_KEY", "CODEX_API_KEY"];
  const prefix = modelProvider(model);
  if (client === "pi" && ["anthropic", "openai", "openrouter", "xai", "google"].includes(prefix)) {
    return [providerKeys[prefix]];
  }
  return [];
}

export function reviewerEnvironmentRoots(executable, python) {
  const tools = { reviewer: executable, node: process.execPath, supervisor: python };
  const resolvedTools = Object.fromEntries(Object.entries(tools).map(([role, file]) => [role, realpathSync(file)]));
  // Keep ambient PATH outside the digest.
  const roots = Object.values(tools).map((file) => path.dirname(file));
  let system;
  if (process.platform === "win32") {
    const root = process.env.SystemRoot;
    need(root && path.isAbsolute(root), "Missing native Windows system root");
    const system32 = realpathSync(path.join(root, "System32"));
    need(path.relative(root, system32).toLowerCase() === "system32" && lstatSync(system32).isDirectory(),
      "Untrusted native Windows system path");
    system = { SystemRoot: path.dirname(system32) };
    roots.push(system32);
  } else {
    roots.push("/usr/bin", "/bin");
  }
  need(roots.every((root) => path.isAbsolute(root) && !root.includes(path.delimiter)), "Invalid native reviewer PATH root");
  // Keep resolved tools outside the legacy environment digest.
  return Object.defineProperty({ PATH: [...new Set(roots)].join(path.delimiter), ...system },
    "resolvedTools", { value: resolvedTools });
}

function scratchProfile(home, paths = path) {
  const inHome = (name) => paths.join(home, name);
  return { HOME: home, USERPROFILE: home, APPDATA: inHome("appdata"), LOCALAPPDATA: inHome("localappdata"),
    XDG_CONFIG_HOME: inHome("config"), XDG_DATA_HOME: inHome("data"),
    XDG_STATE_HOME: inHome("state"), XDG_CACHE_HOME: inHome("cache") };
}

function commonEnvironment(scratch) {
  return { TMPDIR: scratch, TMP: scratch, TEMP: scratch, CI: "1", LC_ALL: "C", NO_COLOR: "1",
    DISABLE_AUTOUPDATER: "1", DISABLE_TELEMETRY: "1" };
}

export function reviewerMetadataEnvironment(roots, scratch) {
  return { ...roots, ...commonEnvironment(scratch), ...scratchProfile(path.join(scratch, "home")) };
}

function packetEnvironment(client, overrides, scratch, paths = path) {
  const home = paths.join(scratch, "home");
  return { ...commonEnvironment(scratch), ...overrides,
    ...(isolatedClients.has(client) ? scratchProfile(home, paths) : {}),
    ...(client === "grok" ? { GROK_HOME: paths.join(home, ".grok") } : {}),
    ...(client === "claude" ? { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", CLAUDE_CODE_DISABLE_BUILTIN_PLUGINS: "1",
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" } : {}) };
}

const settingsFile = ".gemini/antigravity-cli/settings.json";
const agyInput = (content) => JSON.stringify({ event: "user", message: { content } }) + "\n";
const hostAuthClients = new Set(["claude", "codex", "pi"]);

function canonicalProtectedPath(file) {
  try { return realpathSync.native(file); }
  catch (error) {
    const parent = path.dirname(file);
    // The export or retained output may still be absent before dispatch.
    if (error.code !== "ENOENT" || parent === file || lstatSync(file, { throwIfNoEntry: false })) throw error;
    return path.join(canonicalProtectedPath(parent), path.basename(file));
  }
}

export function reviewerAuthHome(config, { env = process.env, excluded = [], scratch } = {}) {
  const { client } = config.reviewer;
  if (config.authentication?.mode === "api-key") return {};
  const approved = config.authentication?.home;
  if (!approved && !hostAuthClients.has(client)) return {};
  const windows = process.platform === "win32";
  const nativeHome = env[windows ? "USERPROFILE" : "HOME"] ?? homedir();
  const location = approved ?? (windows && /^[a-z]:[\\/]/i.test(nativeHome) ?
    path.resolve(nativeHome) : nativeHome);
  need(absolute(location), "Invalid native authentication home");
  let home;
  let trusted = false;
  try {
    const resolved = trustedHostPath(location);
    home = resolved && realpathSync.native(resolved);
    const stat = home && lstatSync(home);
    trusted = stat?.isDirectory() && (!approved || path.relative(approved, home) === "" && privatePath(home, stat));
  } catch { /* Keep the auth location out of diagnostics. */ }
  need(trusted, "Native authentication home is unavailable or untrusted");
  let roots;
  try { roots = [...excluded, ...(scratch ? [scratch] : [])].map(canonicalProtectedPath); }
  catch { throw new Error("Cannot resolve protected review paths for native authentication"); }
  need(roots.every((root) => approved ? separate(root, home) : !within(root, home)),
    "Native authentication home overlaps a protected review path");
  if (client === "grok") return { GROK_HOME: home };
  return { HOME: home, ...(windows ? { USERPROFILE: home } : {}) };
}

export function reviewerEnvironmentDigest(roots, config, authentication) {
  if (config.schemaVersion === 4) {
    need(roots.resolvedTools, "Missing resolved reviewer tool roots");
    return hash(jsonBytes({ schemaVersion: 2, roots, tools: roots.resolvedTools,
      authentication: authentication ?? reviewerAuthHome(config),
      authenticationMode: config.authentication?.mode ?? null }));
  }
  return hash(jsonBytes(config.authentication ? { roots, authentication: config.authentication.mode } : roots));
}

export function packetContent(prompt, files) {
  return prompt + "\n\nAssigned files encoded as JSON data:\n" +
    JSON.stringify([...files].map(([name, bytes]) => ({ name, text: utf8(bytes) })));
}

export function invocation({ config, executable, session, prompt, files, cwd, promptFile,
  environmentRoots, environmentRootsSha256, env = process.env, excluded, maxTurns, packetVersion = 2, supplement = "" }) {
  const { reviewer, maxBudgetUsd, proofLevel, authentication: authBinding } = config;
  const adapter = directAdapter(reviewer, session, maxBudgetUsd, proofLevel, authBinding, maxTurns, packetVersion);
  const { client } = reviewer;
  const { format, transport, config: filesToWrite, env: overrides, args } = adapter;
  const scratch = path.dirname(cwd);
  const home = path.join(scratch, "home");
  const agySettingsPath = path.join(home, settingsFile);
  const paid = authBinding?.mode === "api-key";
  const authentication = paid ? ["ANTHROPIC_API_KEY"] : client === "agy" && nativeHome(authBinding) ? [] : authenticationInputs(reviewer);
  const authHome = environmentRoots && reviewerAuthHome(config, { env, excluded, scratch });
  const rootsSha256 = environmentRoots ? reviewerEnvironmentDigest(environmentRoots, config, authHome) : environmentRootsSha256;
  const environmentSha256 = hash(jsonBytes({ rootsSha256, authentication,
    variables: packetEnvironment(client, overrides, "<scratch>", path.posix),
    ...(!paid && proofLevel && hostAuthClients.has(client) ? { authHome: "native-host-home" } : {}) }));
  let environment;
  if (environmentRoots) {
    const approved = authBinding?.home;
    const credential = approved ? null : reviewerAuthVariable(reviewer);
    need(!credential || env[credential]?.trim(), `${client} requires ${credential} to avoid ambient profile fallback`);
    const auth = approved || client === "claude" && (config.schemaVersion === 4 || paid) ? {} :
      Object.fromEntries(authentication.filter((name) => typeof env[name] === "string").map((name) => [name, env[name]]));
    environment = { ...environmentRoots, ...packetEnvironment(client, overrides, scratch),
      ...authHome, ...auth, ...(paid && scratchProfile(home)) };
  }
  const contents = () => packetContent(prompt, files) + supplement;
  let input = "";
  let attachment;
  switch (transport) {
    case "stdin":
      input = proofLevel === "receipt-only" ? contents() : prompt;
      break;
    case "inline":
      input = contents();
      break;
    case "argument":
      need(Buffer.byteLength(prompt) <= 14000, "Native reviewer argument exceeds the portable Windows quoting bound");
      args.push(prompt);
      break;
    case "agy":
      args.push("--settings", agySettingsPath);
      input = agyInput(contents());
      break;
    case "file":
      if (client === "grok") args.push("--prompt-file", promptFile);
      else args.push(promptFile, "--", "Review the supplied packet and follow its output contract.");
      attachment = contents();
      break;
  }
  const portablePaths = new Map([[promptFile, "<packet-prompt>"], [agySettingsPath, "<agy-settings>"]]);
  const fingerprint = hash(jsonBytes({ argv: args.map((arg) => portablePaths.get(arg) ?? arg),
    format, stdinSha256: hash(Buffer.from(input)),
    attachmentSha256: attachment === undefined ? null : hash(Buffer.from(attachment)),
    config: filesToWrite ?? null, environmentSha256 }));
  return { executable, args, env: environment, input, attachment, format, config: filesToWrite,
    home: paid || isolatedClients.has(client) ? home : null, fingerprint };
}

export function tokenLaunchIdentity({ packet, session, fallback, secondOpinion }) {
  return { packet, session, ...(secondOpinion && { secondOpinion: secondOpinion.session }), ...(fallback ? { fallback: fallback.session } : {}) };
}

export function pinnedFallbackRuntime(runtime, fallback) {
  need(runtime?.client === "agy" && runtime.model === "claude-opus-5-5-medium" &&
    runtime.authenticationMode === "native-home" && fallback?.client === "agy" &&
    fallback.model === "gemini-4-carbon-medium", "Invalid pinned fallback runtime");
  const { reasoningEffort: discarded, ...primary } = runtime;
  const { model, reasoningEffort } = fallback;
  return { ...primary, model, ...(reasoningEffort === undefined ? {} : { reasoningEffort }) };
}

export function directRuntime(expect, session, observations) {
  const reviewer = observations.find((item) => item?.reviewer)?.reviewer;
  const { client, model, version, provider } = reviewer?.runtime ?? expect.runtime;
  return { adapter: client, client, model, version, session: reviewer?.session ?? session, provider,
    configurationSource: expect.configurationSha256, configurationScope: "direct-cli", readOnly: true };
}

export function mixedReviewerExecution(observations) {
  const packets = observations.flatMap(({ reviewer }, index) => reviewer ?
    [{ packet: index + 1, session: reviewer.session, model: reviewer.runtime.model }] : []);
  const models = [...new Set(packets.map(({ model }) => model))];
  return models.length > 1 ? { mixedModels: true, models, packets } : undefined;
}

export function collectFallbackSession(launch, sessions, priorSessions, nativeSessions, request) {
  if (!launch.fallback) return;
  const { session } = launch.fallback;
  const { worker } = request;
  need(!sessions.includes(session) && !priorSessions.includes(session) && !nativeSessions.has(session) &&
    ![worker.identity.implementerSession, worker.authority.authorSession, worker.authority.orchestrator]
      .includes(session), "Reused fallback session");
  sessions.push(session);
}

export function createRuntimeSettingsValidator({ digest, directReviewSettings, reviewerProvider, reviewerHelp, reviewBackends }) {
  return function settingsFromRuntime(runtime, proofLevel) {
    const { provider, version, executableSha256, capabilitySha256, environmentRootsSha256, supervisor, authenticationMode, ...settings } = runtime;
    need(authenticationMode === undefined || authenticationMode === "api-key" && settings.client === "claude" || settings.client === "agy" && authenticationMode === "native-home" && proofLevel === "receipt-only",
      "Unsupported retained reviewer authentication mode");
    need(typeof version === "string" && /^\d+\.\d+\.\d+[0-9A-Za-z.+-]*$/.test(version) &&
      digest(executableSha256) && digest(environmentRootsSha256),
      "Invalid independently retained Direct-CLI runtime identity");
    fields(supervisor, ["backend", "executableSha256"], "native supervisor identity");
    need(Object.values(reviewBackends).includes(supervisor.backend) && digest(supervisor.executableSha256),
      "Invalid independently retained native supervisor identity");
    need(equal(settings, directReviewSettings(settings)), "Direct-CLI runtime settings are incomplete");
    need(provider === reviewerProvider(settings), "Direct-CLI reviewer provider differs from the effective settings");
    need(capabilitySha256 === hash(jsonBytes(reviewerHelp(settings, version, proofLevel, authenticationMode))), "Native CLI capability binding differs");
    return settings;
  };
}

export function createDirectInputLoader({ readJson, validateReviewRequest, digest, settingsFromRuntime, reviewProofLevels, usdMicros }) {
  return async function loadDirectInputs(requestFile, expectFile) {
    const request = await readJson(requestFile);
    validateReviewRequest(request);
    const expect = await readJson(expectFile);
    fields(expect, ["schemaVersion", "requestSha256", "exportSha256", "configurationSha256", "model"],
      "independent Direct-CLI expectation", ["statusSha256", "harness", "runtime", "fallbackRuntime", "apiKeyFailover", "secondOpinionRuntime", "staticAgyQualifications", "maxBudgetUsd", "proofLevel", "packetRetry"]);
    const { schemaVersion, requestSha256, exportSha256, configurationSha256, model,
      statusSha256, proofLevel, runtime, fallbackRuntime, packetRetry, maxBudgetUsd } = expect;
    need(schemaVersion === 2 && requestSha256 === hash(jsonBytes(request)) &&
      (exportSha256 === null || digest(exportSha256)) && digest(configurationSha256) &&
      typeof model === "string" && (statusSha256 === undefined || digest(statusSha256)),
    "Direct-CLI request differs from independently retained binding");
    need(proofLevel === undefined || reviewProofLevels.includes(proofLevel), "Invalid retained review proof level");
    need(equal(packetRetry ?? null, request.packetRetry ?? null), "Packet retry differs from independent expectation");
    need(runtime || maxBudgetUsd === undefined, "Incomplete Direct-CLI runtime expectation");
    if (runtime) {
      need(runtime.authenticationMode !== "api-key", "Paid primary reviewer is forbidden");
      settingsFromRuntime(runtime, proofLevel);
      if (maxBudgetUsd !== undefined) usdMicros(maxBudgetUsd);
      need(runtime.model === model, "Direct-CLI runtime model differs");
    }
    const second = expect.secondOpinionRuntime;
    need((second === undefined || runtime && second && second.authenticationMode !== "api-key" && request.implementerFamily && !fallbackRuntime &&
      proofLevel === "receipt-only") && (!runtime || !request.implementerFamily || second) &&
      (expect.staticAgyQualifications === undefined || second), "Incomplete second opinion binding");
    if (second) checkReviewFamilies(settingsFromRuntime(runtime, proofLevel),
      settingsFromRuntime(second, proofLevel), request.implementerFamily);
    if (fallbackRuntime) {
      const free = settingsFromRuntime(fallbackRuntime, proofLevel);
      need(proofLevel === "receipt-only" && runtime && (runtime.client === "claude" ?
        maxBudgetUsd === undefined && free.client === "agy" && fallbackRuntime.authenticationMode === "native-home" &&
          free.packetConcurrency === runtime.packetConcurrency && free.timeoutMs === runtime.timeoutMs :
        equal(pinnedFallbackRuntime(runtime, free), fallbackRuntime)), "Fallback runtime differs from its pinned primary");
    }
    if (expect.apiKeyFailover !== undefined) {
      const paid = expect.apiKeyFailover;
      fields(paid, ["runtime", "maxBudgetUsd", "proofLevel"], "paid runtime");
      const settings = settingsFromRuntime(paid.runtime, proofLevel);
      need(runtime?.client === "claude" && !second && maxBudgetUsd === undefined &&
        settings.client === "claude" && paid.runtime.authenticationMode === "api-key" &&
        paid.proofLevel === proofLevel && settings.timeoutMs === runtime.timeoutMs &&
        settings.packetConcurrency === runtime.packetConcurrency && usdMicros(paid.maxBudgetUsd) > 0 &&
        paid.maxBudgetUsd <= 10, "Invalid paid runtime expectation");
    }
    if (request.mode === "approach") {
      const { binding } = request.snapshot.record;
      need(model === binding.model && (!runtime || runtime.client === binding.client),
      "Approach reviewer differs from the fixed charter binding");
    }
    return { request, expect };
  };
}

export function createDirectPacket({ verifyDirectPacket, receiptContext, ReceiptFramingError }) {
  return function directPacket(request, expect, prepared, index, launch, stdout, supplement = "") {
    try {
      const verifyPacket = (launch, stdout, runtime, requireUpstreamProof) =>
        verifyDirectPacket({ request, context: receiptContext(request, prepared), prepared, index, launch, stdout,
          runtime, supplement, paired: Boolean(request.implementerFamily),
          maxBudgetUsd: runtime.authenticationMode === "api-key" ? expect.apiKeyFailover.maxBudgetUsd : expect.maxBudgetUsd,
          proofLevel: expect.proofLevel,
          reference: "direct-cli:" + request.session, ...(requireUpstreamProof && { requireUpstreamProof }),
          versioned: expect.maxBudgetUsd === undefined });
      const { fallback, paid, ...primary } = launch;
      let current = primary;
      let runtime = expect.runtime;
      const transition = (next, paidStage) => {
        const failed = verifyPacket(current, Buffer.alloc(0), runtime, true);
        const allowed = ["upstream-rate-limited", "upstream-overloaded"];
        if (runtime.client === "agy") allowed.push("upstream-model-unavailable");
        need(allowed.includes(failed.failure) && (!paidStage || failed.failure === "upstream-rate-limited" &&
          primary.failureEvidence && current.failureEvidence) && equal(current.after, next.before) &&
          uuid(next.session) && next.session !== current.session, "Invalid pinned fallback evidence");
        current = next;
      };
      if (fallback !== undefined) {
        need(expect.fallbackRuntime, "Unbound free fallback");
        transition(fallback, false);
        runtime = expect.fallbackRuntime;
      }
      if (paid !== undefined) {
        need(expect.apiKeyFailover && Boolean(expect.fallbackRuntime) === Boolean(fallback), "Unbound paid fallback");
        transition(paid, true);
        runtime = expect.apiKeyFailover.runtime;
      }
      const result = verifyPacket(current, stdout, runtime);
      return (expect.fallbackRuntime || expect.apiKeyFailover) && !result.failure ?
        { ...result, reviewer: { runtime, session: current.session } } : result;
    } catch (error) {
      const failure = { failure: request.mode === "approach" ? "invalid-receipt" : "receipt-invalid",
        ...(request.mode === "candidate" ? { rejection: { packet: index + 1, packetSha256: launch.inventorySha256,
          target: request.snapshot.target, session: launch.session } } : {}) };
      return expect.proofLevel ? { ...failure, reason: (request.reviewProtocol === "incremental-v1" ?
        error instanceof ReceiptFramingError : /framing|markers|preamble/.test(error.message)) ?
        "receipt-framing" : "packet-proof", ...(error instanceof ReceiptFramingError && error.nativeSession ?
          { nativeSession: error.nativeSession } : {}) } : failure;
    }
  };
}

export const nativeOutputReasons = Object.freeze([
  "host-path-redaction",
  "startup-inventory",
  "unexpected-event",
  "unassigned-or-partial-read",
  "read-coverage-or-text",
  "terminal-result",
  "stream-schema",
]);

export function classifyNativeOutputError(error) {
  const message = String(error?.message ?? "");
  if (/exposed a host path|secret|disallowed/i.test(message)) return "host-path-redaction";
  if (/startup inventory|stream identity mismatch/i.test(message)) return "startup-inventory";
  if (/Unexpected (?:Claude|native) stream event/i.test(message)) return "unexpected-event";
  if (/whole-file Read|unassigned path|partial Read|Unexpected native Read|Read differs/i.test(message)) return "unassigned-or-partial-read";
  if (/Read coverage or final stream text mismatch/i.test(message)) return "read-coverage-or-text";
  if (/Invalid terminal native stream result/i.test(message)) return "terminal-result";
  return "stream-schema";
}

export function stageConfig(config, stage) {
  const { client, model, reasoningEffort, authentication, maxBudgetUsd } = stage;
  const { timeoutMs, packetConcurrency, proofLevel, schemaVersion } = config;
  const reviewer = directReviewSettings({ client, model, reasoningEffort, timeoutMs, packetConcurrency });
  return { ...reviewer, reviewer, proofLevel, schemaVersion, authentication, maxBudgetUsd };
}
