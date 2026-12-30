---
metadata_version: 1
artifact: proposal
change: ci-windows-shard-rebalance-and-tick-calibration-01mb3jrkxzq9677g490kw94mhc
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1243
---
# Proposal

## Why

In PR #1241, Blacksmith Windows 3/12 took 1,018 seconds despite a placement estimate near 438 seconds. The documentation suite alone measured 811,810 ms of the 1,061,439 ms summed file spans. Concurrent work makes that sum different from elapsed time. Windows 4/12 took 601 seconds with one suite. The two macOS jobs took 359 and 265 seconds. File counts alone hide this imbalance.

## What Changes

Recalibrate Windows twelve-way and macOS two-way placement against run 52749950330. Spread expensive companions across eligible shards and compare both layouts with their current assignments under identical estimates. At external closeout, check whether the Windows peak is below 10 minutes on comparable, separately authorized hosted jobs. The longer-term aim is 7–9 minutes. Neither observation is a local checkbox.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- native-test-scheduling — distinguish job observations from placement estimates and require reproducible comparisons under existing replay bounds.

## Impact

### Write paths

The six product `scope_paths` match the brief and Goal Contract.

- `scripts/shard-weights.json`
- `scripts/test-shard.mjs`
- `openspec/specs/native-test-scheduling/spec.md`
- `tests/test-shard.test.mjs`
- `tests/test-shards.mjs`
- `tests/workflow-hardening.test.mjs`

OpenSpec binds planning artifacts separately under `openspec/changes/ci-windows-shard-rebalance-and-tick-calibration-01mb3jrkxzq9677g490kw94mhc/**`.

### Compatibility and non-goals

`tests/wave-train-runner-tick.mjs`, `tests/wave-train-runner-derivation.mjs` and `tests/openspec-policy-context.mjs` are helpers imported by `documentation.test.mjs`. Top-level `shard-weights.json` keys for these helpers would be stale under `checkShardInventory`. Charge each helper to its actual importing suite. Keep `openspec-policy.test.mjs` and `delivery-operations*.test.mjs` on their own measured parent spans, counting their imports once.

Preserve both matrices, public options, fallback behavior for unaffected layouts, worker limits, fixture isolation, every test and all coverage requirements. No workflow, skill, tick fixture, documentation, package or release edits. Keep the current spec untouched until authorized synchronization.

### Operator authority

Phase 1 permits uncommitted planning and validation only. Implementation, commits, external runs or retries, publication and integration require separate authority.

### Verification

Phase 1 runs only the first three commands. For separately authorized implementation, run all gates in order on Linux. Set `BASELINE_REPO` to the absolute path of a separate clean checkout of the frozen implementation parent with matching dependencies. Set `V8_REPORTS` to a fresh private absolute directory outside both trees. The first Node inline command collects two V8 LCOV reports. The second compares their aggregate rates without rounding.

