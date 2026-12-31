import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import { privateTemporaryDirectory } from "../skills/software-development/openspec-delivery/scripts/agent-configuration.mjs";
import { stableJson } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { reviewLedgerAnchor, reviewLedgerIdentity } from "../skills/software-development/openspec-delivery/scripts/low-touch-policy.mjs";

const cli = fileURLToPath(new URL("../skills/software-development/openspec-delivery/scripts/delivery-cli.mjs", import.meta.url));
const change = "inspect-policy";
const digest = value => createHash("sha256").update(value).digest("hex");
const marker = policy => "<!-- openspec-low-touch: " + JSON.stringify(policy) + " -->\n";
const tokens = { maxReviews: 12, budget: { schemaVersion: 2, mode: "tokens", maxInvocationTokens: 1000000,
  maxRunTokens: 10000000, maxChangeTokens: 20000000, maxRounds: 4, maxPackets: 20 } };

function snapshot(root) {
  return readdirSync(root, { recursive: true }).sort().map(name => {
    const file = path.join(root, name);
    const info = lstatSync(file);
    return [name, info.mode, info.mtimeMs, info.isFile() && digest(readFileSync(file))];
  });
}

function fixture(t, policy, { draft = false, unmerged = false, proposal = "# Proposal\n" } = {}) {
  const profile = privateTemporaryDirectory("policy-context-");
  t.after(() => rmSync(profile, { force: true, recursive: true, maxRetries: 5 }));
  // Keep the entire fixture snapshot separate from PowerShell’s per-profile startup cache.
  const root = process.platform === "win32" ? path.join(profile, "data") : profile;
  const repo = path.join(root, "repo");
  const config = path.join(root, "config");
  const state = path.join(root, "state");
  const records = path.join(state, "changes", change);
  const env = { ...process.env, HOME: profile, USERPROFILE: profile,
    APPDATA: path.join(profile, "roaming"), LOCALAPPDATA: path.join(profile, "local"),
    GIT_CONFIG_GLOBAL: path.join(root, "empty"), GIT_CONFIG_NOSYSTEM: "1",
    OPENSPEC_DELIVERY_CONFIG_ROOT: config, OPENSPEC_DELIVERY_RECORDS_ROOT: state,
    OPENSPEC_DELIVERY_CACHE_ROOT: path.join(root, "cache"), OPENSPEC_DELIVERY_HOST_CONFIG: path.join(config, "host.json") };
  const write = (file, value) => {
    mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    writeFileSync(file, value, { mode: 0o600 });
  };
  const git = (...args) => execFileSync("git", args, { cwd: repo, env, encoding: "utf8" }).trim();
  const commit = () => {
    git("add", ".");
    git("-c", "user.name=Fixture", "-c", "user.email=test@example.invalid", "commit", "-qm", "fixture");
    return git("rev-parse", "HEAD");
  };
  const agents = path.join(repo, "AGENTS.md");
  write(agents, typeof policy === "string" ? policy : marker(policy));
  write(path.join(repo, "openspec/config.yaml"), "schema: spec-driven\n");
  git("init", "-q", "-b", "main");
  configureFixtureGit(repo);
  const target = commit();
  git("update-ref", "refs/remotes/origin/main", target);
  git("checkout", "-qb", "change/" + change);
  if (unmerged) write(agents, marker(tokens));
  const parent = unmerged ? commit() : target;
  const dir = path.join(repo, "openspec/changes", change);
  write(path.join(dir, ".openspec.yaml"), "schema: spec-driven\n");
  write(path.join(dir, "proposal.md"), proposal);
  write(path.join(dir, "tasks.md"), "## 1. Policy\n- [ ] 1.1 Inspect\n");
  const plan = draft ? null : commit();
  const args = phase => ["--change", change, "--phase", phase];
  function run(options, error = false) {
    const before = snapshot(root);
    const result = spawnSync(process.execPath, [cli, "policy-context", ...options], { cwd: repo, env, encoding: "utf8" });
    assert.equal(result.status, error ? 1 : 0, result.stdout + result.stderr);
    assert.deepEqual(snapshot(root), before);
    return result.stdout;
  }
  const ledgerRoot = path.join(root, "review-ledger");
  const directory = path.join(ledgerRoot, change);
  const hostSha256 = digest('{"private":"never-display"}');
  const canonical = value => stableJson(value) + "\n";
  const anchor = reviewLedgerAnchor(ledgerRoot, change);
  const active = path.join(ledgerRoot, ".direct-review-" + digest(canonical(change)));
  function reserve(phase, attempt, amount, settled = false, configurationSha256 = hostSha256) {
    const versioned = Boolean(policy.budget);
    const invocations = versioned ? amount / tokens.budget.maxInvocationTokens : 1;
    const requestSha256 = digest(attempt);
    const purpose = phase === "planning" ? "approach" : "candidate";
    const reservation = { change, phase, purpose, attempt, requestSha256, invocations,
      target: phase === "planning" ? digest("draft") : plan, mode: policy.mode ?? "auto-approved",
      configurationSha256, scopeSha256: digest("scope"), exportSha256: digest("export"),
      reservedAt: "2026-01-01T00:00:00.000Z", grantReference: null, retryReference: null,
      ...(versioned ? { schemaVersion: 2, budget: policy.budget, citationPriorStatus: null,
        tokenInvocations: { packets: Array.from({ length: invocations }, (_, i) => i + 1), fallback: false },
        upperTokens: amount } : { schemaVersion: 1, upperUsdMicros: amount }) };
    const name = digest(canonical([change, attempt])) + ".json";
    write(path.join(directory, name), canonical(reservation));
    const file = path.join(directory, "settlement-" + name);
    if (settled) write(file, canonical({ attempt, requestSha256, statusSha256: digest("status"),
      settledAt: "2026-01-01T00:01:00.000Z", ...(versioned ? { schemaVersion: 2, openCitations: false,
        citationResolved: false, chargedTokens: amount, telemetry: [], launches: [] } :
        { schemaVersion: 1, reservedUsdMicros: amount, settledUsdMicros: amount, telemetry: "reported" }) }));
    return file;
  }
  function retain(phase, data, overrides = {}) {
    write(path.join(config, "host.json"), '{"private":"never-display"}');
    mkdirSync(records, { recursive: true, mode: 0o700 });
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const ledgerIdentity = reviewLedgerIdentity(directory, lstatSync(directory, { bigint: true }));
    if (policy.budget) write(anchor, canonical({ change, identity: ledgerIdentity }));
    const usage = JSON.stringify({ schemaVersion: 1, change, phase, parent, target, head: plan ?? parent, plan,
      ledgerRoot, ledgerIdentity, hostSha256, ...data, ...overrides });
    write(path.join(records, "review-spend.json"), usage);
    write(path.join(records, "policy-context.json"), JSON.stringify({ spendSha256: digest(usage) }));
  }
  return { args, run, git, commit, write, agents, reserve, directory, anchor, active, parent, target, plan, records, root, retain,
    query: (phase, error = false, extra = []) => JSON.parse(run([...args(phase), "--json", ...extra], error)) };
}

