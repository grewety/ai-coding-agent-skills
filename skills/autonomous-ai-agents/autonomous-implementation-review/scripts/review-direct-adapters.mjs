import { lstatSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { privatePath, trustedHostPath } from "./agent-configuration.mjs";
import { resolveInstalledExecutable } from "./agent-discovery.mjs";
import { directReviewSettings, validateDirectHost, piReviewer } from "./agent-role-adapters.mjs";
import { reviewProofLevels } from "./low-touch-policy.mjs";
import { absolute, hash, jsonBytes, need, separate, utf8, within, equal, fields, replyLimit, parseStrictJson, relative, text, uuid } from "./review-inputs.mjs";
import { usdMicros } from "./low-touch-policy.mjs";
import { nonnegativeInteger } from "./review-direct-supervisor.mjs";
export { auditClaudeStream } from "./review-direct-supervisor.mjs";

const noMcp = '{"mcpServers":{}}';

export function directReviewHost(value) {
  const { proofLevel, authentication, fallbackReviewer, ...host } = value ?? {};
  const config = validateDirectHost(host);
  need(proofLevel === undefined || reviewProofLevels.includes(proofLevel), "Unsupported host review proof level");
  if (authentication !== undefined) {
    const { mode, home } = authentication ?? {};
    const native = mode === "native-home";
    need((native && absolute(home) || mode === "xai-api-key" && home === undefined) &&
      Object.keys(authentication).length === (native ? 2 : 1) &&
      (config.reviewer.client === "claude" && native || config.reviewer.client === "grok" && proofLevel === "receipt-only" ||
        config.reviewer.client === "agy" && native && proofLevel === "receipt-only"),
    "Unsupported reviewer authentication binding");
  }
  if (fallbackReviewer !== undefined) {
    need(fallbackReviewer && Object.getPrototypeOf(fallbackReviewer) === Object.prototype &&
      Object.keys(fallbackReviewer).every((key) => ["client", "model", "reasoningEffort"].includes(key)) &&
      config.reviewer.client === "agy" && config.reviewer.model === "claude-opus-5-5-medium" &&
      fallbackReviewer.client === "agy" && fallbackReviewer.model === "gemini-4-carbon-medium" &&
      proofLevel === "receipt-only" && authentication?.mode === "native-home",
    "Unsupported pinned reviewer fallback");
    directReviewSettings({ ...fallbackReviewer, timeoutMs: config.reviewer.timeoutMs,
      packetConcurrency: config.reviewer.packetConcurrency });
  }
  return { ...config, ...config.reviewer, ...(proofLevel ? { proofLevel } : {}), ...(authentication ? { authentication } : {}),
    ...(fallbackReviewer ? { fallbackReviewer } : {}) };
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
const agyConfiguration = (authentication) => authentication?.mode === "native-home" ?
  Object.fromEntries(Object.entries(agySettings).filter(([key]) => key !== "modelProvider")) : agySettings;

export function verifyAgyCommandDenial(config, observation) {
  fields(observation, ["reference", "settingsSha256", "outcome", "commandStarted"], "AgY command denial");
  need(text(observation.reference) && observation.outcome === "denied" && observation.commandStarted === false &&
    observation.settingsSha256 === hash(jsonBytes(agyConfiguration(config.authentication))),
  "AgY command denial was not verified under the exact static settings");
}

// Separate static transport. The stream adapter and its retained receipts
// continue to use their existing protocol.
export function staticAgyArgv({ config, executable, settings, prompt, qualification, platform = process.platform }) {
  const { maxCommandLine, promptSha256, ...denial } = qualification ?? {};
  verifyAgyCommandDenial(config, denial);
  need(config.reviewer.client === "agy" && config.proofLevel === "receipt-only" &&
    absolute(executable) && absolute(settings) && typeof prompt === "string" && !prompt.includes("\0") &&
    promptSha256 === hash(Buffer.from(prompt)) && Number.isSafeInteger(maxCommandLine) && maxCommandLine > 0,
  "Static AgY argv requires exact read-only settings, prompt approval and a qualified command bound");
  const args = ["--model", config.reviewer.model, "--mode", "plan", "--disable-slash-commands",
    "--settings", settings, "--print=" + prompt];
  // Match CreateProcess quoting of embedded quotes and closing backslashes.
  const quote = (arg) => '"' + arg.replace(/(\\*)"/g, '$1$1\\"').replace(/\\+$/, '$&$&') + '"';
  const size = platform === "win32" ? [executable, ...args].map(quote).join(" ").length + 1 :
    [executable, ...args].reduce((length, arg) => length + Buffer.byteLength(arg) + 1, 0);
  need(size <= Math.min(maxCommandLine, platform === "win32" ? 32767 : 131072),
    "Static AgY invocation exceeds the qualified command-line bound");
  return args;
}
const openCodeSettings = { permissions: [{ action: "*", resource: "*", effect: "deny" }],
  policies: ["tool.use", "mcp.use", "plugin.use", "skill.use"].map((action) => ({ action, resource: "*", effect: "deny" })) };

export function directAdapter(settings, session, maxBudgetUsd, proofLevel, authentication, maxTurns = 128) {
  const { client, model, reasoningEffort } = directReviewSettings(settings);
  switch (client) {
    case "claude":
      return { args: ["--print", "--output-format", "stream-json", "--verbose", "--session-id", session,
        "--model", model, ...effort("--effort", reasoningEffort), "--no-session-persistence", "--no-chrome", "--safe-mode", "--restricted",
        "--setting-sources", "", "--strict-mcp-config", "--mcp-config", noMcp, "--permission-mode", "dontAsk", "--permission-prompts", "none", "--disable-slash-commands",
        "--tools", "Read", "--allowedTools", "Read", "--max-turns", String(maxTurns), ...(maxBudgetUsd === undefined ? [] : ["--max-budget-usd", String(maxBudgetUsd)])],
      format: "claude-read", transport: "stdin" };
    case "codex":
      return { args: ["--ask-for-approval", "never", "--disable", "shell_tool", "-c", 'web_search="disabled"',
        "exec", "--sandbox", "read-only", "--ignore-user-config", "--ignore-rules", "--json", "--ephemeral", "--skip-git-repo-check",
        "--model", model, ...(reasoningEffort ? ["-c", "model_reasoning_effort=" + JSON.stringify(reasoningEffort)] : []), "-"],
      format: "codex-json", transport: "inline" };
    case "grok":
      return { args: ["--no-auto-update", "--no-plan", "--no-subagents", "--no-memory", "--disable-web-search",
        "--model", model, ...effort("--effort", reasoningEffort), "--tools", "Read", "--allow", "Read",
        "--session-id", session, "--output-format", "plain", ...(proofLevel === "receipt-only" ? [] : ["--single"])], format: "text",
      transport: proofLevel === "receipt-only" ? "file" : "argument",
      env: Object.fromEntries(["CURSOR", "CLAUDE"].flatMap((source) => ["SKILLS", "RULES", "AGENTS", "MCPS", "HOOKS"]
        .map((feature) => [`GROK_${source}_${feature}_ENABLED`, "0"]))) };
    case "pi":
      return { args: ["--print", "--mode", "json", "--no-session", "--session-id", session, "--no-extensions", "--no-mcp",
        "--no-skills", "--no-prompt-templates", "--no-context-files", "--no-tools", "--offline",
        "--model", model, ...effort("--thinking", reasoningEffort)], format: "pi-json", transport: "inline" };
    case "hermes":
      return { args: ["chat", "--oneshot", "--safe-mode", "--toolsets", "none", "--model", model,
        "--format", "stream-json", "--query-file", "-"], format: "hermes-json", transport: "inline" };
    case "opencode":
      return { args: ["run", "--standalone", "--format", "json", "--model", model + (reasoningEffort ? "#" + reasoningEffort : ""), "--file"],
        format: "opencode-json", transport: "file", config: { "config/opencode/opencode.json": openCodeSettings },
        env: { OPENCODE_DISABLE_CLAUDE_CODE: "1", OPENCODE_DISABLE_EXTERNAL_SKILLS: "1", OPENCODE_DISABLE_AUTOUPDATE: "1" } };
    case "kilo":
      return { args: ["run", "--format", "json", "--model", model, ...effort("--variant", reasoningEffort), "--file"],
        format: "opencode-json", transport: "file",
        env: { KILO_NO_DAEMON: "1", KILO_CONFIG_CONTENT: JSON.stringify({ permission: denyAll, share: "disabled", autoupdate: false }),
          KILO_DISABLE_DEFAULT_PLUGINS: "1", KILO_DISABLE_EXTERNAL_SKILLS: "1", KILO_DISABLE_PROJECT_CONFIG: "1",
          KILO_PURE: "1", KILO_TELEMETRY_LEVEL: "off" } };
    case "agy":
      return { args: ["--input-format", "stream-json", "--output-format", "stream-json", "--disable-slash-commands",
        ...(authentication?.mode === "native-home" ? ["--continue=false", "--conversation="] : []),
        "--model", model, ...effort("--effort", reasoningEffort)], format: "agy-json", transport: "agy",
      config: { ".gemini/antigravity-cli/settings.json": agyConfiguration(authentication) } };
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
    args = [...args];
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
    args = [...args, "--mode", "plan", "--settings", path.join(env.HOME, settingsFile)];
    config = { [settingsFile]: { ...agySettings, permissions: {
      allow: ["read_file(*)"], ask: [], deny: agySettings.permissions.deny.filter((rule) => rule !== "read_file(*)"),
    } } };
    input = JSON.stringify({ event: "user", message: { content: prompt } }) + "\n";
  } else {
    const file = path.join(scratch, "prompt.txt");
    attachment = { file, text: prompt };
    input = "";
    args = client === "grok" ? [...args, "--prompt-file", file] :
      [...args, file, "--", "Follow the review instructions in the attached prompt."];
    if (client === "kilo") env.KILO_CONFIG_CONTENT = JSON.stringify({
      permission: { ...denyAll, read: "allow", glob: "allow", grep: "allow" }, share: "disabled", autoupdate: false,
    });
    if (client === "opencode") config = { "config/opencode/opencode.json": {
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
  if (["claude", "codex", "grok"].includes(client)) {
    need(!family || family === routed, "Reviewer client and model family differ");
    return routed;
  }
  if (client === "agy" || routed === "openrouter" || routed === "opencode" || routed === "opencode-go") {
    need(family, "Routed reviewer model has no recognized independent family");
    return family;
  }
  need(family === routed, "Reviewer provider and model family differ");
  return family;
}

export function installedReviewer(config, excluded) {
  need(!["hermes", "hermes-dev"].includes(config.client),
    "Hermes chat --oneshot delegates to an independently owned gateway without bounded turn settlement");
  return resolveInstalledExecutable(config.client, { excluded });
}

export function reviewerHelp(settings, version, proofLevel) {
  const { client, reasoningEffort } = settings;
  need(client !== "hermes", "Hermes chat --oneshot delegates to an independently owned gateway without bounded turn settlement");
  if (client === "opencode") need(/^2\./.test(version), "OpenCode requires V2 standalone supervision and V2 tool policies");
  const probes = {
    claude: [[], ["--print", "--session-id", "--safe-mode", "--restricted", "--strict-mcp-config", "--permission-prompts", "--no-session-persistence", "--tools"]],
    codex: [["--ask-for-approval", "never", "exec"], ["--sandbox", "--json", "--ephemeral", "--ignore-user-config", "--ignore-rules"]],
    grok: [["--no-auto-update"], ["--single", "--session-id", "--tools", "--allow", "--no-subagents", "--disable-web-search"]],
    pi: [["--offline", "--no-extensions", "--no-mcp"], ["--mode", "--no-session", "--session-id", "--no-tools", "--no-mcp"]],
    opencode: [["run"], ["--standalone", "--model", "--format", "--file"]],
    kilo: [["run"], ["--model", "--format", "--file"]],
    agy: [[], ["--settings", "--input-format", "--output-format", "--disable-slash-commands", "--continue", "--conversation"]],
  };
  const [args, flags] = probes[client];
  if (client === "grok" && proofLevel === "receipt-only") flags.push("--prompt-file");
  const effortFlag = { claude: "--effort", grok: "--effort", pi: "--thinking", kilo: "--variant", agy: "--effort" }[client];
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
  if (settings.client === "grok") return "XAI_API_KEY";
  if (settings.client === "agy") return "GEMINI_API_KEY";
  if (providerQualified.has(settings.client)) return providerKeys[reviewerProvider(settings)];
  return null;
}

export function authenticationInputs(settings) {
  const required = reviewerAuthVariable(settings);
  if (required) return [required];
  if (settings.client === "claude") return ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"];
  if (settings.client === "codex") return ["OPENAI_API_KEY", "CODEX_API_KEY"];
  const prefix = modelProvider(settings.model);
  if (settings.client === "pi" && ["anthropic", "openai", "openrouter", "xai", "google"].includes(prefix)) {
    return [providerKeys[prefix]];
  }
  return [];
}

export function reviewerEnvironmentRoots(executable, python) {
  const resolvedTools = { reviewer: realpathSync(executable), node: realpathSync(process.execPath), supervisor: realpathSync(python) };
  // The launch search order is fixed by role. Ambient PATH is used only to
  // resolve trusted executables before this function, never as hash input.
  const roots = [path.dirname(executable), path.dirname(process.execPath), path.dirname(python)];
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
  const environment = { PATH: [...new Set(roots)].join(path.delimiter), ...system };
  // Keep the launch environment and legacy schema-3 digest byte-compatible.
  return Object.defineProperty(environment, "resolvedTools", { value: resolvedTools });
}

function scratchProfile(home, paths = path) {
  return { HOME: home, USERPROFILE: home, APPDATA: paths.join(home, "appdata"), LOCALAPPDATA: paths.join(home, "localappdata"),
    XDG_CONFIG_HOME: paths.join(home, "config"), XDG_DATA_HOME: paths.join(home, "data"),
    XDG_STATE_HOME: paths.join(home, "state"), XDG_CACHE_HOME: paths.join(home, "cache") };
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

// The platform home is a launch input only. Do not enumerate its contents
// or inherit arbitrary config, tool, provider or profile override variables.
export function reviewerAuthHome(config, { env = process.env, excluded = [], scratch } = {}) {
  const { client } = config.reviewer;
  const approved = config.authentication?.home;
  if (!approved && !hostAuthClients.has(client)) return {};
  const nativeHome = process.platform === "win32" ? env.USERPROFILE ?? homedir() : env.HOME ?? homedir();
  const location = approved ?? (process.platform === "win32" && /^[a-z]:[\\/]/i.test(nativeHome) ?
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
  try { roots = (scratch ? [...excluded, scratch] : excluded).map(canonicalProtectedPath); }
  catch { throw new Error("Cannot resolve protected review paths for native authentication"); }
  need(roots.every((root) => approved ? separate(root, home) : !within(root, home)),
    "Native authentication home overlaps a protected review path");
  if (client === "grok") return { GROK_HOME: home };
  return { HOME: home, ...(process.platform === "win32" ? { USERPROFILE: home } : {}) };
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
  const adapter = directAdapter(config.reviewer, session, config.maxBudgetUsd, config.proofLevel, config.authentication, maxTurns);
  const { client } = config.reviewer;
  const args = [...adapter.args];
  const scratch = path.dirname(cwd);
  const home = path.join(scratch, "home");
  const isolated = isolatedClients.has(client);
  const authentication = client === "agy" && config.authentication?.mode === "native-home" ? [] : authenticationInputs(config.reviewer);
  const authHome = environmentRoots && reviewerAuthHome(config, { env, excluded, scratch });
  const rootsSha256 = environmentRoots ? reviewerEnvironmentDigest(environmentRoots, config, authHome) : environmentRootsSha256;
  // Replay uses the retained roots digest and symbolic scratch paths. Credential values never enter the fingerprint.
  const environmentSha256 = hash(jsonBytes({ rootsSha256, authentication,
    variables: packetEnvironment(client, adapter.env, "<scratch>", path.posix),
    ...(config.proofLevel && hostAuthClients.has(client) ? { authHome: "native-host-home" } : {}) }));
  let environment;
  if (environmentRoots) {
    const approved = config.authentication?.home;
    const credential = approved ? null : reviewerAuthVariable(config.reviewer);
    need(!credential || env[credential]?.trim(), `${client} requires ${credential} to avoid ambient profile fallback`);
    const auth = approved ? {} :
      Object.fromEntries(authentication.filter((name) => typeof env[name] === "string").map((name) => [name, env[name]]));
    environment = { ...environmentRoots, ...packetEnvironment(client, adapter.env, scratch),
      ...authHome, ...auth };
  }
  const contents = () => prompt + "\n\nAssigned files encoded as JSON data:\n" +
    JSON.stringify([...files].map(([name, bytes]) => ({ name, text: utf8(bytes) })));
  let input = "";
  let attachment;
  switch (adapter.transport) {
    case "stdin":
      input = config.proofLevel === "receipt-only" ? contents() : prompt;
      break;
    case "argument":
      need(Buffer.byteLength(prompt) <= 14000, "Native reviewer argument exceeds the portable Windows quoting bound");
      args.push(prompt);
      break;
    case "inline":
      input = contents();
      break;
    case "agy":
      args.push("--settings", path.join(home, settingsFile));
      input = JSON.stringify({ event: "user", message: { content: contents() } }) + "\n";
      break;
    case "file":
      if (client === "grok") args.push("--prompt-file", promptFile);
      else args.push(promptFile, "--", "Review the supplied packet and follow its output contract.");
      attachment = contents();
      break;
  }
  const portablePaths = new Map([[promptFile, "<packet-prompt>"], [path.join(home, settingsFile), "<agy-settings>"]]);
  const fingerprint = hash(jsonBytes({ argv: args.map((arg) => portablePaths.get(arg) ?? arg),
    format: adapter.format, stdinSha256: hash(Buffer.from(input)),
    attachmentSha256: attachment === undefined ? null : hash(Buffer.from(attachment)),
    config: adapter.config ?? null, environmentSha256 }));
  return { executable, args, env: environment, input, attachment, format: adapter.format, config: adapter.config,
    home: isolated ? home : null, fingerprint };
}

function piText(content) {
  need(Array.isArray(content) && content.length > 0, "Unexpected Pi text content");
  return content.map((part) => {
    fields(part, ["type", "text"], "Pi text part");
    need(part.type === "text" && typeof part.text === "string", "Unexpected Pi text content");
    return part.text;
  }).join("");
}

// Pi 1.5.2's bundled prompt sections and single read tool declaration at the fixed mount.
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
  piUsage(message.usage);
  need(message.role === "assistant" && message.model === runtime.model && message.provider === runtime.explicit.provider &&
    message.api === "openai-completions" && Array.isArray(message.content) && nonnegativeInteger(message.timestamp) &&
    (starting ? message.stopReason === "pending" && !message.content.length :
      message.thinkingLevel === piReviewer.effort && nonnegativeInteger(message.durationMs) &&
      (message.responseId === undefined || typeof message.responseId === "string" && /^[\w.-]{1,128}$/.test(message.responseId)) &&
      (message.stopReason === "stop" && message.rawStopReason === "stop" ||
       message.stopReason === "toolUse" && message.rawStopReason === "tool_calls")), "Pi assistant identity or completion mismatch");
}

function piRead(block, allowed) {
  fields(block, ["type", "id", "name", "arguments"], "Pi Read call");
  fields(block.arguments, ["path"], "Pi whole-file Read");
  const pathname = block.arguments.path;
  const name = typeof pathname === "string" && pathname.startsWith("/review/") && pathname.slice(8);
  need(block.type === "toolCall" && block.name === "read" && typeof block.id === "string" && /^[\w.-]{1,128}$/.test(block.id) &&
    relative(name) && allowed.has(name), "Unexpected Pi Read call");
  return name;
}

function piUpdate(event, turn, allowed) {
  fields(event, ["type", "usage", "assistantMessageEvent"], "Pi message update");
  piUsage(event.usage);
  const update = event.assistantMessageEvent;
  const index = update?.contentIndex;
  need(turn?.start?.role === "assistant" && nonnegativeInteger(index) && index <= 4096, "Unexpected Pi message update");
  const previous = turn.updates.get(index);
  const kind = /^(text|toolcall)_(start|delta|end)$/.exec(update.type);
  need(kind, "Unexpected Pi update type");
  const [, type, phase] = kind;
  if (phase === "start") {
    fields(update, ["type", "contentIndex", ...(type === "toolcall" ? ["id", "toolName"] : [])], "Pi update start");
    need(!previous && (type === "text" || update.toolName === "read" &&
      typeof update.id === "string" && /^[\w.-]{1,128}$/.test(update.id)), "Unexpected Pi Read update");
    turn.updates.set(index, { type, id: update.id, delta: "" });
  } else if (phase === "delta") {
    fields(update, ["type", "contentIndex", "delta"], "Pi update delta");
    need(previous?.type === type && !previous.block && typeof update.delta === "string", "Unpaired Pi update delta");
    previous.delta += update.delta;
  } else {
    fields(update, ["type", "contentIndex", type === "text" ? "content" : "toolCall"], "Pi update end");
    need(previous?.type === type && !previous.block, "Unpaired Pi update end");
    if (type === "text") {
      need(update.content === previous.delta, "Mismatched Pi streamed text");
      previous.block = { type: "text", text: update.content };
    } else {
      piRead(update.toolCall, allowed);
      need(update.toolCall.id === previous.id && equal(parseStrictJson(Buffer.from(previous.delta)), update.toolCall.arguments),
        "Mismatched Pi streamed Read call");
      previous.block = update.toolCall;
    }
  }
}

export function auditPiStream(proc, runtime, assigned, probe, files, requireParallel = false, prompt) {
  need(runtime.explicit?.client === piReviewer.client && runtime.explicit.provider === piReviewer.provider &&
    runtime.explicit.reasoningEffort === piReviewer.effort && runtime.version === piReviewer.version &&
    runtime.model === piReviewer.model && runtime.route === piReviewer.relay && uuid(runtime.session) &&
    Number.isSafeInteger(runtime.maxTurns) && runtime.maxTurns >= 1 && runtime.maxTurns <= 128 &&
    runtime.explicit.requestLimit === runtime.maxTurns, "Pi stream binding mismatch");
  need(proc.quiescent === true && proc.outcome === "exit" && proc.code === 0 && proc.signal === null &&
    Buffer.isBuffer(proc.stderr) && proc.stderr.length === 0, "Pi process or supervisor did not complete cleanly");
  const source = utf8(proc.stdout);
  need(source.endsWith("\n"), "Partial Pi native stream");
  const lines = source.slice(0, -1).split("\n");
  need(lines.length >= 12 && lines.length <= 65536, "Invalid Pi native stream size");
  const events = lines.map((line) => parseStrictJson(Buffer.from(line)));
  const [session, start] = events;
  fields(session, ["type", "version", "id", "timestamp", "cwd"], "Pi session");
  fields(start, ["type"], "Pi startup");
  need(session.type === "session" && session.version === 3 && session.id === runtime.session && session.cwd === "/review" &&
    typeof session.timestamp === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(session.timestamp) &&
    Number.isFinite(Date.parse(session.timestamp)) && start.type === "agent_start", "Pi native session identity mismatch");

  const covered = new Set();
  const usedIds = new Set();
  const history = [];
  const allowed = new Set(assigned);
  let turns = 0;
  let turn;
  let finalText;
  let observedParallel = false;

  for (const event of events.slice(2, -2)) {
    switch (event.type) {
      case "turn_start":
        fields(event, ["type"], "Pi turn start");
        need(!turn && finalText === undefined && ++turns <= runtime.explicit.requestLimit,
          "Unexpected Pi turn or request limit exceeded");
        turn = { calls: new Map(), updates: new Map(), results: [] };
        break;
      case "message_update":
        piUpdate(event, turn, allowed);
        break;
      case "message_start": {
        fields(event, ["type", "message"], "Pi message start");
        const message = event.message;
        need(turn && !turn.start, "Unexpected Pi message start");
        if (!history.length) {
          fields(message, ["role", "content", "sections", "timestamp", "toolsAdded"], "Pi system inventory");
          need(turns === 1 && message.role === "system" && message.content === "" && nonnegativeInteger(message.timestamp) &&
            hash(JSON.stringify([message.sections, message.toolsAdded])) === piSystemSha256, "Unexpected Pi system inventory");
        } else if (history.length === 1) {
          fields(message, ["role", "content", "timestamp"], "Pi user message");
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
        fields(event, ["type", "message"], "Pi message end");
        const message = event.message;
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
      case "tool_execution_start": {
        fields(event, ["type", "toolCallId", "toolName", "args"], "Pi Read start");
        const call = turn?.calls.get(event.toolCallId);
        need(call && !call.started && event.toolName === "read" && equal(call.args, event.args), "Unpaired Pi Read start");
        if ([...turn.calls.values()].some((other) => other.started && !other.result)) observedParallel = true;
        call.started = true;
        break;
      }
      case "tool_execution_end": {
        fields(event, ["type", "toolCallId", "toolName", "result", "isError", "durationMs"], "Pi Read result");
        const call = turn?.calls.get(event.toolCallId);
        need(call?.started && !call.result && event.toolName === "read" && event.isError === false &&
          nonnegativeInteger(event.durationMs), "Unpaired or rejected Pi Read result");
        fields(event.result, ["content", "structuredContent"], "Pi whole-file result");
        const bytes = files?.get(call.name);
        need(Buffer.isBuffer(bytes) && event.result.content?.length === 1 &&
          piText(event.result.content) === utf8(bytes) && event.result.structuredContent === utf8(bytes),
        "Pi Read differs from the full exported file");
        call.result = event.result;
        call.durationMs = event.durationMs;
        break;
      }
      case "turn_end":
        fields(event, ["type", "message", "toolResults"], "Pi turn end");
        need(turn?.assistant && !turn.start && equal(event.message, turn.assistant) && equal(event.toolResults, turn.results) &&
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

export function tokenLaunchIdentity({ packet, session, fallback }) {
  return { packet, session, ...(fallback ? { fallback: fallback.session } : {}) };
}
