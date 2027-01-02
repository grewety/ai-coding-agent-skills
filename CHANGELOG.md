# Changelog

## Unreleased

### Guardrail fitness

- Align package, script and spec warnings, inspect every script, preserve archive size checks and add the Supervisor's Q5 Guardrail Fitness Audit. Use `openspec-delivery` 1.34.4, `autonomous-implementation-review` 0.44.6, `release-train-supervisor` 1.40.1 and `wiki-delivery-sync` / `@grewety/delivery-wiki` 1.52.1 with `openspec-development` 1.34.4, `autonomous-orchestration` 1.34.6 and `delivery-operations` 1.73.1 (#1329, #1335).

### Features

- Send opaque Decision Card notices through a pinned webhook or Hermes gateway in `release-train-supervisor` 1.40.0 (`delivery-operations` 1.73.0). Upgrade ledger readers together and verify replies separately (#1336).

- Launch approved Herdr Core waves with `--wave-launch` and relay independent decisions with `--batch-grant` in `release-train-supervisor` 1.39.0 (`delivery-operations` 1.72.0). Qualify the project reader before dispatch (#1317).

- Review small edits in oversized top-level `tests/*.mjs` files with full-source scanning, bounded context and every changed hunk in `autonomous-implementation-review` 0.44.4 and `autonomous-orchestration` 1.34.4 (#1322).

- Pause and resume one project’s Wave-Train with private marker controls in wiki-delivery-sync and @grewety/delivery-wiki 1.52.0 (delivery-operations 1.71.0). Existing dispatch gates remain in force (#1318).

- Isolate wiki records by vault and check legacy admission evidence before dispatch in `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.51.0 with `release-train-supervisor` 1.38.0 (`delivery-operations` 1.70.0). Verify private bindings and runtime pins before upgrading (#1300).

- Allow one separately authorized fourth charter correction with retained history, private custody and offline replay in `autonomous-implementation-review` 0.44.3 and `openspec-delivery` 1.34.2. Use `autonomous-orchestration` 1.34.3 with `openspec-development` 1.34.2 and verify the integrated package pin before use (#1301).

- Diagnose exhausted delivery limits and retain signed recovery decisions and Low findings through local approval and publication checks in `openspec-delivery` 1.34.0 and `autonomous-implementation-review` 0.44.0. `push-triggers` now requires `repo` and `change` even without recovery. Both `openspec-development` and `autonomous-orchestration` move to 1.34.0 (#1302).

- Apply candidate headroom policy in heartbeat, replay verified wave measurements, and filter active pitfalls without narrowing runbook audits in `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.50.0 (`delivery-operations` 1.69.0) (#1296).

- Detect stalled Herdr Core and Orca Supervisors, isolate concurrent slot holds and send local Decision Card alerts in `release-train-supervisor` 1.37.0 (`delivery-operations` 1.68.0). Upgrade ledger readers together and qualify host containment before enabling recovery (#1288).

- Publish private rotation documents and distinguish clean handovers and unused default records from runner failures in `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.49.0 (`delivery-operations` 1.67.0) (#1292).

- Revisit Later after each shipment and allow reviewed briefs into Next while siblings run. Set `next_promotion_policy: after-wave` to wait for an empty Now lane in `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.48.0 (`delivery-operations` 1.66.0) (#1287).

- Add optional USD-capped Claude API failover after verified quota exhaustion in `autonomous-implementation-review` 0.43.0 and `openspec-delivery` 1.33.0. Both `autonomous-orchestration` and `openspec-development` move to 1.33.0 (#1281).

- Check AgY approval settings and global hooks before Supervisor rotation in `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.47.0 (`delivery-operations` 1.65.0). Host reviews reject unsafe hooks and use supported read-only grants. Passive discovery leaves `tools.agy.version` null to avoid starting AgY (#1280).

- Run advisory brief and diff reviews with `review-dispatch.mjs` in `autonomous-implementation-review` 0.42.0 (`autonomous-orchestration` 1.32.0). Sealed candidate review stays separate (#1271).

- Inspect Driver handovers and Supervisor decisions offline with `handover-write.mjs --schema`, `describe` and synthetic `--template` examples in `release-train-supervisor` 1.36.0 (`delivery-operations` 1.64.0) (#1263).

- Require two current approvals with `brief_review_gate: dual`, record each decision with `brief-review-record` and inspect possible duplicate Later briefs in `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.46.0 (`delivery-operations` 1.63.0). Upgrade all readers before enabling dual review (#1262).

- Reuse a Windows PowerShell process for private record checks in `release-train-supervisor` 1.35.0, `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.45.0 (`delivery-operations` 1.62.0). Each probe verifies current permissions and reparse points (#1252).

- Reconcile reviewed PRs and signed wave closeout with pinned JSON hosts through `tick --once` in `release-train-supervisor` 1.34.0 (`delivery-operations` 1.61.0). Drain or explicitly abandon legacy work before switching timers (#1244).
- Inspect read-only Supervisor context by project, stage and change with `wiki.mjs context` in `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.44.0 (`delivery-operations` 1.60.0) (#1245).

- Reap overdue workloads and dispatch disjoint frozen Wave-Train slots with opt-in `tick --once` in `release-train-supervisor` 1.33.0 (`delivery-operations` 1.59.0) (#1234).

- Inspect integrated review limits, provenance and pinned balances without launching a review using `policy-context` in `openspec-delivery` 1.32.0 (`openspec-development` 1.32.0) (#1236).

- Configure private role preferences and select Supervisor launch settings for one rotation in `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.43.0 (`delivery-operations` 1.58.0). Upgrade every reader before adding the optional sections (#1235).

- Explain Wave-Train slot decisions and check timer readiness without dispatching work in `release-train-supervisor` 1.32.0 (`delivery-operations` 1.57.0) (#1231).

- Guide Windows, Linux, WSL2 and macOS operators through private Wave-Train setup. Preview starter files, apply reviewed bytes and render user timers including launchd with `release-train-supervisor` 1.31.23 (`delivery-operations` 1.56.3) (#1223).

### Fixes

- Preserve review packet capacity for signed `assess-control` inspections with verified zero execution packets in `openspec-delivery` 1.34.3 (`openspec-development` 1.34.3) and `autonomous-implementation-review` 0.44.5 (`autonomous-orchestration` 1.34.5) (#1330).

- Preserve ordinary correction capacity after a planning handoff and bind the first implementation candidate and its writers in `openspec-delivery` 1.34.1 (`openspec-development` 1.34.1) and `autonomous-implementation-review` 0.44.2 (`autonomous-orchestration` 1.34.2) (#1308).

- Allow transient WSL2 helpers up to 250 ms to settle after successful reviewer help and version probes in `autonomous-implementation-review` 0.44.1 (`autonomous-orchestration` 1.34.1). Persistent descendants still block preparation (#1305).

- Serialize concurrent first use of `tick.guard` and tolerate temporary Windows fixture locks in `release-train-supervisor` 1.36.1 (`delivery-operations` 1.64.1) (#1270).

- Keep fleet diagnostics quiet for missing optional lanes, notes, budgets and unconfigured buses. Distinguish handovers without grants from invalid runner evidence in `wiki-delivery-sync` / `@grewety/delivery-wiki` 1.42.4 (`delivery-operations` 1.56.4) (#1228).

- Read claim evidence, issue timelines and comments, and PR approval history with GitHub CLI 2.45.0+ without requiring `--slurp`. Reject missing or malformed pages in `wiki-delivery-sync` / `@grewety/delivery-wiki` 1.42.3 (`delivery-operations` 1.56.2) (#1211).

## v1.42.2

This milestone release rolls up **113 commits** since `v1.37.1`, advancing `@grewety/delivery-wiki` / `wiki-delivery-sync` to `1.42.2`, `release-train-supervisor` to `1.31.22` (`delivery-operations` `1.56.1`), `openspec-delivery` / `openspec-development` to `1.31.0`, and `autonomous-implementation-review` to `0.41.1` (`autonomous-orchestration` `1.31.1`). It adds read-only multi-vault `fleet-status` discovery, grant-aware session rotation, private Wave-Train pipelines and watchdog supervision, native usage telemetry, OSS PR readiness lifecycles, offline skill grading, annotated-diff review grounding, and cross-family second opinions.

> **Upgrade highlights:** OpenSpec **2.4.2+** on Node **22.20.0+** remains required. Existing managed vaults should preview and upgrade with `delivery-wiki upgrade --root <vault> --dry-run` (or `wiki.mjs upgrade`), and install or update `@grewety/delivery-wiki` (`1.42.2`) so `delivery-wiki fleet-status` and updated runtime scripts match the release.

### Features

- **Fleet discovery, Herdr Core rotation & Wave-Train orchestration:**
  - Add read-only fleet discovery (`delivery-wiki fleet-status`) and grant-aware rotation in `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.42.0 (`delivery-operations` 1.52.0) (#1173).
  - Launch Drivers and rotating Supervisors directly in Herdr Core, carry the caller's verified Herdr/Ovis space, prove successor activity before retirement, and budget per-project readiness calls (`wiki-delivery-sync` / `@grewety/delivery-wiki` 1.38.0, `release-train-supervisor` 1.29.0, `delivery-operations` 1.46.0) (#1039).
  - Run bounded Wave-Trains from private project pipelines (`1.31.12` / `1.49.18`, #1114), continue authorized Wave-Trains across eligible waves (`1.31.10` / `1.49.16`, #1103), add private Wave-Train patrol, custody recovery and previewed pipeline edits (`1.31.20` / `1.54.0`, #1182), bind Wave-Train approvals to host policy and execution settings (`1.31.22` / `1.56.0`, #1193), and persist Driver event cursors and private loopback discovery (`1.31.21` / `1.55.0`, #1185).
  - Add optional private native usage telemetry for Claude, Codex, AgY and Pi (`release-train-supervisor` 1.31.19, `delivery-operations` 1.53.0) (#1177).
  - Carry private retrospective observations across mid-wave rotations (`wiki-delivery-sync` / `@grewety/delivery-wiki` 1.39.15, `delivery-operations` 1.49.20) (#1117), relay sanitized framework findings with live Herdr pane notifications (#1076), and preserve brief links when shipping into monthly folders (`1.39.0` / `1.29.0`, #1042).
- **OSS intake, grading & independent review:**
  - Add authenticated OSS readiness labels, bounded re-review and read-only stale PR plans (`wiki-delivery-sync` / `@grewety/delivery-wiki` 1.41.0, `delivery-operations` 1.51.0) (#1168).
  - Add offline skill grading and private observation drafts (`wiki-delivery-sync` / `@grewety/delivery-wiki` 1.40.0, `delivery-operations` 1.50.0) (#1159).
  - Add optional cross-family second opinions with replayable paired receipts and stdin AgY streaming (`autonomous-implementation-review` 0.39.0, `openspec-delivery` 1.30.0, `release-train-supervisor` 1.31.0, `delivery-operations` 1.49.0) (#1049), optional bounded cross-critique (`0.41.0` / `1.31.0`, #1160), and annotated-diff grounding with a V0 review rubric (`0.40.0` / `1.30.0`, #1149).
  - Validate local skill specializations during preflight and summarize candidate merge risk in `openspec-delivery` / `openspec-development` 1.31.0 (#1150).
  - Split sandbox checks from host browser gates before integration and compare CI failures against pinned base (`release-train-supervisor` 1.30.0, `delivery-operations` 1.48.0) (#1043).

### Fixes

- Read paginated open PRs without `gh api --slurp` during online reconciliation and overlap checks (`wiki-delivery-sync` / `@grewety/delivery-wiki` 1.42.2, `delivery-operations` 1.56.1) (#1200).
- Support standalone Codex package executables in worktree review while denying access to private profile data (`autonomous-implementation-review` 0.41.1, `autonomous-orchestration` 1.31.1) (#1199).
- Explain Hermes Hub conflicts during default local updates, require the vault lock for recap writes, and direct WSL2 DrvFs writers to native Windows (`wiki-delivery-sync` / `@grewety/delivery-wiki` 1.42.1, `delivery-operations` 1.55.1) (#1189).
- Verify grant-bound vault shadow stores and OpenSpec stores during Wave-Train preflight (#1144, #1167), guard shadow specs across planning/dispatch/integration (#1094), audit shadow specs and retirements at clean vault HEAD while exempting planning artifacts from orphan warnings (#1138), and check declared capabilities in the verified store (#1097).
- Serialize native vault writes and require signed wave recaps before continuation (#1111), preview private `inbox/` notes before legacy `feedback/` without duplicates (#1134), and bound Wave-Train recovery with verified optional framework updates and rollback on failure (#1122).
- Allow 15 seconds per offline OpenSpec JSON readiness check on slow filesystems (#1036), allow 60 seconds for candidate metadata validation and verify POSIX state/cache permissions (#1072), inline Stage 2 AgY review evidence (#1069), rebalance 12 Blacksmith Windows CI shards and preserve original child-exit cancellation failure (#1137), and isolate the shell installer confirmation test (#1143).

### Documentation

- Move brief custody and wave selection instructions into linked references and split wiki onboarding and Herdr supervision into dedicated specifications (`wiki-delivery-sync` / `@grewety/delivery-wiki` 1.39.4, `delivery-operations` 1.49.3) (#1060).
- Clarify sandboxed Git handoff, AgY stream input/results, closeout commands, live CLI authority, Herdr Core space placement and Driver retirement (#1057, #1088, #1098, #1144), and clarify `next`/Later/`Contributed` lane rules and owner vs. external shipment receipt digests (#1075, #1081, #1085, #1143).
- Package session rotation with a dedicated terminal adapter and split delivery-operations tests by domain (#1048), preview cross-wiki feedback and managed runtime upgrades (#1091), and diagnose wave evidence by field (#1054).

### Operations and governance

- Enforce signed wave recaps before train continuation, audit hosted CI timings at closeout, settle verified PR threads under existing grants (#1118), default recap/heartbeat/intake/starter briefs to `scope_specs: none` (#1066), and group all updates cleanly into `delivery-operations` `1.56.1` (`wiki-delivery-sync` / `@grewety/delivery-wiki` `1.42.2`, `release-train-supervisor` `1.31.22`).
- Release packaging targets `@grewety/delivery-wiki` `1.42.2`, `openspec-delivery` / `openspec-development` `1.31.0`, and `autonomous-implementation-review` `0.41.1` (`autonomous-orchestration` `1.31.1`).

## v1.37.1

> **Release note:** Tag `v1.37.0` failed during CI verification before any GitHub Release or npm publish due to a broken-gitfile error-message change in newer Git on `ubuntu-latest` (`tests/check-candidate.test.mjs`). `v1.37.1` includes that 1-line test regex fix and is the first published release containing all Waves 1–11 changes below.

This milestone release rolls up **13 changes across 24 commits** (197 files changed, +9,254 / −2,638 lines; 15 issues closed) since `v1.33.2`. It brings cross-OS POSIX Herdr Core (`hc`) support, per-platform private wiki bindings, User Private Group path validation, security containment hardening (**0 open Aikido findings**), a **3-phase instruction and script architecture redesign** that cut root `AGENTS.md` by **67%** (`30.6 KB → 10.1 KB`) and brought **all 7 cumulative `AGENTS.md` chains below Codex's 32 KiB silent-truncation limit** (`35.9–53.1 KB → 10.1–22.8 KB`), plus four major operator-workflow upgrades: **advisory next-step skill hints**, **on-demand backlog revisit & safe brief grooming**, **opt-in per-project brief review gates**, and **domain-agnostic custom review workflows integrated into `wave-recap`**.

> **Upgrade highlights:** OpenSpec **2.4.2+** on Node **22.20.0+** remains required. Existing managed vaults should preview and upgrade with `delivery-wiki upgrade --root <vault> --dry-run` (or `wiki.mjs upgrade`) so the six newly modularized runtime scripts (`wiki-env-probe-host.mjs`, `wiki-check-hygiene.mjs`, `wiki-contribution-verify.mjs`, `wiki-brief-grooming.mjs`, `wiki-review-gates.mjs`, and `wiki-markdown.mjs`) are installed alongside existing entrypoints. All opt-in project gates default to **off**, so existing vaults continue operating unchanged.

### Features

- **Cross-OS & POSIX agent runtimes:**
  - **POSIX Linux/macOS Herdr Core (`hc`) transport (`#999`, PR `#1000`):** Added POSIX Herdr Core session inspection and separately qualified Linux Codex transport in `autonomous-implementation-review` `0.38.27` (`autonomous-orchestration` `1.28.27`).
  - **Platform-specific private wiki bindings (`#1003`, PR `#1004`):** Shared `_meta/local.md` bindings now support `repository_root_{win32,linux,darwin}` and `openspec_store_root_{win32,linux,darwin}` across Windows, WSL2, Linux, and macOS (`wiki-delivery-sync` / `@grewety/delivery-wiki` `1.33.4`).
  - **POSIX User Private Group (UPG) `trustedHostPath` (`#1006`, PR `#1007`):** Allowed group-writable (`0775`) executables and ancestors under verified `0700` user-owned directories or sole-member UPGs (local `files` identity sources; accepts SELinux `.` markers, rejects ACL `+`, xattr `@`, world write, and shared groups; `inspectPinnedFile()` remains strict).
- **Instruction headroom, progressive disclosure & modular wiki scripts (`#1011`, `#1016`, `#1019`):**
  - **Single-source limits & daily readable guardrails:** Centralized caps in `scripts/limits.json`, retired exact-byte "unused space" ratchets, and added `scripts/instruction-headroom.mjs` (cumulative `AGENTS.md` chains, `512` B sibling `CLAUDE.md`/`GEMINI.md` pointer cap, `< 500`-line `SKILL.md` check), a static Python 3.9+ `os.path.realpath(..., strict=...)` guard, and a non-blocking `900`-line cohesion advisory.
  - **Slim `openspec-delivery/SKILL.md`:** Reduced `30,008 B (448 L) → 13,995 B (223 L)` via tier-3 `references/planning.md` and `references/procedure.md` with zero lost lines.
  - **Six-module `wiki-delivery-sync` split:** Split `wiki-env-probe.mjs`, `wiki-check.mjs`, and `wiki-contribution-intake.mjs` from `~45.5 KB` each into six cohesive `< 35 KB` modules, extracted `standaloneRoots` into `lib.mjs` (`scaffold-paths.mjs: 904 → 883 L`), and added `wiki-brief-grooming.mjs`, `wiki-review-gates.mjs`, and `wiki-markdown.mjs` — keeping **all 28 wiki runtime scripts `< 44 KB` and `< 883` lines** (`46/60` package files).
- **Cold-start guidance & advisory next-step skill hints (`#1022`, PR `#1023`):**
  - Added strictly read-only `/release-train-supervisor next [<project>]` (and `$release-train-supervisor next [<project>]`) with deterministic argument validation in `decision-gate-bridge.mjs` / `wave-train.mjs`.
  - Added host-neutral, milestone-only `## Next-step hints` blocks (≤5 lines, 1–2 options, strictly non-authoritative) across six workflow skills (`wiki-delivery-sync`, `release-train-supervisor`, `capability-wireframes`, `openspec-delivery`, `openspec-next`, `autonomous-implementation-review`), keeping `git-commit-message` workflow-neutral.
  - Extended `wiki.mjs` (`brief-new`, `brief-move`, `brief-ship`, `wave-plan`) with backward-compatible `nextHint` JSON output (never recommending `wave-train wiki`, and distinguishing full Driver capacity from readiness blockers).
- **On-demand backlog revisit & safe brief grooming (`#1025`, PR `#1026`):**
  - Added read-only `wiki.mjs brief-audit` (stale `scope_paths` against verified `origin/HEAD` default branch and self-hosted `wiki`, frontmatter + body-linked `## Dependencies`/`## Prerequisites` checks, overlap & 30-day supersede signals, age/lane ranking).
  - Added CAS-guarded (`--expected-sha`) `wiki.mjs brief-drop` (refuses `now/`, owned/shared-claim/`contributed`, reverse deps, and incoming links; uses `git rm`; full post-deletion `wiki-check` + rollback) and `wiki.mjs brief-reprioritize` (validates priority, frontmatter + body-linked cycles/self-references, atomic frontmatter updates, refreshed `wave-plan` preview).
  - Added `/release-train-supervisor revisit [<project>]` with an operator-confirmed **Backlog Revisit Card** and zero auto-dispatch.
- **Opt-in per-project brief review gate (`#1028`, PR `#1029`):**
  - Added optional `PROJECT.md` keys `brief_review_gate: none | required` (default `none`) and `brief_review_rubric` (validated vault-relative regular file; rejects traversal, symlinks, `.git`, `_meta/local.md`, backslashes, and `\p{Cf}`; registered in `incomingLinks` so standalone rubrics pass `wiki-check.mjs --strict` with zero `orphan-page` warnings).
  - Added canonical SHA-256 attestations (`brief_review_status`, `brief_review_by`, `brief_review_at`, `brief_review_sha256` over `{ title, scope_paths, scope_specs, depends_on, body }`, ignoring mutable live fields and excluded from intake `admissionTuple()`), fail-closed enforcement across `brief-move`, `wave-plan`, `wiki-check`, `brief-audit`, and `brief-reprioritize`, plus read-only `wiki.mjs brief-review-hash`.
- **Opt-in domain-agnostic custom review workflows & `wave-recap` integration (`#1031`, PR `#1032`):**
  - Added declarative `custom_review_gates` in `PROJECT.md` (`id`, `phase`: `pre_plan|pre_finish|post_merge`, `trigger`: `always|paths:<glob,...>|brief_tag:<tag,...>|opt_in`, `mode`: `evidence_only|command|skill`, validated `rubric`, `required`, pinned non-executing `command`/`skill` descriptors).
  - Replaced `path.posix.matchesGlob` with a dependency-free non-backtracking segment matcher (`0.03 ms` on ReDoS stress cases; compatible with all Node 22.x releases without experimental warnings).
  - Added brief `review_gates:` opt-in, exact-head (`head_sha`) evidence records (`<records-root>/changes/<id>/review-gates.json`), `wave-plan` resolution & slashless directory-scope blockers, shipment-time `review_gates_required` stamping (preventing retroactive breakage on historical shipped briefs or gate retirements), and explicit `wiki-check.mjs --records-root` `post_merge` audits.
  - Integrated per-gate outcome aggregation (runs, `pass`/`fail`/`waived`/`skipped`, hygiene-checked failure reasons, rework rounds, latency) and `review_gate_key`-deduplicated recurring-finding drafts into `wave-recap` and `self-improvement-loop.md` Questions 2, 4, and 7.

### Fixes

- **Wiki upgrade preflight & check false positives (`#998`, PR `#1001`):** Previewed strict `wiki-check` rules before upgrading, allowed MCP documentation links and parked PR history, and guided active fork submissions into Contributed.
- **Symlink, oversized-read & Core directory containment (`#982`, PR `#1009`; `#1012`, PR `#1014`):** Verified Wave-Train directory identity before syncing claims in `release-train-supervisor`, bounded Git config hashing to regular files up to `1 MiB` in `review-inputs.mjs`, added `check-candidate-sinks.mjs`, unified Python 3.9-safe `validate_directory_path` (`os.lstat` + `os.path.realpath`), cancelled on Windows Core `DirectoryChanged`, and hardened POSIX spawn intent reads (`O_NONBLOCK` + `fstat`).
- **Admission pin, preview hygiene & wikilink self-dependencies (`#1019`, `#1025`, `#1028`, `#1031`):** Hardened wiki-side `scripts_sha256` admission pinning, updated `previewChecks` for split modules, unwrapped plain and aliased `[[...|...]]` links in `brief-self-dependency`, added `brief_review_*`, `review_gates`, `review_gates_required`, and `review_gate_key` to `scalarBriefFields`, kept bare `checkVault(root)` independent of private `$RECORDS_ROOT`, validated every `scope_paths` token without short-circuiting, and preserved quoted bracketed `tags`/`labels` scalars (`"[wip]"`, `"[wip] fix [api]"`).

### Documentation

- **All 7 `AGENTS.md` chains below Codex's 32 KiB limit (`#1016`):** Cut root `AGENTS.md` from `30,647` B (`125` lines) to `10,139` B (`80` lines) and trimmed child guides so every cumulative chain dropped from `35,914–53,101` B to `10,139–22,791` B.
- **Onboarding & reference guides (`#1011`, `#1022`, `#1025`, `#1028`, `#1031`):** Added `CONTRIBUTING.md`, standing quality principles (#8–#10), compact **Stage → Skill → When / Why** tables in `docs/getting-started.md` and `docs-lab/start/overview.md` (linked from `docs-lab/start/quickstart.md`), unified `next` / `revisit` / `wave-train` per-harness invocation table in `docs/delivery-operations.md`, `instructionSymlinks` in `docs/claude-reviewer.md`, Dec 8–13 restoration audit ledger, and generic `custom_review_gates` examples (UI visual evaluation, API contract checks, performance budgets).
- **Dedicated capability specs:** Added `openspec/specs/project-brief-review-gate/spec.md` and `openspec/specs/project-custom-review-gates/spec.md` with full OpenSpec metadata frontmatter, keeping `delivery-wiki/spec.md` untouched at `40,085` B.

### Operations and governance

- **Unified headroom & zero-quality-degradation policy (`#1011`, `#1016`, `#1019`):** Standardized spec limits (`38,250` B warn / `45,000` B max), introduced `packageFileMaximum(name)` (`60` files for `openspec-delivery`, `autonomous-implementation-review`, and `wiki-delivery-sync`; `50` default; `46` warn), retired exact-byte ratchets, and preserved `wave-recap`, the 7-question retrospective, Friction Miner, spec drift review, and speed/critical-path rules intact.
- **Security posture & verification:** Closed `#982`, `#983`, `#984`, and `#1012` with live audit evidence and fixes, leaving **0 open Aikido findings** across `ai-coding-agent-skills` (and none reported on `ai-coding-agent-skills-wiki`). Final suite: **`1,825` tests passing**, **`0` failed**, **`28/28` strict OpenSpec specs**, **`1,585+` metadata files**, **`0` `opengrep-cli` findings** across all changed code files.
- **Release versions:** `wiki-delivery-sync` `1.37.1`, `@grewety/delivery-wiki` `1.37.1`, and `release-train-supervisor` `1.28.0` in `delivery-operations` `1.45.1`; `openspec-delivery` `1.29.6`, `openspec-next` `0.11.6`, `capability-wireframes` `1.5.2`, and `git-commit-message` `4.9.0` in `openspec-development` `1.29.6`; `autonomous-implementation-review` `0.38.31` in `autonomous-orchestration` `1.28.31`; `openspec-spec-as-source` `1.0.0` and `test-driven-development` `1.0.0` in `intent-driven-testing` `1.0.0`.

## v1.33.2

This milestone release rolls up **479 commits** since `v1.7.2` (2026-12-03), upgrading the baseline to **OpenSpec 2.4.2** on Node 22.20.0+ and bringing end-to-end multi-repo release-train supervision, cross-platform Orca/Herdr/Windows Core support, zero-footprint fork and external contribution workflows, a 21-page documentation site, and hardened supply-chain publishing.

> **Upgrade highlights:** OpenSpec **2.4.2+** (Node **22.20.0+**) is now required. Token-based npm publishing has been retired in favor of **OIDC Trusted Publishing** (`DELIVERY_WIKI_NPM_MODE=oidc`). Existing managed vaults should preview and upgrade with `delivery-wiki upgrade --root <vault> --dry-run` (or `wiki.mjs upgrade`) instead of editing managed scripts in place.

### Features

- **Portable delivery wiki & multi-repo coordination (`wiki-delivery-sync` / `@grewety/delivery-wiki` 1.33.2, `delivery-operations` 1.41.2):**
  - Added the offline `env-probe` inventory, agent-guided private `_meta/local.md` onboarding, Configuration Overview Report, and read-only Orca/Herdr/Worktrunk (`wt`, `herdr-worktrunk`) discovery with opt-in workspace onboarding.
  - Added four portable worktree lifecycle stages via `scripts/worktree-lifecycle.mjs` (`after_create`, `before_run`, `after_run`, `before_remove`) and committed durable wiki brief/log transitions with exact path scoping and private runtime records.
  - Added protected Git-backed brief leases and roster-controlled claims across machines, scoped local reconciliation (by change ID, public operator, GitHub refs, and commit-pinned PR overlap), and offline readiness checks for Git identity, dependencies, and conflicting `next/` brief scopes.
  - Added portable Option A Supervisor dispatch requests for verified waves alongside compact agent runbooks and separate human guides, while keeping managed runtime upgrades from overwriting local instructions.
  - Added session rotation, wave retrospectives, online `main` CI checks, previewed runtime adoption/replacement, nested & retired spec inspection across Git roots, and opt-in Hindsight episodic memory setup for pairing and wiki Supervisors.
  - Added offline heartbeat advisory dispatch, measured keep-or-revert ROI checks, daily/weekly portfolio digests, multi-repository portfolio planning with rolling spend/run budgets, failure quarantine, and a serialized Refinery checklist for protected integration.
- **External contribution intake & zero-footprint fork workflows:**
  - Added trusted public GitHub issue intake with maintainer approval, revision pins, hold/closure detection, bounded quarantine writes, private evidence snapshots (issues, opt-in PRs, declared manual transfers with seven-day shared retention), and digest-bound manual title citations.
  - Added optional isolated requirements analysis with snapshot citations, operator-decision gates for intake promotion/planning, and a standalone evaluator for separately authorized contribution checks on a qualified Linux host (ordinary intake remains non-executing).
  - Added `briefs/contributed/` tracking for reviewed fork PRs with upstream CI checks (`merge_authority: external`), plus external Git-backed OpenSpec store resolution so forks stay free of product-side delivery files.
- **Release-train supervision & quiet multi-host orchestration (`release-train-supervisor` 1.25.1):**
  - Added private async Decision Cards for Wave-Train governance, an optional separately qualified Hermes Supervisor route with private profile verification against vault/project/repo, and the Supervisor zero-confirmation default for reversible in-grant engineering decisions.
  - Added a read-only exact-head PR, CI, review, and Actions health snapshot (`--json` with single transient-drift retry), scoped spec drift review at wave closeout (turning confirmed findings into deduplicated `Later` briefs), and OpenSpec CLI/minimum/skill-freshness checks before wave admission.
  - Reserved operator alerts for Supervisor governance decisions—silencing Codex on Windows Core and documenting quiet Orca and POSIX Herdr dispatch.
  - Added CLI help for archive, candidate, and PR snapshot commands, plus JSON headroom alert reporting.
- **OpenSpec delivery & multi-client read-only review (`openspec-delivery` 1.29.3, `autonomous-implementation-review` 0.38.26):**
  - Added a multi-client, read-only worktree review command, Zoom-Out and Comprehension checks in pre-freeze planning review (carried forward to finish), and planning rubric recording on Hermes and Pi launches.
  - Automated promotion detection, current-spec identity stamping, and sealing/renewal/offline verification of foreign PR merge, squash, and rebase receipts in a separate store.
  - Supported OpenSpec 2.4 shared/dedicated pointers, checkout settings, effective store diagnostics, and global edit protection.
- **Multi-harness packaging & local installation:**
  - Added portable, Codex, and Cursor plugin descriptors plus Windsurf and Copilot routes, explicit Antigravity and Grok skill copy targets, and native Windows Hermes directory discovery.

### Fixes

- **Windows Herdr Core / standalone safety (`v1.33.2`):** Removed the silent Windows `herdr` → `herdr-core/hc.exe` fallback in `session-rotation.mjs` so standalone `herdr pane ...` commands fail closed when `herdr.exe` is absent.
- **YAML, path containment & private record hardening:**
  - Preserved quotes, backslashes, and issue numbers in generated Markdown headers, and rejected malformed or comment-truncated frontmatter even on ordinary notes.
  - Hardened private record I/O with validated read limits, canonical recovery paths, same-directory staging custody checks, and containment validation across `release-train-supervisor` and `wiki-delivery-sync`.
  - Bounded Git text metadata reads to 64 KiB and declined store/diff cache reuse for symlinks, non-regular files, or files modified during reads.
  - Resolved physical CLI entrypoints across symlinked/junctioned installs, accepted equivalent Windows short/long checkout paths while refusing junctions/symlinks/volume mounts/mismatched roots, and shared Windows long-path handling and cancellation across reviewer transports.
- **Windows execution & Supervisor rotation reliability:**
  - Fixed Windows Job settlement during process rundown, rechecked incomplete Windows Job snapshots within existing deadlines, and reported bounded helper diagnostics for native CLI probes.
  - Handled transient Windows rename failures for wiki moves and Driver checkpoints while preserving atomic wave claims, isolated private Windows test directories from inherited temp ACLs, and fixed `companionDeclaration` discovery for same-package companions.
  - Closed verified stale Supervisor panes only after a focused Orca/Herdr successor starts and ingests its prompt, and refused wave startup when either primary checkout is dirty or a worktree registration is stale.
- **Intake, review & CI polling fail-closed fixes:**
  - Reverified retained intake decision approvals/revocations during offline `wiki-check`, required current operator decisions after source/policy/outcome changes, verified complete label snapshots, blocked unpinned intake briefs from promotion/wave selection, and hardened GitHub issue intake against comment-only updates and unbounded listings.
  - Guarded OpenSpec lifecycle actions against unauthorized work, verified spec drift across separate store and product commits (including retired capabilities), rejected unsafe drift summaries, and verified transitive prerequisite publication in claim-enabled workflows.
  - Fixed `pr-watch` to retry allowlisted HTTP errors and EOFs strictly from GitHub CLI stderr, wait for delayed aggregate checks, retry incomplete check-run rollups under `--settle-all`, defer runner-annotation reads until review threads/active checks clear, and recognize confirmed runner-acquisition cancellations and outages.
  - Tolerated up to 60s of clock skew in heartbeat/portfolio governance counts, bound repeat Refinery rebases to fresh fetches, and locked post-merge claims until integrated `main` CI passes or an operator records forced recovery.
  - Kept category-level companion files out of readiness-lint overlap warnings, distinguished machine-local paths from slash-separated prose in wiki hygiene checks, allowed recognized synthetic paths in tracked review fixtures while rejecting operator paths/identifiers, and reported skipped GitHub auth cleanly in offline doctor.

### Documentation

- Added a **21-page documentation site**, raw Markdown guides, and a linked `llms.txt` index to the GitHub Pages distribution with automated parity checks.
- Streamlined the [README quickstart](README.md) and moved version checks, installation recipes, and launch controls into linked technical guides, alongside a new [host installation and isolation guide](docs/harnesses.md).
- Documented operator-requested MiniMax Code (`mcode`) read-only second opinions, when verified Windsurf routes allow read-only readiness, linked wiki checkout/runtime workflows, shared wiki Git synchronization, ownership bootstrap/claim recovery, offline vs. `--online` doctor behavior, automatic expiry of wiki brief leases, and the mandatory seven-question end-of-wave retrospective.
- Condensed specs and consolidated delivery/reviewer guides while synchronizing bundle and skill version references.

### Operations and governance

- **OpenSpec 2.4.2 baseline & supply-chain hardening:** Upgraded the required baseline through OpenSpec 2.4.0 → 2.4.1 → **2.4.2** (verifying Explore references and scoping Hermes raw URL recipes to the six single-file workflows), retired token-based npm publishing in favor of **OIDC Trusted Publishing**, hardened CI install commands (`--ignore-scripts`), and added the local pre-review candidate self-gate (`scripts/check-candidate.mjs`, `npm run check:candidate`).
- **Cross-OS native verification & shard balancing:** Verified complete packages across Linux, macOS, and Windows with isolated fixture environments and LF checkouts, added Windows/macOS calibration checks before CI, rebalanced native test shards (Waves 22 and 25), and projected post-archive spec sizes inside the local candidate gate.
- **Package & script headroom discipline:** Enforced per-skill `SKILL.md` byte checks (warn 20,400 / fail 24,000, fail-only ceiling on `openspec-delivery` tracking every reduction), script caps (warn 46,000 / fail 50,000 bytes), and package file caps (46 delivery, 45 reviewer, 42 wiki) by extracting pure validation/parsing/reporting/handoff modules and consolidating helpers while preserving CLI entrypoints, two-space indentation, and historical runtime replay.
- **Release versions:** `openspec-delivery` `1.29.3` and `openspec-next` `0.11.5` in `openspec-development` `1.29.3`; `autonomous-implementation-review` `0.38.26` in `autonomous-orchestration` `1.28.26`; `release-train-supervisor` `1.25.1`, `wiki-delivery-sync` `1.33.2`, and `@grewety/delivery-wiki` `1.33.2` in `delivery-operations` `1.41.2`.

## v1.10.3

### Features

- Preserve wiki commands and starter vault contents across the skill, npm CLI
  and Claude bundle.

### Fixes

- Move pure helpers into existing runtime modules. Keep all wiki scripts at or
  below 41,500 bytes with the same CLI and package inventory.

### Documentation

- Condense the delivery wiki and release train supervision specs and synchronize
  current wiki package and bundle version references.

### Operations and governance

- Ship `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.10.3 in the
  `delivery-operations` 1.16.3 bundle.

## v1.10.2

### Features

- Ship the extracted scaffold path, brief lifecycle and publication evidence
  modules in the skill, Claude bundle, npm package and starter vault.

### Fixes

- Keep wiki runtime scripts below 46,000 bytes and retain upgrade previews for
  older vault inventories.

### Documentation

- Synchronize version references and document runtime ownership of new modules.

### Operations and governance

- Advance `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.10.2 and the
  `delivery-operations` bundle to 1.16.1.

## v1.10.1

### Features

- Apply the Supervisor's zero-confirmation default for reversible engineering
  decisions within existing grants.

### Fixes

- Validate record and staging path containment in `release-train-supervisor`
  1.10.0 and `wiki-delivery-sync` 1.10.1.

### Documentation

- Document the mandatory seven-question end-of-wave retrospective.

### Operations and governance

- Synchronize the wiki npm package and runtime provenance at 1.10.1 and the
  `delivery-operations` bundle at 1.15.0.

## v1.10.0

### Features

- Commit durable wiki brief and log transitions with exact path scope.
- Record intermediate delivery observations in private runtime records.

### Fixes

- Recognize linked wiki worktrees and refuse wave startup when either primary checkout is dirty or a worktree registration is stale.
- Isolate private Windows test directories from inherited temporary-directory ACLs.

### Documentation

- Describe the linked wiki checkout, local commit and runtime observation workflow.

### Operations and governance

- Require clean primary checkouts before wave planning.

## v1.9.0

### Features

- Add protected Git-backed brief leases and roster-controlled claims across machines.

### Fixes

- Require verified publication of transitive prerequisites in the claim-enabled workflow.

### Documentation

- Explain ownership bootstrap, claim recovery, offline evidence, and lease renewal.

### Operations and governance

- Verify custody immediately before authorized publication and preserve local wave dispatch custody.

## v1.8.1

### Features

- None in this patch release.

### Fixes

- Accept equivalent Windows short and long checkout paths while refusing junctions, symbolic links, volume mounts, and mismatched Git roots.
- Report skipped GitHub authentication in offline doctor and keep partial-clone baseline inspection local.
- Keep category-level companion files out of readiness lint's skill package overlap warnings.

### Documentation

- Clarify offline reporting and the `--online` authentication check for doctor.

### Operations and governance

- Verify the packaged doctor and reconcile help from the installed npm shim.

## v1.8.0

### Features

- Scope local wiki reconciliation by change ID or public operator and optionally verify declared GitHub references and commit-pinned PR overlap.
- Add offline readiness checks for Git identity, dependencies, and conflicting next-brief scopes.
- Support explicit Antigravity and Grok skill copies and discover the native Windows Hermes directory.

### Fixes

- Preserve exact OpenSpec freeze inventory checks for native Windows paths.
- Handle transient Windows rename failures for wiki moves and Driver checkpoints while preserving atomic wave claims.
- Distinguish machine-local paths from slash-separated prose in wiki hygiene checks.

### Documentation

- Document shared wiki Git synchronization, per-change worktrees, and separate clones and records for concurrent runtimes.

### Operations and governance

- Verify packages on Linux, macOS, and Windows with isolated fixture environments and LF checkouts.

## v1.7.2

### Features

- None in this patch release.

### Fixes

- None in this patch release.

### Documentation

- Add a dedicated package README (`packages/delivery-wiki-cli/README.md`) and npm metadata (`homepage`, `keywords`) for `@grewety/delivery-wiki`.

### Operations and governance

- Verify `README.md` is bundled in the packed `@grewety/delivery-wiki` npm tarball.

## v1.7.1

### Features

- None in this patch release.

### Fixes

- Normalize `@grewety/delivery-wiki` `package.json` `bin` path (`bin/delivery-wiki.mjs`) and executable permissions so `npm publish` preserves the `delivery-wiki` binary shim with zero warnings.

### Documentation

- None in this patch release.

### Operations and governance

- Add an offline packaging guard asserting `packages/delivery-wiki-cli` publishes cleanly with zero `npm warn publish` warnings.

## v1.7.0

### Features

- Add preview-first delivery wiki bootstrap through POSIX shell, PowerShell and the npm CLI.
- Publish SHA-256 inventories and prepare versioned release bundles from the canonical wiki and skill sources.

### Fixes

- Use the same scaffold and baseline across all wiki bootstrap routes.

### Documentation

- Add a README quick start and consolidate flags and migration steps in the portable wiki runbook.

### Operations and governance

- Gate tagged releases on local verification and isolate OIDC and token-based npm publishing permissions.
- Protect version tags with a repository ruleset that blocks updates and deletion before live publication.