test("policy-context fixture disables maintenance and snapshots detect real Git mutations", t => {
  const { root, git, write, agents } = fixture(t, tokens);
  assert.equal(git("config", "--local", "--get", "maintenance.auto"), "false");
  assert.equal(git("config", "--local", "--get", "gc.auto"), "0");
  assert.deepEqual(snapshot(root), snapshot(root));

  function assertMutation(name, mutate) {
    const before = snapshot(root);
    mutate();
    const after = snapshot(root);
    const fileDigest = entries => {
      const entry = entries.find(([file]) => file === name);
      assert.equal(typeof entry?.[3], "string", name);
      return entry[3];
    };
    assert.notEqual(fileDigest(after), fileDigest(before), name);
    assert.throws(() => assert.deepEqual(after, before), assert.AssertionError);
  }

  assertMutation(path.relative(root, agents), () => write(agents, "# Edited policy\n"));
  assertMutation(path.join("repo", ".git", "index"), () => git("add", "AGENTS.md"));
  assertMutation(path.join("repo", ".git", "HEAD"), () => git("update-ref", "--no-deref", "HEAD", "HEAD"));
});

test("policy-context reads the integrated draft deterministically and rejects unrelated edits", t => {
  const f = fixture(t, tokens, { draft: true });
  const result = f.query("planning");
  assert.equal(f.run([...f.args("planning"), "--json"]), JSON.stringify(result) + "\n");
  assert.equal(result.mode, "tokens");
  assert.deepEqual(result.limits, { maxReviews: 12, maxRounds: 4, maxPackets: 20, maxMinutes: null,
    maxTotalUsd: null, maxInvocationTokens: 1000000, maxRunTokens: 10000000, maxChangeTokens: 20000000 });
  assert.ok(Object.values(result.remaining).every(value => value === null));
  assert.equal(result.provenance.parent, f.parent);
  assert.equal(result.provenance.source, "AGENTS.md");
  assert.equal(result.provenance.marker, "openspec-low-touch");
  assert.equal(result.provenance.sourceSha256, digest(marker(tokens)));
  assert.equal(result.provenance.hostSha256, null);
  assert.match(f.query("execution", true).error, /frozen/);
  f.write(f.agents, marker({ maxReviews: 99 }));
  assert.match(f.query("planning", true).error, /outside the plan/);
});

