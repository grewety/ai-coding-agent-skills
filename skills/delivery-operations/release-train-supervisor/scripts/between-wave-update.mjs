import path from "node:path";
import { assertContainedPath, parseRecordJson, publishBytes, readBytes, verifyPrivateDirectory } from "./record-io.mjs";
import { frictionKey, requireValid as need, runnerOptions } from "./pipeline-schema.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { decisionCard } from "./triage-recovery.mjs";

const sha = value => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
const version = value => typeof value === "string" && /^(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/.test(value);

function validReleaseTime(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,3}))?Z$/.exec(value);
  if (!match) return false;
  const canonical = match[1] + "." + (match[2] ?? "").padEnd(3, "0") + "Z";
  const time = Date.parse(canonical);
  return Number.isFinite(time) && new Date(time).toISOString() === canonical;
}

function validNotice(notice) {
  const keys = notice?.resolved_friction_keys;
  return notice?.schema_version === 1 && Object.keys(notice).length === 7 &&
    version(notice.version) && sha(notice.git_sha) && typeof notice.requires_skill_sync === "boolean" &&
    typeof notice.requires_wiki_runtime_sync === "boolean" && validReleaseTime(notice.released_at) &&
    Array.isArray(keys) && keys.every(frictionKey) && new Set(keys).size === keys.length;
}

export function shouldUpdateBetweenWaves(policy, notice, facts) {
  if (!["auto", "relevant-only"].includes(policy) || !validNotice(notice) ||
      facts?.authorized !== true || facts.verified !== true || facts.clean !== true ||
      facts.siblingLock !== false || facts.waveMutation !== false || !version(facts.version) ||
      !sha(facts.git_sha) || facts.git_sha === notice.git_sha) return false;
  const current = facts.version.split(".").map(Number);
  const delta = notice.version.split(".").map((part, i) => Number(part) - current[i]).find(Boolean) ?? 0;
  if (delta < 0 || (delta === 0 && facts.newerSha !== true)) return false;
  return policy === "auto" || (Array.isArray(facts.hitKeys) &&
    notice.resolved_friction_keys.some(key => facts.hitKeys.includes(key)));
}

const rollbackQuirk = { classification: "framework", friction_key: "framework-update-failed",
  title: "Framework update failed", summary: "Check release verification and baseline restoration" };

async function acknowledge(ctx, notice) {
  const { host } = ctx;
  const payload = { version: notice.version, git_sha: notice.git_sha, project: ctx.grant.project };
  const bytes = Buffer.from(JSON.stringify(payload) + "\n");
  const fingerprint = hash(bytes);
  const live = await ctx.check("update-ack", { payload_sha256: fingerprint });
  if (live.relay_authority !== true || live.binding_verified !== true || live.hubBus !== host.hubBus ||
      live.sanitized !== true) return "held";
  try {
    const directory = assertContainedPath(host.hubBus, "inbox/acks");
    verifyPrivateDirectory(directory);
    const file = path.join(directory, fingerprint + ".json");
    if (!readBytes(file, 4096, { missing: true })) publishBytes(file, bytes);
    return readBytes(file, 4096).equals(bytes) ? "acknowledged" : "held";
  } catch { return "held"; }
}

async function applyUpdate(ctx, policy, notice, lock) {
  const { host } = ctx;
  const update = host.update;
  const inspect = async () => update.inspect({ notice: structuredClone(notice), lock, policy });
  const facts = await inspect();
  if (facts?.exclusive !== true || !shouldUpdateBetweenWaves(policy, notice, facts)) return ctx.save({ updateStatus: "skipped" });
  const baseline = await update.snapshot({ lock, version: facts.version, git_sha: facts.git_sha });
  need(typeof baseline === "string" && /^[a-f0-9]{64}$/.test(baseline), "Missing recoverable baseline");
  const live = await ctx.check("framework-update", { baseline, release: hash(JSON.stringify(notice)), policy });
  const fresh = await inspect();
  if (live.update_authorized !== true || fresh?.exclusive !== true ||
      !shouldUpdateBetweenWaves(policy, notice, fresh) || fresh.version !== facts.version ||
      fresh.git_sha !== facts.git_sha) return ctx.save({ updateStatus: "held" });
  ctx.signal.throwIfAborted();
  ctx.save({ updateStatus: "applying", baseline });
  try {
    need(await update.apply({ lock, baseline, signal: ctx.signal, notice: structuredClone(notice) }) === true &&
      await update.doctor({ lock }) === true && await update.strictCheck({ lock }) === true &&
      await update.verify({ lock, version: notice.version, git_sha: notice.git_sha }) === true,
    "Update verification failed");
  } catch {
    let verified = false;
    try {
      verified = await update.rollback({ lock, baseline }) === true &&
        await update.verifyBaseline({ lock, baseline }) === true;
    } catch { /* Leave the wave blocked until restoration is proven. */ }
    ctx.save({ updateStatus: verified ? "restored" : "uncertain", triageQuirks: [rollbackQuirk] });
    return;
  }
  ctx.save({ updateStatus: "updated", release: notice });
}

async function beforeClaim(ctx, policy, lock) {
  const { host, state } = ctx;
  if (!state.updateStatus) {
    let bytes;
    try {
      bytes = readBytes(assertContainedPath(host.hubBus, "broadcast/release.json"), 65536);
    } catch {
      return ctx.save({ updateStatus: "warning", updateWarning: "Release broadcast unavailable" });
    }
    let notice;
    try { notice = parseRecordJson(bytes); }
    catch { return ctx.save({ updateStatus: "held" }); }
    if (!validNotice(notice) || !host.update || !lock) return ctx.save({ updateStatus: "held" });
    await applyUpdate(ctx, policy, notice, lock);
  }
  if (["applying", "uncertain"].includes(state.updateStatus)) {
    await decisionCard(ctx, "Unverified framework baseline");
    throw new Error("Unverified framework baseline");
  }
  if (state.updateStatus === "updated" && !state.updateAck) {
    ctx.save({ updateAck: await acknowledge(ctx, state.release) });
  }
}

export async function coordinatedClaim(ctx, claim) {
  const policy = runnerOptions(ctx.pipeline).update_policy;
  const run = async lock => {
    const { updateStatus, updateAck, effects, claim: claimed } = ctx.state;
    const pending = ["applying", "uncertain"].includes(updateStatus) || (updateStatus === "updated" && !updateAck);
    const fresh = policy !== "manual" && !claimed && !Object.values(effects).some(effect => effect.name === "claim-wave");
    if (pending || fresh) {
      await beforeClaim(ctx, policy, lock);
    }
    await claim(ctx);
  };
  if (!ctx.host.withClaimLock) return run(null);
  await ctx.host.withClaimLock(ctx.host.vault, run);
  need(ctx.state.claim && ctx.state.stage === "IMPLEMENT", "Unconfirmed claim coordination");
}
