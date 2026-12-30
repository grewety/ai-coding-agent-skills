---
metadata_version: 1
artifact: design
change: wave-train-runner-p3-refinery-closeout-host-cutover-01mb2z79xm0m0qznhtj5gc3p2f
---
# Design

## Context

Phase 1 derives an advisory outcome. Phase 2 owns tick exclusion, frozen members, reservations and detached work. The remaining gap is between observing readiness and proving what happened after an interrupted effect. The tick already has private wave and slot checkpoints. A second journal would create competing recovery decisions.

## Goals / Non-Goals

Converge on one verified outcome per frozen member and one closeout per wave across Windows, Linux, WSL2 and macOS. Preserve charter-v1, bounded extensions, independent review, CI attribution and the separate authorities for publication, integration and closure. Exclude live setup, force pushes, policy changes, automatic lock deletion and conversion of active legacy records.

## Decisions

### Reconcile effects from evidence

Use runner-tick for orchestration and runner-derivation for selection. Keep inspection pure. Under tick exclusion, recheck both pauses, decisions, effective grant and extensions, active ownership, budgets, policy approvals and trigger grants immediately before each effect. Reap even under holds. Persist an intent and reservation in existing checkpoints before acting. Reobserve authoritative state after success, timeout or restart. Adopt only an exact match. Hold on uncertain completion until reconciled.

Bind the clean branch and HEAD to the approved planCommit and planDigest. Recompute the full base-to-HEAD diff including both rename paths against frozen scope_paths and verify native tasks at HEAD. Reject unresolved Git operations and stale receipts. Require runner-captured gate success and independent APPROVE for this revision. A handover cannot supply either.

Use paginated all-state lookup before initial push and again before creation. Match head repository and branch, expected base repository and ref. A lost push response with the exact tip permits proceeding to fresh lookup. An existing PR routes through derivation. Never reopen a closed PR or create a duplicate. Pass bounded, redacted remote text in escaped data fields to the existing fix adapter. Reserve attempts first.

### Serialize integration

Reuse wave-train Refinery custody and pr-watch-snapshot. Wait behind a verified claimant. At queue front refresh the target tip, head, required checks, decisions and threads under lock. For BEHIND consume one rebase opportunity durably. Require separately authorized conditional update of that same PR, with the old tip as precondition. Hold if unavailable. Refetch the resulting HEAD, invalidate old receipts, verify plan continuity and repeat gates and review. Never substitute a second PR or force push.

Immediately refresh again before conditional merge. After a lost response check the exact PR's merged state and merge commit via driver-closeout. Keep reviewed head and integrated commit distinct for squash. Verify integrated gates and green main CI before normal claim release. For external authority use handoffContribution with verified fork, upstream, base, clean PR, checks and reviewed SHA. Reconcile contributed/ metadata before timer retirement.

### Close one immutable membership

Use wave_id, member and operation as the lookup key. Serialize wiki writes. Record shipped eligibility from verified integration, contributed-external from verified upstream handoff or parked from a bound operator decision. A hold never parks a member. For shipped members revalidate candidate and integrated proof before archive and brief-ship. Verify destinations and receipts before marking shipment complete. Never archive or ship external or parked members.

Bind checklist pointers to actual artifact digests. Verify all seven private recap answers including Q1 hosted CI timings, pitfalls disposition and inbox entries by stable friction key. Preserve signed lifecycle settlement and recap validation in wave-close. On replay verify outputs even when marked complete. Resume a missing step only with proven absence and live authority. A mismatched digest, duplicate destination or incomplete closeout blocks the next ordinal.

### Cut over hosts and timers

Select exactly one adapter before loading code. Verify private path ancestry, ACLs or POSIX modes, raw byte pins in grant.json and independent registry bindings. Recheck pins in wrapper and lifecycle paths. Keep policy approval separate. Map JSON operation names to approved absolute executables with typed argument positions, allowlisted working roots and minimal environment. Reject shell interpreters, command strings, traversal and ambient overrides. Preserve pinned custom modules without implicit fallback.

Render one-minute previews only. Include systemd --user KillMode=process and operator guidance for loginctl enable-linger, launchd AbandonProcessGroup=true with escaped arguments, and Windows Task Scheduler IgnoreNew with detached Job Object supervision. Explain waking WSL2 from Windows and keeping records on native ext4.

## Risks / Trade-offs