test("policy-context uses the historical explicit USD parent through target advancement and exhaustion", t => {
  const f = fixture(t, { mode: "explicit", maxReviews: 7, maxTotalUsd: 18.5 });
  f.git("checkout", "-q", "main");
  f.write(f.agents, marker(tokens));
  const advanced = f.commit();
  f.git("update-ref", "refs/remotes/origin/main", advanced);
  f.git("checkout", "-q", "change/" + change);
  f.write(f.agents, marker(tokens));
  for (const phase of ["planning", "execution", "finish"]) {
    const result = f.query(phase);
    assert.equal(result.phase, phase);
    assert.equal(result.mode, "usd");
    assert.equal(result.provenance.parent, f.parent);
    assert.equal(result.limits.maxReviews, 7);
    assert.equal(result.limits.maxTotalUsd, 18.5);
    assert.equal(result.limits.maxInvocationTokens, null);
  }
  f.reserve("finish", "settled", 18000000, true);
  f.reserve("finish", "held", 500000);
  f.retain("finish", { usage: { usdMicros: { settled: 18000000, held: 500000 } } }, { target: advanced });
  assert.equal(f.query("finish").remaining.usdMicros, 0);
});

test("policy-context preserves unlimited count limits and optional packets", t => {
  for (const maxPackets of [20, undefined]) {
    const f = fixture(t, { maxReviews: 12, budget: { schemaVersion: 2, mode: "unlimited", maxRounds: 4, maxPackets } });
    const result = f.query("finish");
    assert.equal(result.mode, "unlimited");
    assert.deepEqual(result.limits, { maxReviews: 12, maxRounds: 4, maxPackets: maxPackets ?? null, maxMinutes: null,
      maxTotalUsd: null, maxInvocationTokens: null, maxRunTokens: null, maxChangeTokens: null });
  }
});

test("policy-context accounts once for pinned usage, holds and tighter caps and rejects stale observations", t => {
  const f = fixture(t, tokens);
  f.reserve("planning", "prior", 2000000, true);
  f.reserve("execution", "current", 3000000, true);
  f.reserve("execution", "pending", 1000000);
  const usage = { reviews: { settled: 2, held: 1 }, rounds: { settled: 1, held: 1 }, packets: { settled: 5, held: 1 },
    minutes: { settled: 45, held: 0 }, runTokens: { settled: 3000000, held: 1000000 },
    changeTokens: { settled: 5000000, held: 1000000 } };
  const data = { maxMinutes: 180, caps: { maxReviews: 9 }, budget: { ...tokens.budget, maxPackets: 16 }, usage };
  f.retain("execution", data);
  const result = f.query("execution");
  assert.deepEqual(result.remaining, { reviews: 6, rounds: 2, packets: 10, minutes: 135,
    runTokens: 6000000, changeTokens: 14000000, usdMicros: null });
  assert.equal(result.provenance.hostSha256, digest('{"private":"never-display"}'));
  const human = f.run(f.args("execution"));
  assert.ok(!human.includes("never-display"));
  for (const group of [result.limits, result.remaining, result.provenance]) {
    for (const [name, value] of Object.entries(group)) assert.ok(human.includes(name + ": " + (value ?? "unavailable")));
  }
  const input = path.join(f.root, "input.json");
  f.write(input, JSON.stringify({ plan: f.plan, target: f.target, spendSha256: result.provenance.spendSha256 }));
  assert.deepEqual(f.query("execution", false, ["--input", input]), result);
  f.write(input, JSON.stringify({ hostSha256: "0".repeat(64) }));
  assert.match(f.query("execution", true, ["--input", input]).error, /hostSha256/);
  f.retain("execution", data, { change: "other" });
  assert.match(f.query("execution", true).error, /conflicting/);
  f.retain("execution", data, { caps: { maxReviews: 15 } });
  assert.match(f.query("execution", true).error, /ceilings/);
  f.write(path.join(f.records, "review-spend.json"), "{}");
  assert.match(f.query("execution", true).error, /digest/);
});

