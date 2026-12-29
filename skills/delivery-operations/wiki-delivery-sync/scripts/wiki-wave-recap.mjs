import { RETROSPECTIVE_KEYS, discoveryRecordsRoot, retrospectiveContext } from "./session-rotation-adapters.mjs";
export { RETROSPECTIVE_KEYS };
import { readGateRecords } from "./wiki-review-gates.mjs";
import { storeOwnership } from "./wiki-overlap.mjs";
import { withVaultLock } from "./wiki-vault-lock.mjs";
import { validSpecKey } from "./wiki-briefs.mjs";
import { constants, closeSync, fstatSync, lstatSync, openSync, readSync, readdirSync } from "node:fs";
import path from "node:path";
import { scanHygiene } from "./wiki-check.mjs";
import { assertFileSnapshot, fileSnapshot, markdownOutsideCode, projectNames, atomicWrite, briefIdClaims, generateChangeId, git, lanes, matchesBriefIdentity,
  formatYamlScalar, parseFrontmatter, projectRepository, readText, safeVaultPath, sha256Hex, slugPattern,
  validCalendarDate, validChangeId, withLock } from "./lib.mjs";
import { localWikiBindings, projectFile, readLaneBriefs, readShippedBriefs, requireProject } from "./wiki.mjs";
import { boundRepositoryState, parseConfig, readBindings, resolveStore, verifyRoot } from "./scaffold-paths.mjs";
import { privateRecordsRoot, readPrivateJson } from "./record-io.mjs";
import { portfolioState } from "./wiki-portfolio.mjs";
import { managedProjects, observationClock, readObservationEvidence, vaultWriteNextAction } from "./wiki-heartbeat.mjs";

const digestPattern = /^[a-f0-9]{64}$/;
const evidencePath = /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/;
const maxEvidenceBytes = 1024 * 1024;
const operational = {
  receipt_retry: "Investigate the cause of receipt retries.",
  cli_error: "Reproduce and correct the CLI error with a local fixture.",
  schema_error: "Add a targeted fixture for the schema error.",
  shell_startup_race: "Verify shell readiness before sending a request.",
  headroom_near_miss: "Review observed headroom and the approved scheduling bounds.",
  overlap_collision: "Check whether narrower concrete scopes can avoid the collision.",
};
const governance = {
  goal_drift: "Review the observed goal drift.",
  scope_drift: "Review the observed scope drift.",
  invariant_drift: "Review the observed invariant drift.",
  ci_failure: "Review the recorded CI failure.",
  security_finding: "Review the recorded security finding.",
  governance_observation: "Review the prospective governance change.",
};

function readRegular(file) {
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > maxEvidenceBytes) throw new Error("Invalid evidence file");
    const bytes = Buffer.alloc(stat.size + 1);
    let length = 0;
    while (length < bytes.length) {
      const read = readSync(fd, bytes, length, bytes.length - length, null);
      if (!read) break;
      length += read;
    }
    if (length !== stat.size) throw new Error("Evidence changed while reading");
    return bytes.subarray(0, length);
  } finally {
    closeSync(fd);
  }
}

function validEvidencePath(source) {
  return typeof source === "string" && source.length <= 240 && evidencePath.test(source);
}

function readEvidence(root, source) {
  if (!validEvidencePath(source)) throw new Error("Invalid wave evidence path");
  return readRegular(safeVaultPath(root, source));
}

function readVerificationRecord(root, source) {
  if (!validEvidencePath(source)) throw new Error("Invalid wave evidence path");
  let bytes;
  try {
    bytes = readEvidence(root, source);
  } catch (error) {
    const category = error.code === "ENOENT" ? "missing" : "unreadable";
    throw new Error(`Wave verification record ${source}: ${category}`);
  }
  try {
    return { bytes, record: JSON.parse(bytes) };
  } catch {
    throw new Error(`Wave verification record ${source}: malformed JSON`);
  }
}

export function scaffoldRecord(project) {
  if (typeof project !== "string" || !slugPattern.test(project)) throw new Error("Expected a project slug");
  const identity = { schema_version: 1, project, wave_id: "example-wave" };
  const serialize = value => JSON.stringify(value, null, 2) + "\n";
  const friction = serialize({ ...identity, complete: true, events: [] });
  const verification = serialize({ ...identity, date: "2000-01-01", state: "halted",
    friction_log: { source: "friction.json", sha256: sha256Hex(friction) } });
  return {
    notice: "Synthetic example only. Replace with observed evidence and recompute SHA-256 over exact UTF-8 bytes including LF.",
    files: { "friction.json": friction, "verification.json": verification },
  };
}

function auditFriction(root, record) {
  const { source, sha256 } = record.friction_log;
  const evidence = { source, sha256 };
  const unavailable = (reason, diagnostics) => ({
    status: "unavailable", evidence, reason, diagnostics, receipt_retries: null, counts: null,
  });
  let bytes;
  try {
    bytes = readEvidence(root, source);
  } catch (error) {
    const reason = error.code === "ENOENT" ? "missing" : "unreadable";
    return unavailable(reason, ["friction_log.source: " + reason + ", expected a readable evidence file"]);
  }
  if (sha256Hex(bytes) !== sha256) return unavailable("digest_mismatch", ["friction_log.sha256: expected digest of exact log bytes"]);
  let log;
  try {
    log = JSON.parse(bytes);
  } catch {
    return unavailable("incomplete_or_invalid", ["friction_log.source: expected valid JSON"]);
  }
  const issues = [];
  if (log?.schema_version !== 1) issues.push("schema_version: 1");
  if (log?.project !== record.project) issues.push("project: match verification record");
  if (log?.wave_id !== record.wave_id) issues.push("wave_id: match verification record");
  if (log?.complete !== true) issues.push("complete: true");
  const kinds = [...Object.keys(operational), ...Object.keys(governance)];
  const counts = Object.fromEntries(kinds.map(key => [key, 0]));
  if (!Array.isArray(log?.events)) issues.push("events[]: expected an array of supported event kinds");
  else {
    const invalid = [];
    for (const [index, kind] of log.events.entries()) {
      if (typeof kind !== "string" || !Object.hasOwn(counts, kind)) invalid.push("events[" + index + "]");
      else counts[kind]++;
    }
    if (invalid.length) issues.push(invalid.join(", ") + ": expected one of " + kinds.join(", "));
  }
  if (issues.length) return unavailable("incomplete_or_invalid", issues);
  return { status: "measured", evidence, receipt_retries: counts.receipt_retry, counts };
}

