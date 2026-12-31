import { absolute, fields, need, roleConfig, roleNames, validatePin } from "./role-config.mjs";
import { reviewProofLevels } from "./low-touch-policy.mjs";
import { failoverSettings, directReviewSettings, validateDirectHost } from "./agent-role-adapters.mjs";
import { inspectPinnedFile, parseStrictJson } from "./agent-configuration.mjs";

function validateWorksetRoots(roots) {
  need(Array.isArray(roots) && roots.length > 0, "Expected approved OpenSpec workset roots");
  const paths = new Set();
  return roots.map((root) => {
    fields(root, ["path", "device", "inode", "uid"], [], "approved OpenSpec workset root");
    need(absolute(root.path) && !paths.has(root.path) &&
      [root.device, root.inode, root.uid].every((value) => typeof value === "string" && /^(0|[1-9][0-9]*)$/.test(value)),
    "Invalid or duplicate approved OpenSpec workset root");
    paths.add(root.path);
    return { path: root.path, device: root.device, inode: root.inode, uid: root.uid };
  });
}

export function validateRoleBindings(input) {
  fields(input, ["schemaVersion", "roles", "reviewerHost"], ["worksetRoots"], "external role bindings");
  const direct = input.schemaVersion === 2;
  if (!direct && input.schemaVersion !== 1) throw new Error("Unsupported external role binding schema");
  const enabled = direct ? roleNames.filter((name) => name !== "reviewer") : roleNames;
  fields(input.roles, enabled, [], "roles");
  return {
    schemaVersion: input.schemaVersion,
    roles: Object.fromEntries(enabled.map((name) =>
      [name, name === "helper" && input.roles[name] === null ? null : roleConfig(input.roles[name])])),
    reviewerHost: validatePin(input.reviewerHost),
    ...(input.worksetRoots === undefined ? {} : { worksetRoots: validateWorksetRoots(input.worksetRoots) }),
  };
}

// Resolve the model itself, including when a general-purpose client routes it.
export function opinionFamily({ client, model }) {
  const segments = model.split("/");
  const name = segments.at(-1);
  const family = /^claude[-.]/i.test(name) ? "anthropic" : /^gemini[-.]/i.test(name) ? "google" :
    /^(?:gpt[-.]|o[134](?:-|$))/i.test(name) ? "openai" : /^grok[-.]/i.test(name) ? "xai" : null;
  const native = { claude: "anthropic", codex: "openai", grok: "xai" };
  const routed = ["opencode", "kilo"].includes(client);
  need(family && segments.every(Boolean) && (routed ?
    segments.length > 1 && [family, "openrouter", "opencode", "opencode-go"].includes(segments[0]) :
    client === "agy" || native[client] === family), "Unknown or conflicting reviewer model family");
  return family;
}

export function secondOpinionSettings(host, primary) {
  const value = host.secondOpinionReviewer;
  if (value === undefined) return;
  fields(value, ["client", "model"], ["reasoningEffort", "authentication"], "second opinion reviewer");
  const { authentication, ...settings } = value;
  const { timeoutMs, packetConcurrency } = primary;
  const reviewer = directReviewSettings({ ...settings, timeoutMs, packetConcurrency });
  const eligible = ["claude", "codex", "agy", "grok", "opencode", "kilo"];
  need(host.apiKeyFailover === undefined && host.fallbackReviewer === undefined && eligible.includes(primary.client) &&
    eligible.includes(reviewer.client) && host.proofLevel === "receipt-only",
  "Second opinion requires independent receipt-only reviewers without fallback");
  need(opinionFamily(primary) !== opinionFamily(reviewer), "Second opinion requires independent model families");
  if (authentication !== undefined) {
    const native = authentication?.mode === "native-home";
    fields(authentication, native ? ["mode", "home"] : ["mode"], [], "second opinion authentication");
    need(native ? ["claude", "agy", "grok"].includes(reviewer.client) && absolute(authentication.home) &&
      authentication.home !== host.authentication?.home :
      reviewer.client === "grok" && authentication.mode === "xai-api-key",
    "Invalid second opinion authentication");
  }
  return { reviewer, ...(authentication && { authentication }) };
}

export function readRoleBindings(pin, excluded = []) {
  const binding = validateRoleBindings(parseStrictJson(inspectPinnedFile(pin, { read: true, excluded })));
  const host = parseStrictJson(inspectPinnedFile(binding.reviewerHost, { read: true, excluded }));
  if (binding.schemaVersion === 2) {
    need([3, 4].includes(host.schemaVersion), "Direct-CLI reviewer host differs from role schema");
    const { reviewer } = validatedReviewHost(host);
    return { ...binding, reviewer };
  }
  if (![2, 4].includes(host.schemaVersion) || JSON.stringify(roleConfig(host.roleBinding)) !== JSON.stringify(binding.roles.reviewer)) {
    throw new Error("Reviewer host differs from the independently pinned role tuple");
  }
  return binding;
}

export function validatedReviewHost(value) {
  const { proofLevel, authentication, fallbackReviewer, apiKeyFailover, secondOpinionReviewer, ...host } = value ?? {};
  const config = validateDirectHost(host);
  const { reviewer } = config;
  const { client } = reviewer;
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
  const second = secondOpinionSettings(value, reviewer);
  failoverSettings(value, reviewer);

  return { ...config, ...reviewer, ...(proofLevel && { proofLevel }), ...(authentication && { authentication }),
    ...(second && { secondOpinionReviewer: second }), ...(fallbackReviewer && { fallbackReviewer }),
    ...(apiKeyFailover && { apiKeyFailover }) };
}