test("policy-context rejects unmerged parents, missing or ambiguous markers, excluded phases and invalid flags", t => {
  const f = fixture(t, {}, { unmerged: true });
  assert.match(f.query("planning", true).error, /ancestry/);
  const input = path.join(f.root, "override.json");
  f.write(input, JSON.stringify({ target: f.parent }));
  assert.match(f.query("execution", true, ["--input", input]).error, /ancestry/);
  assert.match(f.run(["--help"]), /planning\|execution\|finish/);
  for (const args of [[], f.args("other"), [...f.args("planning"), "--phase", "finish"], ["--write"]]) {
    assert.equal(JSON.parse(f.run(args, true)).ok, false);
  }
  const missing = fixture(t, "# No policy\n");
  missing.write(missing.agents, marker(tokens));
  assert.match(missing.query("execution", true).error, /Missing integrated/);
  assert.match(fixture(t, marker(tokens).repeat(2)).query("planning", true).error, /Ambiguous/);
  assert.match(fixture(t, { phases: ["planning"] }).query("finish", true).error, /allowlist/);
});

test("policy-context binds the anchored review ledger and refuses omitted holds, tampering and active writes", t => {
  const f = fixture(t, tokens);
  const file = f.reserve("execution", "one", 1000000, true);
  const data = { usage: { changeTokens: { settled: 1000000, held: 0 } } };
  f.retain("execution", data);
  assert.equal(f.query("execution").remaining.changeTokens, 19000000);
  const identity = reviewLedgerIdentity(f.records, lstatSync(f.records, { bigint: true }));
  f.retain("execution", data, { ledgerIdentity: identity });
  assert.match(f.query("execution", true).error, /ledger identity/);
  f.retain("execution", data);
  f.write(f.anchor, stableJson({ change, identity }) + "\n");
  assert.match(f.query("execution", true).error, /anchor/);
  f.retain("execution", data);
  f.reserve("planning", "unreported", 1000000);
  assert.match(f.query("execution", true).error, /totals/);
  const settlement = JSON.parse(readFileSync(file, "utf8"));
  f.write(file, stableJson({ ...settlement, chargedTokens: 0 }) + "\n");
  assert.match(f.query("execution", true).error, /settlement/);
  f.write(f.active, "busy");
  assert.match(f.query("execution", true).error, /busy/);
  rmSync(f.active);
  mkdirSync(path.join(f.directory, "lock"));
  assert.match(f.query("execution", true).error, /busy/);
});

test("policy-context preserves settled planning charges across a reviewer host update", t => {
  const f = fixture(t, tokens);
  const host = path.join(f.root, "config", "host.json");
  f.write(host, '{"model":"previous"}');
  const previous = digest(readFileSync(host));
  f.reserve("planning", "prior", 2000000, true, previous);
  const data = { usage: { changeTokens: { settled: 2000000, held: 1000000 } } };
  f.retain("execution", data);
  const current = digest(readFileSync(host));
  assert.notEqual(current, previous);
  f.reserve("execution", "pending", 1000000);
  const result = f.query("execution");
  assert.equal(result.provenance.hostSha256, current);
  assert.equal(result.remaining.changeTokens, 17000000);

  f.retain("execution", data, { hostSha256: previous });
  assert.match(f.query("execution", true).error, /conflicting review spend/);
  f.retain("execution", data);
  f.reserve("execution", "pending", 1000000, false, previous);
  assert.match(f.query("execution", true).error, /pending review host/);
  f.reserve("execution", "pending", 1000000);
  f.reserve("planning", "prior", 2000000, true, "invalid");
  assert.match(f.query("execution", true).error, /reservation binding/);
});

test("policy-context keeps automatic legacy ceilings above defaults unless explicitly tightened", t => {
  const f = fixture(t, { mode: "auto-approved", maxReviews: 15, maxTotalUsd: 40 });
  const result = f.query("execution");
  assert.equal(result.limits.maxReviews, 15);
  assert.equal(result.limits.maxTotalUsd, 40);
  f.retain("execution", { caps: { maxReviews: 13, maxTotalUsd: 35 } });
  const narrowed = f.query("execution");
  assert.equal(narrowed.limits.maxReviews, 13);
  assert.equal(narrowed.limits.maxTotalUsd, 35);
});

test("policy-context ignores inline Goal Contract examples in Task-Guided proposals", t => {
  const policy = "<!-- openspec-delivery-mode: goal-first -->\n" + marker(tokens);
  const f = fixture(t, policy, { proposal: "Example opener: ```openspec-goal-contract in prose.\n" });
  assert.equal(f.query("execution").limits.maxMinutes, null);
});
