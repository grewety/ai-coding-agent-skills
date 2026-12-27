import { createPrivateKey, createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { lstatSync, mkdirSync, realpathSync, rmdirSync, unlinkSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { assertDecisionAllowsWave } from "./decision-gate-bridge.mjs";
import { assertContainedPath, privateRecordsRoot, publishBytes, readBytes, readPrivateJson,
  verifyPrivateDirectory } from "./record-io.mjs";
import { effectiveBounds } from "./wave-train-extensions.mjs";
import { claimWave, decisionDirectory, grantDigest, settleWave, syncDirectory, validatedGrant, verifiedClaim,
  verifiedRecordedSettlement, verifiedSettlement, verifySafety, waveSettlementBytes } from "./wave-train-lifecycle.mjs";
import { hash, wavePath, validateRecap, verifyRecap } from "./wave-recap-proof.mjs";
import { liveChannel } from "./wave-live.mjs";

const MAX = 65536;
const encode = value => Buffer.from(JSON.stringify(value) + "\n");
const exists = file => lstatSync(file, { throwIfNoEntry: false });
const publicBytes = key => createPublicKey(key).export({ type: "spki", format: "der" });
const fullId = /^[a-z][a-z0-9-]*-[0-7][0-9a-hjkmnp-tv-z]{25}$/;
function need(ok, message = "Wave custody or evidence mismatch") {
  if (!ok) throw new Error(message);
}

function folder(directory) {
  try { mkdirSync(directory, { mode: 0o700 }); }
  catch (error) { if (error.code !== "EEXIST") throw error; }
  verifyPrivateDirectory(directory);
  return directory;
}

function read(directory, file) {
  need(path.isAbsolute(file) && assertContainedPath(directory, file) === file);
  verifyPrivateDirectory(path.dirname(file));
  const bytes = readBytes(file, MAX);
  let value;
  try { value = readPrivateJson(file, MAX); }
  catch { throw new Error("Invalid private wave JSON"); }
  need(bytes.equals(readBytes(file, MAX)));
  return { value, bytes, digest: hash(bytes) };
}

function options([command, ...args]) {
  const close = command === "close-wave";
  const required = ["claim-dir", "records-root", "project", "change-id", "handover"];
  const optional = ["expected-receipt"];
  if (close) {
    required.push("wave", "claim-id", "launch-evidence", "recap", "root");
    optional.push("recovery-signature");
  }
  const { values, tokens } = parseArgs({ args, tokens: true,
    options: Object.fromEntries([...required, ...optional].map(name => [name, { type: "string" }])) });
  need(tokens.length === Object.keys(values).length && required.every(name => values[name]) &&
    fullId.test(values["change-id"]), "Missing, duplicate or invalid wave arguments");
  if (close) need(/^[1-9]\d*$/.test(values.wave) && Number.isSafeInteger(Number(values.wave)) &&
    path.isAbsolute(values.root) && realpathSync.native(values.root) === values.root);
  return values;
}

function keyFile(keys, publicKey) {
  return path.join(keys, hash(publicKey) + ".pk8");
}

function openKey(file, expected) {
  need(exists(file), "Missing claimant key");
  const bytes = readBytes(file, 512, { ownerOnly: true });
  const key = createPrivateKey({ key: bytes, format: "der", type: "pkcs8" });
  need(key.asymmetricKeyType === "ed25519" && publicBytes(key).equals(expected), "Wrong claimant key");
  return key;
}

function provision(context) {
  const { keys, expectedReceipt, changeId, handoverSha256 } = context;
  const { privateKey } = generateKeyPairSync("ed25519");
  const publicKey = publicBytes(privateKey);
  const file = keyFile(keys, publicKey);
  publishBytes(file, privateKey.export({ type: "pkcs8", format: "der" }));
  publishBytes(file + ".json", encode({ changeId, handoverSha256, receipt: expectedReceipt ?? null }));
  syncDirectory(keys);
  const settlementKey = openKey(file, publicKey);
  try {
    const { claim_id, wave } = claimWave({ ...context, settlementKey, requireChangeId: true });
    return { claim_id, wave };
  } catch (error) {
    // Preserve custody if publication may have succeeded before an interrupted sync.
    if (!context.publicationStarted) {
      unlinkSync(file);
      unlinkSync(file + ".json");
    }
    throw error;
  }
}

function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

function closeProof(context, claim, directory) {
  const { values, grant } = context;
  const evidence = read(directory, values["launch-evidence"]);
  const recap = read(directory, values.recap);
  const launch = evidence.value;
  need(launch.project === grant.project && launch.wave === claim.wave && launch.adapter === claim.adapter &&
    launch.grant_sha256 === claim.grant_sha256 && launch.handover_sha256 === claim.handover_sha256 &&
    launch.claim_id === claim.claim_id && Array.isArray(launch.shipments));
  const settlement = { ...launch, evidence_sha256: evidence.digest, recap_sha256: recap.digest };
  need(verifiedSettlement(settlement, claim), "Missing native launch evidence");
  validateRecap(recap.value, grant, claim, settlement);
  need(same(launch.shipments.map(item => item.change_id), recap.value.shipped_ids) &&
    same(launch.shipments.map(item => item.receipt), recap.value.shipment_receipts));
  const ids = [...recap.value.shipped_ids, ...Object.keys(launch.unshipped ?? {})];
  need(ids.length === context.planned.length && new Set(ids).size === ids.length &&
    context.planned.every(id => ids.includes(id)) &&
    Object.values(launch.unshipped ?? {}).every(reason => typeof reason === "string" && reason.trim().length >= 12));
  for (const item of launch.shipments) {
    need(fullId.test(item.change_id) && /^[a-f0-9]{40}$/.test(item.commit) && /^[a-f0-9]{40}$/.test(item.candidate));
    const receipt = read(directory, path.join(directory, item.change_id + ".json"));
    const proof = receipt.value;
    need(receipt.digest === item.receipt && proof.change_id === item.change_id && proof.integrated === item.commit &&
      proof.project === grant.project && proof.verification?.head === item.candidate && proof.verification.passed === true &&
      proof.review?.head === item.candidate && proof.review.independent === true && proof.review.verdict === "APPROVE",
    "Unverified candidate or independent review");
  }
  return { settlement, recap, launch };
}

function verifyAuthority(context, claim, proof) {
  const { directory, grant, recordsRoot, changeId, handoverSha256, expectedReceipt } = context;
  assertDecisionAllowsWave(recordsRoot, grant.project, Date.now(), changeId, { requireChangeId: true });
  const adapter = verifySafety(directory, grant, grantDigest(grant), handoverSha256, Date.now, () => {
    const live = context.readLive(claim, proof.settlement);
    need(live.native_operation_verified === true && live.root === context.values.root &&
      live.evidence_verified === true && (!proof.launch.shipments.length || live.wiki_write_authority === true),
    "Missing live native operation or shipment authority");
    return live;
  }, expectedReceipt);
  need(adapter === claim.adapter, "Wave adapter changed");
}

async function ship(context, claim, proof, directory, installedWiki) {
  const { values, grant, recordsRoot } = context;
  const root = values.root;
  const [lib, wiki] = await installedWiki(root);
  const project = grant.project;
  wiki.requireProject(root, project, "close-wave");
  const { launch, recap } = proof;
  for (const item of launch.shipments) {
    verifyAuthority(context, claim, proof);
    const file = path.join(directory, item.change_id + ".shipped.json");
    wiki.withVaultLock(root, () => {
      wiki.requireClean(root);
      const shipped = () => wiki.readShippedBriefs(root, project).filter(row => row.data.change_id === item.change_id);
      if (!shipped().length) {
        need(!exists(file), "Previously shipped brief missing");
        wiki.briefShip(root, { project, "change-id": item.change_id, "records-root": recordsRoot, owner: item.owner,
          commit: item.commit, receipt: item.receipt, summary: item.summary, commitTransition: true });
      }
      wiki.requireClean(root);
      const rows = shipped();
      need(rows.length === 1 && rows[0].data.shipped_commit === item.commit && rows[0].data.receipt_sha256 === item.receipt);
      const revision = lib.git(root, ["log", "-1", "--format=%H", "--", path.relative(root, rows[0].file)]).stdout.trim();
      need(/^[0-9a-f]{40}$/.test(revision));
      const bytes = encode({ revision, receipt: item.receipt, claim_id: claim.claim_id });
      if (!exists(file)) publishBytes(file, bytes);
      need(readBytes(file, MAX).equals(bytes));
    });
  }
  const record = read(directory, path.join(directory, "verification.json")).value;
  need(same(record.shipped_change_ids, recap.value.shipped_ids));
  const preview = wiki.auditWave(root, { project, recordsRoot, evidenceRoot: directory, waveRecord: "verification.json",
    findings: launch.findings, retrospective: Object.fromEntries(wiki.RETROSPECTIVE_KEYS.map((key, index) =>
      [key, recap.value.answers[index + 1]])) });
  need(preview.friction.status === "measured" && preview.drift?.complete && !preview.pitfalls_audit.needs_pruning &&
    preview.pitfalls_audit.active_count === recap.value.pitfalls.active_count &&
    hash(encode(preview.drift)) === recap.value.drift.evidence_sha256, "Incomplete wave audit");
  if (preview.candidates.some(item => item.gate === "human-required")) {
    need(recap.value.governance.hard && !recap.value.governance.auto_promote, "Governance requires a human decision");
  }
  const audit = path.join(directory, "audit.json");
  if (!exists(audit)) publishBytes(audit, encode(preview));
  need(readBytes(audit, 1048576).equals(encode(preview)));
}

async function close(context, installedWiki) {
  const { directory, grant, values, keys, expectedReceipt } = context;
  const wave = Number(values.wave);
  const stem = wavePath(directory, grant, wave);
  const claim = verifiedClaim(stem + ".claim.json", grantDigest(grant), wave);
  need(claim.claim_id === values["claim-id"] && claim.handover_sha256 === context.handoverSha256);
  const recovery = values["recovery-signature"];
  const publicKey = claim.settlement_public_key && Buffer.from(claim.settlement_public_key, "base64");
  const file = publicKey && keyFile(keys, publicKey);
  if (file && exists(file + ".json")) {
    const anchor = read(keys, file + ".json").value;
    need(anchor.changeId === context.changeId && anchor.handoverSha256 === claim.handover_sha256);
    if (anchor.receipt) effectiveBounds(directory, grant, claim.grant_sha256, anchor.receipt);
  } else need(recovery, "Missing claimant key anchor");
  verifyPrivateDirectory(stem);
  const proof = closeProof(context, claim, stem);
  const { settlement, recap } = proof;
  const result = { claim_id: claim.claim_id, wave, status: "settled" };
  const settled = stem + ".settled.json";
  function reconcile() {
    const prior = read(directory, settled).value;
    need(verifiedRecordedSettlement(prior, claim, grant) &&
      waveSettlementBytes(claim, prior).equals(waveSettlementBytes(claim, settlement)));
    verifyRecap(directory, grant, claim, prior);
    if (!file) return result;
    verifyPrivateDirectory(keys);
    try {
      const info = exists(file);
      if (!info) return result;
      if (prior.authority === "recovery") {
        if (!info.isFile() || info.nlink !== 1 || realpathSync.native(file) !== file) return result;
      } else openKey(file, publicKey);
      unlinkSync(file);
    } catch (error) {
      // The verified operator settlement survives a key the OS cannot retire.
      if (prior.authority === "recovery" && ["EACCES", "EPERM"].includes(error.code)) return result;
      throw error;
    }
    syncDirectory(keys);
    return result;
  }
  if (exists(settled)) return reconcile();
  let settlementKey, recoverySignature;
  if (recovery) {
    recoverySignature = read(directory, recovery).value.signature;
    need(grant.recovery_public_key && typeof recoverySignature === "string" &&
      /^[A-Za-z0-9+/]{86}==$/.test(recoverySignature) &&
      Buffer.from(recoverySignature, "base64").toString("base64") === recoverySignature &&
      verify(null, waveSettlementBytes(claim, settlement),
        { key: Buffer.from(grant.recovery_public_key, "base64"), type: "spki", format: "der" },
        Buffer.from(recoverySignature, "base64")), "Invalid operator recovery signature");
  } else settlementKey = openKey(file, publicKey);
  verifyAuthority(context, claim, proof);
  if (proof.launch.shipments.length) await ship(context, claim, proof, stem, installedWiki);
  else need(!proof.launch.findings, "Empty shipment cannot supply drift findings");
  const target = path.join(stem, "recap.json");
  if (!exists(target)) publishBytes(target, recap.bytes);
  syncDirectory(stem);
  verifyRecap(directory, grant, claim, settlement);
  verifyAuthority(context, claim, proof);
  need(same(closeProof(context, claim, stem).settlement, settlement));
  settleWave({ directory, grant, wave, settlement, settlementKey, recoverySignature, expectedReceipt });
  return reconcile();
}

export async function lifecycleCommand(args, installedWiki) {
  const values = options(args);
  const directory = privateRecordsRoot(values["claim-dir"]);
  const grantFile = path.join(directory, "grant.json");
  const grant = validatedGrant(read(directory, grantFile).value);
  const digest = grantDigest(grant);
  const recordsRoot = decisionDirectory(directory, grant, process.env, undefined, values["records-root"]);
  const changeId = values["change-id"];
  const handover = read(directory, values.handover);
  const planned = handover.value.planned;
  need(values.project === grant.project && handover.value.grant_sha256 === digest &&
    Array.isArray(planned) && planned.includes(changeId) && planned.every(id => fullId.test(id)) &&
    new Set(planned).size === planned.length, "Unbound wave handover");
  const pin = values["expected-receipt"] && read(directory, values["expected-receipt"]).value;
  const { receipt } = effectiveBounds(directory, grant, digest, pin);
  need(!receipt || (pin && pin.count === receipt.count), "Current extension receipt required");
  if (handover.value.receipt) effectiveBounds(directory, grant, digest, handover.value.receipt);
  const keys = folder(path.join(directory, "keys"));
  const channel = liveChannel();
  const context = { directory, grant, recordsRoot, changeId, planned, values, handoverSha256: handover.digest,
    keys, expectedReceipt: receipt,
    beforePublication() { context.publicationStarted = true; },
    readLive(claim, settlement) {
      need(grantDigest(read(directory, grantFile).value) === digest && read(directory, values.handover).digest === handover.digest);
      const current = effectiveBounds(directory, grant, digest, receipt).receipt;
      need(same(current, receipt), "Extension history changed");
      return channel.read({ operation: args[0], project: grant.project, change_id: changeId,
        grant_sha256: digest, handover_sha256: handover.digest, receipt_sha256: receipt?.sha256 ?? null,
        ...(claim && { wave: claim.wave, claim_id: claim.claim_id }),
        ...(settlement && { evidence_sha256: settlement.evidence_sha256, recap_sha256: settlement.recap_sha256 }) });
    } };
  try {
    if (args[0] === "claim-wave") return provision(context);
    const guard = path.join(directory, grant.grant_id + "-wave-" + values.wave + ".closing");
    try { mkdirSync(guard, { mode: 0o700 }); }
    catch { throw new Error("Concurrent or interrupted close requires reconciliation"); }
    try { return await close(context, installedWiki); }
    finally { rmdirSync(guard); }
  } finally { await channel.close(); }
}