function candidateIdentity(record, kind) {
  const slug = `wave-${kind.replaceAll("_", "-")}`;
  const identity = sha256Hex(JSON.stringify([record.project, record.wave_id, kind]));
  const id = generateChangeId(slug, Date.parse(`${record.date}T00:00:00Z`), Buffer.from(identity.slice(0, 20), "hex"));
  return { change_id: id, slug };
}

function candidate(record, kind, count, evidence, isGovernance) {
  return {
    ...candidateIdentity(record, kind), kind, count, evidence,
    status: isGovernance ? "observation" : "brief",
    gate: isGovernance ? "human-required" : "full-delivery",
    detail: isGovernance ? governance[kind] : operational[kind],
  };
}

function assertShippedIds(ids) {
  if (!Array.isArray(ids) || !ids.every(validChangeId) || new Set(ids).size !== ids.length) {
    throw new Error("Expected unique shipped_change_ids");
  }
}

function shippedCapabilities(root, { project, shipped_change_ids: ids }) {
  assertShippedIds(ids);
  const shipped = readShippedBriefs(root, project);
  const capabilities = new Map();
  for (const id of ids) {
    const matches = shipped.filter((brief) => briefIdClaims(brief).has(id));
    const { data, file } = matches[0] ?? {};
    if (matches.length !== 1 || !matchesBriefIdentity({ data, file }, project, "shipped")) {
      throw new Error("Missing or ambiguous shipped scope for " + id);
    }
    const scope = data.scope_specs;
    if (scope === undefined || scope === null || scope === "") {
      throw new Error(`Missing shipped scope_specs for ${id}. Add frontmatter line 'scope_specs: none' or use comma-separated capability keys if specs shipped.`);
    }
    const keys = typeof scope === "string" ? scope.split(",").map(part => part.trim()) : [];
    if (!keys.length || keys.some(key => !validSpecKey(key) || key === "null")) {
      throw new Error(`Invalid shipped scope_specs for ${id}. Expected comma-separated capability keys or 'scope_specs: none'.`);
    }
    for (const key of keys) {
      if (key !== "none") capabilities.set(key, id);
    }
  }
  return capabilities;
}

function productSnapshot(root, project) {
  const local = readBindings(localWikiBindings(root)).find((entry) => entry.project_key === project);
  const profile = parseFrontmatter(readText(projectFile(root, project, "PROJECT.md"))).data;
  if (!local || local.repository !== projectRepository(profile, project) ||
      boundRepositoryState(local.repository_root, local.repository, local.repository_host) !== "verified") {
    throw new Error("Unverified drift audit repository");
  }
  const repo = local.repository_root;
  const store = resolveStore(root, profile, local);
  const product = snapshotTree(repo);
  const prefix = store.externalStore ? "" : `projects/${project}/`;
  const shadowRoot = prefix + "openspec";
  const checkout = verifyRoot(prefix ? root : store.openspecStoreRoot);
  if (prefix && !lstatSync(path.join(checkout, shadowRoot), { throwIfNoEntry: false })) {
    // A new vault can have product planning before its first commit.
    const head = git(checkout, ["rev-parse", "--verify", "--quiet", "HEAD"], { allowFailure: true });
    if (head.status !== 0 && head.status !== 1) throw new Error("Cannot inspect vault HEAD");
    if (head.status === 1 || !git(checkout, ["ls-tree", "-z", "HEAD", "--", shadowRoot]).stdout) {
      return { ...product, planning: product };
    }
  }
  if (git(checkout, ["status", "--porcelain", "--untracked-files=all"]).stdout) {
    throw new Error("Drift audit requires a clean OpenSpec store");
  }
  if (prefix && git(checkout, ["ls-files", "--others", "--ignored", "--exclude-standard", "--", shadowRoot]).stdout) {
    throw new Error("Ignored shadow store files");
  }
  const planning = snapshotTree(checkout, prefix);
  if (prefix) {
    if (planning.unsafe.size) throw new Error("Unsafe shadow store entry");
    if (!planning.files.size) throw new Error("Empty shadow store at HEAD");
    if (storeOwnership(root, project, repo, store)?.mode !== "shadow-store") {
      throw new Error("Conflicting shadow and product OpenSpec ownership");
    }
  }
  return { ...product, planning };
}

function snapshotTree(repo, prefix = "") {
  const head = git(repo, ["rev-parse", "--verify", "HEAD^{commit}"]).stdout.trim();
  if (!/^[a-f0-9]{40}$/.test(head)) throw new Error("Invalid drift audit revision");
  const args = ["ls-tree", "-rz", head];
  if (prefix) args.push("--", prefix + "openspec");
  const tree = git(repo, args, { maxBuffer: 64 * 1024 * 1024 }).stdout;
  const files = new Map();
  const unsafe = new Set();
  for (const entry of tree.split("\0")) {
    if (!entry) continue;
    const match = /^100(?:644|755) blob ([a-f0-9]+)\t(.+)$/.exec(entry);
    const file = match ? match[2] : entry.slice(entry.indexOf("\t") + 1);
    if (prefix && !file.startsWith(prefix + "openspec/")) throw new Error("Unexpected shadow store path");
    const key = file.slice(prefix.length);
    if (match) files.set(key, match[1]);
    else unsafe.add(key);
  }
  const lines = new Map();
  function read(file) {
    const text = git(repo, ["cat-file", "blob", files.get(file)]).stdout;
    lines.set(file, text ? text.replace(/\n$/, "").split("\n").length : 0);
    return text;
  }
  function lineCount(file) {
    if (!lines.has(file)) read(file);
    return lines.get(file);
  }
  return { head, files, unsafe, read, lineCount };
}