- Cutover may stall. Disable legacy scheduling, finish with the prior pinned runtime or obtain explicit abandonment and verify exit. Check state.json and runner.lock under shared exclusion across grants before admission and each action. Preserve historical proof. On rollback pause and drain tick ownership before restoring prior pins and schedules.
- Remove wave-train-runner-stages.mjs journal execution and watchdog event cursors with their obsolete tests. Retain private status, discovery, policy checks and containment. Reuse freed package capacity for host logic and put templates in existing references. Consolidate only related responsibilities.
- Before freeze count at most 50 package files, preferably fewer. Keep scripts below 46,000 bytes and 900 lines. Preserve record-io.mjs unchanged. Keep delivery-operations AGENTS net nonpositive and root AGENTS version-only where applicable. Measure actual promoted specs below 45,000 bytes each. Target 38,250 where compatible with preserving safeguards. Both projections exceed warning, so recheck concurrent deltas before promotion.

## Verification

Extend tests/wave-train-runner-tick.mjs via the existing documentation import. Inject death before each effect and after success before checkpoint publication for push, creation, merge, brief move and every closeout step. Restart twice against persistent isolated fakes and assert one remote result, stable costs, no duplicate relay and no premature claim. Cover mixed settlements end to end, squash, competing claimants, repeated BEHIND, revoked approvals, scope drift, hostile text, pin swaps, stale locks and malformed outputs.

Exercise the same fixtures on Linux, macOS and Windows. Preserve WSL2 probe stdin redirection from /dev/null, detached Node parent for hidden PowerShell Job monitors and isolated Windows profile environment. Verify templates and child survival without installing services. Run the Goal Contract gates and preserve shard, duration, security and coverage evidence. Synchronize Supervisor 1.33.0 to 1.34.0 and delivery-operations 1.59.0 to 1.60.0 across applicable companions, inventories and release notes.

## Archive projection

The repository archive_projection check measures the complete promoted text, including retained scenarios. Both deltas shrink their current specs. The remaining warning reflects retained policy, custody and recovery obligations. Recheck after any base or delta change.

| Capability | Current bytes | Projected bytes | Bytes below 45,000 |
| --- | ---: | ---: | ---: |
| release-train-pipeline | 40,372 | 39,887 | 5,113 |
| release-train-supervision | 40,685 | 40,479 | 4,521 |

## Export migration and coverage

The following inventory describes future work. A quoted test name in the tables identifies planned coverage in `tests/wave-train-runner-tick.mjs`. Suite names abbreviate `tests/delivery-operations-supervisor[-suffix].test.mjs`. Keep existing fixture cases in their importing suites, including parameterized modes. Retire only journal-specific execution and assertions. Replace imports and calls together so ESM linking never depends on deleted exports.

### Production exports

| Module | Export | Decision | Coverage |
| --- | --- | --- | --- |
| wave-train-runner-stages.mjs | selectBrief | retire | "Tick admits only verified disjoint recommendations" checks doctor, wiki blockers and scope before claims |
| wave-train-runner-stages.mjs | driveWave | retire | "Tick resumes bounded slots through verified settlement" covers gates, correction, policy holds and recap |
| wave-train-watchdog.mjs | readRegistry | keep | runner suite checks private registry custody |
| wave-train-watchdog.mjs | enroll | rebind to tick | "Patrol verifies registry, grant and host pins" covers enrollment and removal |
| wave-train-watchdog.mjs | observations | keep | runner suite retains the trusted read-only GitHub observation gate, including approver login and ID |
| wave-train-watchdog.mjs | recover | retire | "Tick reaps only proven owners" checks Windows Job containment, start identity, exit proof and restart limits |
| wave-train-watchdog.mjs | reconcileEvents | retire | "Patrol rechecks trusted observations without replay" rejects changed targets, stale approvals and duplicate effects |
| wave-train-watchdog.mjs | patrol | rebind to tick | "Patrol reconciles one eligible tick" checks pause, cards, expiry and interrupted settlement |
| wave-train-watchdog.mjs | readDiscovery | keep | runner suite retains challenge, process identity and stale discovery checks |
| wave-train-watchdog.mjs | statusServer | keep | "Patrol exposes only redacted loopback status" rejects writes and path disclosure |
| wave-train-watchdog.mjs | templates | rebind to tick | tests/wave-train-watchdog.mjs verifies escaped single-pass timer arguments and detached survival |
| wave-train-watchdog.mjs | watchdog | rebind to tick | "Patrol reconciles one eligible tick" covers CLI routing and busy exclusion |

### Test exports from tests/delivery-operations-wave-train.mjs