```sh
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
node --test tests/documentation.test.mjs
node --test tests/test-shard.test.mjs tests/native-test-scheduling.test.mjs tests/workflow-hardening.test.mjs tests/check-candidate.test.mjs
npm test
node -e 'const {BASELINE_REPO, V8_REPORTS} = process.env
const {isAbsolute, join} = require("node:path")
const {realpathSync, existsSync} = require("node:fs")
if (!isAbsolute(BASELINE_REPO) || !isAbsolute(V8_REPORTS) || realpathSync(BASELINE_REPO) === process.cwd()) throw Error("Check coverage paths")
for (const [label, cwd] of [["baseline", BASELINE_REPO], ["candidate", process.cwd()]]) {
  const report = join(V8_REPORTS, label + ".lcov")
  if (existsSync(report)) throw Error("Use a fresh report directory")
  require("node:child_process").execFileSync("npm", ["test", "--", "--experimental-test-coverage", "--test-reporter=lcov", "--test-reporter-destination=" + report], {cwd, stdio: "inherit"})
}'
node -e 'const reports = ["baseline", "candidate"].map(label =>
  require("node:fs").readFileSync(require("node:path").join(process.env.V8_REPORTS, label + ".lcov"), "utf8").split(/\r?\n/))
for (const metric of ["L", "BR", "FN"]) {
  const [base, next] = reports.map(lines => {
    const sum = suffix => lines.filter(line => line.startsWith(metric + suffix + ":")).reduce((n, line) => n + BigInt(line.split(":")[1]), 0n)
    return {hit: sum("H"), total: sum("F")}
  })
  console.log(metric, base, next)
  if (!base.total || !next.total || next.hit * base.total < base.hit * next.total) process.exitCode = 1
}'
npm run build
npm run validate:openspec -- --require-issue
npm run check:candidate -- --base origin/main --json
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Recalibrate Windows 12-shard and macOS 2-shard Blacksmith placement using measured run 52749950330 spans.",
  "scope": [
    "scripts/shard-weights.json",
    "scripts/test-shard.mjs",
    "openspec/specs/native-test-scheduling/spec.md",
    "tests/test-shard.test.mjs",
    "tests/test-shards.mjs",
    "tests/workflow-hardening.test.mjs"
  ],
  "invariants": [
    "Never drop, skip or weaken a test, file or platform shard. Preserve behavioral, security and aggregate V8 coverage.",
    "Keep partitioning deterministic on Linux, macOS and Windows. Never use job time or a residual as a measured file span.",
    "On replay 52506583519 keep maximum 511,239 ms, long-anchor companions at most 2,500 ms, other sums below 485,000 ms and their max/min at most 1.35.",
    "Preserve anchor positions, hotspot separation, all six-shard Windows and macOS replay ceilings and unchanged win32/6, win32/8 and darwin/4 layouts."
  ],
  "nonGoals": [
    "No edits to tests/wave-train-runner-tick.mjs, skills/delivery-operations/**, workflows or fixture manifests.",
    "No suite splits, worker changes, hosted smoothing changes or early spec synchronization."
  ],
  "adaptableAssumptions": [
    "Imported helpers remain part of their owning suites. Legal companion search and evidence representation may vary within the replay bounds."
  ],
  "acceptance": [
    "Pin 84 measured spans per OS and reproduce disjoint full partitions in both input orders.",
    "Strictly reduce Windows 3/12 below 1,061,439 ms and documentation companions below both 12 files and 249,629 ms without increasing the Windows maximum. A no-op fails.",
    "Reduce the macOS gap below 77,839 ms or demonstrate exhaustively that no legal improving move or swap survives replay.",
    "Pass all gates with zero stale or uncalibrated entries, matrix and fixture parity and no aggregate line, branch or function coverage regression."
  ],
  "gates": [
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
    ],
    [
      "node",
      "scripts/validate-openspec-metadata.mjs",
      "--require-issue"
    ],
    [
      "node",
      "scripts/check-candidate.mjs",
      "--base",
      "origin/main",
      "--json"
    ],
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/test-shard.test.mjs",
      "tests/native-test-scheduling.test.mjs",
      "tests/workflow-hardening.test.mjs",
      "tests/check-candidate.test.mjs"
    ],
    [
      "npm",
      "test"
    ],
    [
      "node",
      "-e",
      "const {BASELINE_REPO, V8_REPORTS} = process.env\nconst {isAbsolute, join} = require(\"node:path\")\nconst {realpathSync, existsSync} = require(\"node:fs\")\nif (!isAbsolute(BASELINE_REPO) || !isAbsolute(V8_REPORTS) || realpathSync(BASELINE_REPO) === process.cwd()) throw Error(\"Check coverage paths\")\nfor (const [label, cwd] of [[\"baseline\", BASELINE_REPO], [\"candidate\", process.cwd()]]) {\n  const report = join(V8_REPORTS, label + \".lcov\")\n  if (existsSync(report)) throw Error(\"Use a fresh report directory\")\n  require(\"node:child_process\").execFileSync(\"npm\", [\"test\", \"--\", \"--experimental-test-coverage\", \"--test-reporter=lcov\", \"--test-reporter-destination=\" + report], {cwd, stdio: \"inherit\"})\n}"
    ],
    [
      "node",
      "-e",
      "const reports = [\"baseline\", \"candidate\"].map(label =>\n  require(\"node:fs\").readFileSync(require(\"node:path\").join(process.env.V8_REPORTS, label + \".lcov\"), \"utf8\").split(/\\r?\\n/))\nfor (const metric of [\"L\", \"BR\", \"FN\"]) {\n  const [base, next] = reports.map(lines => {\n    const sum = suffix => lines.filter(line => line.startsWith(metric + suffix + \":\")).reduce((n, line) => n + BigInt(line.split(\":\")[1]), 0n)\n    return {hit: sum(\"H\"), total: sum(\"F\")}\n  })\n  console.log(metric, base, next)\n  if (!base.total || !next.total || next.hit * base.total < base.hit * next.total) process.exitCode = 1\n}"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "npm",
      "run",
      "validate:openspec",
      "--",
      "--require-issue"
    ],
    [
      "npm",
      "run",
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Stop after uncommitted Phase 1 draft validation and handover. Implementation, external runs, retries, commits and integration need separate authority."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 3
  }
}
```
