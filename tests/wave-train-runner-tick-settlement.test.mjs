import { test as nodeTest } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { publish, reconcileMember } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-integration.mjs";
import { runTick } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-tick.mjs";
import { save } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-wrapper.mjs";
import { readCheckpoint, writeCheckpoint } from "../skills/delivery-operations/release-train-supervisor/scripts/runner-custody.mjs";
import { grantDigest } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs";
import { hash } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-recap-proof.mjs";
import { wavePolicy } from "../skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs";
import { tickCases, scratch, tickPipeline, integrationFixture } from "./wave-train-runner-tick-helpers.mjs";

const { isolated, runIsolated } = tickCases(nodeTest, import.meta.url);

function settlementFixture(t) {
  const fixture = integrationFixture(t);
  const { root, grant, ctx, crash, commit, member } = fixture;
  const state = scratch(t);
  tickPipeline(root, grant);
  const registry = path.join(state, "registry.json");
  const source = 'export default globalThis[' + JSON.stringify(root) + '];';
  const pin = hash(source);
  grant.host_sha256 = pin;
  const digest = grantDigest(grant);
  let ciHead = member.initial_head;
  globalThis[root] = { ...ctx.host, policy_required: false, pipelines: [grant.pipeline_sha256], project: "demo", adapter: "herdr", vault: root, grant: digest,
    observe(request) {
      return { ...request, observed_at: Date.now(), revoked: false, phase_authority: true, live_scope_verified: true,
        adapter_qualified: true, adapter: "herdr", custody_verified: true, budget_available: true, run_state: "active",
        goal_drift: false, scope_drift: false, invariant_drift: false, ci_failure: false, security_finding: false,
        trigger_authorized: true, wiki_write_authority: true, evidence_verified: true,
        status: "green", head: ciHead, reference: "verified" };
    } };
  t.after(() => { delete globalThis[root]; });
  fs.writeFileSync(path.join(root, "runner-host.mjs"), source, { mode: 0o600 });
  save(path.join(root, "grant.json"), grant);
  const wave = readCheckpoint(root, "wave", "demo-wave-1");
  wave.closeout.policy = wavePolicy(root, wave, { ...globalThis[root], host_sha256: pin }, true).handover;
  writeCheckpoint(root, wave);
  save(registry, [{ root, project: "demo", host_sha256: pin, grant_sha256: digest, vault: root, status: "idle", restarts: [] }]);
  save(path.join(state, "portfolio.json"), { schema_version: 1, registry, max_drivers: 2 });
  save(path.join(state, "driver-reservations.json"), { schema_version: 1, reservations: [] });
  const tick = () => runTick(root, pin, state);
  function loseMergeAcknowledgement() {
    fs.appendFileSync(path.join(root, "pipeline.json"), " ");
    crash.add("merge");
  }
  return { ...fixture, wave, tick, loseMergeAcknowledgement, confirmCI() { ciHead = commit; } };
}

isolated("Tick records pipeline policy before mutation and holds after a lost conditional merge", async t => {
  const { tick, actions, loseMergeAcknowledgement } = settlementFixture(t);
  assert.equal((await tick()).status, "observed");
  loseMergeAcknowledgement();
  assert.equal((await tick()).status, "held");
  assert.deepEqual(actions, ["push", "create-pr", "merge"]);
});

isolated("Tick resumes a lost conditional merge and holds for exact integrated CI", async t => {
  const { root, ctx, wave, member, slot, actions, tick, loseMergeAcknowledgement, confirmCI } = settlementFixture(t);
  const currentWave = () => readCheckpoint(root, "wave", wave.wave_id);
  await publish(ctx, currentWave(), member, slot);
  loseMergeAcknowledgement();
  await assert.rejects(reconcileMember(ctx, currentWave(), member, slot, "merge-ready"), /lost acknowledgement/);
  assert.equal((await tick()).status, "held");
  assert.deepEqual(actions, ["push", "create-pr", "merge"]);
  confirmCI();
  assert.equal((await tick()).status, "settled");
  assert.deepEqual(actions, ["push", "create-pr", "merge", "archive", "brief-ship", "settlement", "wave-recap", "pitfalls", "relay"]);
  assert.equal(readCheckpoint(root, "slot", member.change_id).spend, 1);
});

runIsolated();
