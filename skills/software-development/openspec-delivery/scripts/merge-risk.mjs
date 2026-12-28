export function mergeRiskTier(weightedAverage) {
  if (!Number.isFinite(weightedAverage) || weightedAverage < 1) return "high";
  return weightedAverage < 1.5 ? "low" : weightedAverage < 2.25 ? "medium" : "high";
}

const sensitive = new Set([
  "auth", "authn", "authz", "authentication", "authorization", "oauth", "oauth2", "permissions", "permission",
  "secrets", "secret", "credentials", "ci", "workflows", "install", "installer", "installers",
  "setup", "hooks", "hook", "dependencies", "dependency", "deps", "package", "security",
  "yarn", "pnpm", "requirements", "pipfile", "pyproject", "gemfile", "lock", "pom", "go.mod",
  ".npmrc", "npm-shrinkwrap.json", "bun.lockb", "preinstall", "postinstall",
  "go.sum", "cargo", "gradle", "dockerfile", "jenkinsfile", "husky", "githooks",
]);

function impact(paths, radius) {
  if (radius === "large") return [3, "Large blast radius"];
  if (radius === "unknown" || !Array.isArray(paths) || !paths.length) {
    return [3, "Changed paths or blast radius unknown"];
  }
  let flagged = false;
  for (const file of paths) {
    if (typeof file !== "string" || !file.trim() || /[:\x00-\x1f]/.test(file)) return [3, "Invalid path evidence"];
    const parts = file.replaceAll("\\", "/").replace(/^\.\//, "").split("/");
    if (parts.some(part => !part || part !== part.trim() || part === "." || part === "..")) return [3, "Unclear path scope"];
    if (/^\.github\/actions\//i.test(parts.join("/"))) flagged = true;
    for (const part of parts) {
      if (/^\.env(?:\.|$)/i.test(part)) flagged = true;
      // Keep OAuth together while splitting adjacent acronyms and camel-case words.
      const normalized = part.replaceAll("OAuth", "Oauth")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
      if (sensitive.has(normalized) || normalized.split(/[._-]/).some(word => sensitive.has(word))) flagged = true;
    }
  }
  if (radius === "broad") return flagged ? [3, "Broad change to sensitive paths"] : [2, "Broad change"];
  return flagged ? [2, "Localized change to sensitive paths"] : [1, "Localized change to ordinary paths"];
}

function coverage(evidence, checks) {
  const missing = Object.entries(checks).filter(([key]) => evidence?.[key] !== true).map(([, label]) => label);
  if (!missing.length) return [1, "Reported complete for " + Object.values(checks).join(", ")];
  return [missing.length === Object.keys(checks).length ? 3 : 2, "Missing or unknown for " + missing.join(", ")];
}

function alignment(value) {
  if (value === "verified") return [1, "Spec or Goal Contract fidelity reported without drift"];
  if (value === "partial" || value === "uncertain") return [2, "Alignment only partially established"];
  return [3, value === "drift" ? "Material drift reported" : "Alignment evidence unknown"];
}

export function assessMergeRisk(input) {
  const observations = input ?? {};
  const blastRadius = ["localized", "broad", "large"].includes(observations.blastRadius)
    ? observations.blastRadius : "unknown";
  const door = ["two-way", "coordinated", "partial", "one-way"].includes(observations.door)
    ? observations.door : "unknown";
  const rollback = door === "two-way" ? [1, "Clean revert available"] :
    door === "one-way" ? [3, "Irreversible change"] :
    door === "unknown" ? [3, "Reversibility unknown"] : [2, "Rollback is " + door];
  const rows = [
    ["Impact", 2, impact(observations.changedPaths, blastRadius)],
    ["Verification", 2, coverage(observations.verification, {
      tests: "tests", gates: "gates", independentReview: "independent review",
    })],
    ["Rollback cost", 1.5, rollback],
    ["Error detection", 1, coverage(observations.detection, {
      tests: "tests", staticChecks: "static checks", guardrails: "guardrails or observability",
    })],
    ["Alignment", 1, alignment(observations.alignment)],
  ];
  const dimensions = rows.map(([label, weight, [score, reason]]) => ({ label, weight, score, reason }));
  const total = dimensions.reduce((sum, item) => sum + item.score * item.weight, 0);
  const tier = mergeRiskTier(total / 7.5);
  const summaryLines = [
    "Merge risk is " + tier + " (advisory, based on supplied observations only).",
    ...dimensions.map(({ label, reason }) => "- " + label + " — " + reason),
  ];
  return { tier, dimensions, door, blastRadius, summaryLines };
}

export function candidateRisk(input, head) {
  if (input.mergeRiskInput === undefined) return {};
  const current = typeof head === "string" && /^[0-9a-f]{40}$/i.test(head) && input.mergeRiskInput?.head === head;
  const assessment = assessMergeRisk(current ? input.mergeRiskInput : {});
  if (!current) assessment.summaryLines.push("Evidence ignored because the candidate head is missing or differs.");
  return { mergeRisk: { head, ...assessment }, prSummary: assessment.summaryLines.join("\n") };
}
