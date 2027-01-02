import { spawnSync } from "node:child_process";
import { localWikiBindings } from "./wiki.mjs";
import { readBindings, resolveStore } from "./scaffold-paths.mjs";
import { lstatSync, opendirSync } from "node:fs";
import path from "node:path";
import {
  atomicWrite, generateChangeId, git, lanes, parseFrontmatter, pitfallsPath, projectNames, readText,
  readBoundedRegular, safeVaultPath, sha256Hex, slugPattern, validChangeId, withLock,
} from "./lib.mjs";
import { assertContainedPath, privateRecordsRoot, readPrivateJson } from "./record-io.mjs";
import { projectFile, readLaneBriefs } from "./wiki-briefs.mjs";
import { clockSkew, portfolioCheckouts, portfolioClock, portfolioState } from "./wiki-portfolio.mjs";
import { canonicalCheckoutRoot } from "./wiki-runtime.mjs";
import { planWave } from "./wiki-wave.mjs";
import { countActivePitfalls } from "./wiki-pitfalls.mjs";
import { readRecentRecaps } from "./wiki-wave-recap.mjs";

const day = 86_400_000;
const limitBytes = 1024 * 1024;
const defaultHeadroom = { "skill-files": 46, "script-bytes": 50_000, "spec-bytes": 45_000,
  "skill-md-bytes": 20_400, "skill-md-lines": 500, "pitfalls-count": 13 };
const defaultHeadroomMaxima = { "skill-files": 150, "script-bytes": 120_000, "spec-bytes": 100_000,
  "skill-md-bytes": 24_000, "skill-md-lines": 500 };
export const vaultWriteNextAction = "Review and commit the vault changes before the next heartbeat, or run write commands in a linked vault worktree to keep the primary checkout clean.";
const operationalFriction = ["receipt_retry", "cli_error", "schema_error", "shell_startup_race",
  "headroom_near_miss", "overlap_collision"];
const metrics = {
  "main-ci": ["failed-runs", "runs"],
  security: ["open-findings", "findings"],
  "ci-wall-time": ["ci-wall-time", "seconds"],
  "flaky-tests": ["flaky-tests", "tests"],
  "skill-files": ["skill-files", "files"],
  "skill-md-bytes": ["skill-md-bytes", "bytes"],
  "skill-md-lines": ["skill-md-lines", "lines"],
  "reviewer-chars": ["reviewer-chars", "characters"],
  "script-bytes": ["script-bytes", "bytes"],
  "spec-bytes": ["spec-bytes", "bytes"],
  "pitfalls-count": ["pitfalls-count", "entries"],
  friction: ["friction-events", "events"],
};
const signalKinds = ["main-ci", "security", "ci-wall-time", "flaky-tests"];
const args = {
  heartbeat: ["online", "propose-later", "max-proposals", "pause-file", "max-drivers"],
  "portfolio-digest": ["period", "since", "write"],
};
export const observationArgs = Object.fromEntries(Object.values(args).flat().filter((key) => key !== "max-drivers")
  .map((key) => [key, { type: ["online", "propose-later", "write"].includes(key) ? "boolean" : "string" }]));

export function validateObservationArgs(command, optionNames, positionals) {
  const common = ["root", "project", "all-projects", "records-root", "now", "json"];
  if (positionals.length !== 1 || optionNames.some((key) => ![...common, ...args[command]].includes(key))) {
    throw new Error(`Unsupported ${command} arguments. Use --help for usage.`);
  }
}

export function observationClock(value) {
  const now = portfolioClock(value);
  if (now > Date.now()) throw new Error("--now cannot be in the future");
  return now;
}

export function managedProjects(vault, { project, "all-projects": all }) {
  const registered = projectNames(vault).filter((name) => name !== "wiki");
  if (all && project !== undefined || project !== undefined && !registered.includes(project)) {
    throw new Error("Select --all-projects or one registered managed --project");
  }
  return { registered, projects: project === undefined ? registered : [project] };
}

export function readObservationEvidence(root, project, now, { liveGovernance = false, realClock = false } = {}) {
  const record = readPrivateJson(assertContainedPath(root, `portfolio-${project}-signals.json`), limitBytes);
  if (record === undefined) return { signals: [], pending: [], headroom: {} };
  const at = typeof record?.updated_at === "string" ? portfolioClock(record.updated_at) : Infinity;
  if (record?.schema_version !== 1 || record.project !== project || at > Date.now() + clockSkew ||
      !Array.isArray(record.signals) || !Array.isArray(record.pending)) throw new Error("Invalid observation record");
  const signals = normalizeEvidence(record.signals);
  const pendingCounts = new Map();
  for (const { kind, count } of record.pending) {
    if (!["decision-card", "halt"].includes(kind) || !Number.isSafeInteger(count) || count < 0) {
      throw new Error("Invalid pending observation");
    }
    const total = (pendingCounts.get(kind) ?? 0) + count;
    if (!Number.isSafeInteger(total)) throw new Error("Invalid pending total");
    pendingCounts.set(kind, total);
  }
  const pending = [...pendingCounts].sort().map(([kind, count]) => ({ kind, count }));
  const overrides = headroomOverrides(Object.hasOwn(record, "headroom_thresholds") ? record.headroom_thresholds : {});
  const through = realClock ? now + clockSkew : now;
  return {
    signals: at <= through ? signals : [],
    pending: liveGovernance || at <= through ? pending : [],
    headroom: overrides,
  };
}

