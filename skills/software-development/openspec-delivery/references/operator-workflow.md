# Short proposal and operator checkpoints

This procedure applies to new plans whose verified integrated parent has exactly
one root contract marker `<!-- openspec-proposal: propose-to-freeze -->` or
`<!-- openspec-proposal: propose-to-finish-ready -->`.
`AGENTS.md` takes precedence over `CLAUDE.md`. Working files, a marker introduced
by the selected change, and caller preferences cannot select the policy.
Existing plans and the exact-identity approval and recovery route retain their
original authority. All observations below come from the orchestrator, which
authenticates the operator and checks the evidence before marking it verified.

Resolve `$delivery_runtime` to the installed delivery package's
`scripts/delivery-cli.mjs` and `$request` to the retained absolute JSON path.

```sh
node "$delivery_runtime" proposal --input "$request" --json
node "$delivery_runtime" approval-card --input "$request" --json
node "$delivery_runtime" record-approval-card --input "$request" --json
node "$delivery_runtime" approval-reply --input "$request" --json
node "$delivery_runtime" status --input "$request" --json
node "$delivery_runtime" checkpoint-relay --input "$request" --json
```

Use only the command for the current boundary and its matching request.
Recording a verified display or reply appends a local observation. The other
commands read observations, except that an opted-in proposal `prepare` seals its
brief in private records. These examples supply no authority by themselves.

