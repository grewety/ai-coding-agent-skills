import { stepEffort } from "./effort-profiles.mjs";
import { parseRecordJson } from "./record-io.mjs";

export function requireValid(condition, reason = "Invalid pipeline") {
  if (!condition) throw new Error(reason);
}

export const stages = ["preflight", "implement", "verify_and_review", "fix", "integrate", "recap", "relay"];
const roles = {
  preflight: ["gate"], implement: ["driver"], verify_and_review: ["gate", "review"],
  fix: ["driver"], integrate: [], recap: ["recap"], relay: [],
};
const label = value => typeof value === "string" && /^[a-z][a-z0-9_-]{0,62}$/.test(value);
const bound = (value, max) => Number.isSafeInteger(value) && value > 0 && value <= max;
const array = (value, max = 64) => Array.isArray(value) && value.length <= max;

function shape(value, required, optional = "") {
  const keys = required.split(" ");
  const allowed = keys.concat(optional.split(" ").filter(Boolean));
  requireValid(value && Object.getPrototypeOf(value) === Object.prototype &&
    keys.every(key => Object.hasOwn(value, key)) && Object.keys(value).every(key => allowed.includes(key)),
  "Unexpected or missing schema field");
}

export function validateStep(step, stage) {
  shape(step, "id role adapter timeout readOnly depends_on", "prompt model effort cwd hooks");
  requireValid(label(step.id) && roles[stage].includes(step.role) && bound(step.timeout, 7200000) &&
    step.readOnly === (step.role !== "driver") && array(step.depends_on) && step.depends_on.every(label) &&
    new Set(step.depends_on).size === step.depends_on.length);
  const agents = ["codex", "codex-direct", "codex-app-server", "claude", "agy"];
  if (step.role === "gate") {
    requireValid(step.adapter === "shell" && !["prompt", "model", "effort"].some(k => k in step));
  } else {
    requireValid(agents.includes(step.adapter) && (step.readOnly || step.adapter.startsWith("codex")) &&
      typeof step.prompt === "string" && step.prompt.trim() && step.prompt.length <= 8192 &&
      (step.adapter !== "codex" || !step.readOnly) && !/[{}]/.test(step.prompt.replaceAll(/\{\{(?:change|candidate|round|inputs)\}\}/g, "")) &&
      typeof step.model === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(step.model) &&
      (step.effort === undefined || label(step.effort)), "Invalid agent or prompt");
    stepEffort(step);
  }
  if ("cwd" in step) requireValid(typeof step.cwd === "string" &&
    step.cwd.split("/").every(part => /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(part)), "Unsafe cwd");
  if ("hooks" in step) {
    shape(step.hooks, "before after");
    requireValid(label(step.hooks.before) && label(step.hooks.after));
  }
}

// Resolve defaults outside the serialized graph to preserve approved pipeline hashes.
export function runnerOptions({ max_triage_attempts = 5, stall_timeout_ms, update_policy = "manual" }) {
  requireValid(bound(max_triage_attempts, 20), "Invalid max_triage_attempts");
  requireValid(stall_timeout_ms === undefined || bound(stall_timeout_ms, 7200000), "Invalid stall_timeout_ms");
  requireValid(["manual", "auto", "relevant-only"].includes(update_policy), "Invalid update_policy");
  return { max_triage_attempts, stall_timeout_ms, update_policy };
}

export function compilePipeline(input, locked) {
  const value = Buffer.isBuffer(input) ? parseRecordJson(input) : structuredClone(input);
  shape(value, "schema_version project stages max_review_rounds max_concurrent_by_stage cancel_gates_on_reject",
    "integration_timeout_ms max_triage_attempts stall_timeout_ms update_policy");
  runnerOptions(value);
  requireValid(value.schema_version === 1 && label(value.project) && value.project !== "wiki" &&
    value.cancel_gates_on_reject === true && bound(value.max_review_rounds, 100) &&
    array(value.stages, stages.length) && value.stages.length === stages.length);
  shape(value.max_concurrent_by_stage, stages.join(" "));
  if ("integration_timeout_ms" in value) {
    requireValid(bound(value.integration_timeout_ms, 86400000), "Invalid integration deadline");
  }
  const limits = new Map(Object.entries(value.max_concurrent_by_stage));
  const seen = new Set();
  const conditional = new Set();
  for (const [index, stage] of value.stages.entries()) {
    shape(stage, "name steps");
    const name = stages[index];
    requireValid(stage.name === name && bound(limits.get(name), 32) && array(stage.steps));
    const steps = [];
    for (const entry of stage.steps) {
      const group = Object.hasOwn(entry, "parallel");
      if (group) shape(entry, "parallel");
      const members = group ? entry.parallel : [entry];
      requireValid(array(members) && members.length);
      const pending = new Set(members);
      for (const step of members) {
        validateStep(step, name);
        if (locked != null && step.id.startsWith("policy_")) {
          requireValid(name === "verify_and_review" && locked.has(step.id) &&
            step.depends_on.every(id => locked.has(id)), "Reserved policy step");
        }
      }
      while (pending.size) {
        const ready = [...pending].find(step => step.depends_on.every(id => seen.has(id)));
        requireValid(ready && !seen.has(ready.id), "Duplicate, cyclic or unresolved step");
        requireValid(!ready.depends_on.some(id => conditional.has(id)), "Dependency on optional fix");
        if (name === "fix") conditional.add(ready.id);
        pending.delete(ready);
        seen.add(ready.id);
      }
      steps.push(...members);
    }
    requireValid(steps.length <= 64 && roles[name].every(role => steps.some(step => step.role === role)),
      "Missing required stage role");
    if (["implement", "fix", "recap"].includes(name)) requireValid(steps.length === 1);
  }
  return value;
}

export const frictionKey = value => typeof value === "string" && value.length <= 120 &&
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value);

const line = value => typeof value === "string" && value.trim().length > 0 && value.length <= 4096;
export function validateOutput(role, output) {
  if (role === "review") {
    shape(output, "verdict blocking minor");
    requireValid(["APPROVE", "REQUEST_CHANGES"].includes(output.verdict) &&
      [output.blocking, output.minor].every(items => array(items) && items.every(line)) &&
      (output.verdict !== "APPROVE" || !output.blocking.length), "Invalid verdict");
  } else if (role === "recap") {
    shape(output, "seven_questions spec_drift quirks");
    shape(output.seven_questions, "1 2 3 4 5 6 7");
    requireValid(Object.values(output.seven_questions).every(line) && line(output.spec_drift) && array(output.quirks, 15));
    for (const quirk of output.quirks) {
      shape(quirk, "classification friction_key title summary");
      requireValid(["framework", "project", "governance"].includes(quirk.classification) &&
        frictionKey(quirk.friction_key) && line(quirk.title) && line(quirk.summary));
    }
  } else if (role === "driver") {
    shape(output, "head");
    requireValid(typeof output.head === "string" && /^[0-9a-f]{40}$/.test(output.head));
  } else {
    shape(output, "passed");
    requireValid(role === "gate" && output.passed === true, "Gate failed");
  }
  return output;
}