function normalizeEvidence(rows) {
  if (!Array.isArray(rows) || rows.length > 1000) throw new Error("Invalid signal list");
  return rows.map(({ kind, key, baseline, target }) => {
    if (!signalKinds.includes(kind) || typeof key !== "string" || !key.trim() || key.length > 240 ||
        !validMeasurement(baseline, target)) throw new Error("Invalid signal measurement");
    return { kind, key, baseline, target };
  });
}

function validMeasurement(baseline, target) {
  return Number.isFinite(baseline) && Number.isFinite(target) && baseline >= 0 && target >= 0;
}

function onlineMainCi({ repository, host }) {
  const result = spawnSync("gh", ["run", "list", "--repo", `${host}/${repository}`, "--branch", "main",
    "--limit", "50", "--json", "workflowName,conclusion,status"], {
    encoding: "utf8", timeout: 5000, maxBuffer: limitBytes, windowsHide: true,
    env: { ...process.env, GH_PROMPT_DISABLED: "1" },
  });
  if (result.status !== 0 || result.error) throw new Error("Main CI observation failed");
  const rows = JSON.parse(result.stdout);
  if (!Array.isArray(rows)) throw new Error("Invalid main CI observation");
  const latest = new Map();
  for (const row of rows) {
    if (row.status === "completed" && !latest.has(row.workflowName)) latest.set(row.workflowName, row.conclusion);
  }
  return [...latest].filter(([, conclusion]) => conclusion === "failure")
    .map(([key]) => ({ kind: "main-ci", key, baseline: 1, target: 0 }));
}

const limitsPath = "scripts/limits.json";
const reviewerPackage = "autonomous-implementation-review";
const packagePath = /^(skills\/(?:[^/]+\/)*?[^/]+)\/(SKILL\.md|(?:scripts|references|assets|templates|examples)\/.+)$/;
const specPath = /^openspec\/specs\/.+\/spec\.md$/;
const legacyRootScriptPath = /^scripts\/[^/]+\.mjs$/;
const rootScriptPath = /^scripts\/(?:.+\/)?[^/]+\.(?:[cm]?js|[cm]?ts|jsx|tsx|py|sh|ps1|rb|cmd|bat)$/i;
const legacyLimitKeys = ["expandedPackages", "defaultPackageFileMax", "defaultScriptWarnBytes", "defaultScriptMaxBytes",
  "reviewerSkillMaxChars", "reviewerSkillWarnChars", "reviewerDistributionMaxChars"];
const liveLimitKeys = new Set(["ciBlacksmithJobMaxSeconds", "ciBlacksmithWallWarnMs", "ciBlacksmithWallMaxMs",
  "agentsRootMaxBytes", "agentsRootTargetBytes", "agentsChainMaxBytes", "agentsChainWarnBytes",
  "agentsSiblingMaxBytes", "skillMdMaxBytes", "skillMdWarnBytes", "skillMdMaxLines", "specMaxBytes",
  "specWarnBytes", "scriptMaxBytes", "scriptMaxLines", "scriptWarnBytes", "scriptInspectionMaxBytes",
  "cleanupScanThresholdMs", "packageFileMax", "packageFileWarn", "readmeWarnBytes", "readmeMaxBytes",
  "readmeMaxLines"]);
const limitsPairs = [
  ["packageFileWarn", "packageFileMax"], ["scriptWarnBytes", "scriptMaxBytes"],
  ["skillMdWarnBytes", "skillMdMaxBytes"], ["skillMdMaxLines", "skillMdMaxLines"],
  ["specWarnBytes", "specMaxBytes"],
];
const positiveInt = value => Number.isSafeInteger(value) && value > 0;
const byText = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function headroomOverrides(overrides) {
  if (!overrides || typeof overrides !== "object" || Array.isArray(overrides) ||
      Object.entries(overrides).some(([kind, value]) => !Object.hasOwn(defaultHeadroom, kind) || !positiveInt(value))) {
    throw new Error("Invalid headroom thresholds");
  }
  return overrides;
}