function retired(tree, id, key) {
  const suffix = "-" + id + "/specs/" + key + "/spec.md";
  const prefix = "openspec/changes/archive/";
  const deltas = [...tree.files.keys()].filter(file => file.startsWith(prefix) && file.endsWith(suffix) &&
    validCalendarDate(file.slice(prefix.length, prefix.length + 10)) && file.slice(prefix.length + 10) === suffix);
  if (deltas.length !== 1) return false;
  const delta = deltas[0];
  const metadata = delta.split("/specs/")[0] + "/.openspec.yaml";
  if (!tree.files.has(metadata) || parseConfig(tree.read(metadata)).retire_capabilities !== true) return false;
  const text = tree.read(delta);
  return /^## REMOVED Requirements\s+### Requirement: \S/m.test(text) &&
    !/^[ \t]*##[ \t]+(?:ADDED|MODIFIED|RENAMED)[ \t]+Requirements/im.test(text);
}

function driftRequest(snapshot, capability, waveDigest, allSpecs) {
  const spec = `openspec/specs/${capability}/spec.md`;
  if (!snapshot.planning.files.has(spec)) throw new Error("Missing canonical spec " + spec);
  const text = snapshot.planning.read(spec);
  const paths = new Set();
  for (const [token] of text.matchAll(/[\w.@+-]+(?:\/[\w.@+-]+)*/g)) {
    const file = token.replace(/^\.\//, "").replace(/\.$/, "");
    if (file !== spec && snapshot.files.has(file)) paths.add(file);
  }
  const packet = { capability, head: snapshot.head, spec, paths: [...paths].sort() };
  if (snapshot.planning.files !== snapshot.files) packet.store_head = snapshot.planning.head;
  const request_id = sha256Hex(JSON.stringify([waveDigest, allSpecs, packet]));
  return { request_id, ...packet };
}

const driftPrivatePath = /(?<![A-Za-z0-9])[A-Za-z]:[\\/]|\\\\[A-Za-z0-9._-]+[\\/]|\/(?:Users|home)\/[^\s/]+|\/root\/|~[\\/]/;
const driftHomeReference = /\$\{?(?:env:)?(?:HOME|USERPROFILE|USERNAME|USER)\b|%(?:USERPROFILE|HOMEPATH|USERNAME)%/i;
const driftAccountKey = /\buser[ _-]?name\s*[:=]/i;

function checkSummary(summary, field) {
  const violations = [];
  scanHygiene("summary", summary, violations);
  if (violations.length || driftPrivatePath.test(summary) || driftHomeReference.test(summary) ||
      driftAccountKey.test(summary)) {
    throw new Error("Unsafe " + field + ". Remove private paths, usernames and sensitive data.");
  }
}

function validateDivergence(snapshot, request, item) {
  if (item && (item.code_citations !== undefined || item.spec_citations !== undefined)) {
    const { code_citations: code, spec_citations: specs } = item;
    if (item.citations !== undefined || !Array.isArray(code) || !Array.isArray(specs) ||
        code.some(line => /^openspec\//.test(line)) || specs.some(line => !/^openspec\//.test(line))) {
      throw new Error("Invalid drift citation groups");
    }
    item = { ...item, citations: [...specs, ...code] };
  }
  if (!["spec-ahead", "code-ahead", "contradiction"].includes(item?.type) ||
      typeof item.key !== "string" || !slugPattern.test(item.key) || item.key.length > 80 ||
      typeof item.confirmed !== "boolean" || typeof item.summary !== "string" ||
      !item.summary.trim() || item.summary.length > 500 || !Array.isArray(item.citations)) {
    throw new Error("Invalid drift finding");
  }
  checkSummary(item.summary, "drift summary");
  const cited = new Set();
  for (const citation of item.citations) {
    const match = typeof citation === "string" && /^([\w.@+/-]+):([1-9]\d*)$/.exec(citation);
    const tree = match && match[1].startsWith("openspec/") ? snapshot.planning : snapshot;
    if (!match || !tree.files.has(match[1]) || Number(match[2]) > tree.lineCount(match[1])) {
      throw new Error("Invalid drift citation");
    }
    cited.add(match[1]);
  }
  if (!cited.has(request.spec) || ![...cited].some((file) => !file.startsWith("openspec/"))) {
    throw new Error("Drift requires spec and implementation citations");
  }
  const { key, type, confirmed, summary, citations } = item;
  return { capability: request.capability, key, type, confirmed, summary, citations };
}

function auditDrift(root, record, waveDigest, evidenceRoot, allSpecs, source) {
  const shipped = allSpecs ? new Map() : shippedCapabilities(root, record);
  let capabilities = [...shipped.keys()].sort();
  const snapshot = allSpecs || capabilities.length ? productSnapshot(root, record.project) : null;
  if (allSpecs) {
    capabilities = [...snapshot.planning.files.keys(), ...snapshot.planning.unsafe].flatMap((file) => {
      const match = /^openspec\/specs\/(.+)\/spec\.md$/.exec(file);
      if (!match) return [];
      if (!validSpecKey(match[1])) throw new Error("Invalid canonical capability");
      return [match[1]];
    }).sort();
  }
  const retiredKeys = [];
  capabilities = capabilities.filter(key => {
    const file = "openspec/specs/" + key + "/spec.md";
    const tree = snapshot.planning;
    if (allSpecs || tree.files.has(file) || tree.unsafe.has(file) ||
        [...tree.files.keys()].some(path => path.startsWith(file + "/")) ||
        !retired(tree, shipped.get(key), key)) return true;
    retiredKeys.push(key);
    return false;
  });
  const requests = capabilities.map((key) => driftRequest(snapshot, key, waveDigest, allSpecs));
  const audit = { scope: allSpecs ? "all" : "shipped", requests, findings: [], complete: !requests.length };
  if (retiredKeys.length) audit.retired_capabilities = retiredKeys;
  if (source === undefined) return audit;
  const { bytes, record: results } = readVerificationRecord(evidenceRoot, source);
  const pending = new Map(requests.map((request) => [request.request_id, request]));
  if (!Array.isArray(results) || results.length !== requests.length) throw new Error("Incomplete drift coverage");
  for (const result of results) {
    const request = pending.get(result?.request_id);
    if (!request || !Array.isArray(result.findings)) throw new Error("Unexpected drift response");
    pending.delete(result.request_id);
    for (const item of result.findings) audit.findings.push(validateDivergence(snapshot, request, item));
  }
  return { ...audit, complete: true, evidence: { source, sha256: sha256Hex(bytes) } };
}

function driftCandidates(record, drift) {
  const unique = new Map();
  for (const finding of drift.findings) {
    if (!finding.confirmed) continue;
    const { capability, key, type, citations } = finding;
    const drift_key = capability + "/" + key;
    if (unique.has(drift_key)) continue;
    const slug = "drift-" + sha256Hex(drift_key).slice(0, 20);
    unique.set(drift_key, { ...candidateIdentity(record, slug), drift_key, kind: type, capability,
      count: 1, evidence: drift.evidence, status: "brief", gate: "full-delivery",
      detail: `Verify ${type} in ${capability} (${key}). Evidence: ${citations.join(", ")}\n\n` +
        finding.summary.split(/\r\n?|\n/).map((line) => "> " + line).join("\n") });
  }
  return [...unique.values()];
}

const maxPitfallsTarget = 15;
const pitfallsPath = "runbooks/pitfalls.md";

function shippedPitfallIds(root) {
  const ids = new Set();
  for (const project of projectNames(root)) {
    for (const brief of readShippedBriefs(root, project)) {
      if (matchesBriefIdentity(brief, project, "shipped")) ids.add(brief.data.change_id);
    }
  }
  return ids;
}

export function auditPitfalls(root, pitfallsContent) {
  let text = pitfallsContent?.toString("utf8");
  try {
    text ??= readRegular(safeVaultPath(root, pitfallsPath)).toString("utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      return { active_count: 0, target_max: maxPitfallsTarget, untracked_count: 0, shipped_fix_links: [], needs_pruning: false };
    }
    throw error;
  }
  const { rules } = parsePitfallRules(text, shippedPitfallIds(root));
  let active_count = 0;
  let untracked_count = 0;
  const shippedFixSet = new Set();
  for (const { ids, external, prunable } of rules) {
    active_count += 1;
    if (!external && ids.length === 0) untracked_count += 1;
    if (prunable) for (const id of ids) shippedFixSet.add(id);
  }
  const shipped_fix_links = [...shippedFixSet].sort();
  return {
    active_count,
    target_max: maxPitfallsTarget,
    untracked_count,
    shipped_fix_links,
    needs_pruning: active_count > maxPitfallsTarget || untracked_count > 0 || shipped_fix_links.length > 0,
  };
}

function parsePitfallRules(text, shippedIds) {
  const lines = text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const markdown = markdownOutsideCode(text).slice(0, lines.length);
  // Expose just this inline tag to the same fence filter. Keep fix links code-free.
  const tags = markdownOutsideCode(text.replaceAll("`[external]`", "[external]"));
  const heading = markdown.findIndex((line) => /^## Active Rules\s*$/.test(line));
  // Older runbooks have a single numbered list beneath the title.
  const start = heading < 0 ? 0 : heading + 1;
  const nextHeading = markdown.findIndex((line, index) => index >= start && /^#{1,2}\s/.test(line) &&
    (heading >= 0 || /^##\s/.test(line)));
  const end = nextHeading < 0 ? lines.length : nextHeading;
  const rules = [];
  for (let index = start; index < end;) {
    const first = index++;
    const match = markdown[first] && /^(\d+)\.[ \t]+\S/.exec(lines[first]);
    if (!match) continue;

    for (let next = index; next < end; next += 1) {
      const line = lines[next];
      if (!line.trim()) continue;
      const visible = markdown[next].trimEnd();
      if (/^[ \t]*#{1,6}(?:[ \t]|$)/.test(visible)) break;
      if (!/^[ \t]/.test(line)) {
        // Lazy continuations end at a blank line or a new Markdown block.
        const listMarker = markdown[next] && /^(?:\d+[.)]|[-+*])[ \t]/.test(line);
        if (next !== index || /^(?:`{3}|~{3})/.test(line) ||
          listMarker || /^(?:>|<[A-Za-z/!?]|([-*_])(?:[ \t]*\1){2,}$)/.test(visible) ||
          /^(?:=+|-+)$/.test(markdown[next + 1]?.trimEnd() ?? "")) break;
      }
      index = next + 1;
    }
    const rule = markdown.slice(first, index).join("\n");
    const ids = [...new Set([...rule.matchAll(/\[fix:\s*\[\[([^\]|]+)(?:\|[^\]]+)?\]\]\]/g)]
      .map((match) => match[1].trim()))];
    const external = tags.slice(first, index).some(line => line.includes("[external]"));
    const prunable = !external && ids.length > 0 && ids.every((id) => shippedIds.has(id));
    rules.push({ first, end: index, number: Number(match[1]), rule: rule.trimEnd(), ids, external, prunable });
  }
  return { lines, rules };
}

export function preparePitfallsPrune(root) {
  const file = safeVaultPath(root, pitfallsPath);
  let original;
  try {
    original = fileSnapshot(file);
  } catch (error) {
    if (error.code === "ENOENT") return { pruned_rules: [], commit_paths: [] };
    throw error;
  }
  const shippedIds = shippedPitfallIds(root);
  const { lines, rules } = parsePitfallRules(original.bytes.toString("utf8"), shippedIds);
  const pruned_rules = [];
  let remaining = 0;
  const retained = [];
  let cursor = 0;
  for (const { first, end, number, rule, ids, prunable } of rules) {
    retained.push(...lines.slice(cursor, first));
    if (prunable) {
      pruned_rules.push({ number, change_ids: ids, rule });
    } else {
      retained.push(lines[first].replace(/^\d+/, String(++remaining)), ...lines.slice(first + 1, end));
    }
    cursor = end;
  }
  const content = pruned_rules.length ? Buffer.from(retained.concat(lines.slice(cursor)).join("")) : original.bytes;
  if (!pruned_rules.length) return { pruned_rules, commit_paths: [], content, shippedIds };
  return {
    pruned_rules, commit_paths: [pitfallsPath], content, shippedIds,
    apply() {
      const current = shippedPitfallIds(root);
      if (pruned_rules.some(({ change_ids }) => change_ids.some((id) => !current.has(id)))) {
        throw new Error("Shipped fix evidence changed before pruning");
      }
      atomicWrite(file, content, { beforeAttempt() {
        safeVaultPath(root, pitfallsPath);
        assertFileSnapshot(file, original);
      } });
    },
  };
}

export function validateRetrospective(input) {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).length !== RETROSPECTIVE_KEYS.length) throw new Error("Expected seven retrospective answers");
  return Object.fromEntries(RETROSPECTIVE_KEYS.map((key) => {
    const value = input[key];
    if (typeof value !== "string" || !value.trim()) throw new Error("Invalid retrospective answer: " + key);
    return [key, value.trim()];
  }));
}

export function runWaveRecap(root, values, positionals, optionNames, recordsRoot) {
  const supported = new Set(["project", "root", "json", "wave-record", "evidence-root",
    "records-root", "markdown", "prune-pitfalls", "retrospective", "retro-notes", "write-recap", "write-briefs", "all-specs", "findings"]);
  if (positionals.length !== 1 || optionNames.filter(name => name === "retro-notes").length > 1 ||
      optionNames.some((name) => !supported.has(name))) {
    throw new Error("Unsupported wave-recap argument. Use --help for usage.");
  }
  const prune = values["prune-pitfalls"] && preparePitfallsPrune(root);
  const recap = auditWave(root, {
    discoveryRoot: discoveryRecordsRoot(values["records-root"], recordsRoot),
    recordsRoot, retroNotes: values["retro-notes"], retrospective: values.retrospective, pitfallsContent: prune?.content,
    allSpecs: values["all-specs"], findings: values.findings,
    project: values.project, evidenceRoot: values["evidence-root"], waveRecord: values["wave-record"],
  });
  writeWaveRecap(root, recap, { prune, writeRecap: values["write-recap"], writeBriefs: values["write-briefs"] });
  return recap;
}

export function auditWave(root, { project, recordsRoot, discoveryRoot = recordsRoot, evidenceRoot, waveRecord,
  allSpecs = false, findings, retrospective, retroNotes, pitfallsContent }) {
  requireProject(root, project, "wave-recap");
  if (!path.isAbsolute(evidenceRoot ?? "")) throw new Error("An absolute --evidence-root is required");
  const { bytes, record } = readVerificationRecord(evidenceRoot, waveRecord);
  const issues = [];
  if (record?.schema_version !== 1) issues.push("schema_version: 1");
  if (record?.project !== project) issues.push("project: match selected project");
  if (typeof record?.wave_id !== "string" || record.wave_id.length > 100 || !slugPattern.test(record.wave_id)) {
    issues.push("wave_id: lowercase letters and digits separated by single hyphens, starting with a letter, at most 100 characters");
  }
  if (!validCalendarDate(record?.date) || record.date < "1970-01-01") issues.push("date: YYYY-MM-DD from 1970-01-01");
  if (!["completed", "halted"].includes(record?.state)) issues.push("state: completed or halted");
  if (!validEvidencePath(record?.friction_log?.source)) {
    issues.push("friction_log.source: relative .json path up to 240 characters with alphanumeric, underscore or hyphen components");
  }
  const hash = record?.friction_log?.sha256;
  if (typeof hash !== "string" || !digestPattern.test(hash)) issues.push("friction_log.sha256: 64 lowercase hex digits");
  if (issues.length) throw new Error("Wave verification record: " + issues.join("\n"));
  const evidence = { source: waveRecord, sha256: sha256Hex(bytes) };
  const friction = auditFriction(evidenceRoot, record);
  const candidates = Object.entries(friction.counts ?? {}).filter(([, count]) => count > 0)
    .map(([kind, count]) => candidate(record, kind, count, friction.evidence, Object.hasOwn(governance, kind)));
  const provisional_hints = candidates.filter(({ status }) => status === "brief")
    .map(({ change_id, kind, count, evidence }) => ({ change_id, kind, count, evidence }));
  const recap = { schema_version: 1, project, wave_id: record.wave_id, date: record.date, state: record.state,
    authority: "none", evidence, friction, candidates, provisional_hints, pitfalls_audit: auditPitfalls(root, pitfallsContent) };
  Object.assign(recap, retrospectiveContext(record.wave_id, evidenceRoot, discoveryRoot, retroNotes));
  if (record.retrospective !== undefined) recap.retrospective = validateRetrospective(record.retrospective);
  if (retrospective !== undefined) {
    const input = typeof retrospective === "string" ?
      JSON.parse(readRegular(path.isAbsolute(retrospective) ? retrospective : safeVaultPath(evidenceRoot, retrospective))) : retrospective;
    recap.retrospective = validateRetrospective(input);
  }
  if (record.shipped_change_ids !== undefined || allSpecs || findings !== undefined) {
    recap.drift = auditDrift(root, record, evidence.sha256, evidenceRoot, allSpecs, findings);
    candidates.push(...driftCandidates(record, recap.drift));
    if (record.shipped_change_ids !== undefined) auditReviewGates(root, recordsRoot ?? evidenceRoot, record, recap);
  }
  return recap;
}

function laterBrief(recap, item) {
  const fields = {
    title: item.drift_key ? `Spec drift — ${item.drift_key}` : `Wave feedback — ${item.kind.replaceAll("_", " ")}`,
    type: "brief", project: recap.project,
    slug: item.slug, change_id: item.change_id, github_issue: null, lane: "later",
    status: item.status, gate: item.gate, track: "loop-improvement", updated: recap.date,
    scope_specs: item.drift_key ? item.capability : "none",
    ...(item.drift_key && { drift_key: item.drift_key }),
    ...(item.gate_id && { review_gate_key: item.gate_id }),
  };
  const references = item.gate_id ? item.evidence.map(entry =>
    "Review records for " + entry.change_id + " (SHA-256 " + entry.sha256 + ")") :
    [(item.drift_key ? "Drift findings" : "Friction log") + ": " + item.evidence.source +
      " (SHA-256 " + item.evidence.sha256 + ")"];
  return ["---", ...Object.entries(fields).map(([key, value]) => `${key}: ${formatYamlScalar(value)}`), "---", "",
    `# ${fields.title}`, "", item.detail, "",
    `Wave ${recap.wave_id} recorded ${item.count} event(s).`,
    `Verification record: ${recap.evidence.source} (SHA-256 ${recap.evidence.sha256})`,
    ...references, "",
    "## Scope", "", "Verify the evidence and establish concrete scope before promotion.", "",
    "## Hard Invariants", "", "Preserve all applicable approvals, independent review, CI and security gates.", "",
  ].join("\n");
}

function gateSummary(gate_id) {
  return { gate_id, runs: 0, pass: 0, fail: 0, waived: 0, skipped: 0, failure_reasons: [],
    actionable_runs: 0, findings_count: 0, rework_rounds: 0, duration_ms: 0, evidence: [] };
}

function auditReviewGates(root, recordsRoot, record, recap) {
  const ids = record.shipped_change_ids;
  assertShippedIds(ids);
  const summaries = new Map();
  for (const change_id of [...ids].sort()) {
    const attempts = readGateRecords(recordsRoot, change_id);
    const evidence = { change_id, sha256: sha256Hex(JSON.stringify(attempts)) };
    for (const run of attempts) {
      checkSummary(run.findings_summary, "findings_summary");
      const row = summaries.get(run.gate_id) ?? gateSummary(run.gate_id);
      summaries.set(run.gate_id, row);
      if (row.evidence.at(-1) !== evidence) row.evidence.push(evidence);
      row.runs++;
      row[run.status]++;
      if (run.status === "fail") row.failure_reasons.push(run.findings_summary);
      if (run.status === "fail" || run.findings_count > 0) row.actionable_runs++;
      row.findings_count += run.findings_count;
      row.rework_rounds += run.rework_rounds ?? 0;
      row.duration_ms += run.duration_ms ?? 0;
      if (!Number.isFinite(row.duration_ms) || !Number.isSafeInteger(row.rework_rounds) ||
          !Number.isSafeInteger(row.findings_count)) throw new Error("Review gate totals exceed numeric limits");
    }
  }
  if (!summaries.size) return;
  recap.review_gates = [...summaries.keys()].sort().map(id => summaries.get(id));
  let history;
  for (const row of recap.review_gates) {
    const { gate_id, actionable_runs: count, evidence } = row;
    if (!count) continue;
    if (count === 1) {
      history ??= readRecentRecaps(root, record.project, 0, Date.parse(record.date));
      const repeated = history.some(previous => previous.wave_id !== record.wave_id &&
        previous.review_gates?.some(prior => prior.gate_id === gate_id &&
          Number.isSafeInteger(prior.actionable_runs) && prior.actionable_runs > 0));
      if (!repeated) continue;
    }
    const kind = "review_gate_" + gate_id;
    const identity = candidateIdentity(record, "review_gate_" + sha256Hex(gate_id).slice(0, 16));
    recap.candidates.push({ ...identity, kind, gate_id, count, evidence,
      status: "brief", gate: "full-delivery",
      detail: "Investigate recurring findings from " + gate_id + " and verify a preventive check." });
  }
}

function markdownCell(text) {
  return text.replace(/[^\p{L}\p{N} .,~-]/gu, char => "&#" + char.codePointAt(0) + ";");
}

export function renderWaveRecap(recap) {
  const output = ["# Wave " + recap.wave_id];
  if (recap.friction?.diagnostics) {
    output.push("## Friction unavailable", recap.friction.diagnostics.map(issue => "- " + issue).join("\n"));
  }
  if (recap.review_gates) {
    const table = [
      "| Gate | Runs | Pass | Fail | Waived | Skipped | Failure reasons | Findings | Rework rounds | Duration (ms) |",
      "| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |",
    ];
    for (const row of recap.review_gates) {
      const cells = [row.gate_id, row.runs, row.pass, row.fail, row.waived, row.skipped,
        row.failure_reasons.map(markdownCell).join(", "), row.findings_count, row.rework_rounds, row.duration_ms];
      table.push("| " + cells.join(" | ") + " |");
    }
    output.push("## Custom review gates", table.join("\n"));
    const actions = recap.candidates.filter(item => item.gate_id).map(item => "- " + item.detail);
    if (actions.length) output.push("## Improvement candidates", actions.join("\n"));
  }
  if (recap.retrospective_notes) {
    output.push("## Supporting observations (" + recap.retrospective_notes_count + ")");
    RETROSPECTIVE_KEYS.forEach((key, index) => {
      const items = recap.retrospective_notes[key];
      if (!items) return;
      output.push("### Q" + (index + 1) + " " + key, items.map(item =>
        "    " + item.change_id + " (" + item.phase + ") " + item.summary +
        (item.metrics ? " " + JSON.stringify(item.metrics) : "")).join("\n"));
    });
  }
  if (recap.retrospective !== undefined) {
    const answers = validateRetrospective(recap.retrospective);
    const questions = [
      "What determined the critical path?", "Which round trips were preventable?",
      "How efficiently did we use tokens?", "What unexpected problems did we encounter?",
      "Which limits are approaching?", "Which interruptions were unnecessary?",
      "How should the plan change?",
    ];
    const sections = RETROSPECTIVE_KEYS.map((key, index) =>
      `### ${index + 1}. ${questions[index]}\n\n${answers[key]}`);
    output.push("## Retrospective", ...sections);
  }
  return output.join("\n\n");
}

export function writeWaveRecap(root, recap, { writeRecap, writeBriefs, prune }) {
  if (!writeRecap && !writeBriefs && !prune) return;
  if (process.env.VAULT_STATE !== undefined) {
    throw new Error("Explicit VAULT_STATE requires committed writes, but wave-recap has no --commit option. " +
      "Vaults bound to non-default state support previews only. Run wave-recap without write flags.");
  }
  if (recap.drift && !recap.drift.complete) throw new Error("Incomplete drift coverage");
  withVaultLock(root, () => {
    const { project, wave_id: wave } = recap;
    const pending = new Map();
    const add = (relative, content) => {
      if (Buffer.byteLength(content) > maxEvidenceBytes) throw new Error("Wave output exceeds evidence limit");
      const file = safeVaultPath(root, relative);
      try {
        if (readRegular(file).toString("utf8") !== content) throw new Error("Wave output already exists with different content");
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        pending.set(file, content);
      }
    };
    if (writeRecap) add(`logs/wave-recaps/${project}/${wave}.json`, `${JSON.stringify(recap, null, 2)}\n`);
    if (writeRecap && (recap.retrospective !== undefined || recap.retrospective_notes || recap.review_gates)) {
      add("logs/wave-recaps/" + project + "/" + wave + ".md", renderWaveRecap(recap) + "\n");
    }
    if (writeBriefs && recap.candidates.length) {
      const occupied = new Map();
      const activeDrift = new Set();
      const activeGates = new Set();
      const hasDrift = recap.candidates.some((item) => item.drift_key);
      const hasGates = recap.candidates.some((item) => item.gate_id);
      const briefs = lanes.flatMap((lane) => {
        const entries = readLaneBriefs(root, project, lane, { includeInvalid: true });
        if ((hasDrift || hasGates) && ["now", "next", "later"].includes(lane)) {
          for (const entry of entries) {
            if (entry.invalid || !matchesBriefIdentity(entry, project, lane)) {
              const relative = path.relative(root, entry.file).split(path.sep).join("/");
              const kind = hasDrift ? "drift" : "review gate";
              throw new Error(`Cannot verify ${kind} duplicates in ${lane}: ${relative}`);
            }
            if (entry.data.drift_key) activeDrift.add(entry.data.drift_key);
            if (entry.data.review_gate_key) activeGates.add(entry.data.review_gate_key);
          }
        }
        return entries;
      });
      briefs.push(...readShippedBriefs(root, project));
      for (const brief of briefs) {
        for (const id of briefIdClaims(brief)) {
          if (!occupied.has(id)) occupied.set(id, []);
          occupied.get(id).push(brief.file);
        }
      }
      for (const item of recap.candidates) {
        if (activeDrift.has(item.drift_key) || activeGates.has(item.gate_id)) continue;
        const relative = `projects/${project}/briefs/later/${item.change_id}.md`;
        const claims = occupied.get(item.change_id) ?? [];
        if (claims.length && (claims.length !== 1 || claims[0] !== safeVaultPath(root, relative))) {
          throw new Error("Wave candidate identity already exists outside its expected later brief");
        }
        add(relative, laterBrief(recap, item));
      }
    }
    prune?.apply?.();
    for (const [file, content] of pending) atomicWrite(file, content, { createOnly: true });
  });
}

export function readRecentRecaps(root, project, since, now) {
  const dir = safeVaultPath(root, `logs/wave-recaps/${project}`);
  let names;
  try { names = readdirSync(dir).filter((name) => name.endsWith(".json")).sort(); }
  catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  return names.flatMap((name) => {
    const id = name.slice(0, -5);
    if (!slugPattern.test(id)) throw new Error("Invalid recap filename");
    const record = readPrivateJson(safeVaultPath(root, `logs/wave-recaps/${project}/${name}`), maxEvidenceBytes);
    if (record?.schema_version !== 1 || record.project !== project || record.wave_id !== id ||
        !validCalendarDate(record.date) || !["completed", "halted"].includes(record.state)) {
      throw new Error("Invalid retained recap");
    }
    const at = Date.parse(`${record.date}T00:00:00Z`);
    if (at > Date.now()) throw new Error("Future recap");
    return at >= since && at <= now ? [record] : [];
  });
}

const publicMetrics = new Map([
  ["failed-runs", "runs"], ["open-findings", "findings"], ["ci-wall-time", "seconds"], ["flaky-tests", "tests"],
  ["skill-files", "files"], ["script-bytes", "bytes"], ["spec-bytes", "bytes"], ["pitfalls-count", "entries"],
  ["friction-events", "events"],
]);

function measuredDelta(value) {
  let parsed = value;
  try { if (typeof value === "string") parsed = JSON.parse(value); } catch { return null; }
  if (!parsed || !publicMetrics.has(parsed.metric) || publicMetrics.get(parsed.metric) !== parsed.unit ||
      ![parsed.baseline, parsed.actual].every((number) => Number.isFinite(number) && number >= 0)) return null;
  return { metric: parsed.metric, delta: parsed.baseline - parsed.actual, unit: parsed.unit };
}

function summarizeProject(root, project, records, state, since, now, { realClock }) {
  const { budget, circuit } = state;
  const halts = [];
  const shipped = [];
  const roi_deltas = [];
  try {
    for (const { file, data } of readShippedBriefs(root, project)) {
      if (data.project !== project || data.lane !== "shipped" || !validChangeId(data.change_id) ||
          path.basename(file, ".md") !== data.change_id || !validCalendarDate(data.shipped_date)) continue;
      const at = Date.parse(`${data.shipped_date}T00:00:00Z`);
      if (at < since || at > now) continue;
      shipped.push({ change_id: data.change_id, date: data.shipped_date });
      const metric = measuredDelta(data.roi_result);
      if (metric) roi_deltas.push({ change_id: data.change_id, ...metric });
    }
  } catch { halts.push("shipped-evidence-unavailable"); }
  let halted_waves = 0;
  try {
    const metrics = new Map(roi_deltas.map((entry) => [`${entry.change_id}:${entry.metric}`, entry]));
    for (const recap of readRecentRecaps(root, project, since, now)) {
      if (recap.state === "halted") halted_waves += 1;
      for (const result of Array.isArray(recap.roi_results) ? recap.roi_results : []) {
        const metric = measuredDelta(result);
        if (metric && validChangeId(result.change_id)) {
          const key = `${result.change_id}:${metric.metric}`;
          if (!metrics.has(key)) metrics.set(key, { change_id: result.change_id, ...metric });
        }
      }
    }
    roi_deltas.splice(0, roi_deltas.length, ...metrics.values());
  } catch { halts.push("recap-evidence-unavailable"); }
  let pending = [];
  try { ({ pending } = readObservationEvidence(records, project, now, { realClock })); }
  catch { halts.push("observation-evidence-unavailable"); }
  if (budget.error || circuit.error) halts.push("corrupt-state");
  if (budget.paused) halts.push("budget-paused");
  if (circuit.project?.quarantined) halts.push("circuit-open");
  if (circuit.main_ci?.broken) halts.push("main-ci-broken");
  return { project, shipped, roi_deltas, pending, halted_waves, halts,
    budget: budget.error ? null : { limits: budget.limits, usage: budget.usage, paused: budget.paused },
    circuit: circuit.error ? null : {
      project_open: circuit.project.quarantined, main_ci_broken: circuit.main_ci?.broken ?? false,
      quarantined: Object.entries(circuit.briefs).filter(([, value]) => value.quarantined).map(([id]) => id).sort(),
    } };
}

export function renderPortfolioDigest(digest) {
  const lines = ["# Portfolio Improvement Ledger", "", `${digest.period} · ${digest.since} to ${digest.date} UTC`];
  for (const item of digest.projects) {
    lines.push("", `## ${item.project}`, "", `Shipped (${item.shipped.length}): ${item.shipped.map(({ change_id }) => change_id).join(", ") || "none"}`);
    for (const { change_id, metric, delta, unit } of item.roi_deltas) {
      lines.push(`- ${change_id} · ${metric} · ${delta} ${unit} improvement`);
    }
    if (item.budget) {
      for (const [window, { usd, runs }] of Object.entries(item.budget.usage)) {
        lines.push(`- ${window} budget · USD ${usd}/${item.budget.limits[window + "_usd"] ?? "uncapped"} · runs ${runs}/${item.budget.limits[window + "_runs"] ?? "uncapped"}`);
      }
    }
    lines.push(`- Quarantined · ${item.circuit?.quarantined.join(", ") || "none reported"}`,
      `- Halts · ${item.halts.join(", ") || "none"} · ${item.halted_waves} halted waves`);
    for (const { kind, count } of item.pending) lines.push(`- Pending ${kind} · ${count}`);
  }
  return lines.join("\n") + "\n";
}

export function portfolioDigest(root, options = {}) {
  const period = options.period ?? "weekly";
  const durations = { daily: 1, weekly: 7 };
  if (!Object.hasOwn(durations, period)) throw new Error("Expected --period daily or weekly");
  const now = observationClock(options.now);
  const date = new Date(now).toISOString().slice(0, 10);
  const today = Date.parse(`${date}T00:00:00Z`);
  const since = options.since ?? new Date(today - (durations[period] - 1) * 86_400_000).toISOString().slice(0, 10);
  if (!validCalendarDate(since) || since > date) throw new Error("Expected a non-future ISO date for --since");
  const records = privateRecordsRoot(options["records-root"] ?? process.env.RECORDS_ROOT);
  const { projects } = managedProjects(root, options);
  const states = portfolioState(records, projects, new Date(now).toISOString(), { validatedRoot: true, strictClock: true });
  const observations = { realClock: options.now === undefined };
  const result = { schema_version: 1, period, since, date, projects: projects.map((project) =>
    summarizeProject(root, project, records, states.get(project), Date.parse(`${since}T00:00:00Z`), now, observations)) };
  if (options.write) withLock(root, () => {
    atomicWrite(safeVaultPath(root, `logs/${date.slice(0, 7)}/${date}-portfolio-digest.md`), renderPortfolioDigest(result));
    result.next_action = vaultWriteNextAction;
  });
  return result;
}
