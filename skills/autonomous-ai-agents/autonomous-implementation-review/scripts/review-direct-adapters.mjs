import { lstatSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { privatePath, trustedHostPath } from "./agent-configuration.mjs";
import { resolveInstalledExecutable } from "./agent-discovery.mjs";
import { directReviewSettings, validateDirectHost } from "./agent-role-adapters.mjs";
import { reviewProofLevels } from "./low-touch-policy.mjs";
import { absolute, hash, jsonBytes, need, separate, utf8, within, fields, text } from "./review-inputs.mjs";
export { auditClaudeStream, auditPiStream, extractCostTelemetry, extractTokenTelemetry } from "./review-stream-audit.mjs";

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

export function tokenLaunchIdentity({ packet, session, fallback }) {
  return { packet, session, ...(fallback ? { fallback: fallback.session } : {}) };
}