function readLimits(bytes) {
  const limits = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (!limits || typeof limits !== "object" || Array.isArray(limits) ||
      legacyLimitKeys.some(key => Object.hasOwn(limits, key)) ||
      Object.keys(limits).some(key => !liveLimitKeys.has(key)) ||
      limitsPairs.some(([warn, max]) => !positiveInt(limits[warn]) || !positiveInt(limits[max]) || limits[warn] > limits[max]) ||
      !positiveInt(limits.scriptMaxLines) || limits.scriptInspectionMaxBytes !== limits.scriptMaxBytes) throw new Error("Invalid headroom policy");
  return limits;
}

function readHistoricalLimits(bytes) {
  const limits = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (!limits || typeof limits !== "object" || Array.isArray(limits)) throw new Error("Invalid historical policy");
  const legacy = legacyLimitKeys.some(key => Object.hasOwn(limits, key));
  if (legacy && (!Array.isArray(limits.expandedPackages) || limits.expandedPackages.some(name => typeof name !== "string") ||
      [["packageFileWarn", "packageFileMax"], ["packageFileWarn", "defaultPackageFileMax"],
        ["scriptWarnBytes", "scriptMaxBytes"], ["defaultScriptWarnBytes", "defaultScriptMaxBytes"],
        ["skillMdWarnBytes", "skillMdMaxBytes"], ["skillMdMaxLines", "skillMdMaxLines"],
        ["reviewerSkillWarnChars", "reviewerSkillMaxChars"], ["specWarnBytes", "specMaxBytes"]].some(([warn, max]) => !positiveInt(limits[warn]) ||
          !positiveInt(limits[max]) || limits[warn] > limits[max]))) throw new Error("Invalid historical policy");
  if (!legacy) readLimits(bytes);
  return limits;
}

function checkoutHeadroomPolicy(root) {
  try {
    const file = safeVaultPath(root, limitsPath);
    if (!lstatSync(file, { throwIfNoEntry: false })) return { source: "defaults" };
    const tracked = git(root, ["ls-files", "--stage", "--", limitsPath]).stdout.trimEnd();
    if (!/^100(?:644|755) [a-f0-9]+ 0\tscripts\/limits\.json$/.test(tracked)) throw new Error("Untracked headroom policy");
    const bytes = readBoundedRegular(file, 64 * 1024);
    return { source: "repository", limits: readLimits(bytes), sha256: sha256Hex(bytes) };
  } catch {
    return { source: "unavailable" };
  }
}

function thresholdKeys(kind, key, limits) {
  const skill = packagePath.exec(kind === "skill-files" ? key + "/SKILL.md" : key);
  const skillDocument = skill?.[2] === "SKILL.md";
  const reviewer = skill && path.posix.basename(skill[1]) === reviewerPackage;
  const legacy = legacyLimitKeys.some(key => Object.hasOwn(limits ?? {}, key));
  const expanded = legacy && skill && limits.expandedPackages.includes(path.posix.basename(skill[1]));
  switch (kind) {
    case "skill-files":
      if (!skill) return null;
      return legacy && !expanded ? ["packageFileWarn", "defaultPackageFileMax"] : limitsPairs[0];
    case "script-bytes":
      if (legacy && legacyRootScriptPath.test(key)) return ["defaultScriptWarnBytes", null];
      if (!legacy && rootScriptPath.test(key)) return limitsPairs[1];
      if (!skill) return null;
      if (!legacy) return /(?:^|\/)scripts\//.test(skill[2]) ? limitsPairs[1] : null;
      if (!skill[2].startsWith("scripts/")) return null;
      if (expanded) return limitsPairs[1];
      return key.endsWith(".mjs") ? ["defaultScriptWarnBytes", "defaultScriptMaxBytes"] : null;
    case "skill-md-bytes": return skillDocument ? limitsPairs[2] : null;
    case "skill-md-lines": return skillDocument ? limitsPairs[3] : null;
    case "reviewer-chars":
      return legacy && reviewer && (skillDocument || skill[2] === "references/terminal-adapters.md#herdr")
        ? ["reviewerSkillWarnChars", "reviewerSkillMaxChars"] : null;
    case "spec-bytes": return specPath.test(key) ? limitsPairs[4] : null;
    case "pitfalls-count": return key === pitfallsPath ? [null, null] : null;
    default: return null;
  }
}

