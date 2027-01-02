## MODIFIED Requirements

### Requirement: Publish qualified CLI efficiency guidance
Supervisor SHALL post discoverable Antigravity/Codex/Claude Code/Grok/mcode efficiency guidance separating advisory thresholds/supported controls.
#### Scenario: Select controls
- **WHEN** the Supervisor considers a control specific to a CLI version
- **THEN** verify that the installed version supports the control, that it respects the pinned host configuration and active phase grant, and that admission checks pass for the intended invocation.
- **AND** if the control is unsupported, retain the qualified client settings as the fallback. Verify the same host pins, grant and admission before using that fallback. Stop if verification fails.
#### Scenario: Package gates
- WHEN packaging
- THEN check discovery/links/version pins/≤150 files/Hermes safe parity (zero additions)
#### Scenario: mcode
- WHEN operator requests read-only advice
- THEN standalone mcode exec --permission smart (lightweight or isolated profile with empty mcp.json), Windows stdin via mcode.cmd/node cli.js. Never --permission off, host.json, run-readonly-review.mjs or mcode exec review

## ADDED Requirements

### Requirement: Guardrail Fitness Audit
The Supervisor SHALL include a Guardrail Fitness Audit in Q5 of every private wave retrospective, keeping the seven questions and recording remaining headroom alongside time and spend. Separate measurement states (`measured`, `not_applicable`, `unavailable`) from wave-level dispositions (`no_action`, `monitor`, `split_by_domain`, `propose_cap_revision`, `hold_for_evidence`), documented concisely in `self-improvement-loop.md` using the state, metric-class, and precedence rules defined below.

#### Scenario: Select Q5 evidence and candidate scope

