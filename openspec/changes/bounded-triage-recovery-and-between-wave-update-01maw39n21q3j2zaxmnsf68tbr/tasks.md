---
metadata_version: 1
artifact: tasks
change: bounded-triage-recovery-and-between-wave-update-01maw39n21q3j2zaxmnsf68tbr
---
# Tasks

Add scenarios to `tests/delivery-operations-wave-train.mjs` and `tests/delivery-operations-supervisor.test.mjs` as awaited nested `t.test(...)` subtests within existing registered fixtures; preserve exact `runner:` title/inventory assertions and leave `tests/fixture-shards.json` and `tests/fixture-durations.json` untouched.

## 1. Guarded recovery

- [x] 1.1 Implement strict Triage JSON with required non-empty `diagnosis` and `recovery_action`, boolean `retry_stage`, classification `project|framework|environment`, optional sanitized `quirk` (`friction_key`, `root_cause`, `reproduction`, `prevention_proposal`) and rejection of missing, invalid or extra keys; false halts, true retries only after safe admitted recovery. Validate `max_triage_attempts` in `pipeline-schema.mjs` (default 5, 1..20) and `stall_timeout_ms` separately. Persist `TRIAGE_RECOVER` checkpoint fields and private atomic `friction-log.json`, exclude fail-closed holds, preserve receipts and reconcile uncertain effects with attempt-scoped step and hook identities; document and verify genuine second invocation succeeding on attempt 2, restart counter preservation, exhaustion, forbidden actions, stall separation and quirk relay/hold.

## 2. Effort profiles

- [x] 2.1 Implement and document qualified client/model profiles (`supportedEfforts`, `defaultEffort`, `maxAutoEffort`, `timeoutMsByEffort`), capable-first selection, timeout scaling and retry telemetry with high ceiling; verify supported and invalid pairs, medium-to-high retries, no automatic xhigh/max and wave/friction records in isolated fixtures.

## 3. Between-wave update

- [x] 3.1 Implement and document pre-claim `$HUB_BUS/broadcast/release.json` policy with `update_policy` validated in `pipeline-schema.mjs` / runner config (`auto|relevant-only|manual`, default `manual`), exclusive custody revalidation, qualified update, verification, rollback and sanitized ack/quirk handling; verify success, failed update with restored baseline and continued wave, unavailable bus, unsafe locks, invalid metadata and unverifiable restoration in isolated fixtures.

## 4. Distribution and compatibility

- [x] 4.1 Synchronize Supervisor 1.31.14, delivery-operations 1.49.21, release notes, exact sorted file inventory and all scoped documentation and packaging companions; verify packaging, release notes and documentation tests and cumulative AGENTS headroom without changing excluded paths.

## 5. Integrated verification

- [ ] 5.1 Run `tests/delivery-operations-supervisor.test.mjs`, `tests/delivery-operations.test.mjs`, `tests/delivery-operations-portfolio.test.mjs`, `tests/claude-packaging.test.mjs`, `tests/well-known-skills.test.mjs`, `tests/release-notes.test.mjs` and `tests/documentation.test.mjs`, build, strict OpenSpec validation, issue metadata and candidate gate; verify zero new headroomAlerts, retain results and obtain exact-candidate independent review under the applicable grant.

## Workflow follow-up

- Protected publication and closure require separate authority and verified readiness.