function classifyHeadroom(policy, overrides, { kind, key, value }) {
  const keys = thresholdKeys(kind, key, policy.limits);
  if (!keys || !Number.isSafeInteger(value) || value < 0) throw new Error("Invalid headroom measurement");
  const [warningKey, maximumKey] = keys;
  const override = Object.hasOwn(overrides, kind);
  const defaults = policy.source === "defaults" || kind === "pitfalls-count";
  const warning = override ? overrides[kind] : defaults ? defaultHeadroom[kind] : policy.limits?.[warningKey];
  const maximum = policy.source === "defaults" ? defaultHeadroomMaxima[kind] ?? null :
    maximumKey === null ? null : policy.limits?.[maximumKey] ?? null;
  if (warning === undefined) return null;
  return { warning, maximum, source: override ? "override" : defaults ? "defaults" : policy.source,
    severity: maximum !== null && value > maximum ? "over-limit" : value >= warning ? "warning" : "clear" };
}

function headroomSignals(root, overrides, storeRoot) {
  const tracked = git(root, ["ls-files", "-z", "--", "skills/", "scripts/", "openspec/specs/", pitfallsPath]).stdout
    .split("\0").filter(Boolean);
  const policy = checkoutHeadroomPolicy(root);
  const packages = new Map(tracked.filter(key => packagePath.exec(key)?.[2] === "SKILL.md")
    .map(key => [path.posix.dirname(key), 0]));
  const signals = [];
  const crossing = (kind, key, baseline) => {
    const headroom = classifyHeadroom(policy, overrides, { kind, key, value: baseline });
    if (headroom && headroom.severity !== "clear") signals.push({
      kind, key, baseline, headroom, target: Math.ceil(headroom.warning * 0.85) - 1,
    });
  };
  if (storeRoot) {
    let entries = 0;
    const visit = (relative, depth) => {
      if (depth > 8) throw new Error("External spec depth limit exceeded");
      const dir = safeVaultPath(storeRoot, relative);
      if (!lstatSync(dir, { throwIfNoEntry: false })) return;
      const handle = opendirSync(dir);
      try {
        for (let entry; (entry = handle.readSync());) {
          if (++entries > 2000) throw new Error("External spec entry limit exceeded");
          const name = relative + "/" + entry.name;
          if (entry.isSymbolicLink()) throw new Error("Linked external spec path");
          if (entry.isDirectory()) visit(name, depth + 1);
          else if (entry.name === "spec.md" && entry.isFile() && specPath.test(name)) {
            crossing("spec-bytes", name, lstatSync(safeVaultPath(storeRoot, name)).size);
          }
        }
      } finally {
        handle.closeSync();
      }
    };
    visit("openspec/specs", 0);
  }
  for (const relative of tracked) {
    const skill = packagePath.exec(relative);
    const inPackage = skill && packages.has(skill[1]);
    if (inPackage) packages.set(skill[1], packages.get(skill[1]) + 1);
    const script = rootScriptPath.test(relative) || inPackage && thresholdKeys("script-bytes", relative, policy.limits);
    const spec = !storeRoot && specPath.test(relative);
    const doc = inPackage && skill[2] === "SKILL.md";
    const adapters = policy.limits && inPackage && path.posix.basename(skill[1]) === reviewerPackage &&
      skill[2] === "references/terminal-adapters.md";
    if (!script && !spec && !doc && !adapters && relative !== pitfallsPath) continue;
    if (relative.includes("\\")) throw new Error("Invalid tracked path");
    const file = safeVaultPath(root, relative);
    const stat = lstatSync(file);
    if (!stat.isFile()) throw new Error("Invalid tracked file");
    if (adapters) {
      const text = readBoundedRegular(file, limitBytes).toString("utf8");
      if (!/<a id="herdr"><\/a>[\s\S]*?<a id="openspec"><\/a>/.test(text)) throw new Error("Missing bounded Herdr section");
    }
    if (script) crossing("script-bytes", relative, stat.size);
    if (spec) crossing("spec-bytes", relative, stat.size);
    if (relative === pitfallsPath) crossing("pitfalls-count", relative, countActivePitfalls(root));
    if (doc) {
      const text = readBoundedRegular(file, limitBytes).toString("utf8");
      crossing("skill-md-bytes", relative, stat.size);
      crossing("skill-md-lines", relative, text.split(/\r\n?|\n/).length - Number(!text || /[\r\n]$/.test(text)));
    }
  }
  for (const [skill, count] of packages) crossing("skill-files", skill, count);
  const { source, sha256 } = policy;
  return { signals, status: { source, ...(sha256 && { sha256 }),
    ...(source === "defaults" && { defaults: defaultHeadroom, defaultMaxima: defaultHeadroomMaxima }),
    ...(Object.keys(overrides).length && { overrides }) } };
}

