---
metadata_version: 1
artifact: proposal
change: cross-os-reliability-and-parallel-multi-operator-git-01m8y9jkqq5ex031d0gff059ed
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/194
---

# Cross-OS reliability and parallel delivery operations

## Why

Linux-only CI misses native Windows and macOS regressions. Local worktree assumptions and repository-wide GitHub comparisons also cause operators sharing a repository or delivery wiki to report each other's work as drift.

## What Changes

- Run verification and builds on Linux, macOS and Windows. Preserve Linux sharding, isolate Git configuration and fixture homes on every OS, and normalize repository text to LF for byte-exact packaging.
- Make the OpenSpec delivery freeze guard match native Windows artifact paths to the retained POSIX-keyed planning and validation inventory. Preserve exact-byte validation and path confinement.
- Make Wave-Train claim and settlement, Driver handover replacement, wiki moves, and verified worktree path comparisons portable. Preserve atomic operation, ownership, path safety and truthful access diagnostics.
- Add Git identity and dependency preflight to wiki doctor, and optional read-only checks for invalid or overlapping next briefs. Distinguish Unix absolute paths from slash-separated prose in wiki hygiene checks.
- Detect the Windows Hermes home, support targeted Antigravity and Grok skill copies, and explain the backup-preserving installer update on collision.
- Allow local reconciliation by exact change ID or public operator, verify declared GitHub references and claimed branches on request, and let online overlap preflight report intersecting remote PR changes.
- Document linked worktrees for one Supervisor, separate clones and state roots for simultaneous runtimes, and a shared-wiki Git synchronization and conflict-handling playbook.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` covers portable workspace verification, scoped reconciliation, optional remote overlap evidence, readiness checks and wiki synchronization.
- `release-train-supervision` covers portable atomic checkpoint and wave custody, and multi-runtime checkout isolation.

## Impact

The change affects CI, the fixture runner, local installer, OpenSpec delivery and delivery-operations packages, canonical wiki CLI distribution, package inventories and installation and operator documentation. Existing unowned briefs and default single-operator reconciliation retain local drift checks. Online operations require explicit opt-in and verify only relevant GitHub evidence. The two following changes for Windows Orca and Herdr can use the resulting native verification matrix.

Native OpenSpec tasks remain the sole mutable task authority. Git and GitHub supply shared evidence without a central service. Keep hostnames, OS paths and private usernames out of tracked frontmatter, and keep each skill package within the Hermes 50-file limit.

Scope excludes the Orca and Herdr adapter replacements, legacy Windows PowerShell 5.1 and cmd.exe, and case-insensitive filename collisions within a Git tree. Phase 1 authorizes planning, reuse of issue #194, charter review and one local freeze commit. Implementation, protected integration and the companion wiki closeout require their own phase and repository authority. Queue the companion wiki work with the verified distribution revision, runtime parity and native test acceptance criteria, including disposition of the superseded parked brief.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make the delivery-operations and OpenSpec release-train architecture genuinely reliable across **Linux, macOS, and Windows** and safe for **multiple operators working in parallel on different machines and runtimes** without disturbing each other's progress, worktrees, Git state, or reconciliation checks.",
  "scope": [
    ".github/workflows/ci.yml",
    ".github/AGENTS.md",
    ".gitattributes",
    "scripts/install-local-skills.mjs",
    "skills/software-development/openspec-delivery",
    "skills/software-development/AGENTS.md",
    "skills/delivery-operations/wiki-delivery-sync",
    "skills/delivery-operations/release-train-supervisor",
    "skills/delivery-operations/AGENTS.md",
    "packages/delivery-wiki-cli",
    "openspec/specs/delivery-wiki",
    "openspec/specs/release-train-supervision",
    "docs/delivery-operations.md",
    "docs/openspec-installation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "docs/openspec-operator-runbook.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "tests/test-shards.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/documentation.test.mjs",
    "tests/publishing.test.mjs",
    "tests/local-profile-installation.test.mjs",
    "tests/local-update-integration.mjs",
    "tests/native-installation.test.mjs",
    "tests/change-guard.test.mjs",
    "tests/delivery-runtime.test.mjs",
    "tests/delivery-runtime-fixtures.mjs",
    "tests/delivery-runtime-setup.mjs"
  ],
  "invariants": [
    "**Single mutable task authority:** Native OpenSpec `tasks.md` inside each target repository remains the sole mutable task authority; GitHub issues, PRs, and wiki briefs never become a second task list.",
    "**Fail-closed local safety preserved:** Default single-operator `reconcile` continues to fail closed on local `missing_worktree`, dirty primary checkout, symlink traversal, and mismatched `worktree_head`; multi-operator scoping never silences drift on the current operator's own active changes.",
    "**Offline-by-default CLI:** `wiki.mjs reconcile`, `doctor`, and `overlap-check` perform zero network calls unless `--online` is explicitly passed.",
    "**No central daemon or lock server:** All cross-operator and cross-OS coordination stays purely Git- and GitHub-native with zero external infrastructure.",
    "**Public-repo hygiene & packaging limits:** Never store hostnames, OS paths, or private usernames in tracked frontmatter (use public GitHub handles or branch/ticket references only). Keep all skill packages within Hermes 50-file limits and update all mechanical companions in the same change."
  ],
  "nonGoals": [
    "Building a centralized lock service, database, or cloud daemon for operator coordination.",
    "Replacing Orca or Herdr runtime adapters (tracked separately in [[windows-orca-adapter-and-live-verification-01m8y72ya7g5ej3t28ar4dshby]] and [[herdr-windows-powershell-support-01m8y5q7s0gnf7ytnebb7s1qn1]]).",
    "Supporting legacy Windows PowerShell 5.1 / `cmd.exe` or case-insensitive colliding filenames inside the same Git tree."
  ],
  "adaptableAssumptions": [
    "Linux uses weighted shards while macOS and Windows can use private serial fixtures.",
    "Existing briefs can omit a public owner and remain selectable by exact change ID."
  ],
  "acceptance": [
    "Local acceptance verifies the Linux, macOS and Windows test and build job configuration, deterministic LF fixtures, and the declared local gates. Under separate protected finish authority, verify observed test and build success on all three native runners at the applicable exact revision.",
    "Native Windows draft validation matches the exact POSIX-keyed inventory and permits a valid plan-only freeze. Deterministic path fixtures reject shares or drives outside the workspace, unsafe artifacts, and changed hashes or modes.",
    "Portable custody and installer fixtures cover native Windows filesystem behavior while preserving Linux and macOS semantics.",
    "Canonical skill and affected marketplace version bumps, integrated mechanical companions, focused fixture assertions and documentation stay synchronized within the package limits.",
    "Two isolated operators can reconcile their own work and detect relevant remote overlap without false drift or network calls in default mode.",
    "The canonical distribution, CLI, metadata and operator guidance agree, with companion wiki closeout queued separately.",
    "Two fixtures representing independent operators exercise concurrent brief moves and shipments with deterministic stale-head rejection and rebase handling, including unrelated GitHub items and reported remote PR overlap."
  ],
  "gates": [
    [
      "npm",
      "test"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
    ],
    [
      "npm",
      "run",
      "validate:openspec",
      "--",
      "--require-issue"
    ]
  ],
  "localAuthority": {
    "stop": "Local candidate verified and ready for separately authorized finish",
    "commits": true
  },
  "budgets": {
    "corrections": 2,
    "minutes": 120
  }
}
```
