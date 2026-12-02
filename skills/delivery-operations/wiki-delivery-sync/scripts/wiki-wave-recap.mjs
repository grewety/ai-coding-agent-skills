import { constants, closeSync, fstatSync, openSync, readSync } from "node:fs";
import path from "node:path";
import { atomicWrite, briefIdClaims, generateChangeId, lanes, safeVaultPath, sha256Hex,
  slugPattern, validCalendarDate, withLock } from "./lib.mjs";
import { readLaneBriefs, readShippedBriefs, requireProject } from "./wiki.mjs";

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

function auditFriction(root, record) {
  const { source, sha256 } = record.friction_log;
  const evidence = { source, sha256 };
  const unavailable = (reason) => ({ status: "unavailable", evidence, reason, receipt_retries: null, counts: null });
  let bytes;
  try {
    bytes = readEvidence(root, source);
  } catch (error) {
    return unavailable(error.code === "ENOENT" ? "missing" : "unreadable");
  }
  if (sha256Hex(bytes) !== sha256) return unavailable("digest_mismatch");
  try {
    const log = JSON.parse(bytes);
    const counts = Object.fromEntries([...Object.keys(operational), ...Object.keys(governance)].map((key) => [key, 0]));
    if (log.schema_version !== 1 || log.project !== record.project || log.wave_id !== record.wave_id ||
        log.complete !== true || !Array.isArray(log.events)) return unavailable("incomplete_or_invalid");
    for (const kind of log.events) {
      if (typeof kind !== "string" || !Object.hasOwn(counts, kind)) return unavailable("incomplete_or_invalid");
      counts[kind] += 1;
    }
    return { status: "measured", evidence, receipt_retries: counts.receipt_retry, counts };
  } catch {
    return unavailable("incomplete_or_invalid");
  }
}

function candidate(record, kind, count, evidence, isGovernance) {
  const slug = `wave-${kind.replaceAll("_", "-")}`;
  // Repeated audits of the same wave identity, closure date and event kind share an ID.
  const identity = sha256Hex(JSON.stringify([record.project, record.wave_id, kind]));
  const id = generateChangeId(slug, Date.parse(`${record.date}T00:00:00Z`), Buffer.from(identity.slice(0, 20), "hex"));
  return {
    change_id: id, slug, kind, count, evidence,
    status: isGovernance ? "observation" : "brief",
    gate: isGovernance ? "human-required" : "full-delivery",
    detail: isGovernance ? governance[kind] : operational[kind],
  };
}

export function auditWave(root, { project, evidenceRoot, waveRecord }) {
  requireProject(root, project, "wave-recap");
  if (!path.isAbsolute(evidenceRoot ?? "")) throw new Error("An absolute --evidence-root is required");
  const { bytes, record } = readVerificationRecord(evidenceRoot, waveRecord);
  if (record?.schema_version !== 1 || record.project !== project ||
      typeof record.wave_id !== "string" || record.wave_id.length > 100 || !slugPattern.test(record.wave_id) ||
      !validCalendarDate(record.date) || record.date < "1970-01-01" || !["completed", "halted"].includes(record.state) ||
      !validEvidencePath(record.friction_log?.source) || typeof record.friction_log.sha256 !== "string" ||
      !digestPattern.test(record.friction_log.sha256)) throw new Error(`Wave verification record ${waveRecord}: invalid closed record`);
  const evidence = { source: waveRecord, sha256: sha256Hex(bytes) };
  const friction = auditFriction(evidenceRoot, record);
  const candidates = Object.entries(friction.counts ?? {}).filter(([, count]) => count > 0)
    .map(([kind, count]) => candidate(record, kind, count, friction.evidence, Object.hasOwn(governance, kind)));
  const provisional_hints = candidates.filter(({ status }) => status === "brief")
    .map(({ change_id, kind, count, evidence }) => ({ change_id, kind, count, evidence }));
  return { schema_version: 1, project, wave_id: record.wave_id, date: record.date, state: record.state,
    authority: "none", evidence, friction, candidates, provisional_hints };
}

function laterBrief(recap, item) {
  const fields = {
    title: `Wave feedback — ${item.kind.replaceAll("_", " ")}`, type: "brief", project: recap.project,
    slug: item.slug, change_id: item.change_id, github_issue: "null", lane: "later",
    status: item.status, gate: item.gate, track: "loop-improvement", updated: recap.date,
  };
  return ["---", ...Object.entries(fields).map(([key, value]) => `${key}: ${value}`), "---", "",
    `# ${fields.title}`, "", item.detail, "",
    `Wave ${recap.wave_id} recorded ${item.count} event(s).`,
    `Verification record: ${recap.evidence.source} (SHA-256 ${recap.evidence.sha256})`,
    `Friction log: ${item.evidence.source} (SHA-256 ${item.evidence.sha256})`, "",
    "## Scope", "", "Verify the evidence and establish concrete scope before promotion.", "",
    "## Hard Invariants", "", "Preserve all applicable approvals, independent review, CI and security gates.", "",
  ].join("\n");
}

export function writeWaveRecap(root, recap, { writeRecap, writeBriefs }) {
  if (!writeRecap && !writeBriefs) return;
  withLock(root, () => {
    const { project, wave_id: wave } = recap;
    const pending = new Map();
    const add = (relative, content) => {
      const file = safeVaultPath(root, relative);
      try {
        if (readRegular(file).toString("utf8") !== content) throw new Error("Wave output already exists with different content");
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        pending.set(file, content);
      }
    };
    if (writeRecap) add(`logs/wave-recaps/${project}/${wave}.json`, `${JSON.stringify(recap, null, 2)}\n`);
    if (writeBriefs && recap.candidates.length) {
      const occupied = new Map();
      const briefs = [...lanes.flatMap((lane) => readLaneBriefs(root, project, lane, { includeInvalid: true })),
        ...readShippedBriefs(root, project)];
      for (const brief of briefs) {
        for (const id of briefIdClaims(brief)) {
          if (!occupied.has(id)) occupied.set(id, []);
          occupied.get(id).push(brief.file);
        }
      }
      for (const item of recap.candidates) {
        const relative = `projects/${project}/briefs/later/${item.change_id}.md`;
        const claims = occupied.get(item.change_id) ?? [];
        if (claims.length && (claims.length !== 1 || claims[0] !== safeVaultPath(root, relative))) {
          throw new Error("Wave candidate identity already exists outside its expected later brief");
        }
        add(relative, laterBrief(recap, item));
      }
    }
    for (const [file, content] of pending) atomicWrite(file, content, { createOnly: true });
  });
}