function frictionSignals(recaps) {
  return operationalFriction.flatMap((kind) => {
    const counts = recaps.map(({ headroom, friction }) => {
      if (kind !== "headroom_near_miss") return friction?.status === "measured" ? friction.counts?.[kind] : 0;
      if (headroom?.status !== "measured" || !candidatePattern.test(headroom.candidate ?? "") ||
        !digestPattern.test(headroom.evidence?.candidate_check?.sha256 ?? "") ||
        !Array.isArray(headroom.measurements)) return 0;
      return headroom.measurements.filter(row => row?.severity === "warning").length;
    })
      .filter((count) => Number.isSafeInteger(count) && count > 0);
    return counts.length >= 2 ? [{ kind: "friction", key: kind, baseline: counts.reduce((sum, count) => sum + count, 0), target: 0 }] : [];
  });
}

const digestPattern = /^[a-f0-9]{64}$/;
const candidatePattern = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const measurementKey = /^[a-zA-Z0-9_.#/-]{1,240}$/;

function pinnedBytes(pin, read) {
  if (!digestPattern.test(pin?.sha256 ?? "")) throw new Error("Missing headroom digest");
  const bytes = read(pin.source);
  if (sha256Hex(bytes) !== pin.sha256) throw new Error("Headroom digest mismatch");
  return bytes;
}

function verifyGateCap(report, check, row, policy) {
  // The gate uses repository limits even when the capture has project overrides.
  const { warning, maximum, severity } = classifyHeadroom(policy, {}, row);
  const prefix = row.key + ": ";
  const capped = `${row.value}/${maximum} ${row.unit}`;
  const bare = `${row.value} bytes (headroom warning at ${warning})`;
  const warningTexts = check === "packages" ? [capped] : [bare];
  if (!policy.limits.expandedPackages) {
    if (check === "packages") {
      warningTexts[0] = `${capped} (headroom warning at ${warning}; consider splitting by domain)`;
    } else {
      // Retain exact pre-advice captures alongside the current diagnostic.
      const advice = row.kind === "spec-bytes" ? "consider splitting the capability by domain" : "consider splitting by domain";
      warningTexts.push(`${bare}; ${advice}`);
    }
  }
  for (const [findings, expected, messages] of [
    [report.warnings, severity === "warning", warningTexts],
    [report.failures, severity === "over-limit", [capped]],
  ]) {
    const matches = findings.filter(item => item.check === check && item.message.startsWith(prefix) &&
      /^\d+(?:\/\d+)? (?:bytes|characters)(?: |$)/.test(item.message.slice(prefix.length)));
    if (matches.length !== Number(expected) || expected && !messages.includes(matches[0].message.slice(prefix.length))) {
      throw new Error("Gate cap measurement not verified");
    }
  }
}

function observeGateRow(report, row, change, policy) {
  const checkName = row.projected ? "archive_projection" :
    row.kind === "spec-bytes" || rootScriptPath.test(row.key) ? "byte_caps" : "packages";
  const checks = report.checks.filter(({ name }) => name === checkName);
  if (checks.length !== 1 || !["passed", "failed"].includes(checks[0].status)) throw new Error("Missing headroom gate");
  const { details } = checks[0];
  if (row.projected) {
    if (row.kind !== "spec-bytes" || !details?.some(item =>
      item.change === change && item.spec === row.key && item.projectedBytes === row.value)) throw new Error("Projection not verified");
    return;
  }
  if (row.kind === "script-bytes" || row.kind === "spec-bytes" || row.key.endsWith("#herdr")) {
    verifyGateCap(report, checkName, row, policy);
    return;
  }
  const field = { "skill-files": "files", "skill-md-bytes": "skillBytes", "skill-md-lines": "skillMdLines",
    "reviewer-chars": "skillChars" }[row.kind];
  const packageName = path.posix.basename(row.kind === "skill-files" ? row.key : path.posix.dirname(row.key));
  if (!details?.some(item => item.skill === packageName && item[field] === row.value)) throw new Error("Package measurement not verified");
}

export function auditCandidateHeadroom(record, read) {
  const pin = record.candidate_headroom;
  if (pin === undefined) return { status: "unavailable", reason: "missing" };
  try {
    if (!validChangeId(pin.change_id) || !candidatePattern.test(pin.candidate ?? "")) throw new Error("Missing candidate identity");
    const content = JSON.parse(pinnedBytes(pin, read));
    const capture = JSON.parse(pinnedBytes(content.candidate_check, read));
    const sameIdentity = value => value?.schema_version === 1 && value.project === record.project &&
      value.wave_id === record.wave_id && value.change_id === pin.change_id && value.candidate === pin.candidate;
    if (!sameIdentity(content) || !sameIdentity(capture) || capture.policy_sha256 !== content.policy?.sha256) {
      throw new Error("Candidate headroom identity mismatch");
    }
    const policy = { source: "repository", limits: readHistoricalLimits(pinnedBytes(content.policy, read)) };
    const overrides = headroomOverrides(capture.headroom_thresholds ?? {});
    const report = JSON.parse(pinnedBytes(capture.report, read));
    if (typeof report?.ok !== "boolean" || !Array.isArray(report.checks) || !Array.isArray(capture.measurements) ||
        capture.measurements.length > 2000) throw new Error("Invalid candidate headroom capture");
    const seen = new Set();
    const observations = capture.measurements.map(row => {
      if (typeof row?.kind !== "string" || !Object.hasOwn(metrics, row.kind) || row.kind === "pitfalls-count" ||
          typeof row.key !== "string" || !measurementKey.test(row.key) ||
          row.key.split("/").some(part => !part || part === "." || part === "..") ||
          metrics[row.kind][1] !== row.unit ||
          row.projected !== undefined && typeof row.projected !== "boolean") throw new Error("Invalid candidate measurement");
      const { kind, key, value, unit } = row;
      const projected = row.projected === true;
      const id = JSON.stringify([kind, key, projected]);
      if (seen.has(id)) throw new Error("Duplicate candidate measurement");
      seen.add(id);
      const result = classifyHeadroom(policy, overrides, row);
      if (!result) throw new Error("Missing candidate thresholds");
      observeGateRow(report, row, pin.change_id, policy);
      return { kind, key, value, unit, ...(projected && { projected }), ...result };
    }).sort((a, b) => byText(a.kind, b.kind) || byText(a.key, b.key) || Number(!!a.projected) - Number(!!b.projected));
    const requiredKinds = policy.limits.expandedPackages ? ["script-bytes", "spec-bytes"] :
      ["skill-files", "script-bytes", "spec-bytes", "skill-md-bytes", "skill-md-lines"];
    const coverage = { required: requiredKinds, observed: requiredKinds.filter(kind => observations.some(row => row.kind === kind)) };
    coverage.complete = coverage.observed.length === coverage.required.length;
    return { status: "measured", change_id: pin.change_id, candidate: pin.candidate,
      evidence: { source: pin.source, sha256: pin.sha256,
        candidate_check: { source: content.candidate_check.source, sha256: content.candidate_check.sha256 },
        policy: { source: content.policy.source, sha256: content.policy.sha256 } },
      coverage, measurements: observations };
  } catch {
    return { status: "unavailable", reason: "unverified" };
  }
}

function signal(project, { kind, key, baseline, target, headroom }, now) {
  const [metric, unit] = metrics[kind];
  const normalized = key.trim().toLowerCase().replace(/\s+/g, " ");
  const fingerprint = sha256Hex(JSON.stringify([kind, normalized]));
  const slug = `signal-${kind}-${fingerprint.slice(0, 20)}`;
  const delta = baseline - target;
  const score = delta > 0 ? delta / baseline : 0;
  return { project, kind, signal_key: fingerprint, slug, ...(headroom && { headroom }),
    ...(kind === "friction" && { previous_slug: `wave-${normalized.replaceAll("_", "-")}` }),
    change_id: generateChangeId(slug, now, Buffer.from(fingerprint.slice(0, 20), "hex")),
    gate: kind === "security" ? "human-required" : "full-delivery",
    roi_metric: { metric, baseline, target, delta, unit, score } };
}

function roiFloor(data) {
  if (!Object.hasOwn(data, "roi_floor")) return 0.1;
  if (!/^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(data.roi_floor) || !(Number(data.roi_floor) > 0)) {
    throw new Error("Invalid ROI floor");
  }
  return Number(data.roi_floor);
}

function unseen(vault, project, items, circuit) {
  const briefs = lanes.flatMap((lane) => readLaneBriefs(vault, project, lane, { includeInvalid: true }));
  if (briefs.some(({ invalid }) => invalid)) throw new Error("Unreadable active brief");
  const fingerprints = new Set(briefs.map(({ data }) => data.signal_key?.trim().toLowerCase()));
  const slugs = new Set(briefs.flatMap(({ file, data }) => [
    data.slug?.trim().toLowerCase(), path.basename(file, ".md").replace(/-[0-9a-z]{26}$/i, "").toLowerCase(),
  ]));
  for (const [id, status] of Object.entries(circuit.briefs ?? {})) {
    if (status.quarantined) slugs.add(id.slice(0, -27));
  }
  return items.filter(({ signal_key: key, slug, previous_slug }) => {
    if (fingerprints.has(key) || slugs.has(slug) || (previous_slug && slugs.has(previous_slug))) return false;
    fingerprints.add(key);
    return true;
  });
}

function laterText(item, date) {
  const fields = {
    title: `Improvement signal — ${item.kind}`, type: "brief", project: item.project, slug: item.slug,
    change_id: item.change_id, github_issue: "null", lane: "later", status: "brief", track: "loop-improvement",
    scope_specs: "none",
    gate: item.gate, signal_key: item.signal_key, roi_metric: JSON.stringify(item.roi_metric), updated: date,
  };
  return ["---", ...Object.entries(fields).map(([key, value]) => `${key}: ${value}`), "---", "",
    "# Improvement signal", "", "Verify the measurement and define scope before promotion.",
    "Keep the change only if the measured target is met and verification shows no regression.", ""].join("\n");
}

function pauseReason(file) {
  try { return lstatSync(file, { throwIfNoEntry: false }) ? "pause-file" : null; }
  catch { return "pause-unavailable"; }
}

export function heartbeat(root, options = {}, providers = {}) {
  const records = options["records-root"] ?? process.env.RECORDS_ROOT;
  const result = { schema_version: 1, action: "noop", reason: "idle", signals: [], proposed: [],
    halts: [], selected: [], projects: [] };
  const halt = (reason) => ({ ...result, action: "halt", reason });
  // Check the kill switch before inspecting Git, clocks, ledgers or providers.
  const pauseFiles = [records && path.join(records, "wave-train.pause"), options["pause-file"]]
    .filter(Boolean).map((file) => path.resolve(file));
  const paused = () => {
    const reasons = pauseFiles.map(pauseReason);
    return reasons.includes("pause-file") ? "pause-file" : reasons.find(Boolean);
  };
  const initialPause = paused();
  if (initialPause) return halt(initialPause);
  const vault = canonicalCheckoutRoot(root);
  const { registered, projects } = managedProjects(vault, options);
  result.projects = projects;
  const now = observationClock(options.now);
  const date = new Date(now).toISOString();
  const cap = Number(options["max-proposals"] ?? 3);
  if (!/^\d+$/.test(options["max-proposals"] ?? "3") || !Number.isSafeInteger(cap)) throw new Error("Invalid --max-proposals");
  if (options["max-proposals"] !== undefined && !options["propose-later"]) throw new Error("--max-proposals requires --propose-later");
  const drivers = String(options["max-drivers"] ?? 3);
  if (!/^[1-9]\d*$/.test(drivers) || !Number.isSafeInteger(Number(drivers))) throw new Error("Invalid --max-drivers");
  if (!projects.length) return result;
  const checkouts = new Map();
  let bindings;
  let failed;
  try { failed = portfolioCheckouts(vault, projects, checkouts, { unscopedFallback: registered.length === 1 }); }
  catch { return halt("dirty-or-unverified-wiki-checkout"); }
  let recordsRoot;
  try { recordsRoot = privateRecordsRoot(records); }
  catch { return halt("records-unavailable"); }
  const ledgerOptions = { validatedRoot: true, strictClock: true };
  const state = portfolioState(recordsRoot, projects, options.now, ledgerOptions);
  const inputs = new Map();
  const block = (project, reason, change_id) => result.halts.push({ project, reason, ...(change_id && { change_id }) });
  const governanceReason = "pending-governance";
  const hasGovernanceStop = () => result.halts.some(({ reason }) => reason === governanceReason);
  const currentEvidence = (project) => readObservationEvidence(recordsRoot, project, now, {
    liveGovernance: true, realClock: options.now === undefined,
  });
  const governanceBlocked = (project, evidence) => {
    const pending = evidence.pending.filter(({ count }) => count > 0);
    if (pending.length) result.halts.push({ project, reason: governanceReason, pending });
    return pending.length > 0;
  };
  const governanceClear = (project) => {
    try { return !governanceBlocked(project, currentEvidence(project)); }
    catch {
      block(project, "corrupt-state");
      return false;
    }
  };
  for (const project of projects) {
    const { budget, circuit } = state.get(project);
    if (failed.has(project)) {
      block(project, "dirty-or-unverified-checkout");
      continue;
    }
    try {
      const evidence = currentEvidence(project);
      if (governanceBlocked(project, evidence)) continue;
      if (budget.error || circuit.error) block(project, "corrupt-state");
      else if (budget.paused) block(project, "budget-paused");
      else if (circuit.project.quarantined) block(project, "circuit-open");
      else {
        const { data } = parseFrontmatter(readText(projectFile(vault, project, "PROJECT.md")));
        bindings ??= readBindings(localWikiBindings(vault));
        const binding = bindings.find(entry => entry.project_key === project);
        const store = resolveStore(vault, data, binding, providers.listStores);
        inputs.set(project, { floor: roiFloor(data), evidence, store });
      }
    } catch { block(project, "corrupt-state"); }
  }
  const allBlocked = () => {
    if (hasGovernanceStop()) return halt(governanceReason);
    const reasons = new Set(result.halts.map(({ reason }) => reason));
    return halt(reasons.size === 1 ? result.halts[0].reason : "all-projects-blocked");
  };
  if (!inputs.size) return allBlocked();
  let activeDrivers = 0;
  try {
    for (const project of registered) activeDrivers += readLaneBriefs(vault, project, "now", { includeInvalid: true }).length;
  } catch { return halt("unverified-driver-capacity"); }
  const plan = planWave(vault, { portfolio: true, maxDrivers: drivers, listStores: providers.listStores,
    heartbeat: { projects: [...inputs.keys()], activeDrivers, state } });
  const blockedNext = new Set();
  for (const { brief, blockers } of plan.excluded) {
    for (const { type } of blockers) block(brief.project, type, brief.changeId);
    if (blockers.some(({ type }) => ["brief_quarantined", "main_ci_broken", "lane_check_failed"].includes(type))) {
      blockedNext.add(brief.project);
    }
  }
  if (plan.recommendation.briefs.length) {
    const latePause = paused();
    if (latePause) return halt(latePause);
    const clear = new Set([...new Set(plan.recommendation.briefs.map(({ project }) => project))].filter(governanceClear));
    const selected = plan.recommendation.briefs.filter(({ project }) => clear.has(project));
    if (!selected.length) return allBlocked();
    return { ...result, action: "dispatch", reason: "eligible-next-briefs",
      rationale: plan.recommendation.reason, selected };
  }
  if (hasGovernanceStop()) return halt(governanceReason);
  for (const project of inputs.keys()) {
    if (state.get(project).circuit.main_ci?.broken) {
      blockedNext.add(project);
      block(project, "main_ci_broken");
    }
  }
  if ([...inputs.keys()].every((project) => blockedNext.has(project))) return allBlocked();
  const eligible = [];
  let harvestedProjects = 0;
  for (const [project, { floor, evidence, store }] of inputs) {
    if (blockedNext.has(project)) continue;
    try {
      const checkout = checkouts.get(project);
      const recaps = readRecentRecaps(vault, project, now - 30 * day, now);
      const telemetry = recaps.flatMap(({ signals }) => signals ?? []);
      const local = providers.local ? normalizeEvidence(providers.local({ project, now })) : [];
      const online = options.online ? normalizeEvidence((providers.online ?? onlineMainCi)(checkout)) : [];
      const retained = [...evidence.signals, ...normalizeEvidence(telemetry), ...local];
      const measured = headroomSignals(checkout.root, evidence.headroom, store.openspecStoreRoot);
      (result.headroom ??= []).push({ project, ...measured.status });
      const rows = [...online, ...retained.filter(({ kind }) => !options.online || kind !== "main-ci"),
        ...measured.signals, ...frictionSignals(recaps)];
      const current = new Map();
      for (const row of rows) {
        const item = signal(project, row, now);
        if (!current.has(item.signal_key)) current.set(item.signal_key, item);
      }
      const ranked = [...current.values()]
        .sort((a, b) => b.roi_metric.score - a.roi_metric.score || a.signal_key.localeCompare(b.signal_key));
      const items = unseen(vault, project, ranked, state.get(project).circuit);
      result.signals.push(...items);
      eligible.push(...items.filter(({ roi_metric: roi }) => roi.score >= floor));
      harvestedProjects += 1;
    } catch { block(project, "signal-evidence-unavailable"); }
  }
  if (!harvestedProjects) return allBlocked();
  if (!eligible.length) return { ...result, reason: result.signals.length ? "roi-floor-not-met" : "idle" };
  if (!options["propose-later"] || cap === 0) return { ...result, reason: "signals-found-read-only" };

  // Recheck the pause and deduplication while holding the existing vault writer lock.
  return withLock(vault, () => {
    const latePause = paused();
    if (latePause) return halt(latePause);
    const current = portfolioState(recordsRoot, projects, options.now, ledgerOptions);
    const staged = [];
    for (const project of inputs.keys()) {
      const { budget, circuit } = current.get(project);
      if (budget.error || circuit.error || budget.paused || circuit.project.quarantined || circuit.main_ci?.broken) continue;
      if (!governanceClear(project)) continue;
      staged.push(...unseen(vault, project, eligible.filter((item) => item.project === project), circuit));
    }
    if (hasGovernanceStop()) return halt(governanceReason);
    for (const item of staged.sort((a, b) => b.roi_metric.score - a.roi_metric.score).slice(0, cap)) {
      const file = safeVaultPath(vault, `projects/${item.project}/briefs/later/${item.change_id}.md`);
      atomicWrite(file, laterText(item, date.slice(0, 10)), { createOnly: true });
      result.proposed.push(item);
    }
    return result.proposed.length
      ? { ...result, reason: "signals-proposed-to-later", next_action: vaultWriteNextAction }
      : { ...result, reason: "signals-found-read-only" };
  });
}
