---
metadata_version: 1
artifact: proposal
change: native-test-runner-concurrency-01m94yp3g6kc3q2mdc2ytbz775
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/227
---

# Proposal

## Why

`npm test` is about 99 percent of the macOS and Windows verification jobs and
took 1178 s and 1424 s against 99 s on Ubuntu for the same inventory in main run
`47610331518` on 2026-12-06. The native fixture path clamps process concurrency
to the CPU count, while the weighted Linux path already oversubscribes four-fold
and reaches about 12.8x effective parallelism on a 4-vCPU runner. Both native
runners are scheduler-starved rather than compute-bound, and the same clamp
would also under-use the larger runner classes now being benchmarked.

## What Changes

- Schedule sharded native fixture runs with an explicit bounded oversubscription instead of the CPU count: four times the available parallelism, capped at twenty concurrent processes and at 512 MiB of host memory per process. The bound is runner-class agnostic, so a 4-vCPU hosted runner and an 8-vCPU alternative runner both get a correct bound.
- Keep `--serial` at exactly one process, keep unsharded native runs at `min(4, parallelism)`, and keep shard counts, job ordering, fixture isolation and the complete assertion inventory unchanged.
- Accept `AI_SKILLS_TEST_CONCURRENCY` as a bounded override of 1 to 32 processes for same-runner experiments that need no code change.
- Make the policy executable: expose the bound as a pure scheduling function, cover it with focused unit tests in a dedicated suite, and state the bound in the `.github/AGENTS.md` runner contract.
- Require baseline and candidate wall timings per runner class before crediting any performance target, using the required native job and, when the manual runner benchmark exists, its alternative-provider rows as well.

## Capabilities

### New Capabilities

- `native-test-scheduling`: how the test runner schedules isolated native fixtures across processes on macOS and Windows for every supported runner class, including its concurrency bound, its bounded override, the serial and unsharded paths, and the same-runner evidence required before crediting a performance target.

### Modified Capabilities

None. The existing `ci-supply-chain`, `openspec-integration` and `native-delivery-portability` requirements keep their current text and byte ceilings.

## Impact

Implementation scope is `tests/test-shards.mjs`, focused unit coverage in the
new `tests/native-test-scheduling.test.mjs`, the runner contract sentence in
`.github/AGENTS.md`, and promotion to
`openspec/specs/native-test-scheduling/spec.md`.

This change excludes `.github/workflows/ci.yml`, the test inventory, fixture
refactoring, Windows Defender configuration, runner-provider selection, and any
publication, integration, issue closure or finish activity. It does not depend
on the manual runner benchmark workflow; when that workflow exists, its
alternative-provider rows are additional measurement evidence only. Planning and
local implementation require their own grants.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Cut macOS and Windows `npm test` wall time on every supported runner class by replacing the CPU-count concurrency clamp with a bounded oversubscription policy, without changing the assertion inventory, fixture isolation, serial path or workflow files.",
  "scope": [
    "tests/test-shards.mjs",
    "tests/native-test-scheduling.test.mjs",
    ".github/AGENTS.md",
    "openspec/specs/native-test-scheduling/spec.md"
  ],
  "invariants": [
    "Keep the complete `npm test` inventory, the `--serial` path, platform skip guards with their stated reasons, private fixture home, temporary and Git configuration paths, and the unchanged `--test-concurrency` job ordering.",
    "Keep `.github/workflows/ci.yml`, the three-runner matrix, the aggregate `verify` job and every existing spec byte ceiling unchanged.",
    "Keep the bound at or above one process and never above twenty concurrent processes, four times the available parallelism, or host memory divided by 512 MiB per process, for every runner class.",
    "Keep `AI_SKILLS_TEST_CONCURRENCY` bounded to 1 through 32 and never able to override `--serial`."
  ],
  "nonGoals": [
    "Splitting the heaviest indivisible fixtures; measurement shows the split adds about 51 percent work for that suite and worsens the modelled makespan at every concurrency.",
    "Reducing per-test cost through Windows Defender process exclusions, fewer fixture subprocesses, or runner-provider selection.",
    "Depending on or modifying the manual runner benchmark workflow, `.github/workflows/ci.yml`, the test inventory, or any publication, integration, issue-closure or finish activity under this change's authority."
  ],
  "adaptableAssumptions": [
    "The exact memory allowance per concurrent process may be adjusted if measured runner behaviour requires it, while preserving the ceiling structure.",
    "Per-test durations may inflate under higher concurrency; the measurement task decides whether the candidate is kept."
  ],
  "acceptance": [
    "macOS and Windows complete the unchanged full `npm test` inventory and `npm run build` with materially lower wall time, evidenced by baseline and candidate timings per runner class.",
    "The scheduling bound, the bounded override, the serial path, the unsharded path and both the 4-vCPU and 8-vCPU runner classes are covered by focused unit tests that pass in the full suite.",
    "All approved local gates pass on the exact candidate and the assertion inventory, isolation and workflow files are unchanged."
  ],
  "gates": [
    ["npm", "test"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop at local candidate readiness before publication, or sooner on material drift, a failed measurement abort condition, custody failure or exhausted authority."
  },
  "budgets": {
    "corrections": 2,
    "minutes": 90
  }
}
```
