import { lstatSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { privatePath, trustedHostPath } from "./agent-configuration.mjs";
import { resolveInstalledExecutable } from "./agent-discovery.mjs";
import { directReviewSettings, validateDirectHost, piReviewer } from "./agent-role-adapters.mjs";
import { reviewProofLevels, usdMicros } from "./low-touch-policy.mjs";
import { absolute, hash, jsonBytes, need, separate, utf8, within, equal, fields, replyLimit, parseStrictJson, relative, text, uuid } from "./review-inputs.mjs";
import { codexThread, nativeEvents, nonnegativeInteger } from "./review-direct-supervisor.mjs";
export { auditClaudeStream } from "./review-direct-supervisor.mjs";

const noMcp = '{"mcpServers":{}}';

export function directReviewHost(value) {
  const { proofLevel, authentication, fallbackReviewer, ...host } = value ?? {};
  const config = validateDirectHost(host);
  const { reviewer } = config;
  const { client, model, timeoutMs, packetConcurrency } = reviewer;
  const receiptOnly = proofLevel === "receipt-only";
  need(proofLevel === undefined || reviewProofLevels.includes(proofLevel), "Unsupported host review proof level");
  if (authentication !== undefined) {
    const { mode, home } = authentication ?? {};
    const native = mode === "native-home";
    need((native && absolute(home) || mode === "xai-api-key" && home === undefined) &&
      Object.keys(authentication).length === (native ? 2 : 1) &&
      (client === "claude" && native || client === "grok" && receiptOnly ||
        client === "agy" && native && receiptOnly),
    "Unsupported reviewer authentication binding");
  }
  const fallback = fallbackReviewer;
  if (fallback !== undefined) {
    need(fallback && Object.getPrototypeOf(fallback) === Object.prototype &&
      Object.keys(fallback).every((key) => ["client", "model", "reasoningEffort"].includes(key)) &&
      client === "agy" && model === "claude-opus-5-5-medium" &&
      fallback.client === "agy" && fallback.model === "gemini-4-carbon-medium" &&
      receiptOnly && authentication?.mode === "native-home",
    "Unsupported pinned reviewer fallback");
    directReviewSettings({ ...fallback, timeoutMs, packetConcurrency });
  }
  return { ...config, ...reviewer, ...(proofLevel && { proofLevel }), ...(authentication && { authentication }),
    ...(fallback && { fallbackReviewer }) };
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
    "--settings", settings, "--print=" + prompt];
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

export function directAdapter(settings, session, maxBudgetUsd, proofLevel, authentication, maxTurns = 128) {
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
        ...(nativeHome(authentication) ? ["--continue=false", "--conversation="] : []),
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

const unboundedHermes = "Hermes chat --oneshot delegates to an independently owned gateway without bounded turn settlement";

export function installedReviewer(config, excluded) {
  need(!["hermes", "hermes-dev"].includes(config.client), unboundedHermes);
  return resolveInstalledExecutable(config.client, { excluded });
}

export function reviewerHelp(settings, version, proofLevel) {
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

export function invocation({ config, executable, session, prompt, files, cwd, promptFile,
  environmentRoots, environmentRootsSha256, env = process.env, excluded, maxTurns }) {
  const { reviewer, maxBudgetUsd, proofLevel, authentication: authBinding } = config;
  const adapter = directAdapter(reviewer, session, maxBudgetUsd, proofLevel, authBinding, maxTurns);
  const { client } = reviewer;
  const { format, transport, config: filesToWrite, env: overrides, args } = adapter;
  const scratch = path.dirname(cwd);
  const home = path.join(scratch, "home");
  const agySettingsPath = path.join(home, settingsFile);
  const authentication = client === "agy" && nativeHome(authBinding) ? [] : authenticationInputs(reviewer);
  const authHome = environmentRoots && reviewerAuthHome(config, { env, excluded, scratch });
  const rootsSha256 = environmentRoots ? reviewerEnvironmentDigest(environmentRoots, config, authHome) : environmentRootsSha256;
  const environmentSha256 = hash(jsonBytes({ rootsSha256, authentication,
    variables: packetEnvironment(client, overrides, "<scratch>", path.posix),
    ...(proofLevel && hostAuthClients.has(client) ? { authHome: "native-host-home" } : {}) }));
  let environment;
  if (environmentRoots) {
    const approved = authBinding?.home;
    const credential = approved ? null : reviewerAuthVariable(reviewer);
    need(!credential || env[credential]?.trim(), `${client} requires ${credential} to avoid ambient profile fallback`);
    const auth = approved ? {} :
      Object.fromEntries(authentication.filter((name) => typeof env[name] === "string").map((name) => [name, env[name]]));
    environment = { ...environmentRoots, ...packetEnvironment(client, overrides, scratch),
      ...authHome, ...auth };
  }
  const contents = () => prompt + "\n\nAssigned files encoded as JSON data:\n" +
    JSON.stringify([...files].map(([name, bytes]) => ({ name, text: utf8(bytes) })));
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
    home: isolatedClients.has(client) ? home : null, fingerprint };
}

function piText(content) {
  const invalid = "Unexpected Pi text content";
  need(Array.isArray(content) && content.length > 0, invalid);
  return content.map((part) => {
    fields(part, ["type", "text"], "Pi text part");
    need(part.type === "text" && typeof part.text === "string", invalid);
    return part.text;
  }).join("");
}

// Pin the Pi 1.5.2 system prompt and Read tool.
const piSystemSha256 = "717493f40f04b05d9342bce562ae8d442d4160ef4423e2efe71e7b17e9364704";

function piUsage(usage) {
  const counts = ["input", "output", "cacheRead", "cacheWrite"];
  fields(usage, [...counts, "totalTokens", "cost"], "Pi usage");
  fields(usage.cost, [...counts, "total"], "Pi cost");
  need([...counts, "totalTokens"].every((key) => nonnegativeInteger(usage[key])) &&
    [...counts, "total"].every((key) => Number.isFinite(usage.cost[key]) && usage.cost[key] >= 0), "Invalid Pi usage");
}

function piAssistant(message, runtime, starting) {
  fields(message, ["role", "content", "api", "model", "provider", "usage", "stopReason", "timestamp",
    ...(starting ? [] : ["rawStopReason", "durationMs", "thinkingLevel"])], "Pi assistant",
  starting ? [] : ["responseId"]);
  const { role, content, api, model, provider, usage, stopReason, timestamp,
    rawStopReason, durationMs, thinkingLevel, responseId } = message;
  piUsage(usage);
  need(role === "assistant" && model === runtime.model && provider === runtime.explicit.provider &&
    api === "openai-completions" && Array.isArray(content) && nonnegativeInteger(timestamp) &&
    (starting ? stopReason === "pending" && !content.length :
      thinkingLevel === piReviewer.effort && nonnegativeInteger(durationMs) &&
      (responseId === undefined || piId(responseId)) &&
      (stopReason === "stop" && rawStopReason === "stop" ||
       stopReason === "toolUse" && rawStopReason === "tool_calls")), "Pi assistant identity or completion mismatch");
}

const piId = (id) => typeof id === "string" && /^[\w.-]{1,128}$/.test(id);

function piRead(block, allowed) {
  fields(block, ["type", "id", "name", "arguments"], "Pi Read call");
  fields(block.arguments, ["path"], "Pi whole-file Read");
  const pathname = block.arguments.path;
  const name = typeof pathname === "string" && pathname.startsWith("/review/") && pathname.slice(8);
  need(block.type === "toolCall" && block.name === "read" && piId(block.id) &&
    relative(name) && allowed.has(name), "Unexpected Pi Read call");
  return name;
}

function piUpdate(event, turn, allowed) {
  fields(event, ["type", "usage", "assistantMessageEvent"], "Pi message update");
  piUsage(event.usage);
  const { assistantMessageEvent: update } = event;
  const index = update?.contentIndex;
  need(turn?.start?.role === "assistant" && nonnegativeInteger(index) && index <= 4096, "Unexpected Pi message update");
  const previous = turn.updates.get(index);
  const kind = /^(text|toolcall)_(start|delta|end)$/.exec(update.type);
  need(kind, "Unexpected Pi update type");
  const [, type, phase] = kind;
  const baseFields = ["type", "contentIndex"];
  if (phase === "start") {
    fields(update, [...baseFields, ...(type === "toolcall" ? ["id", "toolName"] : [])], "Pi update start");
    need(!previous && (type === "text" || update.toolName === "read" &&
      piId(update.id)), "Unexpected Pi Read update");
    turn.updates.set(index, { type, id: update.id, delta: "" });
    return;
  }
  const delta = phase === "delta";
  const member = delta ? "delta" : type === "text" ? "content" : "toolCall";
  fields(update, [...baseFields, member], "Pi update " + phase);
  need(previous?.type === type && !previous.block && (!delta || typeof update.delta === "string"),
    "Unpaired Pi update " + phase);
  if (delta) {
    previous.delta += update.delta;
  } else if (type === "text") {
    need(update.content === previous.delta, "Mismatched Pi streamed text");
    previous.block = { type: "text", text: update.content };
  } else {
    const { toolCall } = update;
    piRead(toolCall, allowed);
    need(toolCall.id === previous.id && equal(parseStrictJson(Buffer.from(previous.delta)), toolCall.arguments),
      "Mismatched Pi streamed Read call");
    previous.block = toolCall;
  }
}

export function auditPiStream(proc, runtime, assigned, probe, files, requireParallel = false, prompt) {
  const { explicit, version, model, route, session: expectedSession, maxTurns } = runtime;
  need(explicit?.client === piReviewer.client && explicit.provider === piReviewer.provider &&
    explicit.reasoningEffort === piReviewer.effort && version === piReviewer.version &&
    model === piReviewer.model && route === piReviewer.relay && uuid(expectedSession) &&
    Number.isSafeInteger(maxTurns) && maxTurns >= 1 && maxTurns <= 128 &&
    explicit.requestLimit === maxTurns, "Pi stream binding mismatch");
  const { quiescent, outcome, code, signal, stderr } = proc;
  need(quiescent === true && outcome === "exit" && code === 0 && signal === null &&
    Buffer.isBuffer(stderr) && stderr.length === 0, "Pi process or supervisor did not complete cleanly");
  const events = nativeEvents(utf8(proc.stdout), 12, 65536, "Partial Pi native stream", "Invalid Pi native stream size");
  const [session, start] = events;
  fields(session, ["type", "version", "id", "timestamp", "cwd"], "Pi session");
  fields(start, ["type"], "Pi startup");
  const { type, version: schema, id, cwd, timestamp } = session;
  need(type === "session" && schema === 3 && id === expectedSession && cwd === "/review" &&
    typeof timestamp === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(timestamp) &&
    Number.isFinite(Date.parse(timestamp)) && start.type === "agent_start", "Pi native session identity mismatch");

  const covered = new Set();
  const usedIds = new Set();
  const history = [];
  const allowed = new Set(assigned);
  let turns = 0;
  let turn;
  let finalText;
  let observedParallel = false;
  const messageFields = ["type", "message"];
  const payloadFields = ["role", "content", "timestamp"];

  for (const event of events.slice(2, -2)) {
    need(event, "Unexpected Pi native stream event");
    const { message, toolCallId, toolName } = event;
    switch (event.type) {
      case "turn_start":
        fields(event, ["type"], "Pi turn start");
        need(!turn && finalText === undefined && ++turns <= explicit.requestLimit,
          "Unexpected Pi turn or request limit exceeded");
        turn = { calls: new Map(), updates: new Map(), results: [] };
        break;
      case "message_update":
        piUpdate(event, turn, allowed);
        break;
      case "message_start": {
        fields(event, messageFields, "Pi message start");
        need(turn && !turn.start, "Unexpected Pi message start");
        if (!history.length) {
          fields(message, [...payloadFields, "sections", "toolsAdded"], "Pi system inventory");
          const { role, content, timestamp, sections, toolsAdded } = message;
          need(turns === 1 && role === "system" && content === "" && nonnegativeInteger(timestamp) &&
            hash(JSON.stringify([sections, toolsAdded])) === piSystemSha256, "Unexpected Pi system inventory");
        } else if (history.length === 1) {
          fields(message, payloadFields, "Pi user message");
          need(message.role === "user" && nonnegativeInteger(message.timestamp) && message.content?.length === 1 &&
            (prompt === undefined ? piText(message.content).length > 0 : piText(message.content) === prompt), "Unexpected Pi user message");
        } else if (!turn.assistant) {
          piAssistant(message, runtime, true);
        } else {
          fields(message, ["role", "toolCallId", "toolName", "content", "isError", "durationMs", "timestamp"], "Pi Read message");
          const call = turn.calls.get(message.toolCallId);
          need(message.role === "toolResult" && message.toolName === "read" && message.isError === false &&
            call?.result && !call.delivered && equal(call.result.content, message.content) &&
            call.durationMs === message.durationMs && nonnegativeInteger(message.timestamp), "Unpaired or mismatched Pi Read message");
        }
        turn.start = message;
        break;
      }
      case "message_end": {
        fields(event, messageFields, "Pi message end");
        need(turn?.start && turn.start.role === message?.role, "Pi message without matching start");
        if (message.role === "assistant") {
          piAssistant(message, runtime, false);
          need(message.timestamp === turn.start.timestamp && message.content.length === turn.updates.size &&
            message.content.every((block, index) => equal(block, turn.updates.get(index)?.block)), "Pi assistant stream snapshots differ");
          turn.assistant = message;
          const output = [];
          for (const block of message.content) {
            if (block?.type === "text") { output.push(piText([block])); continue; }
            const name = piRead(block, allowed);
            need(!probe && !usedIds.has(block.id), "Unexpected Pi Read call");
            usedIds.add(block.id);
            turn.calls.set(block.id, { name, args: block.arguments });
          }
          need((message.stopReason === "toolUse") === (turn.calls.size > 0), "Unexpected Pi turn stop reason");
          if (!turn.calls.size) finalText = output.join("");
        } else {
          need(equal(message, turn.start), "Mismatched Pi message snapshots");
          if (message.role === "toolResult") {
            const call = turn.calls.get(message.toolCallId);
            call.delivered = true;
            turn.results.push(message);
            covered.add(call.name);
          }
        }
        turn.start = undefined;
        history.push(message);
        break;
      }
      case "tool_execution_start":
      case "tool_execution_end": {
        const starting = event.type === "tool_execution_start";
        const members = starting ? "args" : "result isError durationMs";
        fields(event, literalArgs("type toolCallId toolName " + members), starting ? "Pi Read start" : "Pi Read result");
        const call = turn?.calls.get(toolCallId);
        if (starting) {
          need(call && !call.started && toolName === "read" && equal(call.args, event.args), "Unpaired Pi Read start");
          if ([...turn.calls.values()].some((other) => other.started && !other.result)) observedParallel = true;
          call.started = true;
          break;
        }
        const { result, durationMs, isError } = event;
        need(call?.started && !call.result && toolName === "read" && isError === false &&
          nonnegativeInteger(durationMs), "Unpaired or rejected Pi Read result");
        fields(result, ["content", "structuredContent"], "Pi whole-file result");
        const bytes = files?.get(call.name);
        need(Buffer.isBuffer(bytes) && result.content?.length === 1 &&
          piText(result.content) === utf8(bytes) && result.structuredContent === utf8(bytes),
        "Pi Read differs from the full exported file");
        call.result = result;
        call.durationMs = durationMs;
        break;
      }
      case "turn_end":
        fields(event, [...messageFields, "toolResults"], "Pi turn end");
        need(turn?.assistant && !turn.start && equal(message, turn.assistant) && equal(event.toolResults, turn.results) &&
          [...turn.calls.values()].every((call) => call.delivered), "Incomplete or mismatched Pi turn");
        turn = undefined;
        break;
      default:
        throw new Error("Unexpected Pi native stream event");
    }
  }
  const [end, settled] = events.slice(-2);
  fields(end, ["type", "messages", "willRetry"], "Pi terminal result");
  fields(settled, ["type", "aborted"], "Pi settlement");
  need(end.type === "agent_end" && end.willRetry === false && settled.type === "agent_settled" && settled.aborted === false &&
    !turn && equal(end.messages, history) && (!requireParallel || observedParallel) && covered.size === allowed.size &&
    typeof finalText === "string" && finalText.length > 0 && Buffer.byteLength(finalText) <= replyLimit &&
    (!probe || finalText === "REVIEW_PROBE_OK"), "Pi Read coverage or final stream result mismatch");
  return finalText;
}

const telemetryLines = (stdout) =>
  new TextDecoder("utf-8", { fatal: true }).decode(stdout).trimEnd().split(/\r?\n/);

export function extractCostTelemetry(stdout, format, maxBudgetUsd, session) {
  const malformed = { state: "malformed" };
  const absent = { state: "absent" };
  if (format !== "claude-read") return absent;
  let lines;
  try { lines = telemetryLines(stdout); }
  catch { return absent; }
  let result;
  for (const line of lines) {
    let event;
    try { event = parseStrictJson(Buffer.from(line)); }
    catch { if (line.includes('"total_cost_usd"')) return malformed; continue; }
    if (event?.type !== "result") continue;
    if (result) return malformed;
    result = { event, line };
  }
  if (!result || !Object.hasOwn(result.event, "total_cost_usd")) return absent;
  const { event, line } = result;
  const match = /"total_cost_usd"\s*:\s*([^,}\s]+)/.exec(line);
  const value = event.total_cost_usd;
  if (event.session_id !== session || !match || !/^\d+(?:\.\d+)?$/.test(match[1]) ||
      typeof value !== "number" || !Number.isFinite(value) || Number(match[1]) !== value ||
      value < 0) return malformed;
  let maxPacketMicros;
  try { maxPacketMicros = usdMicros(maxBudgetUsd); } catch { return malformed; }
  if (event.subtype === "error_max_budget_usd" && value >= maxBudgetUsd) return { state: "present", usdMicros: maxPacketMicros };
  if (value > maxBudgetUsd) return malformed;
  const cost = Math.min(Math.ceil(value * 1_000_000), maxPacketMicros);
  return Number.isSafeInteger(cost) ? { state: "present", usdMicros: cost } : malformed;
}

// Only terminal usage from supported, settled native streams can reduce a hold.
export function extractTokenTelemetry(stdout, format, session) {
  const absent = { state: "absent" };
  const malformed = { state: "malformed" };
  if (!["codex-json", "claude-read"].includes(format) || !stdout.length) return absent;
  let events;
  try {
    events = telemetryLines(stdout)
      .map((line) => parseStrictJson(Buffer.from(line)));
  } catch { return malformed; }
  if (events.some((event) => !event || typeof event !== "object")) return malformed;
  const codex = format === "codex-json";
  const terminalType = codex ? "turn.completed" : "result";
  const terminal = events.filter(({ type }) => type === terminalType);
  if (!terminal.length) return absent;
  if (terminal.length !== 1 || terminal[0] !== events.at(-1)) return malformed;
  const event = terminal[0];
  const nativeSession = codex ? events[0].thread_id : session;
  if (codex ? !codexThread(events) || (typeof nativeSession !== "string" || !nativeSession.trim()) : event.session_id !== session) return malformed;
  if (!Object.hasOwn(event, "usage")) return absent;
  const usage = event.usage;
  if (!usage || Object.getPrototypeOf(usage) !== Object.prototype) return malformed;
  const { input_tokens, output_tokens } = usage;
  const tokenKeys = codex ? ["cached_input_tokens", "reasoning_output_tokens"] :
    ["cache_read_input_tokens", "cache_creation_input_tokens"];
  if (![input_tokens, output_tokens].every(nonnegativeInteger) ||
    !tokenKeys.every((key) => !Object.hasOwn(usage, key) || nonnegativeInteger(usage[key]))) return malformed;
  const [cached, extra] = tokenKeys.map((key) => usage[key] ?? 0);
  const reasoning = codex ? extra : 0;
  const input = codex ? input_tokens : input_tokens + cached + extra;
  const output = output_tokens - reasoning;
  if (!nonnegativeInteger(output) || !nonnegativeInteger(input + output + reasoning) ||
      codex && cached > input) return malformed;
  return { state: "present", format, nativeSession, sha256: hash(jsonBytes({ nativeSession, event })), input, output, reasoning };
}

export function tokenLaunchIdentity({ packet, session, fallback }) {
  return { packet, session, ...(fallback ? { fallback: fallback.session } : {}) };
}
