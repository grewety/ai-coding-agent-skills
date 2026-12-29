// Local packet budgets. A profile never qualifies a transport.
function profile(timeouts, limits = {}) {
  const timeoutMsByEffort = Object.fromEntries(Object.entries(timeouts).map(([key, seconds]) => [key, seconds * 1000]));
  return { supportedEfforts: Object.keys(timeouts), defaultEffort: "medium", maxAutoEffort: "high",
    timeoutMsByEffort, ...limits };
}

const codex = profile({ low: 180, medium: 600, high: 1200, xhigh: 1800 });
const opus = profile({ low: 120, medium: 300, high: 600, max: 1200 });
const neon = profile({ low: 120, medium: 300, high: 600 });
const profiles = new Map([
  ["codex", new Map([["gpt-6.3-astra", codex], ["gpt-6.2-sol", codex]])],
  ["claude", new Map([["claude-opus-5-6", opus], ["claude-opus-5-5", opus]])],
  ["agy", new Map([["gemini-4-neon", neon], ["gemini-4-carbon", neon]])],
  ["grok", new Map([["grok-build", profile({ medium: 300, high: 900 }, { maxPacketTokens: 180000 })]])],
  ["mcode", new Map([["minimax/MiniMax-M4", profile({ low: 120, medium: 180, high: 300, xhigh: 600, max: 900 },
    { reserveThinkingTokens: 8192 })]])],
]);

export function effortProfile(client, model) {
  const value = profiles.get(client)?.get(model);
  if (!value) throw new Error("Unsupported client/model pair. Pin a qualified effort profile.");
  return structuredClone(value);
}

export function selectEffort({ client, model, effort, task, retry = 0, operatorGrant = false }) {
  const { supportedEfforts, defaultEffort, timeoutMsByEffort, maxAutoEffort, ...limits } = effortProfile(client, model);
  const mechanical = ["mechanical", "docs", "closure"].includes(task);
  const initial = effort ?? (mechanical && supportedEfforts.includes("low") ? "low" : defaultEffort);
  const index = supportedEfforts.indexOf(initial);
  const ceiling = supportedEfforts.indexOf(maxAutoEffort);
  if (index < 0 || !Number.isSafeInteger(retry) || retry < 0 || (initial === "low" && !mechanical) ||
      (index > ceiling && (operatorGrant !== true || retry))) {
    throw new Error("Unsupported effort for this task or missing explicit operator grant");
  }
  const position = retry ? Math.min(index + retry, ceiling) : index;
  const selected = supportedEfforts[position];
  const secondOpinion = retry > 0 && index + retry > ceiling;
  return { client, model, effort: selected, timeoutMs: timeoutMsByEffort[selected], ...limits, secondOpinion,
    escalated_from: retry && !secondOpinion ? supportedEfforts[position - 1] : null,
    reason: secondOpinion ? "second-opinion-required" : retry ? "retry" : "initial" };
}

export const effortLevels = ["low", "medium", "high", "xhigh", "max"];

export function stepEffort(step, retry = 0, policy = {}) {
  const client = ["codex-direct", "codex-app-server"].includes(step.adapter) ? "codex" : step.adapter;
  const task = step.role === "recap" ? "closure" : step.role;
  const selection = selectEffort({ client, model: step.model, effort: step.effort, retry, task });
  if (!policy.effort_max) return selection;
  const permitted = effortLevels.slice(0, effortLevels.indexOf(policy.effort_max) + 1);
  if (permitted.includes(selection.effort)) return selection;
  const { supportedEfforts, maxAutoEffort } = effortProfile(client, step.model);
  const effort = supportedEfforts.slice(0, supportedEfforts.indexOf(maxAutoEffort) + 1)
    .findLast(level => permitted.includes(level));
  if (!effort) throw new Error("No permitted effort");
  const limited = selectEffort({ client, model: step.model, effort, task });
  return { ...limited, secondOpinion: selection.secondOpinion, reason: "policy_clamped",
    requested: selection.effort, effective: effort, source: "policy.json", rule_id: "effort_max" };
}