| Export | Decision | Preserved case or replacement |
| --- | --- | --- |
| portfolioFixture | keep | delivery-operations.test.mjs retains isolated portfolio stores |
| offlineOpenSpec | keep | preclaim suite retains offline CLI readiness fixtures |
| testCoreRotation | keep | delivery-operations.test.mjs verifies successor custody |
| testWaveReadiness | keep | runner suite checks store readiness and blockers |
| testWaveTrain | keep | supervisor suite covers bounds and wave governance |
| runnerTools | rebind to tick | Maintain load and runnerFixture for delivery-operations-pipeline-policy.mjs using private wave and slot evidence |
| testRunnerExit | keep | runner suite covers fast exit with unread stdin |
| testRunnerPipeline | rebind to tick | boundary suite checks compilation and read-only status |
| testPipelineDeadlines | rebind to tick | runner suite checks deadlines and uncertain Driver custody |
| testSettlementCrashes | rebind to tick | "Patrol reconciles one eligible tick" repairs final and idle settlement gaps |
| testRunnerAdapterFrames | keep | evaluation suite checks frames, pinned arguments and redaction |
| testRunnerCancellation | keep | preclaim suite verifies process tree cancellation |
| testRunnerSettlement | rebind to tick | "Tick resumes bounded slots through verified settlement" covers cancellation, relay and resume |
| testTrustedAdmission | rebind to tick | boundary suite rejects missing proof and unapproved config locations |
| testBeforeClaim | rebind to tick | retain all importing suites' update races, rollback, timeout and offline cases |
| testDiscovery | keep | runner suite checks challenge identity |
| testReadinessStalls | rebind to tick | preclaim suite verifies bounded readiness and lost responses |
| testResumeCustody | rebind to tick | preclaim suite rejects legacy ownership and ambiguous exit |
| testLiveDrain | rebind to tick | recovery suite checks polling deadlines and verified exit |
| testDrainHistory | retire | "Tick drains long histories without replay" covers pagination and exit proof |
| testPreclaimRecovery | rebind to tick | preclaim suite verifies lease, writer and challenge identity |
| testReviewRejection | rebind to tick | lifecycle and recovery suites reject invalid frames, oversized results and nonzero exits |
| testAdapterCheckpoints | rebind to tick | preclaim suite injects interruption before spawn and owner publication |
| testEventCustody | retire | "Patrol rechecks trusted observations without replay" retains leases when offline |
| testRestartCustody | rebind to tick | boundary suite checks restart limits and patrol settlement |
| testParallelFailure | rebind to tick | lifecycle suite binds failing peer identity and digest across restart |
| testTerminalBoundary | retire | "Tick holds uncertain effects before settlement" checks cancellation, triage exclusion and recap retries |
| testBoundedRecovery | rebind to tick | runner and recovery suites enforce hooks, attempt ceilings and forbidden recovery |
| testCredentialLiterals | rebind to tick | preclaim suite holds secret-bearing patches before dispatch or triage |
| testTerminalEvidence | rebind to tick | lifecycle suite checks gate, Driver, repair, exhaustion and uncertain outcomes |
| testClaimExtension | rebind to tick | evaluation suite checks extensions with and without prior pins through close |
| testTerminalRecap | rebind to tick | runner suite waits for peers and excludes stale rejection evidence |
| testRejectionDrains | rebind to tick | retain all rejection modes and peer cancellation before replacement |
| testIntegrationDeadline | rebind to tick | evaluation suite preserves CI deadline and partial relay, holding dirty PRs |
| testWebhookGrace | rebind to tick | evaluation suite bounds grace by the original CI deadline |
| testCorrectionRounds | rebind to tick | lifecycle and evaluation suites enforce correction limits across restart |
| testEffectReconciliation | rebind to tick | "Tick reconciles lost effect acknowledgements" covers execution and settlement before call, after success and on ambiguity |
| testWaveTrainLifecycle | keep | lifecycle suite preserves signed claims, retries and directory sync failures |

### Fixture duration parity

Keep Slot 1's `tests/fixture-durations.json`, `tests/fixture-shards.json` and `scripts/shard-weights.json` untouched. Preserve every calibrated fixtureTest title, including dynamically generated titles, in its original suite. For retired helpers replace the registration at its caller with a meaningful equivalent tick assertion under that title. Add independent crash scenarios as node:test cases through the existing documentation import. Do not duplicate registrations or leave empty callbacks.

Keep the runner-boundary interrupted claim and settlement staging link fixture and Windows approval replacement checks. Keep runner-recovery Windows handover staging and policy exhaustion tests. Exercise policy-enabled holds through operator settlement, recap and fresh pins in testPolicyExhaustion and testPolicyTriage. Preserve testPolicyRecovery patrol revocation and lifecycle testPolicySettlement. Require the candidate fixture_duration_parity check to run and pass after implementation. It imports each calibrated suite, rejects duplicate names and missing positive durations, requires more fixtures than workers and matches registered duration totals to the worker sum. Draft validation verifies today's registrations only.