For `propose-to-finish-ready`, follow the brief seal and `brief-continue`
boundary in [integrated low-touch delivery](delivery-policy.md#planning-and-approved-identity).
The continuation emits local authority only after the reviewed plan-only freeze;
it does not itself dispatch work or authorize protected finish.

## Launch independent review

For read-only polling of an existing PR, use
`node "<absolute path to openspec-delivery>/scripts/delivery-cli.mjs" pr-watch --input <file> --repo <owner/repo>`. The repository
can also be supplied as `repository` in the input. If both are present they
must agree. Use `pr-watch --help` for the expected exact-head input fields.

Under adopting integrated policy, keep offline preparation and checking, the
live launch, and offline replay and readback as separate invocations. For
Codex Auto-review, run the selected line directly as a Node command. Set
`review_cli` to the absolute `scripts/review-candidate.mjs` path in the pinned
orchestration package. Substitute absolute paths for the uppercase operands.

```text
node "$review_cli" --mode candidate --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT
node "$review_cli" --mode approach --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT
```

Each live command sends the scoped export
packets for paid inference. Use the exact authority verified by `ADMISSION`
for the selected mode and phase. Codex still applies its permission checks.
Use the original single-run authority procedure under inherited policy.

Before first publication, verify the clean exact implementation SHA, its full
local gates and fresh independent review using the
[push-suppression checklist](integration.md#review-before-push). A changed base
or head requires new evidence after local reconciliation. For the separately
authorized [Supervisor wave closure](integration.md#supervisor-coordinated-wave-closure),
bind a fresh read-only Direct-CLI worktree session to the whole closure base and
SHA. Verify factual coverage of every member before admitting publication.

## Prepare, review and freeze

1. On a short proposal or `/goal draft`, read the inline goal or named note,
   verify the integrated target and relevant upstream facts, resolve existing
   changes, and generate a new full name once where the project selects ULIDs.
   Under authorized setup, use `proposal` with `proposal.phase: "prepare"` for
   the existing read-only worktree preview. Execute the authorized workspace
   setup and read back registration and exact HEAD before running native
   `openspec new change`. Bind the one verified proposal issue where authorized.
2. Check native status and apply/instruction artifact inventories. Author the
   eligible Goal-First outcome or the ordered Task-Guided plan. Review outcome,
   scope, hard invariants, exclusions, gates and bounded authority for Goal-First.
   Review task order, dependencies and staged authority for Task-Guided.
   For material uncertainty about a breaking upgrade, use authorized disposable
   scratch probes and retain observations before contract lock. Apply the
   [discovery boundary](operator-workflow.md#discovery-external-verification-and-optional-ui-acceptance) to profile isolation, paid
   work and evidence that must be captured again at the exact candidate.
3. Run native strict change validation and the project's metadata check. Retain
   the command outcomes and the corresponding raw inventory via
   `change-guard.mjs planning-worktree`. Run the parent-selected review or the
   expressly requested review on the complete artifact set. For charter-v1,
   use orchestration's existing `startConvergenceReview`, `convergencePacket`
   and `acceptConvergenceReview` with the fixed independent reviewer. Retain
   the admitted record, packet, observed packet-file hashes, receipt, correction
   ledger, original budgets and launch evidence. Recheck the complete raw
   planning inventory after review. A routine blocker goes through
   `proposal.phase: "correct"`, which replays charter acceptance and calls
   `convergenceDecision` over the retained ledger and authorized paths.
   Apply only an approved in-scope remedy, supply any newly required native
   artifacts, and repeat validation and independent review. Carry the same role
   and consumed cycles. Use the integrated review authority for an eligible
   adopting plan. Under the inherited or explicit mode, each paid launch
   requires a separate single-run grant. Verified eligible automatic framing or
   transport recovery and unchanged Cycle-1 resets consume the separate bounded
   recovery allowance; other retries need distinct authority.
   [Integrated review authority](delivery-policy.md#host-configuration-and-finish-triggers).
4. Call `proposal` with `phase: "assess"`. Only `freeze-ready` permits
   proceeding to the authorized plan-only commit. Preview the exact inspected
   planning paths and bytes, commit only those inputs, re-read the committed
   SHA, its single integrated parent, its complete raw planning hashes and its
   mode-specific digest. Preserve the assessment as a sealed local file. A
   missing opt-in, `draft only`, `no commits`, missing commit grant, or blocked
   review stops before the card. A reviewed draft can remain uncommitted.
   No implementation worker or publication follows planning.

`proposal` takes the normal policy inputs plus `parent` and the registered
worktree for assessment/correction. Its `proposal` object has `verified`,
`reference`, `kind` (`short-proposal` or `goal-draft`), `phase`, exactly one of
`goal` or absolute `note`, and optional `draftOnly` or `review`.
`baseline` names the verified parent `head` and `upstreamVerified: true`.
`issue` provides the verified `change`, `bound: true` and its `reference`.
For a project whose verified policy does not require an issue, record that
decision with `required: false`, `bound: false` and null `issueReference`.
`validation` is a `{file, sha256}` observation sealing `verified`, `reference`,
`change`, `policyRevision`, `inputs`, `nativeReady`, both zero
`strictExitCode`/`metadataExitCode`, and `issueReference`. The retained
`planningGrant` binds `change`, `policyRevision`, `workspace`, `reference`,
`write`, `validate`, `commits`, `minutes`, `minutesUsed`, `corrections`, `stop`,
and `stopReached`. Charter calls also bind `review: true`, `reviewBinding` and
authorized `paths` in the grant. Use a trusted, pinned orchestration
`charter.verifier` (absolute `orchestration-core.mjs`), its `verifierSha256`,
the verified matching package `inventory` observation, and
`charter.observation` sealing the arguments to `acceptConvergenceReview`.
For strict review use the existing `reviewAcceptance` interface. Retain matching
accepted review on the subsequent frozen policy request.

## Display and consume a card

Use an owner-private records directory outside both checkouts, with one serialized
journal per authenticated operator conversation. Preserve its original directory
and all numbered records through fresh sessions. Read the actual host message
and reply identity. If the host cannot prove the display, immediate reply and
unique conversation context, use the explicit exact-identity approval route.

1. Run `approval-card` with the committed policy request, sealed `freeze`
   assessment, and verified `repositoryObservation` naming the canonical `repo`
   and repository. `cardSummary` includes `outcome`, `gates`, `exclusions` and
   explicit `restrictions` (`inspect: false`, `noCommits`, `group`, `keepWorktree`).
   For Task-Guided supply a verified `cardScope` with the frozen `planDigest`
   and the exact `summary` read from the plan. To offer `approve and run` include
   `local` terms with the bounded `budgets`, `stop`, `commits`, and both
   qualified `roles`. Task-Guided also requires ordered `eligibleGroups` and
   `budget`. For each role supply its verified `reference`, `route`,
   `bindingSha256`, and the reviewer read-only marker. `roleBindings` maps each
   role to the sealed qualification readback with its exact `role` and route.
2. Display the returned `markdown` card, including the full SHA, digest,
   restrictions and local terms. Use `record-approval-card` with the
   same request after confirming that display. `operator` carries the original
   `records`, `thread`, `operator`, unique `card`, UTC `displayedAt`,
   `expiresAt` (at most 24 hours), and the verified `turn` naming the
   conversation, operator, unique message `id`, `reference`, `kind: "display"`,
   `at`, `card` and returned `displaySha256`. A printed preview alone is
   insufficient. Use one current card in the conversation. A successor display
   invalidates the previous short reply route.
3. On `approve`, `approve and run` or `changes: <feedback>`, call
   `approval-reply` with that original card's `operator.cardSha256` and a
   verified reply turn. It carries the same conversation/actor fields, a new
   message `id`, `kind: "reply"`, `at`, `immediate: true`, `inReplyTo`
   matching the actual display message and the literal reply `text`. If
   clear feedback stays in scope, record `scope: "routine-in-scope"`. Apply
   it directly to the draft. For feedback on a frozen plan, carry
   `revision: {plan, operator, reviewAcceptance}` into proposal assessment
   with the feedback's `replySha256`. Revalidate and review the successor.
   Refreeze only with explicit local authority naming `planningGrant.refreezeFrom`
   and `predecessorUnpublished: true` for a confirmed unpublished, unapproved
   plan under the same parent.
   Retain the predecessor observation and restrictions. Ask for disposition
   if feedback materially changes scope or authority.
4. The reply transaction retains separate exact approval and local grant
   records, linked by reference. Both must read back for `approve and run`.
   `approve` stops at approval. Supply a separately authorized sealed
   `shortDecision.localGrant` before execution, using the normal local grant
   schema and the qualified role pair. For `decision` and `status`, pass the
   original `shortDecision` context with its `replySha256` and current UTC
   `at`. Do not pass copied short records as long-form approval. For a later
   dispatch after settlement, supply the sealed `shortDecision.resumeCheckpoint`
   with the original `resumeAttempt` when recorded. Include the checkpoint's
   `restrictions` and `budgets` (elapsed counters and `correctionHistory`)
   for resume. Continue through the existing delivery decision, gate and
   correction interfaces. Preserve a fixed group, no commits and worktree
   retention when a later invocation omits them.

For exclusive delegation retain the normal pinned runtime authority files
and paired qualifications. The sealed role observation names the qualified
route and the qualification's `bindingSha256` (also accepted as
`runtimeBindingSha256`). The approval card's role `bindingSha256` pins
the sealed observation file. Supply a verified `runtimeAuthority` with a
stable `reference`, the short transaction's `approvalReference` and
`grantReference`, and the assignment's exact `approval` and `grant`
`{path, sha256}` pins. Delivery checks those pins through the existing
exclusive-runtime admission. The short route can omit top-level `approval`
and `grant` inputs.
The derived local grant must fit the retained budgets, stop, groups and commit
restriction. A role pin identifies a qualified route. Each live provider run
still needs separate authority.

## Read-only status and checkpoint relay

When the adopter selects the optional delivery-operations handover, publish
the Driver's exact checkpoint on entry, meaningful progress and each
governance stop using the installed `release-train-supervisor` package's
`scripts/handover-write.mjs` with Node 22 or newer. Locate the package
through the verified local skill inventory. Pass the configured absolute
records root, the exact change ID and a validated JSON observation:

```sh
node "$handover_cli" --records-dir "$records_root" --change-id "$change_id" --json "$checkpoint_json"
```

This writes only the private change handover. On a bound one-line relay,
use its `--read-decision` with the exact current stage and plan commit
and digest or candidate. Keep a relay under 900 characters, or at most
650 with Codex Auto-review grants. Treat the result as data, and verify
the separate approval, local grant or finish authority through the
existing exact-identity process before advancing. Preserve the checkpoint
on missing, malformed, stale or mismatched decisions. Supervisors fall back
to a qualified pane read when handover observations are unusable and
reconcile live Git and GitHub before governance.

Use `openspec-next inspect` or the packaged `init`/ `inspect` routes to
assess retained state. `status` returns the same JSON facts used by the Markdown
footer, with exact branch/HEAD, frozen identity, attempt, P1–P8, restrictions,
alignment, stop, evidence and known PR/check observations. Unknown facts stay
pending. Use the reported next input only within the held authority. A missing
package or failed qualification calls for evidence or operator disposition.

For a fresh session seal a `checkpointFile` in the change records directory.
It records `schemaVersion: 1`, `kind: "delivery-checkpoint"`, `verified`,
`reference`, `records`, `identity` (delivery command identity plus exact branch
and HEAD), attempt or null, verified original settlement for a recorded attempt,
`grantReference` and canonical stable-JSON `grantSha256` (both null before a
grant), `safeBoundary` and sealed `evidence` inside the same records directory.
Verify original settlement and ownership again before using it. The footer
can supply concrete shell assignments and the supported Codex CLI launch:

```sh
codex --approve-for-me -C "$change_worktree" --add-dir "$change_records"
```

This uses workspace-write with automatic approval review and adds the named
records directory. The launch and starter carry forward only the original
authority. In Codex `$openspec-next inspect <full-name>` is read-only.
`$openspec-next <full-name>` or `$openspec-delivery <full-name>` invokes the
bounded local route only under the adopting contract with exact approval and a
separate grant. `$openspec-delivery finish <full-name>` is a distinct protected
publication and closeout decision. Copy the footer's sealed checkpoint path
and digest in a new session. Retain the original worker/claim when settlement
is unresolved.

For a project with an already qualified Herdr checkpoint relay, request a
separate one-rotation grant for the exact checkpoint and predecessor pane.
Use the existing pane inspection and identity readback in orchestration's
`references/terminal-adapters.md#herdr`. Feed sealed checkpoint evidence and the verified Herdr
`qualification` to `checkpoint-relay` with `checkpointRelay.authority`
(`kind: "checkpoint-only-rotation"`, `oneRotation: true`, `checkpointSha256`,
`predecessor`, `qualificationReference`). The qualification names
`route: "herdr"` and `checkpointRotation: true`. Follow the read-only sequence:

1. Verify the predecessor pane, checkpoint identity and preserved process/claim
   in `predecessor`. Cancel its timer with the existing qualified relay and
   retain `timerCancelled` and the readback `timerReference` before opening
   the successor. Reuse any already opened successor for the same rotation.
   When none is known, require a verified `successorInventory` with
   `absent: true` and the exact `authorityReference` before opening one.
2. Let the successor read the retained files. Verify its exact pane,
   `identity`, `grantReference` and `ownership` observation. Wait for its
   sealed `ack` with `kind: "HANDOFF_ACK"`, pane and predecessor, exact
   `identity`, `checkpointSha256`, `authorityReference`, `ownershipReference`,
   `grantReference` and `grantSha256`.
3. Close only the verified predecessor view after
   `predecessor-close-ready` and an immediate identity readback. Preserve and
   report uncertain transitions, and stop on unverifiable ACK or settlement.
   Retain the verified `closure` with absent predecessor, both pane IDs,
   `ackSha256` and `authorityReference` to report the completed rotation.
   A rotation adds no worker, external verification or profile authority.

The helper reads and validates these observations and returns the next legal
chapter. The qualified relay owns any authorized timer or pane action. Retain
its action receipts in the checkpoint records. Status and routing require no
relay mutation and remain usable without a qualified relay.

## Local candidate self-gate

When the adopting project configures a local candidate self-gate, run its
command from the candidate worktree before reserving paid cross-family
candidate review or opening a pull request. Run it again after changing the
candidate. A project can expose the gate as `npm run check:candidate`.

For the implementation exposed by that npm script, use
`npm run --silent check:candidate -- --json --base <integrated-ref>` for a
machine-readable report against a specific local base. The default base is
`origin/main` and the command does not fetch. Use `--repo <directory>` to
select another checkout and `--timeout-ms <milliseconds>` to override the
subprocess timeout for a slower host.

Fix hard failures before proceeding. The JSON `headroomAlerts` field lists
package and byte-cap warnings. Pass `--help` to see the CLI options.
The gate checks working-tree changes and the test inventory against review
export host-path policy, including a pass with a generic Linux temp root.
It runs strict OpenSpec validation when the CLI is available, validates
metadata, and builds the distribution in temporary storage that it removes.
Setting `HERMES_SOURCE` to an approved local checkout enables parity against
the selected base. The gate executes the candidate repository's scanner
entry point with that trusted Hermes source. Relative `HERMES_SOURCE` paths
resolve from the calling directory, including when using `--repo`. A skipped
check is visible in the report.

`--skip-build`, `--skip-openspec` and `--skip-hermes` are available for
focused local iteration. Run the default checks for the candidate handoff.
This command supplies local verification and grants no review or publication
authority.

## Documentation issue

Create or reuse one issue during an authorized new proposal when the target
project explicitly selects proposal-time issue creation. Otherwise require the
short invocation below. Local drafting can proceed offline, but a required issue
link must be verified before plan approval. Installation or metadata migration
never grants a ticket write. Displaying the line below does not create an issue.

Hermes prompt:

```text
/openspec-delivery document <name>
```

The skill applies the rest. Identify the change by its full name, including the
existing ULID where present, not its current directory. Do not generate another
suffix or copy `tasks.md`. Create or reuse the documentation issue, read it back,
record its verified URL in the proposal when that local write is authorized, and
stop. Do not implement, commit, open a pull request or assign the issue to acquire
a lock. The operator does not repeat those constraints.

Other hosts use their own spelling of this skill. The action is the same.

### Stable proposal link

Confirm the intended GitHub repository; do not assume a fork's remote is the
documentation repository. Search for the exact full change name before creating
an issue. Reuse one confirmed matching issue without rewriting its body by
default. Multiple matches or conflicting ownership require operator selection.
If the write outcome is unknown, read back before retrying. Stop on repository,
ownership or permission ambiguity. An existing issue update needs its own authority.
Record the read-back full issue URL as `github_issue` on `proposal.md` when the
project uses that frontmatter convention. A missing or unauthorized issue stays
`null`, never a synthetic URL. Keep this identity unchanged by default; the issue
body can receive separately authorized corrections or risk reassessment.

PRs link the issue in GitHub; no PR metadata or separate Markdown index is needed.
Do not copy the URL into every artifact. Metadata is not status or approval.
Frontmatter edits remain covered by the plan digest and need reapproval after
plan approval. Specification and native task progress remain OpenSpec-owned.

### Identity

The full OpenSpec change name is the stable reference in issues, pull requests,
dependencies and evidence. Add an artifact role when needed, for example
`proposal of <full-change-name>`. Archival changes its location, not this identity.
Do not use an active-directory path or a guessed archive path as the reference.
The repository identity supplies context when referencing another project.

Resolve a short slug using `workspace.md#change-names-and-branches` and ask on ambiguous matches. That helper
searches active changes only; an archived reference requires inspecting the
archive for the same exact name. Never interpret a missing active match as
permission to create another change. Duplicate active/archive identities need
reconciliation. Documentation never generates a suffix or creates a missing
change. Before proposing new work, inspect visible matching requests; a local
search cannot discover every unpushed proposal in another clone.

An optional clickable source link must be a verified commit permalink to an
already published artifact. It supplements the full name and describes that
revision, not the latest location. If the proposal is local-only, the name is
enough; do not invent a URL, push merely to obtain one, or make a relative path
in a GitHub issue look like a working repository link.

Two operators in two clones can still edit the same capability spec. That
overlap is stopped by comparing the specs and reconciling before either change
merges. Assignees, comments and refs are not a lock.

### ISO/IEC 27001 limit

The body supports change-control evidence for confidentiality, integrity and
availability, in the shape described by public Annex A 8.32 guidance:
impacts, authorization, testing, communication, fallback and records. It does
not establish ISO/IEC 27001 conformity, certification, or a complete control
mapping. This package has not audited the licensed standard or the adopting
organization's ISMS or Statement of Applicability. Do not write "ISO compliant"
on the issue. The ISMS owner decides applicability, approvers, retention and
confidentiality.

Do not install this body as `.github/ISSUE_TEMPLATE/` unless the operator
authorizes that repository change.

### Proposal-time body

Empty is not "no risk". Use `not applicable` with a reason, or mark the fact
unknown. An agent may draft impact from inspected scope and must label
assumptions. It must not invent user counts, fabricate approval, or treat its
own risk opinion as human acceptance. Unknown material risk blocks execution
of the affected scope until a person disposes of it. A low-risk documentation
change still uses this body; concise justified answers are enough.

```markdown
## Identity and request
- OpenSpec change: <full-change-name>
- Repository: <confirmed owner/repository>
- Proposal reference: <full-change-name>, proposal; <verified commit permalink if published, otherwise local-only>
- Change type: <feature | bug | security | refactor | dependency | infrastructure | documentation>
- Change procedure: <normal | approved standard change | emergency>
- Request and justification: <problem, affected people, expected benefit>
- Scope and exclusions: <concise summary; proposal and delta specs remain authoritative>
- Expected outcome and acceptance boundary: <summary; source integration or deployment/operational validation>
- Dependencies: <full change names and existing issue links, or none with rationale>

## Impact and estimated blast radius
- Affected components, environments and people: <bounded extent; label estimates>
- Data and trust boundaries: <personal/regulated data, permissions, external interfaces>
- Worst credible failure and blast radius: <disruption, corruption, loss and downstream effects>
- Assumptions and unknowns: <include facts needing confirmation>

## Risk assessment and treatment
- Confidentiality: <impact and rationale>
- Integrity: <impact and rationale>
- Availability: <impact and rationale>
- Likelihood and risk: <project method; if absent, qualitative estimate with rationale, not approval>
- Mitigations and residual risk: <controls, limitations and unresolved questions>
- Applicable policy / SoA: <reference or not applicable with reason>

## Verification and recovery plan
- Verification: <required gates and security/privacy reviews; summary, not a task list>
- Rollout and abort conditions: <approach and signals that stop it>
- Recovery: <rollback or forward repair, reversibility and responsible person/role>
- Communication: <affected stakeholders and notification needs>

## Ownership and authorization boundary
- Requester and accountable operator: <confirmed people/roles, otherwise unknown; no automatic assignment>
- Risk owner / required approvers: <project-defined people/roles, otherwise unresolved>
- Authorization: <what is currently authorized, by whom and from which real instruction; otherwise pending>
- Reassessment triggers: <scope, data, permissions, dependencies or rollout changes>
```

This is a proposal-time risk snapshot, not a second specification or a live
progress form. Keep all headings; use concise justified answers for small changes.
Do not prepopulate passing reviews, merge SHAs, deployed outcomes or closure
decisions. Missing approval is `pending`, not implied by issue creation.

### Later evidence, only after the events occur

The stable issue URL does not require a frozen body, but updates remain separately
authorized. Prefer links from the actual PR and later factual comments over
continually copying state into the initial request. A comment is still editable;
do not describe an issue/comment URL alone as immutable evidence.

An editable issue body is not an immutable approval snapshot. Approval must name
the exact plan commit/digest and a retained revision of any external risk input
that it depends on. Use the project's evidence-retention mechanism, not a
fictional "permalink of this body". If that revision cannot be retained, report
the approval evidence gap instead of claiming review binding.

After they actually occur, separately authorized records can link the independent
review of the exact candidate SHA, the real PR, integrated revision and retained
gate evidence, deviations, and the human closure decision. These belong to the
existing review/receipt workflow; do not add PR fields to proposal frontmatter.

Reassess if scope, data, permissions, rollout or dependencies change. Do not
keep an old approval as if it covered the new body. Public text must not
contain secrets, exploit detail, or customer data.

A self-assigned operator does not accept their own high-risk deployment.
Segregation follows the adopting ISMS. An emergency path still needs identity,
a named authorizer and a retrospective deadline from policy, not an agent
invented bypass.

## Discovery, external verification and optional UI acceptance

The following commands accept an absolute local request JSON through this
package's `scripts/delivery-cli.mjs`. They consume independently retained
observations. They do not call a vendor, start a tunnel, push, run an external
test or grant permission.

```sh
node <runtime> discovery --input <probe.json> --json
node <runtime> external --input <external-card.json> --json
node <runtime> reserve-external --input <external-card.json> --json
node <runtime> push-triggers --input <push-observations.json> --json
node <runtime> ui --input <ui-observations.json> --json
```

### Scratch discovery

Before Goal Contract lock, use a specifically approved disposable probe for
uncertain breaking CLI, runtime or dependency behavior. The request identifies
`target`, `repository`, `planLocked: false`, `limitMs`, `commands` of
`{argv, timeoutMs}` and a fresh evidence `output` outside the repository.
Its matching v1 `grant` has `kind: "local-planning-probe"`, `verified: true`,
`scope: "scratch-only"`, `external: false`, `reference`, and exact target,
commands and limit. The command uses at most eight trusted local argument
vectors in at most two minutes of probing. It isolates cwd, home, temp,
configuration and caches under one disposable directory, removes it after
success or failure and retains the observed streams, outcomes and cleanup.
The child environment provides isolation for cooperative local tools. Use a
qualified confinement surface when the chosen tool is untrusted. Discovery
evidence informs planning and cannot satisfy candidate acceptance.

### Single-run approval and cleanup

Describe each external check before approval. The card binds the exact
`candidate`, `target`, test `scope`, approved `data`, `expectedCost` as
`{amount, unit}`, `kind`, `runs: 1`, `artifact`, `trigger`, and
`retryOf`. Use synthetic fixtures, approved built artifacts, or public test
metadata. Raw source, credentials, live data and account actions remain
outside the exposure. A tunnel or deploy preview requires a built artifact.
Whenever a card includes a built artifact, identify its isolated canonical
`root`, SHA-256 inventory, candidate and verified exposure boundary.
Cards using only synthetic fixtures or public test metadata use `artifact: null`. An app
trigger names its stable `trigger`; other kinds use `trigger: null`.
Use `displayCard: true` on the read-only `external` request to return the
validated card with the decision. In the footer name the target, cases,
artifact/data exposure, expected cost or credits, and one-run scope.

Supply a verified v1 `grant` of kind `external-single-run`, with the exact
`card`, distinct `reference`, `localOnly: false` and a fixed absolute
`reservation` path named `<SHA-256-of-grant-reference>.json` in the
protected evidence directory. Carry the existing `history`, including
failed attempts and cleanup. `external` is read-only. The already authorized
`reserve-external` call creates an exclusive restricted reservation file
before dispatch and returns a single-use action to the holding orchestrator.
Preserve that file even if the launch fails or is abandoned. A repeated call
or vendor auto-retry cannot redeem the reservation. A retry names its
`retryOf` and needs verified prior failure/cleanup and a distinct grant.

Serve only the approved built artifact. The authorized executor owns
immediate teardown on success or failure and retains closure evidence.
Exclude tunnels with unproved exposure or cleanup. Provider defaults cannot
authorize additional runs. Before a separately authorized push, supply
`pushGrant`, exact `candidate`, a verified trigger inventory in `observed`,
and the candidate-bound external reservations covering every trigger. App
trigger authority and push authority are distinct.

### Optional UI gates

Pass a `declaration` of null to omit optional UI acceptance. A declared
flow supplies `localTryOut`, `interactions` with role and accessible
name, and `deployPreview`. Local results bind the exact `candidate`,
a loopback URL, `localOnly`, `tryOutPassed`, and the passing interactions
with `matchedBy: "accessible-name"`. A declared deploy preview requires
its own single-run authority, artifact-only exposure and matched preview
readback. Preserve the review pause and separately retain the operator's
preview decision before merge.
The protected finish route requires an HTTPS preview URL and matching
`reviewedUrl` with passed deployment. Surface the URL at the human pause.

Check declared local UI gates during local exact-candidate verification. Evaluate
the separately declared deploy-preview gate at the protected pre-merge boundary.
A pending preview never makes a successful local gate result into preview
acceptance. Report the returned pending predicate and retain the local evidence.

## Continuation from repository truth

The short execution contract applies only after explicit project adoption and an
operator execution invocation. Installation or reading an example grants nothing.
Keep one orchestrator and one task-progress/Git writer; no second task table,
profile-local progress file, scheduler, lease or automatic backlog dispatch.

Before freeze or execution, follow [delivery-policy.md](delivery-policy.md).
It owns integrated-parent policy selection, contributor-contract alignment,
pre-execution approach-review gating and the continuous-goal stop contract.
Goal-First advances one approved local outcome where the verified integrated
parent opted in and the boundary is eligible. Task-Guided defaults to one
eligible group. A verified continuous-goal selection permits consecutive
eligible Task-Guided groups within the held limits.

### Select once

Use the named change, an unambiguous short slug via `change-name.mjs resolve`, or
verified current branch/package context. Without context inspect active packages
and registered change worktrees; one unambiguous unfinished change may be used.
Several independent changes are operator choices, never newest-first priority.
When a later step needs factual gate, readback, or review evidence, follow
[integration.md#lossless-evidence-retention](integration.md#lossless-evidence-retention) before narrowing a claim or
selecting a successor.
Inspect both the current checkout and the owning workspace: a plan may exist only
on its branch, not on the target. If active lookup fails, inspect exact archive
identity and confirmed refs before claiming absence. Duplicate active/archive
locations, competing writers, unknown ownership or inaccessible remote state stop.
Do not generate another ULID or copy artifacts to manufacture a match.

Read native proposal/design/deltas/tasks and the exact mode-specific approval, branch,
status, prerequisite evidence, gate output and any actual PRs/receipts. Use native
OpenSpec status/instructions to discover artifact readiness; that is not approval
or execution evidence. Never require a fake issue to obtain local task discovery.
Missing approval stops with one concrete request for the actual frozen plan or
Goal Contract, followed by separately bounded local execution authority.
An owned draft may first be frozen in a separate local planning commit under an
execution invocation's commit authority. Present the actual SHA and mode-specific
digest for approval before implementation. Under `no commits`, report this prerequisite
instead. Do not treat a branch tip, task checkboxes or editable issue as approval.
Record/reference the actual operator approval with its SHA/digest in retained
change evidence; on resume require that evidence or ask for the missing decision.
No mutable ownership/progress ledger is added to the common Git directory.

### Choose the unfinished boundary

| Observed state | Default next action |
| --- | --- |
| Incomplete or unapproved plan | Report missing native artifacts or request plan approval. Do not implement. |
| Owned interrupted outcome or task group | Resume only its unfinished work in the same workspace, keeping restrictions. |
| Approved Goal Contract, pending local result | Advance its single local outcome through alignment, gates and exact-candidate result review. |
| Approved Task-Guided plan, pending implementation | Select the first unfinished approved implementation task group in native document order whose dependencies are accepted. |
| Candidate frozen, gates/review incomplete | Complete gates/review for that candidate before selecting another group. |
| Local outcome or all approved groups accepted | Check exact candidate `finish-readiness` and offer `finish` when positive. |
| Open implementation PR waiting on checks or human review | Normal pause, not a failure. Read that pull request; do not open another. `next` does not merge it. Under finish already held, resume when the same SHA is approved and checks pass; otherwise request that same finish once. |
| Open PR blocked, or head no longer the reviewed SHA | Report the exact blocker. Renew gates and independent review before merging a changed SHA. Do not bypass protection or replay a timed-out write. The same finish resumes after the block is cleared. |
| Implementation already merged | Do not replay it; resume integrated verification/receipt/archive under existing finish authority, otherwise request it once. |
| Receipt/archive PR already exists | Read its actual head, diff, gate and merge state; resume it rather than creating competing closure evidence. |
| Closure merged, cleanup pending | Resume only authorized cleanup/issue closure; never recreate implementation or archive. |
| Change fully closed and cleanup verified | Report complete; no next change. |

In Task-Guided, one `next` runs one task group by default through its remaining local
verification, review and commits. A group is the native
heading/task-number group in `tasks.md`, not an invented phase. Explicit `group N`
is a scope restriction, not permission to skip unfinished dependencies. If grouping
or the boundary between implementation and remote/release tasks is ambiguous,
ask once; do not guess or tick external acceptance tasks because local tests pass.
Do not skip a blocked prerequisite to execute a later independent-looking group
unless the operator or approved plan explicitly selects that ordering.

Earlier operator restrictions remain in effect. `no commits` means keep changes
and report the uncommitted boundary; do not call a clean-candidate guard as if a
commit existed. `inspect` means read-only. Approval of a plan is not the invocation
that starts it. Changes to approved identity or authority require renewed
approval. Goal-First implementation choices and declared legacy assumptions
may adapt within the same Goal Contract. Recheck alignment at every phase and
after corrections. A correction stays in the same outcome or group under the
canonical orchestration correction loop:
eight cumulative automatic cycles or the narrower inherited group/authority limit.
Existing legacy two-cycle limits remain effective for their frozen changes.

### Local execution is automatic, not permissionless

Load `workspace.md`; create/reuse and bootstrap without asking the operator for
Git commands. Use native apply as implementation guidance with checkbox writes
mediated. When supported project roles are selected, automatically load
`autonomous-implementation-review` and dispatch through that host protocol.
Do not bypass its pane-selection approvals, manufacture a second model or use
`delegate_task` as a replacement for the supported execution/review role loop.
Without a supported independent reviewer, preserve the candidate and report the
review blocker. The implementer never approves its own work.

Use the [runtime decision](guard.md#delivery-runtime) for dispatch, boundary,
correction and result. Run exact-SHA disposable gates, inspect evidence and
update only proved task boxes. Preview
exact path batches through `git-commit-message`, then under this invocation's
explicit autonomous local-commit policy stage/commit without another prompt.
Check the implementation evidence and exact result review before recording proved
ticks in the final candidate. A tick or evidence commit after review changes the SHA
and requires renewed gates and independent review at the resulting SHA.
Per-group verdicts do not substitute for review of the final delivery candidate.
Retain committed plan identity, candidate and review evidence; transient reports
are not completion. Retain correction/review attempt identities and dispositions
in change-owned evidence or verified review references; derive the effective
budget from them on resume. Missing cycle evidence is a recovery blocker, never
a reset to cycle zero. Do not ask to authorize every Git command already covered.

Keep distinct rejected-candidate, rejected-review and successor-disposition
records. A successor disposition names the rejected candidate/review and the new
candidate, carries the consumed correction/re-review cycles forward, and links
fresh gates and review bound to that exact successor SHA. Retain the old bytes
and hashes after a later pass; never overwrite or relabel rejection as acceptance.
The effective limit (including a narrower inherited two-cycle limit) is retained
across successors and resumes. Missing attempt
or cycle evidence refuses continuation until a separately authorized recovery
resolves it; a new filename or reviewer does not restart the budget. This is an
orchestrator procedure, not a product budget validator or persistent ledger.

Distinguish evidence-only additions from actual checkbox-only progress and
covered planning-text changes. Only real task checkbox normalization preserves
covered task identity; evidence additions do not approve a plan. Covered planning
drift refuses continuation pending separately approved recovery of the exact new
plan identity. Setting `--plan` equal to `--head` computes identity only: neither
approval nor commit authority, and no restriction or correction-budget reset.
Missing actual approval or unresolved operator restrictions still stop execution.

### Finish is one bounded terminal authorization

This section covers single-change finish. For the separately authorized
[Supervisor wave route](integration.md#supervisor-coordinated-wave-closure),
retain the pinned ordered membership, each implementation's evidence and
the shared closure grant. On resume, reconcile the original closure SHA, PR,
protected merge and per-member specs, archives, receipts and issue dispositions
before any further write. Never replay a settled merge or issue close.

`finish <name>` covers the named change's protected publication/integration,
post-merge verification, receipt and native archive, record-only closure PR,
issue closure after acceptance, and clean dedicated workspace retirement. It
never approves findings or risk, relaxes protection, deletes branches, publishes
a release, starts another change or authorizes unrelated remote writes. If an
earlier instruction excludes an action, ask only about that conflict. Confirm
actual repository/target and candidate SHA; if either is ambiguous, stop.
The current receipt guard requires every real checkbox task complete on that
reviewed candidate. Check exact-candidate current-spec promotion and identity
before protected publication, and evaluate external triggers before any
authorized push. A plan containing future tasks whose completion depends on
this same merge/receipt/archive is circular for that guard: report the exact
planning defect for native plan correction/reapproval, never tick prospective
outcomes or silently exclude those boxes. Keep terminal workflow obligations in
the lifecycle contract, not self-referential candidate-completion tasks.

Use `integration.md` and `guard.md`. Preserve candidate ancestry; the guard does
not support squash/rebase mapping. Required checks and human review are actual
project prerequisites, not configurable obstacles to bypass. Review and gates
must bind any changed candidate. Verify every remote write by exact readback;
unknown outcomes require readback before retry, not another PR or duplicate push.

Run gates on the actual integrated revision in an isolated verification checkout.
Spec sync/metadata/link corrections use native sync under finish authority, but
must be reviewed and integrated by the protected route with renewed gates on that
result before receipt creation. The record-only closure contains no product/spec
corrections. Never reapply a delta over newer accepted behavior. Use native archive
with the verified no-spec-update path only when current specs are already correct;
validate byte-identical movement, metadata and upstream strict checks.

Commit receipt/archive as separate factual batches. Keep the factual issue
reference in the closure PR and explain that explicit issue closure follows
verified integrated gates, protected closure merge and archive readback. An
automatic keyword can close an issue before the record is verified. Obtain
independent factual review, publish and merge the closure through the same
protected route and verify the published receipt bytes. Close the issue
explicitly under the named finish grant and verify the final state. Preserve
the inherited interpretation of original closure records. Then perform
`workspace.md` cleanup.

Closure ordering is local closure gates, then fresh independent factual closure
review at the exact closure SHA, then separately authorized publication. Retain
distinct implementation-review identity/session and candidate gates, integrated
verified revision and integrated gates, closure SHA and local closure gates, and
fresh closure-review identity/session. Do not reuse or relabel implementation or
integrated evidence as closure gates/review. Use the factual checklist in
`integration.md`: stored/original hashes, wrapper round-trips, archive identity,
and source/claim completeness. These are procedural obligations; structural JSON
validation does not authenticate a real reviewer or enforce lifecycle ordering.

Report change/group, workspace/branch, actual plan/candidate/review identities,
executed commands/results, remote readbacks when applicable, remaining boundary
and at most one short next invocation. A printed prompt is not an executed action.
If terminal scope is blocked, report the precise decision instead of claiming done.


<a id="recovery"></a>

## Recovery before mutation

Preserve all work and evidence. This helper never repairs failures or authorizes
Git/GitHub writes. Recovery starts by reading exact local refs and dirty state,
issue/assignment/activation, candidate/review, actual PR heads and target history.
A failed command or unknown remote result is not proof of absence.
Use [integration.md#lossless-evidence-retention](integration.md#lossless-evidence-retention) to preserve failed output,
rejected reviews, historical extracts, fresh corroboration, and explicit gaps
without rewriting the original record.

| Observed state | Required bounded response |
| --- | --- |
| Dirty/unowned checkout, conflicting run or ambiguous operator | Stop and retain paths/refs; operator chooses ownership and safe next action. No reset, discard, silent unassignment or competing executor. |
| Proposed plan changed after approval | Reapprove named changed scope/gates and digest before continuing. Preserve previous approval and evidence. |
| `DIRECTION_DRIFT_CHOICE` | Report the exact conflicting clause and preserve both authority and prior evidence. A declared in-scope assumption adaptation with evidence can proceed under the held Goal Contract. |
| P1–P8 incomplete or handover unverified | Reconcile the exact target, companion inventory, workspace and sealed evidence through the runtime. A fresh paid probe or retry needs separate authority. |
| Declared UI or external gate pending | Retain local exact-candidate results. Wait for the specific loopback evidence, separate preview/external authority or preview review. A failed run requires verified cleanup before any separately approved retry. |
| Candidate changed after review | Run gates and independent review on the new exact candidate; do not relabel old review. Use the canonical correction loop and retained cumulative count: eight automatic cycles or a narrower inherited group/authority limit (including legacy two-cycle limits). |
| Push/comment/PR write timed out | Read the exact target and intended content back. Resume only from known state; do not replay a possibly successful write blindly. |
| Open PR waiting on review or checks | Not a failure and not a second pull request. Resume under finish from the actual head and review state. |
| Implementation already merged, no receipt | Verify actual merge and target, run missing integrated gates, then prepare the same change's truthful receipt/archive. Do not reapply implementation. |
| Integrated gate failed | Keep completion blocked, preserve failure output and obtain explicit repair/revert authority. Checked tasks do not mean accepted integration. |
| Receipt/archive PR already exists | Read its exact head/content/merge state and continue that closure path. Do not create competing receipts or rewrite previous failed evidence. |
| Current capability spec differs from an older delta | Reconcile against current target explicitly; never reapply an old MODIFIED block over newer accepted behavior. |
| `CURRENT_SPEC_PROMOTION_UNVERIFIED` | Report the exact capability, path and deficiency. Correct the implementation candidate, validate metadata and delta parity, and repeat exact-SHA gates and review before requesting protected finish. |
| Target advanced after verification | Re-verify a named revision unless the guard accepts exact record-only movement/new evidence; changed product/config/current-spec content is never excused by a declared prefix. |
| Closure merged, cleanup interrupted | Verify closure/acceptance and request only bounded cleanup. Do not create another PR attesting the closure or report cleanup before readback. |

Summarize observed state, retained work, exact evidence identities, blockers and
one operator decision. An operator handoff is not an unattended resume token,
permission to change merge settings or authority to start another change.

# Delivery procedure and authority

## When to Use

- The project's contributor contract uses OpenSpec for the selected change.
  Installing this package does not select that workflow or transfer another
  project's records.
- An operator authorizes bounded specification, implementation, review,
  documentation or recovery. A planning-only request ends at
  proposal/spec/design/tasks plus a bounded issue write only when the project's
  explicitly selected proposal policy includes it.
- For a short proposal, `/goal draft` or an immediate approval-card reply,
  use [the operator workflow](operator-workflow.md). If the verified
  integrated parent explicitly selects `propose-to-freeze`, run its packaged
  planning assessment and plan-only freeze readback before displaying a card.
  Under the inherited policy or a draft-only restriction, stop at the
  uncommitted draft after applicable review. An approval reply uses the
  original retained display; dispatch still requires the separate local grant.
- Do not use to create a second task tracker, or to require a GitHub issue
  before local specification can begin. The selected policy requires the verified
  issue before plan approval, not before drafting.

## Prerequisites

- Node 22+ and Git for the packaged read-only `scripts/change-guard.mjs` helper.
  Install the complete package: both Git helpers require `scripts/git-environment.mjs`.
  Read [references/workspace.md#git-environment](workspace.md#git-environment) for the child
  allowlist, trusted configuration selectors and native-platform acceptance limits.
- A separately reviewed OpenSpec CLI/native workflow installation; this package
  does not install it or assert host execution support.
- When the host has the optional OpenSpec 2.4.0 router, apply the adopting
  project's naming, charter review and frozen approval requirements at each
  routed step. Stop dependent steps when a required workflow skill is missing.
  Router chaining and opt-in `auto` or `suggest` Lifecycle Actions grant no
  Git, GitHub, ticket, spend or publication authority. Preserve Driver-only Git
  and task writes. Route archive through separately authorized
  `openspec-delivery finish`. Project-scoped `openspec update` repairs project
  packages without updating global skills. Isolate credential-free HOME,
  USERPROFILE and XDG_CONFIG_HOME for compatibility probes.
- Use optional presets only with operator-reviewed pins. Older CLIs silently
  ignore preset links. Review `openspec preset add`, `openspec preset update`
  and `openspec preset extract` before use. Preset rules and Lifecycle Actions
  grant no Git, GitHub, ticket, spend or publication authority.
- Use `checkout: dedicated` only for parallel isolation. Verify `--store <id>`
  and the path before authorized `openspec store bind` or `openspec store unbind`.
  Stop on broken store configuration. The Driver alone writes Git and the
  repository's native `tasks.md`, the sole task authority.
- In `openspec update --dry-run --json`, boolean `asks` predicts an interactive
  prompt. Stop unattended updates on true, invalid data or failures. A preview
  grants no writes.
- Explicit project policy naming target, required gates, evidence retention and
  source/deployment completion boundaries.
- For a documentation or review record: a real issue or pull request with explicit
  authority. A project may include one issue in an authorized new proposal;
  installation alone never grants that authority. Offline work leaves the link
  pending and the proposal unready for approval. Never invent remote state. Follow
  [references/operator-workflow.md](operator-workflow.md#documentation-issue): one risk-focused issue, no task
  list. The full OpenSpec change name is the identity; reuse it exactly.

## Authority and writers

The Driver owns planning, source, tests, documentation, Git and task progress in
its isolated worktree. Independent Reviewers are fresh, read-only and separate.
An explicitly selected exclusive runtime may use a qualified sub-worker; it
retains its existing qualification and settlement requirements. Earlier frozen
plans keep their original role and authority bindings.
The stock OpenSpec apply action normally updates tasks: mediate that behavior in
its handoff so it cannot compete with the designated writer. A checked task means
implementation progress, not merge, deployment or acceptance.

Use operator-serialized starts and handoffs per change. Assignees, comments and
refs detect observed conflicts; they are not a lock. Missing authority or an
unknown write outcome blocks the mutation. A selection snapshot never grants
permission for a later action.

When project policy explicitly adopts the short-invocation contract below, sending
an execution invocation authorizes its bounded local operations, including
autonomous local commits through `git-commit-message`: preview exact batches and
continue without another confirmation. Operator restrictions override defaults,
including natural-language restrictions such as `inspect only`, `no commits`,
`group 1 only`, or `keep the worktree`. A missing policy is not implied consent:
present the bounded contract once for adoption, not a command-by-command quiz.
Exact Goal Contract or plan approval, risk acceptance, remote publication and
host permission checks remain separate from local authority. Never infer
approval from `next`.

Before freeze or execution, apply
[references/delivery-policy.md](delivery-policy.md): verify the
integrated plan parent, derive policy only from its contributor contracts, and
check declared contributor-contract paths and independent goal alignment, without
a separate approval checkpoint for in-scope edits. Retain exact planning identity. Verified
pre-adoption legacy plans defer only those integrity guards until refreeze.
Pre-execution review and continuous-goal continuation require explicit selection
at that parent and the available orchestration package. Otherwise preserve
single-group behavior and existing approval; later policy edits cannot widen it.
Working-tree and committed unintegrated contract changes remain inert for their
own change through integration, including authority, review, commits and continuation.
The [delivery runtime](guard.md#delivery-runtime) supplies policy, preflight,
workspace, decision, status, handover and finish-readiness commands. Use the
verified integrated parent to select Goal-First for eligible reversible local
work when it explicitly opts in. Use Task-Guided for prescribed methods, ordered
dependencies, staged authority or an absent opt-in. Preserve frozen approvals.
Both paths require matching approval and separate bounded local execution authority.

## Parallel specification and documentation

When project policy selects collision-resistant naming, follow
[references/workspace.md#change-names-and-branches](workspace.md#change-names-and-branches) before upstream proposal scaffolding:
the operator supplies a slug; the agent runs `scripts/change-name.mjs` to generate
one `<slug>-<lowercase-ulid>` name. Use `change/<full-name>` for the authorized
branch through specification, implementation and review. Resolve existing changes
without generating another suffix; ambiguous short names require selection.
Existing names and branches stay unchanged. This is a project-instruction step,
not an upstream CLI hook, adapter modification, branch grant or second tracker.

OpenSpec owns the proposal, delta specs, design and `tasks.md`. This skill does
not author a second specification. For new or revised unfrozen plans, apply
[references/delivery-policy.md#minimum-outcome-task-authoring](delivery-policy.md#minimum-outcome-task-authoring) to generation and
planning review: the fewest complete outcomes, not procedural checklists or a
fixed task-count target. Never automatically rewrite an approved frozen plan.
For explicitly adopting downstream Intent-Driven projects, use the
[staged ADR and design guidance](delivery-policy.md#intent-driven-adrs-and-design-evidence)
for the native ADR artifact, approved numbered materialization, Mermaid C4
views, state projections and counterexample replay.
Independent changes may be specified and
implemented concurrently in separate checkouts, one Driver each. A
dependent change may be specified against an explicit prerequisite; its
implementation waits for that prerequisite's accepted integrated revision, not
for a ticket state.

When two active changes touch the same capability spec, reconcile the overlap
before either merges. A clean Git merge is not compatibility evidence.

GitHub issues and pull requests are documentation and review records. Proposal-time
creation or reuse of one issue requires both explicit project adoption of that step and
an operator-authorized proposal that includes the bounded issue write.
Otherwise use the separately authorized `document <name>` invocation
in `references/operator-workflow.md#documentation-issue`. PR creation and later issue updates need separate
authority. Link the OpenSpec change and, for a review, the exact
candidate SHA. Do not put the task list in the issue, and do not invent a ticket so a helper command will run. Do not write that the issue is ISO/IEC
27001 compliant. Closing an issue does not archive a change. Archiving a change
does not close an issue unless that documentation write is separately authorized.
For metadata-enabled projects, bind the verified issue URL in proposal frontmatter
before approval and keep it unchanged by default. No PR metadata or second index
is needed. Follow the project's metadata validator; keep identity metadata covered
by the plan digest. An authorized correction after approval requires reapproval.
Archive moves preserve change identity; current specs must not inherit it.
When the project requires frontmatter-free deltas, keep their identity
path-derived and run its metadata checker independently of upstream validation.
Proposal/design/tasks and current specs can carry the project's identity schema. After spec sync, add the schema to newly created current specs
under the same authorized scope and revalidate; native OpenSpec does not add it.

Before a pull request is merged, and before its branch is deleted, require a
verdict from `/autonomous-implementation-review` by a reviewer that did not
implement that candidate. The verdict binds the exact SHA. Disposition every
finding. The Driver cannot review its own candidate. A qualifying schema-2 record-only
closure may use its verified archive-only tree, byte-identical relocation,
receipt lineage and exact closure gates when the integrated policy permits;
otherwise require fresh independent closure review. That verdict is not
a GitHub approving review and not risk acceptance. If the host cannot run a
different reviewer, stop.

The helper's review and receipt commands cite a documentation issue URL when
those evidence records are produced. That URL is not admission. Do not call
those commands without a verified, authorized issue.

## Short invocation

Use the installed client's spelling. These examples select `pin-note` under
the same project authority boundary:

| Host | Local delivery | Protected finish |
| --- | --- | --- |
| Codex | `$openspec-delivery pin-note` | `$openspec-delivery finish pin-note` |
| Hermes or direct Claude Code skill | `/openspec-delivery pin-note` | `/openspec-delivery finish pin-note` |
| Claude Code with the marketplace plugin enabled | `/openspec-development:openspec-delivery pin-note` | `/openspec-development:openspec-delivery finish pin-note` |

The Hermes/direct forms show the available verbs:

```text
/openspec-delivery <name>
/openspec-delivery prepare <name>
/openspec-delivery finish <name>
/openspec-delivery document <name>
/openspec-delivery sync-skills <name>
```

`<name>` may be the full name or an unambiguous short slug. With no name, or
`next`, reuse only verified current-change context; otherwise select through
`openspec-next`. A longer prompt is not required. Never ask the operator to type
a ULID or remember a worktree path. Load [references/operator-workflow.md](operator-workflow.md#continuation-from-repository-truth).

- Default / `next`: deliver the single approved Goal-First outcome or resume the
  next unfinished task group in approved Task-Guided delivery. Create/reuse its isolated checkout,
  bootstrap, implement, verify, independently review, record native progress,
  and preview authorized local commits. Task-Guided stops after one group by
  default; selected continuous-goal policy rechecks eligibility and authority for
  consecutive groups until its declared stop.
  Local execution does not authorize push, a pull request, merge, issue closure or retirement.
  Recover an already integrated change from
  actual readbacks under held finish authority.
- `prepare`: workspace setup/bootstrap only. No implementation, commits or remote
  writes. For a new proposal the project's selected proposal policy can invoke
  this recipe internally after naming and before upstream scaffolding.
- `finish`: explicitly authorizes this change's branch publication, implementation
  and record-only closure PRs through the protected route, integrated gates,
  factual receipt/archive commits, issue closure when acceptance is satisfied,
  and removal of clean dedicated worktrees. No direct target push, bypass,
  force-push, release, branch deletion or next change. Require exact candidate acceptance and current-spec
  promotion through `finish-readiness` first; do not implement missing groups under `finish`.
  Use [protected finish checkpoints](integration.md#protected-finish-checkpoints) to watch
  required checks within a deadline and resume the same exact PR after a
  contextual `continue`. Reconcile every proven registration after closure.
- `sync-skills`: identify the immutable release source, client or profile and
  desired packages. Use the separately authorized operator-controlled update
  route in [protected finish checkpoints](integration.md#protected-finish-checkpoints).
  The packaged helper only assesses the offer and retained verification.
- `document`: load `references/operator-workflow.md#documentation-issue`, create/reuse one issue, read it back,
  bind its verified URL, then stop. No implementation, commits or PR. Reuse
  does not authorize rewriting an existing issue. No second task list.

For narrower work, append only the exception: `group 1`, `no commits`, or
`keep the worktree`. Persist no permission flag in task frontmatter. Earlier
restrictions continue until explicitly lifted; a bare `next` never cancels them.

## Procedure

If the project selected the exclusive worker runtime, use the sealed
assignment and original-attempt readback in
[references/guard.md](guard.md#configured-exclusive-worker-runtime).
Proceed only with the pinned pair, atomic claim and role admission,
native containment and verified settlement. Check the exact file allowlist
when admitting settled worker outputs from the native containing-directory roots
before forming the candidate. Both modes require exact gates and contained
review from the bound independent session. Ordered successors replay
predecessor acceptance. Goal-First review binds the candidate and approved
Goal Contract digest. Corrections retain authority, restrictions and consumed
budgets. Missing or uncertain evidence stops the selected route. The pinned
dedicated Codex and read-only Claude pair passed sealed synthetic qualification
on one Linux host. Verify the exact runtime and role records. Use the
[integrated review authority](delivery-policy.md#host-configuration-and-finish-triggers)
when selected at the verified parent. Apply the inherited single-run rules
otherwise.

1. If the request is `document <name>`, perform only the short invocation above.
   Read back the issue. Stop. Do not continue this procedure.
2. Read the contributor contract and selected native change artifacts. Confirm
   explicit authority, approved scope, dependencies, risk and gates. Do not invent
   a second task table or a GitHub ticket. The native `tasks.md` is the task authority.
3. Check recovery first: use `references/operator-workflow.md#recovery` for dirty/unowned work,
   competing activation, an existing PR, an uncertain API outcome or a prior merge.
   Preserve work; do not start another executor or replay merged implementation.
4. Automatically prepare/reuse a separate clone/worktree through
   [references/workspace.md](workspace.md). When the assignment
   selects `agy`, prepare/reuse a linked Git worktree. Bootstrap is automatic.
   `prepare` stops after bootstrap. Isolate mutable test resources per change.
   Independent changes may run concurrently; dependent execution waits for accepted
   integrated prerequisite evidence. One implementation writer per change initially.
5. Prepare native proposal/spec/design/tasks. Task-Guided approval binds the
   immutable plan commit and normalized digest. Goal-First approval binds the
   committed Goal Contract and its mode-specific digest, with one native local
   outcome checkbox. For uncertain breaking upgrades before contract lock, use
   the [bounded scratch discovery procedure](operator-workflow.md#discovery-external-verification-and-optional-ui-acceptance)
   when explicitly authorized. Before freezing, run the policy/contract checks
   above and, when selected, retain an independent approach review of the complete
   planning hash set through orchestration's `references/worker-handoff.md`.
   Re-hash after approach review. Freeze readiness precedes exact approval.
   Task-Guided only normalizes native checkbox progress. Goal-First can adapt
   implementation choices and declared legacy assumptions within the approved
   promise. Changes to covered identity or authority require renewed approval.
   Only the Driver may create commits, with explicit local commit authority.
6. Use the runtime `decision` at dispatch, each boundary, correction and result.
   Check retained P1–P8 inputs before dispatch. Implement only the authorized
   outcome or task group. A routine in-scope failure consumes the held correction
   budget. Stop on `DIRECTION_DRIFT_CHOICE` and report the conflicting clause. `finish` skips implementation
   and resumes at its actual publication/integration/closure boundary. Retain actual
   gate output and report failed prerequisites. When the project's role loop is selected,
   load `autonomous-implementation-review` and its OpenSpec reference; unsupported
   hosts stop rather than inventing model/session commands. For terminal workers,
   validate the artifact-first handoff with orchestration's `readHandoff` before
   using its report as evidence. Completion, review verdict and delivery acceptance
   are distinct; neither worker output nor a missing result advances tasks.
   At every operator stop use the packaged `status` observations and Markdown
   footer. Use the [file-backed checkpoint procedure](operator-workflow.md#read-only-status-and-checkpoint-relay)
   for a fresh session or a separately authorized, already qualified relay.
7. Freeze a clean committed candidate. Capture gates from a clean disposable
   checkout at that exact SHA. For a declared UI flow verify local-only try-out
   and accessible-name checks. Route a separately authorized deploy preview to
   its own pre-merge review pause. Use `references/guard.md` for candidate
   and review checks. Independently review its exact full SHA, delta specs,
   implementation, executable evidence and current-behavior changes. Review is a
   gate within this change, not a new change for every comment. Use orchestration's
   canonical correction loop: eight cumulative automatic cycles or a narrower
   inherited group/authority limit, never reset on refreeze or role change. A changed
   candidate invalidates its direct review. Apply the verified task-completion
   exception only with its parent provenance and independent child gates.
   Confirmed defects require disposition.
8. Before an authorized publication, load `references/integration.md` and
   require positive exact-SHA `finish-readiness` with valid promoted current
   specs. Use the [external verification boundary](operator-workflow.md#discovery-external-verification-and-optional-ui-acceptance)
   for trigger inventory, applicable external reservations, artifact-only
   exposure and immediate teardown. Re-read the
   actual target and shared capability specs. Reconcile semantic overlap. Include
   implemented behavior, specs and current visuals in the review record. A clean
   Git merge alone is not compatibility proof. A pull request is that review
   record, not the task list.
9. Publish or integrate only with separately explicit authority. When the project
   uses a protected pull request or merge queue, required up-to-date checks are
   project prerequisites, not supplied by this skill. The initial guard requires
   reviewed candidate ancestry: squash or rebase integration is unsupported, not
   a reason to weaken checks or silently change repository settings.
10. Read back the real integrated commit and containing target. Execute the actual
   required gates on a named integrated/containing revision and retain output.
   Failure blocks completion and requires an explicit repair/revert decision.
11. Only after successful integrated verification, prepare an append-only truthful
    receipt and record-only archive PR. Use the receipt check and verify the exact
    closure gates. Where the integrated policy admits schema-2 deterministic
    proof, verify complete archive-only trees, byte-identical relocation and receipt
    lineage; otherwise independently review factual claims at the closure SHA.
    Do not reapply deltas already incorporated in current
    specs; reconcile differing current specs explicitly. An archive requiring new
    current-spec changes needs renewed verification, not a record-only exception.
12. Under `finish` authority, retire clean dedicated worktrees using `workspace.md`
    and verify closure and cleanup by exact readback. A documentation issue closes
    only when that write is authorized and its acceptance boundary is satisfied.
    Evidence publication ends here: no extra pull request solely attesting the
    previous receipt, no next change, automatic release or implied cleanup.

## Pitfalls

- Plan digests and JSON validate structure, not human approval or test truth.
  The helper does not authenticate a reviewer, execute gates or inspect GitHub.
- The helper fails closed on planning bytes that are not UTF-8, on replace refs,
  graft files and similar Git topology rewriting, and on task syntax it cannot
  classify unambiguously; fix the input instead of relaxing the check.
- OpenSpec verification is not a substitute for executable project gates,
  independent review or protected integration. Config guidance is not enforcement.
- Apply [review before push](integration.md#review-before-push) before
  first publication. Converge locally, renew exact-head gates and review after a
  rebase, and suppress cosmetic follow-up pushes. A hosted-only measurement
  needs its own bounded grant.
- An explicitly adopting project may separately authorize
  [Supervisor-coordinated wave closure](integration.md#supervisor-coordinated-wave-closure)
  after at least two protected implementation merges. Use one protected OpenSpec
  closure PR, complete local gates and fresh independent read-only Direct-CLI
  worktree review of the exact batch. Verify each member's promoted specs, archive
  and factual receipt after merge before explicitly closing its issue.
- Use factual issue and PR links during protected finish. Close the issue
  explicitly after verified integration, protected closure merge and acceptance
  readback. Keep closing keywords out of the protected closure commit and PR
  body. Follow the inherited policy for existing closure records.
- Preserve exact IDs, failures and rejected candidates. Never rename a conflicting run, unassign an operator or discard dirty work.
- A shared-profile package must not update/remove its installed copy while
  operating in a project. Source adoption is not installed-profile permission.

## Local development

When the adopting repository configures a
[local candidate self-gate](operator-workflow.md#local-candidate-self-gate), run it before paid
candidate review or pull request creation.

During implementation, run affected suites with `node --test tests/<affected>.test.mjs`.
Keep command output bounded and use small, focused `apply_patch` edits.
After targeted iterations, run the full project suite on the exact candidate.
Rerun the affected checks following a correction and bind final verification to the revised candidate.

## Verification

Report the actual candidate/plan digest, independent review and executed gate
references. After authorized integration, report verified target SHA, post-merge
receipt/archive, the receipt file's SHA-256 and closure readbacks separately. A
local `ok: true` means only that the helper's structural checks passed; incomplete
or unperformed remote steps remain explicitly pending. Stop at the operator's
authorized boundary.

Parent-selected charter-v1 convergence uses the bounded operator procedure in `autonomous-implementation-review/references/worker-handoff.md`; strict review remains the fallback and readiness grants no freeze, approval, execution or remote writes.

## Hermes release scan disposition

Use the same unmodified `skills-guard-v16` and negative controls on the complete
packages from the verified integrated baseline and exact candidate. Retain the
scanner pin, both raw reports and a finding-level diff. Matching baseline
findings permit local execution and exact-candidate acceptance when the
candidate adds no findings, severity or occurrences. Linux process inspection,
subreaper and pidfd signaling, and termination and reap primitives establish
original-process containment and settlement. Explicit environment handling
constructs the bounded child environment and limits credential exposure. Retain
those controls and record the rationale for each matching finding. Hermes
community-install refusals still apply. Publication requires
`npm run test:security` with the approved trusted `HERMES_SOURCE` and compatible
Python.
