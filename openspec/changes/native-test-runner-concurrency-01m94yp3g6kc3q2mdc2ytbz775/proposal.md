---
metadata_version: 1
artifact: proposal
change: native-test-runner-concurrency-01m94yp3g6kc3q2mdc2ytbz775
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/227
---

# Proposal

## Why

`npm test` is about 97 to 99 percent of the macOS and Windows verification jobs
(for example, baseline `main` at `2f9de3b`, CI run `47633702237`, took `1267.0 s`
job / `1248.2 s` `npm test` on `macos-latest` and `1889.0 s` job / `1844.4 s`
`npm test` on `windows-latest` against `115.0 s` job / `108.2 s` `npm test` on
`ubuntu-latest`, while default-bound `69e2c49`, CI run `47610518478`, took
`1072.0 s` job / `1044.7 s` `npm test` on `windows-latest`). The native fixture
path clamps process concurrency to the CPU count while the weighted Linux path
uses four times the parallelism on hosts with up to four CPUs (as on hosted
`ubuntu-latest`) and `min(20, parallelism)` on larger hosts, so the native
scheduling policy needed to be measured rather than assumed.

## What Changes

- Make the native fixture scheduling bound an explicit, exported, pure function and cover it with a dedicated unit suite.
- Keep the default bound at the platform process limit bounded by the CPU count — four processes on macOS and other platforms, eight on Windows — and keep `--serial` at one process and unsharded native runs at `min(4, parallelism)`.
- Accept `AI_SKILLS_TEST_CONCURRENCY` as a bounded override of 1 to 32 processes for sharded native same-runner experiments that need no code change, without ever overriding `--serial` or unsharded paths.
- State the bound and the override in the `.github/AGENTS.md` runner contract, and require baseline and candidate wall timings per runner class before any higher default concurrency is credited.
- Retain the measured evidence that a four-fold native oversubscription is not creditable on the hosted runners.

## Capabilities

### New Capabilities

- `native-test-scheduling`: how the test runner schedules isolated native fixtures across processes on macOS and Windows, including its default bound, its bounded override, the serial and unsharded paths, and the same-runner evidence required before crediting a performance target.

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
on the manual runner benchmark workflow. Planning and local implementation
require their own grants.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make native macOS and Windows fixture scheduling an explicit, tested and overridable policy with retained same-runner evidence, without changing the default concurrency, the assertion inventory, fixture isolation, the serial path or workflow files.",
  "scope": [
    "tests/test-shards.mjs",
    "tests/native-test-scheduling.test.mjs",
    ".github/AGENTS.md",
    "openspec/specs/native-test-scheduling/spec.md"
  ],
  "invariants": [
    "Keep the complete `npm test` inventory, the `--serial` path, platform skip guards with their stated reasons, private fixture home, temporary and Git configuration paths, and the unchanged `--test-concurrency` job ordering.",
    "Keep `.github/workflows/ci.yml`, the three-runner matrix, the aggregate `verify` job and every existing spec byte ceiling unchanged.",
    "Keep the default native bound at the smaller of the platform process limit and the available parallelism, and never below one process.",
    "Keep `AI_SKILLS_TEST_CONCURRENCY` bounded to 1 through 32 and never able to override `--serial`."
  ],
  "nonGoals": [
    "Raising the default native concurrency; the measured oversubscribed candidate (`f09a55a`, CI run `47627658826`) failed 17 tests on macOS (including 10 Direct-CLI timeouts) and failed 1 test on Windows without reliable wall-time reduction across observed default Windows variance (`1072.0 s` to `1889.0 s`).",
    "Splitting the heaviest indivisible fixtures, reducing per-spawn cost through Windows Defender process exclusions or fewer fixture subprocesses, or selecting a runner provider.",
    "Depending on or modifying the manual runner benchmark workflow, `.github/workflows/ci.yml`, the test inventory, or any publication, integration, issue-closure or finish activity under this change's authority."
  ],
  "adaptableAssumptions": [
    "The override remains available for bounded same-runner experiments on other runner classes.",
    "A future candidate that raises the default bound needs fresh baseline and candidate timings on the same runner class."
  ],
  "acceptance": [
    "The default native bound, the bounded override, the serial path and the unsharded path are covered by focused unit tests that pass in the full suite.",
    "The measured oversubscription result is retained with its baseline and candidate timings per runner class.",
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
