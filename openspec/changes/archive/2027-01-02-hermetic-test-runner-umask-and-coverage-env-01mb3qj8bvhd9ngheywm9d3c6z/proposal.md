---
metadata_version: 1
artifact: proposal
change: hermetic-test-runner-umask-and-coverage-env-01mb3qj8bvhd9ngheywm9d3c6z
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1289
---
# Isolate test fixture permissions and child coverage

## Why

With umask 002, native test setup can create group-writable ancestors that real ownership checks reject. Coverage runs can also inject NODE_V8_COVERAGE into child environments that tests expect to match exactly. Both failures make the same checkout behave differently across hosts.

## What Changes

- Tighten inherited POSIX masks for parallel and native workers and request private modes for native scratch directories and files.
- Preserve V8 collection in workers, tick cases and ordinary nested CLIs. Isolate only helpers and probes that require exact child environments.
- Use the same Linux scratch selection for native and parallel workers so a temporary Git marker in the system temp directory cannot disrupt wiki output checks when clean storage is available.
- Exercise both paths with real child environments and compare the full LCOV source inventory and aggregate coverage with main.
- Teach the candidate gate to admit a new current spec alongside its active delta only when it can prove exact promotion. Preserve verified archive moves when an unchanged active sibling targets the same capability. Document both paths in CONTRIBUTING.md.

## Capabilities

### New Capabilities

- `test-runner-isolation` governs fixture creation and the boundary between instrumented workers and nested processes.

### Modified Capabilities

None.

## Impact

The implementation covers repository test infrastructure, its current specification, the candidate check and contributor guidance. Scheduling, CLI flags, Windows ACLs, package versions and production behavior remain compatible. During implementation, promote the unchanged delta to the current spec before publication.

## Goal Contract

J1 is the fourth amendment. It permits 330 cumulative active minutes and eight corrections, including 195 minutes (193 prior plus 2 for the J1a draft) and 3 prior planning corrections (3/3 planning budget, 3/8 cumulative in the recovery ledger; 7 historical corrections across prior phases) already charged. The deadline is 2027-01-04T01:11:25Z. Under #1302 operator recovery, J1 requests +1 planning correction (4), +1 planning round (5), and +1 review ceiling (13, with 2/12 review-ledger reviews settled) within the existing monetary, token and packet caps. Prior usage carries forward. J1a ends at the uncommitted draft for Supervisor charter review. Freeze and local implementation commits require separate authorization.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Run normal and coverage suites under POSIX masks 002 and 022 with private fixtures, exact child environment controls and comparable coverage of workers and nested CLIs. Verify exact promotion of the new capability before publication.",
  "scope": [
    "tests/test-shards.mjs",
    "tests/test-shard.test.mjs",
    "tests/openspec-cli-compatibility.mjs",
    "tests/openspec-metadata.test.mjs",
    "tests/git-environment.test.mjs",
    "tests/wave-train-runner-tick-helpers.mjs",
    "tests/native-test-scheduling.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "openspec/specs/test-runner-isolation/spec.md",
    "scripts/check-candidate.mjs",
    "tests/check-candidate.test.mjs",
    "CONTRIBUTING.md"
  ],
  "invariants": [
    "Preserve the reviewed runner and test behavior, delta bytes, baselines, gate arguments and archive workflow. Reject direct edits to existing specs alongside active deltas for the same capability. A verified archive move may update that capability while an unchanged active sibling remains.",
    "Preserve stricter mask bits, deliberate unsafe fixtures, Windows behavior and all fail-closed production guards including both record-io.mjs and agent-configuration.mjs copies and wiki-runtime.mjs.",
    "Retain all 171 supervisor registrations and their behavior, exact child environment assertions, shard inventory and duration parity.",
    "Keep worker, tick and ordinary nested CLI collection, reporter protocol, source inventory and aggregate line, branch and function coverage intact."
  ],
  "nonGoals": [
    "No edits to scripts/test-shard.mjs or the native-test-scheduling spec. No host configuration, ad hoc single-file runner support, production changes or canonical spec writes during planning."
  ],
  "adaptableAssumptions": [
    "Helper placement within scope and probe construction may vary if both worker paths and implicit child inheritance are verified."
  ],
  "acceptance": [
    "Write failing candidate regressions first in tests/openspec-metadata.test.mjs. Keep tests/check-candidate.test.mjs unchanged. For early promotion admit only a spec absent at the verified base that matches the full expected bytes from one unambiguous active ADDED-only delta. Reject existing, partial, mismatched, unsafe, ambiguous and malformed cases. Verify archive moves with an unchanged sibling and reject false moves, changed siblings and link modes in the Git index or HEAD. Exercise valid and malformed AND continuations and document the rule.",
    "With core.symlinks=false, reject staged and committed mode 120000 entries for all participating paths, including changed current-spec ancestors and active sibling roots that appear as ordinary files. Verify genuine regular-file controls.",
    "Prove 002 tightens to 022, 022 and 077 remain intact, native directories and files have 0700 and 0600 under these masks, and unsafe examples still fail.",
    "Verify strict environment probes omit NODE_V8_COVERAGE while workers and ordinary synchronous and asynchronous CLI children record executed code.",
    "Exercise wiki dry-run under a temporary Git ancestor with clean scratch available and retain unsafe destination rejection. Run the 022 POSIX dry-run even without preferred tmpfs. Verify clean system temp fallback and reject marked roots without losing eligible clean storage.",
    "Before publication, verify that the current test-runner-isolation spec carries the unchanged delta requirements and scenarios with valid repository metadata.",
    "Repeat both npm test gates under each mask 002 and 022 without external preloads. Parse non-empty LCOV and compare source paths and aggregate V8 results against main."
  ],
  "gates": [
    ["npm", "test"],
    ["npm", "test", "--", "--experimental-test-coverage", "--test-reporter=lcov"],
    ["node", "--test", "tests/documentation.test.mjs"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["node", "scripts/validate-openspec-metadata.mjs", "--require-issue"],
    ["node", "scripts/check-candidate.mjs", "--base", "origin/main", "--json"]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop before freeze for charter review. Once separately authorized, verify the implementation parent with the task unchecked and stop for independent review. Only after review and separate confirmation may a direct child check the task alone and run fresh gates. No push, publication or archive. Hold on drift, uncertain custody, failed gates or exhausted ceilings."
  },
  "budgets": {
    "minutes": 330,
    "corrections": 8
  }
}
```