- **WHEN** the Supervisor gathers guardrail evidence for a wave
- **THEN** Q5 SHALL inspect the retained `check-candidate.mjs --json` measurements (`packages`, `byte_caps`, `doc_test_paths`, `archive_projection`, `recursive_cleanup_retries`, and `blacksmith_wall`), `warnings` and `headroomAlerts`, the digest-bound `auditCandidateHeadroom` (`recap.headroom`) evidence in `wiki-wave-recap.mjs`, and the companion `tests/documentation.test.mjs` and `tests/claude-packaging.test.mjs` gates.
- **AND** in a multi-change wave, Q5 SHALL measure the final integrated revision containing all shipped members using the single `candidate_headroom` pin keyed by the last integrated wave member's `change_id`. Because `observeGateRow` verifies each projected spec row's `change` field against that pinned `change_id`, the `candidate_headroom` capture SHALL hold projected spec rows only for the pinned member and Q5 SHALL read any earlier unarchived members' projected spec measurements from `archive_projection` details in the retained candidate report.
- **AND** when `check-candidate.mjs` is adopted, verify all five `wiki-heartbeat.mjs` metrics (`skill-files`, `script-bytes`, `spec-bytes`, `skill-md-bytes`, `skill-md-lines`) via `auditCandidateHeadroom` (`recap.headroom`, `status: "measured"` with `clear`/`warning`/`over-limit` rows), rather than `wiki-heartbeat.mjs` `signals` (which emits crossings only and skips on `dispatch`). Empty warning arrays alone do not prove coverage.
- **AND** verify `recursive_cleanup_retries` (`status: "passed"`, advisory in `headroomAlerts` above 100 ms `cleanupScanThresholdMs`) and `blacksmith_wall` (`checkBlacksmithWall`, advisory in `headroomAlerts` above 200,000 ms `ciBlacksmithWallWarnMs` and 240,000 ms `ciBlacksmithWallMaxMs`, separate from `ci-supply-chain`'s 300-second `ciBlacksmithJobMaxSeconds` hard limit).

#### Scenario: Classify measurement state and near-miss bands

- **WHEN** evaluating each required gate or metric
- **THEN** record `not_applicable` for any gate, suite, or derived audit not adopted by the bound project (for example, `tests/test-shards.mjs` when absent, or `check-candidate.mjs` along with its derived `recap.headroom` audit, `tests/documentation.test.mjs`, and `tests/claude-packaging.test.mjs` in an external adopter that omits them) and exclude it without forcing `hold_for_evidence`.
- **AND** record `unavailable` when any adopted gate or required `recap.headroom` measurement is missing, unreadable, or invalid.
- **AND** for below-threshold or warning-only paths (`no_action`, and `monitor` within maximums), require `ok: true` and `status: "passed"` on adopted `check-candidate.mjs` checks paired with passing companion `tests/documentation.test.mjs` and `tests/claude-packaging.test.mjs` gates to prove below-threshold compliance for `README.md` and Claude descriptions even when raw counts are omitted.
- **AND** apply `delivery-wiki` `headroom_near_miss` bands: warning through maximum inclusive for metrics with an advisory warning, and an empty near-miss band (`clear` at or below maximum, `over-limit` above it) for metrics without an advisory threshold (`README.md` lines, Claude description characters, compatibility sibling bytes).

#### Scenario: Derive Q5 wave and per-finding dispositions

- **WHEN** all applicable measurements are evaluated
- **THEN** record each finding's measurement, threshold, external or internal origin, and per-finding disposition, and compute the single wave-level Q5 disposition by strict precedence: `hold_for_evidence` > `split_by_domain` > `propose_cap_revision` > `monitor` > `no_action`.
- **AND** reserve `monitor` for manageable near misses within a maximum, verified non-failing candidate advisories (`>900`-line scripts without a hard maximum, `recursive_cleanup_retries` > 100 ms, or `blacksmith_wall` advisories above 200,000/240,000 ms separate from `ci-supply-chain`'s 300s hard cap when no domain split is warranted), and `over-limit` findings on non-splittable platform or structural caps (`README.md`, Claude description, `AGENTS.md`, compatibility sibling files, `SKILL.md`) with a mandatory remediation note while preserving the hard failure.
- **AND** record `split_by_domain` for warranted splits or `over-limit` findings on still-valid splittable caps (`skill-files`, `script-bytes`, `spec-bytes`). On any over-limit path (isolated fixtures as well as shipped or unshipped waves), a complete `check-candidate.mjs --json` report or companion gate (`tests/documentation.test.mjs`, `tests/claude-packaging.test.mjs`) failing solely on the expected over-limit size, package, or platform check counts as valid `measured` evidence for the resulting `monitor` or `split_by_domain` disposition.
- **AND** reserve `propose_cap_revision` exclusively for a verified warning or over-limit finding caused by an obsolete internal threshold—defined by observable evidence that no external/platform constraint and no documented current safety, performance, or reviewability rationale supports it (defaulting to still-valid absent such evidence)—and escalate via `wiki-delivery-sync` intake without changing caps in flight, compressing prose, or combining unrelated code.

#### Scenario: An advisory warning has no hard maximum

- **WHEN** a verified measurement triggers an advisory warning for a metric without a hard maximum, such as a 901-line script under 50,000 bytes
- **THEN** Q5 SHALL record the warning separately, identify its origin and document the assessment. For scripts above 900 physical lines, Q5 SHALL read the `check: "byte_caps"` advisory that `check-candidate.mjs` emits in both `headroomAlerts` and `warnings` in the candidate JSON. Assess whether to split by domain. The line count alone never fails the gate or counts as `headroom_near_miss` or over-limit.
- **AND** record `monitor` or `split_by_domain` for a verified advisory that requires no threshold change. Exactly 900 physical lines trigger no line-count warning.

#### Scenario: Growth stays below the warning threshold

- **WHEN** all applicable candidate check statuses (`packages`, `byte_caps`, `doc_test_paths`, `archive_projection`, `recursive_cleanup_retries`, and applicable `blacksmith_wall`), companion `tests/documentation.test.mjs` and `tests/claude-packaging.test.mjs` gates, and either all five `wiki-heartbeat.mjs` metric kinds via `auditCandidateHeadroom` (`recap.headroom.status === "measured"` with `clear` classifications across all measured items, including when an eligible `Next` brief exists) or `not_applicable` for `check-candidate.mjs`, its derived `recap.headroom` audit, and unadopted companion gates in an external adopter are verified, no warnings, advisories or near misses occur and no hard limits are exceeded, for example when a package grows from 40 to 45 files with a warning at 46 and a maximum of 150
- **THEN** Q5 SHALL record verified remaining headroom (105 files in this example, verified below-threshold status for metrics whose raw counts or near-miss bands are omitted/empty when healthy, or `not_applicable` when unadopted), the external or internal origin of each constraint and a `no_action` disposition, including for manual waves.

#### Scenario: Evidence is incomplete
- **WHEN** any required candidate or heartbeat measurement is `unavailable`, incomplete or unverifiable
- **THEN** record `hold_for_evidence`, identify the evidence gap and infer neither spare capacity nor authority to change policy.

#### Scenario: Resolve a mixed wave without losing individual findings

- **WHEN** a verified 901-line advisory needs no split and a package reaches 151 files under a still-valid cap
- **THEN** retain `monitor` for the advisory and `split_by_domain` for the package and wave. Preserve the package failure.
- **AND** if a required metric is missing, record `hold_for_evidence` for the wave while keeping the measured findings.

#### Scenario: Preserve the seven retrospective questions

- **WHEN** the Supervisor renders the private retrospective guidance as CommonMark
- **THEN** the audit, decision table and examples belong to item 5, with questions 6 and 7 continuing the same ordered list. Q1 retains the hosted CI timing audit.
