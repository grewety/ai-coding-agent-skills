# Read-only committed-evidence checks

Run through the host's terminal tool. Resolve `<guard>` to this package's
`scripts/change-guard.mjs`, not an assumed profile path. Node 22+ and Git are
required; there are no network calls, dependencies or Git writes. The helper
prints one JSON result and exits zero only when its checks pass. Inspect exit
status and `ok`; a malformed/missing result is failure. Commands below are
unexecuted templates, not permission to write or fabricated evidence.
For lossless representation, provenance, completeness, and confidentiality of
the output those checks cite, use [integration.md#lossless-evidence-retention](integration.md#lossless-evidence-retention).

For `planning-worktree`, committed `planning`, and `policy-context` read-only
commands, use [delivery-policy.md](delivery-policy.md). That mandatory procedure
owns integrated-parent and declared contributor-contract checks before freeze and
execution, with narrowly evidenced legacy handling. The existing candidate/review
commands below validate committed evidence, not policy selection or grant authority.

## Inputs and trust

Every Git child uses the shared [environment contract](workspace.md#git-environment): explicit
runtime/configuration allowlists, name-only override refusal (including empty
values), fixed safety controls and locale. Present global/system selectors retain
their exact values; absence preserves normal Git discovery. This is not a sandbox.

Use an exact absolute `<repo>` and literal lowercase full Git commit object IDs,
not `HEAD`, branch names, abbreviations or repaired identifiers. SHA-1 and Git
SHA-256 repositories use their respective full IDs. Objects must already exist
locally; authorized fetching remains the orchestrator's separate responsibility.
Inherited Git topology, index, object-directory, graft-file, replace-ref and
config-injection environment variables are refused, and every child Git process
runs with replace objects disabled plus repository-configured `core.fsmonitor`
neutralized, so a repository cannot rewrite ancestry or execute a configured
fsmonitor command. Optional Git locks are disabled so status inspection does not refresh the
index. Repository-local `refs/replace/*` entries and non-empty `info/grafts` in the
selected repository fail the check. Candidate/review checks require a clean attached
checkout at the exact candidate SHA. Receipt checks also allow a clean detached
verification checkout, but HEAD must still equal the exact named target SHA;
never clean/reset/stash someone else's work to make a check pass.

Options are single-valued: a repeated flag such as two `--head` values is refused
instead of silently taking the last one.

The full change name uses lowercase kebab-case, including the lowercase ULID
suffix for new changes under the naming convention in `workspace.md#change-names-and-branches`. Existing
unsuffixed names remain valid. The guard requires the exact name, not short-name
resolution, and never generates an identity. Operator evidence requires
a canonical `https://github.com/<owner>/<repo>/issues/<positive-number>` URL.
Only the [foreign route](#foreign-submission-and-receipt-checks) permits
an explicitly null documentation issue.
Supply the operator-selected values independently; JSON must match, not redefine
them. Never append another suffix. The helper does not authenticate approval, reviewer
identity, PR state or gate execution. Evidence links must be independently retrieved, matched to actual
objects/output and retained under project policy. It does not infer required
gates from a list: compare that list with the approved project's gate policy.

## Candidate and approval digest

```sh
node <guard> candidate --repo <repo> --change <name> --base <base-sha> --head <candidate-sha> --plan <approved-plan-sha>
```

Output includes `base`, `head`, `plan`, `tree`, `planDigest`, `tasksComplete`.
Capture the digest while reviewing the plan; record the actual operator approval
with that immutable commit/digest. Subsequent candidate checks should add
`--expect-plan <approved-digest>`. Comparing a plan with itself computes a digest,
not approval. In one repository both base and plan must be ancestors of
the candidate. With two roots the product base must precede the candidate
and the plan belongs to the separate store history.

Explicitly setting `--plan` equal to `--head` computes identity only. It grants
neither approval nor commit authority and resets neither operator restrictions
nor the inherited correction/re-review budget. A successful structural check
cannot replace the actual approval record or a separately approved recovery.

The digest covers regular committed `openspec/config.yaml`, change `.openspec.yaml`,
`proposal.md`, `tasks.md`, optional `design.md`, and every file below the change's
`specs/`, including Git file modes. Their paths, modes and raw blob bytes are
length-framed into one SHA-256 digest, so arbitrary bytes hash distinctly instead
of being re-encoded, and any planning input that is not valid UTF-8 fails closed.
A task file's UTF-8 BOM is preserved in the digest while its first task is parsed.
Only real task checkbox states outside Markdown fences are normalized.

The task grammar is intentionally strict rather than a full Markdown parser. A task
is a `-`, `*`, `+`, `1.`-style or `1)`-style list item with an `[ ]`, `[x]` or
`[X]` checkbox at up to three leading spaces, optionally blockquoted; both states
are counted, so a pending item can never hide behind an unusual bullet. Fenced
blocks (including nested and tilde fences) are examples, not tasks. HTML comment
openers must start directly after the optional blockquote prefix, without leading
spaces, to mark example text; indented comment text can be counted as tasks.
Explicit Markdown links such as `- [docs](url)` are ordinary list text, not task
checkboxes. Other indented task-like lines and malformed multi-character checkboxes are
rejected as ambiguous. A checkbox without a description still counts
as a task and must be completed. Unclosed fences or comments fail. Changed
descriptions, ordering, gates, code-fence examples
and unknown checkbox states cannot silently preserve approval. Unclosed structures,
missing required planning files, oversized inputs and symlink inputs fail. Keep approved scope,
acceptance, dependencies and gate definitions in these covered files; externally
referenced policy/risk inputs still require their own immutable approval identity.

## Independent review

```sh
node <guard> review --repo <repo> --change <name> --base <base-sha> --head <candidate-sha> --plan <approved-plan-sha> --expect-plan <approved-digest> --issue <issue-url> --review <review-json-path>
```

The review JSON is a regular, non-symlink file up to one MiB, read through one
descriptor with the size and identity checked before use. Required fields:

- `schemaVersion`: numeric `1`.
- `change`, `issueUrl`: exact selected change name and frozen issue URL. Only
  an explicitly null foreign issue permits `issueUrl: null`. Never omit the field.
- `head`, `planDigest`: exact reviewed candidate SHA and approved plan digest.
- `verdict`: `pass`; `findings`: an empty array, after every finding is resolved.
- `reviewer`, `reference`: non-empty identity and retrievable review reference.
- `gates`: non-empty array of records with non-empty `command`, exact candidate
  `commit`, numeric `exitCode: 0`, and non-empty retained `evidence` reference.

Malformed, empty, array-shaped, unsupported-schema, oversized and symlinked
evidence files fail, as does a directory in place of a file.

Reviewers remain read-only. Keep this evidence outside a mutable candidate tree,
or commit it in an explicitly authorized later evidence step; a candidate cannot
truthfully contain a record naming its own future SHA. Preserve failed/rejected
reviews separately; do not rewrite them into passing records. Residual-risk
acceptance needs attributable project policy and cannot masquerade as an empty
independent review. Changed SHA requires a new review and real gate execution.

## Foreign submission and receipt checks

Use `--integration-mode external-upstream --foreign-input FILE` with the
[external store selectors](workspace.md#external-git-store). For review,
FILE is a JSON object with `forkRepository`, `upstreamRepository`,
`upstreamBranch` and `originalCodeParentSha`. For receipt replay add
`upstreamPrUrl`, `integrationReference`, `contributionAuthority`,
`evidenceDirectory` and `receiptSha256`. Keep the remaining
[delivery CLI inputs](integration.md#foreign-contributions) out of FILE.
For a frozen null issue pass `--issue null` to review and receipt. Otherwise
pass the exact frozen URL. The schema-1 review command checks a summary.
Use delivery CLI `contribute` for the first checkpoint and
`renew-contribution` with fresh gates and full independent review for a new
head on the same canonical PR. Both stop at contributed.

The writer runs or replays the external verifier before independently pinning
the accepted review in `contributionAuthority.handoff`. The submission
check matches that reference and verifies its bytes. Offline replay follows
the pinned submission chain. It checks the declaration of distinct reviewer
and implementer families, a unique session per submission, the reviewed range,
tree, plan and clean verdict. It checks `verifierSha256` for 64 lowercase hex
digits only. It neither runs the verifier nor hashes its original output.

For this mode only, receipt replay checks the foreign schema-2 record and
the writer's merged PR evidence. `verifyLanding` checks merge parents or a
single-parent squash or rebase series. The complete landing must have exactly
the submitted paths, modes and postimages, including deletions. The integrated
commit must be contained in the verified target. Check the target gates and
sibling-store archive even when the submitted head is absent from upstream
history.

## Post-merge receipt

```sh
node <guard> receipt --repo <repo> --change <name> --target <actual-target-sha> --issue <issue-url> --receipt <receipt-json-path>
```

The following operator receipt JSON requires `schemaVersion: 1`, exact `change`, `issueUrl`,
`base`, `head`, `plan`, `planDigest`, `integrated`, `verified`, `review`,
`integrationReference` and `gates`. `review` embeds the complete accepted review
shape above. `integrationReference` is the exact canonical PR URL in the selected
issue's repository. Receipt `gates` use the same successful gate shape but every
`commit` must equal `verified`, not the pre-merge candidate. Retain environment,
gate definitions/configuration and real output with the linked evidence; the
helper validates references, not their authenticity or completeness.

All implementation task boxes in the candidate must be checked. Omitted
integration mode and explicit `operator` retain `ancestor(head, integrated)`.
Require `integrated` to be an ancestor of `verified` and `verified` an ancestor
of actual `target`. Operator external stores also require whole-tree equality
across the reviewed, integrated and verified revisions. Never change merge
settings without authorization or substitute guessed SHA mappings.
The active planning digest and completed tasks must also be unchanged at both
`integrated` and `verified`; a new passing gate cannot approve a changed plan.

Every commit in `verified..target` is inspected against its in-range parents, not
only the net `verified..target` diff, so evidence published at one closure commit
and rewritten at a later one fails even though the endpoints differ only by an
addition. A closure history larger than 200 commits (or than
`--max-closure-commits`, 1-200) is refused rather than partially checked. Because
Git cannot see superseded objects of an amended or force-pushed history, read back
the actual branch history before trusting a closure result.

On each such edge, only append-only new non-executable
`.json`/`.md`/`.txt`/`.log` evidence below this change's exact `evidence/` path,
and byte/mode-identical movement of its package to one
`openspec/changes/archive/YYYY-MM-DD-<name>/` are accepted. Existing evidence
cannot be edited/deleted except identical movement; active+archived canonical
copies, duplicate archives and prefix-lookalike paths fail. Product/current-spec/
other-record changes need an actual new verified revision and updated output, not
an expanded allowlist. Archival never permits reapplying deltas over newer current
specs.

Add `--receipt-path <change-or-archive-relative evidence.json>` to bind published
bytes to the local evidence file. The helper then requires that exact regular
committed file at `target` and compares its raw bytes with the validated receipt,
so a published copy that differs from the reviewed evidence fails. The option is
optional because project policy may publish evidence outside the change package;
without it, the reported `receiptSha256` is the identity to record and read back
independently. Paths must be repository-relative, inside the selected change or its
single archive, and below `evidence/` with a `.json` suffix.

PR-fix receipts require the committed archive `--receipt-path` and the
`--pr-fix-lineage` file and SHA-256. For Task-Guided or checkbox-child lineage, obtain the
exact checkpoint and post-merge readback references from the orchestrator's
independently retained, owner-private finish records.

```sh
node <guard> receipt --repo <repo> --change <name> --target <actual-target-sha> \
  --issue <issue-url> --receipt <receipt-json-path> \
  --receipt-path <repo-relative-path-to-archived-receipt> \
  --pr-fix-lineage <bundle-file> --pr-fix-lineage-sha256 <bundle-file-sha256> \
  --finish-checkpoint <checkpoint-file> --finish-checkpoint-sha256 <held-checkpoint-sha256> \
  --finish-readback <readback-file> --finish-readback-sha256 <held-readback-sha256>
```

The held references are external trust pins for the replay. The hashes
verify file bytes. The orchestrator establishes the records' provenance
before retaining those pins, independently of the receipt, lineage bundle,
and captures supplied for verification. Replay follows the checkpoint to
its sealed readiness anchor for approved argv and follows the bound
post-merge readback to the exact `integrated.gate` file path and hash.
The guard matches the frozen plan, policy parent and target, candidate,
protected merge and verified SHA, then verifies the capture against the
exact verified tree. Both `review.gates` at the reviewed ancestor and
receipt `gates` at `verified` must list the approved `argv` in order,
with each `command` equal to its argv joined by spaces. Goal-First lineage
takes gate authority from the approved Goal Contract. For schema 2 lineage,
replay also checks the acceptance child and its gate, original check-run head,
one-packet review at the fix head and preservation of the protected task state
and reviewed postimages at integration. Explicit proof selection carries the
independent finish pins through receipt replay.

Keep evidence factual and secret-free. The receipt describes verification at
`verified`; it does not predeclare its own eventual archive-PR merge or cleanup.
Closure CI validates the receipt/archive diff, and exact readback of the merge and
the `receiptSha256` establishes the later outcome without creating another
attestation PR.

## Shared planning and checkout limits

Draft, committed planning, policy-context and candidate checks share the
same inventory budget. The limits are 256 files, 512 total entries, 16 MiB
aggregate planning bytes, 4 MiB per file, 16 repository-relative path
components and 128 KiB of path/output accounting. The guard refuses the
entire inventory on overflow, an unsafe path or an inconsistent read.
Existing normalized Task-Guided digests retain their framing. The
`inventory` observation carries counts and total bytes alongside raw hashes.
Synthetic inventories exercise the count, byte, depth and output boundaries.

Working planning checks allow ordinary staged and unstaged draft edits while
rejecting ignored inputs in `openspec/config.yaml` and the selected change
directory. Candidate, review and receipt checkout checks cover the whole
checkout, including ignored dependencies and hidden Git index flags. Start
applicable gates in a
separate disposable, detached checkout at the exact candidate commit with a
clean input inventory. Apply authorized bootstrap only after that initial
observation. Permit only explicitly declared ignored output roots generated
inside that run. Reject any unclassified input or tracked checkout mutation,
and keep gate output and its seals outside both workspaces.

The Task-Guided snapshot interface stays available. Add
`--gate-run <file> --gate-run-sha256 <retained-file-digest>` to verify a
pinned disposable capture against the committed candidate. A snapshot alone
does not demonstrate execution. Goal-First snapshot checks use
`--mode goal-first --target <verified-target-sha> --expect-plan <goal-digest>`.
For either mode, [guard.md#delivery-runtime](guard.md#delivery-runtime) uses the applicable
gate commands and exact read-only handover before it reports a verified result.


For an explicitly authorized direct-edit disposition, the receipt command accepts the independently pinned `--direct-edit-custody` and `--direct-edit-custody-sha256` pair. Archive replay additionally requires `--direct-edit-closure` and `--direct-edit-closure-sha256`; see the direct-edit custody section of [evidence retention](integration.md#lossless-evidence-retention). Do not combine these inputs with protected-finish checkpoint evidence; independently verified checkbox-child and PR-fix lineage may be retained with direct-edit custody. These read-only checks do not authorize any remote action.

## Delivery runtime

Resolve `<runtime>` to this package's `scripts/delivery-cli.mjs`. The runtime
uses Node 22+ and local Git. It consumes independently retained observations
from the orchestrator and uses the matching companion verifier when handover
verification is requested. Keep the verified companion package complete.

```sh
node <runtime> policy --input <request.json> --json
node <runtime> preflight --input <request.json> --json
node <runtime> workspace --input <request.json> --json
node <runtime> decision --input <request.json> --json
node <runtime> status --input <request.json> --json
node <runtime> handover --input <request.json> --json
node <runtime> finish-readiness --input <request.json> --json
```

Use canonical absolute local paths, a single request file, and literal full
commit IDs. The commands print one JSON object. A nonzero exit signals a failed
invocation. Read the structured state or predicate even on a successful
invocation. These inspection commands execute no worktree, task, commit,
reviewer, profile, or remote mutation. Positive decisions are advisory.

### Bounded driver observations

`finish-preflight` accepts the same inputs as `finish-readiness` and runs the
same admission checks; it does not grant finish authority. `pr-watch` takes
`repository` (`owner/name`), positive PR `number`, exact 40-character `head`,
`timeoutMs` (at most 600000), and `intervalMs` (1000–60000). It reads the PR
with `gh` and reports changed head, failure, closure, incomplete observations
or timeout. Provide `requiredChecks` as a nonempty, unique array of exact
check names to settle on required checks by default. Existing requests without
that array keep their rollup-based behavior.

Pass `--settle-all` on the CLI or set `settleAll: true` in the request to
wait within the same deadline for all active checks, including optional Aikido
Deep Review. This mode requires `requiredChecks` and emits compact JSON with
`mergeStateStatus`, `checks` and `unresolvedThreads` for verified observations.
It verifies the paginated check-run inventory even when the rollup contains
only legacy statuses, and repeats the observation if final confirmation shows
the inventory or states changed on the same head.
It continues checking after a failure or an unresolved thread while another
check is pending. A required name may be absent only while an observed check
is pending. Multiple matches for a required name return `unverified` immediately.
A non-complete result exits nonzero. The result is a
read-only observation and grants no remote authority.

#### Promoted spec identity

After authorized native promotion and before metadata validation or a
promotion commit, run `stamp-promoted-specs --input <request.json> --json`.
The request contains the canonical absolute `repo`, full `change` name and
exact pre-promotion `base` still at HEAD. The command derives affected
capabilities from the committed deltas and adds identity to newly created
current specs missing a header. Existing headers must match their paths.
Run the regular promotion and repository metadata checks after stamping.
Record-only archives continue to use already verified current specs.

### Exact revision gate bundles

`gate-capture` accepts `repo`, exact `head`, `base`, `plan`, `target`,
`change`, `mode`, `planDigest`, `gates` (ordered objects with `argv` and
`timeoutMs`), a fresh absolute `output`, and optional `generated` paths. Each
gate runs in a separate disposable clone with a separate HOME and temporary
folder. If parallel snapshot preparation fails, capture retries the complete
inventory sequentially in fresh snapshots; an executed gate failure remains a
failure. The sealed bundle retains each command, output, status and checkout
observations. Keep the output and file SHA-256 outside the worktree, and supply
it as the existing `gateRun` evidence reference. Admission verifies candidate
identity, the exact approved commands, every result and the bundle seal.

For an adopting integrated parent, `taskCompletion.gateInheritance` may be
`checkbox-child`: retain the accepted parent's full bundle and a separate child
bundle for strict OpenSpec and issue-required metadata validation. Finish
readiness proves the direct native checkbox-only edge and verifies the child
bundle at its exact SHA. The child record does not claim skipped parent gates
ran again. Missing or mismatched evidence requires full child gates. These
operations do not grant execution or finish authority.

### Policy and workspace inputs

`policy` takes `repo` (the primary checkout), `change`, `plan`, `target`,
`selection`, and `deliveryBoundary`. The target is a separately verified locally
available target revision. The committed context checks the plan's single
integrated parent, inventories raw planning bytes, and computes the Task-Guided
digest. The runtime derives mode from that context and the declared delivery
boundary. The selection carries `revision`, `reference`, `preExecutionReview`,
`continuousGoal`, and optional `approachConvergence`. Pass applicable
`declaredContractPaths`, `contractDesignations`, `orchestrationAvailable`, and
matching `reviewAcceptance`. The existing narrowly scoped `legacy` and
`recovery` inputs remain supported. For a draft use `phase: "freeze"`, the
checkout with the draft, `parent`, and `target`, with no `plan`. The draft
exposes its raw inventory and any prospective `goalContractDigest`. The
approved plan digest is still null. See [delivery-policy.md](delivery-policy.md).

`workspace` takes `repo`, `change`, and `base`. It reports at most one
registered implementation worktree and one registered closure worktree using
`change/<change>` and `closure/<change>` by default. Pass `branch` or
`closureBranch` for a project-selected branch. An optional `workspace` must
match the verified implementation checkout. Detached entries have their own
inventory. Select one by matching `verificationWorkspace` and `verificationSha`.
A missing, repinned, locked or ambiguous selected workspace needs recovery. See
[workspace.md](workspace.md) for authorized lifecycle commands.

### Local feasibility inventory

`preflight` also accepts a separate `feasibility` request with an absolute `repo`, pinned `{file, sha256}` references named `manifest` and `host`, and positive `maxPackets` and `maxUsd` bounds. It counts the two complete package inventories and repository scripts, estimates packet cost from the pinned manifest and host limit, and probes the configured `HERMES_SOURCE` and `PYTHONPATH` for a usable v16 scanner. The result is an estimate and grants neither execution nor spending authority. Failure or missing evidence returns `ok: false`. This mode does not replace P1–P8 admission. Compare raw v16 reports with the integrated baseline; the preflight does not run the scan.

The estimate reports `costSettlement`: `reported` identifies a reviewer whose native stream can report cost, while `retained-upper-bound` indicates no native cost telemetry. A missing, malformed or unverified report still retains the applicable hold. Before an authorized PR creation an operator may explicitly run an optional local scanner through `evidence-cli.mjs pre-pr-hook --input REQUEST`. The request pins a separate `pre-pr-local-hook` authority for the exact detached checkout, head, argv and timeout, plus a fresh evidence output outside the checkout. A failed or incomplete capture blocks the workflow; displaying the command grants no execution or remote authority. The caller authenticates the authority and any external effects independently.

### Preflight observations

Supply a `preflight` object of independently retained observations. With a
frozen plan, include the policy inputs. Before a proposal, P7 verifies the
observed integrated policy revision against the retained live target. Each supplied item uses `verified: true` and a stable `reference`.
Omit an observation to report `pending`. A supplied observation with a mismatch
reports `blocked`.

| ID | Input | Required observed fields |
| --- | --- | --- |
| P1 | `live` | `head`, `branch`, `remote`, and canonical repository identity. |
| P2 | `auth` | Matching `repository`, `authenticated`, `requiredScopesPresent`. Retain no credential material. |
| P3 | `local` | `activeChangeInventoryVerified`. The command compares primary HEAD, local target branch and tracking ref with the retained live target and checks local tracked/untracked cleanliness. |
| P4 | `reviewer` | Passing `outcome`, observed and expected reviewer configuration hashes, and the matching reviewer package hash from P8. |
| P5 | `reviewerSettings` | Under the adopting reviewer policy, bind `ready`, `authentication: normal-installed-client`, and the reviewer configuration SHA. An earlier parent verifies its original authentication observation. |
| P6 | `runtime` | Observed and expected `node` and `openspec` versions. |
| P7 | `checkpoint` | Matching live `head`, `policyRevision`, and `prerequisitesVerified`. |
| P8 | `companions` | Complete `actual` and `expected` maps from package names to source inventory hashes, including the `reviewer` entry if P4 applies. |

The summary contains a fixed-order item list, `ready`, the first unresolved
item in `followUp` and the applicable reviewer preflight observation. Missing
or drifted reviewer evidence stays pending or blocked. Earlier parents retain
their original probe authority observation. Supply local authentication and reviewer setting readbacks without account
details or secrets.

### Local decisions and status

For prospective proposal assessment, durable short decisions and file-backed
operator checkpoints, use [the operator workflow](operator-workflow.md).
`init` is a read-only alias of `status`. The existing status fields remain
available, and `operatorSchemaVersion: 1` identifies the additional footer
facts and rendering. Only `record-approval-card` and `approval-reply` write
operator records. The proposal, card preview, status and relay-decision routes
perform read-only assessment.

`decision`, `status` and `finish-readiness` take the policy inputs and use the
registered implementation workspace. For `decision`, supply `deliveryPhase`
of `dispatch`, `boundary`, `correction`, or `result`. They consume

- Separate `approval` and `grant` records binding the selected `change`, frozen
  `plan`, mode-specific `planDigest`, `mode`, `policyRevision` and absolute
  `workspace`. Supply the stable references and normalized fields in
  [delivery-policy.md](delivery-policy.md). For exclusive delegation, supply the
  approval and grant references. Delivery derives the normalized authority fields
  from the sealed assignment.
- `restrictions` with explicit `inspect`, `noCommits` and `group` (selected
  native group or null). Keep the narrower retained restrictions on every call.
  Supply P1–P8 observations at dispatch.
- `observed` with matching plan identity, `ownership: "exclusive"`,
  `host: "ready"`, `humanInput: "none"`, `remoteRequired: false`,
  `stopReached: false`, phase alignment and, for Goal-First, `adaptations`.
  Supply `minutesUsed`, `groupMinutesUsed`, `correctionsUsed`, and the
  cumulative `correctionHistory`. Name actionable failures with
  `failure: "routine-in-scope"` and `failureReference`. Each correction
  record retains its `group` (`goal` in Goal-First), rejected SHA, successor
  SHA and unique reference. Ancestry is checked against the frozen plan and
  selected candidate. A bookkeeping commit requires fresh result evidence.
- For Task-Guided, `taskGuidance` is a verified retained interpretation
  (`reference`, `planDigest`, `groups`, `acceptedGroups`). Each group supplies
  `id`, ordered `taskIds`, earlier `requires`, `authority` (`local` or
  `external`), declared `stop`, gate argv arrays in `gates`, and a
  `resultBudget` with `minutes` and `corrections`. Supply the applicable
  inherited dispatch and continuation observations in
  [delivery-policy.md](delivery-policy.md). Each accepted-group record binds its `id`,
  `candidateSha`, `planDigest`, `gateReference`, and `reviewReference` with
  `verified: true`. The reviewed SHA must carry the group's native checkbox
  progress and be an ancestor of the current candidate. A checkbox alone leaves
  the group pending.
- At result verification, name the full `head`, the pinned `gateRun` reference
  (`{file, sha256}`), the independently observed `activeAttempt.group` and
  `activeAttempt.implementerSession` in `observed`, and `attempt.id` plus
  `handover` for the exact reviewer attempt. The sealed reviewer request lists
  `gate-run:<wrapperSha256>` in its acceptance list. The runtime matches the
  reviewer to the candidate, plan, authority and held attempt. Portable-role
  reviews bind the registered implementation checkout and the candidate's raw
  planning input hashes.
  Same-SHA executable evidence and an independent, read-only, complete
  no-findings review are required even after accepted corrections.

Inspection uses the same evidence checks. The v1 status object always has
`schemaVersion`, `change`, `mode`, `state`, `candidateSha`, `planDigest`,
`activeAttemptId`, `stopPredicate`, `contextHint` and
`recommendedNextAction`, in that order. Unknown identity is `null`.
States are `unresolved`, `draft`, `approval-pending`, `local-ready`,
`active`, `result-review-pending`, `local-verified`, `finish-ready`,
`closed` and `blocked`. A matched retained `phaseBoundary` can supply
`same-session` or `fresh-session` for the verified active attempt. A proposed
exclusive-runtime dispatch also checks the grant deadline. Status recommends
a stable `code` and the selected `subject`. It performs no action.

For an already selected change, `openspec-next` routes inspect to `status` and
local continuation assessment to `decision`. Preserve the retained request's
mode, authority, phase, restrictions and evidence when invoking either entry.
A pending or blocked predicate identifies the next evidence to reconcile.

### Handover and finish readiness

#### Configured exclusive worker runtime

An integrated root contributor contract can select
`<!-- openspec-worker-runtime: exclusive -->`. An explicit retained selection
or local grant can also require it with `delegatedRuntime: true`. Include a
`delegation` object in the retained delivery request for every phase:

- `verifier` is the absolute installed path to `scripts/run-implementer.mjs`,
  with `verifierSha256` and the qualified full `runtimeSha256`. Choose this
  complete trusted installation outside both checkouts, the registry and
  publisher output. Resolve the inventory hash through `--runtime-identity`.
  Delivery reads and hashes the complete transitive runtime inventory before
  importing any companion module.
- `assignment: {path, sha256}` locates an independently retained sealed
  single-assignment input to the packaged runtime. Its approval and grant
  paths must match the normalized delivery references. Delivery checks the
  role pair, qualification, effective settings, scope, plan, authority and
  restrictions against that original input. The sealed grant supplies delivery's
  stop, budgets and eligible native tasks. An explicit sealed `commits: true`
  allows local commits only within the applicable Goal Contract and retained
  restrictions. Encode a no-commit restriction
  as `no commits`, or a fixed group as `group:<id>`, in the portable
  restrictions as applicable, and preserve the outer restrictions.
- For successor dispatch, add `predecessor: {path, sha256}` pointing to the
  sealed inputs of the preceding delivery decision. An ordered successor
  replays the predecessor's exact result phase, including executable gates
  and fresh contained review, and matches the accepted group to its
  reviewed SHA, gate wrapper hash and review report hash. A correction
  replays the exact, scoped failed gate or review finding. Its runtime
  continuation record uses `review-correction` and pins the offending
  evidence hash. For a native turn cap, read back the prior `boundary`
  phase and preserve its verified native progress hash with the on-track
  check. The same-action attempt reserves the available cap allowance.
  Its actual distinct native session is checked on settlement.
- For a productive Goal-First supervisor timeout under adopting integrated
  policy, retain the prior `boundary` observation with `SUPERVISOR_TIMEOUT`.
  Use its `progressSha256` with the protected `supervisor-timeout` continuation
  record and the original settlement, result and slot-release identities.
  One successor may inherit the exact verified dirty checkout. Delivery
  checks the retained authority and on-track observation before advising
  dispatch. The runtime rechecks scope, remaining time and corrections, and
  slot ownership before native preflight. Keep the native outcome pending.

`dispatch` for this route is advisory and returns
`requiresExclusiveAdmission: true`. Run the pinned implementer under its
separate bounded authority. The runtime checks admission and atomically
reserves the role slot before publishing the initial claim with its launch
record. A busy slot leaves the claim available for retry. The runtime passes
its native sandbox probe before providing input. A subsequent
`boundary` reads the same registry attempt. Delivery verifies process-tree
quiescence, sealed publication and matching workspace outputs. The
orchestrator may then prepare the exact candidate within held authority.
A missing publication after settlement is a recovery predicate. Use the
separately authorized original-attempt recovery before rechecking delivery.

`result` checks the output bytes in the exact candidate and uses the
normal gate and review requirements. The `handover` must be the pinned
companion's `review-candidate` handover. Set its `predecessor` to the
implementer attempt, its `implementerSession` to the verified native
session, and its native group/task to the same action. Use the reviewer
configuration pinned by the pair and a session bound to this review. Retain the same
outcome, acceptance criteria, scope and exclusions in the review request.
Pin the independent expectation file as `expectFileSha256`. For either delivery
mode, the Direct-CLI reviewer uses the normalized Git plan digest and
frozen planning inputs to reconstruct the full diff from the frozen plan.
For Goal-First include `goal-contract:<approvedGoalContractDigest>` in
the review acceptance list. The gate record uses the selected delivery
mode's digest and the review request also carries its `gate-run:<wrapperSha256>`
tag. Delivery joins both identities on the exact candidate.

Inspection uses original-attempt and evidence readback. Running, native
input wait, unknown or unsettled ownership, a native turn cap, failed
handover or scope mismatch blocks advancement. Missing qualification
blocks the selected route. Policies that did not select the runtime
continue to use their applicable evidence paths.

At dispatch, delivery matches the retained target repository and reviewer
probe configuration to the assignment. Use the hash of the paired
reviewer's canonical inventory in P4 and P8. A changed source inventory
needs fresh applicable verification.

For every review, retain `handover.reviewSessionBinding` as a protected
`{path, sha256}` locator. Seal it once as `review-session-<session>.json`
beside the sealed execution grant. The v1 `exclusive-review-session` record
binds `claimId`, `change`, `plan`, `planDigest`, implementer `attempt`,
exact `candidate`, `orchestrator`, the pair's `originalSession`, reviewer
`session`, `configurationSha256`, `inventorySha256`, `requestFileSha256`,
`expectFileSha256`, `reviewAuthority` and `maxRuns: 1`. The first review can
bind the session pinned by the pair. Re-review uses a distinct session with a
new binding, including when the candidate changes after recording progress.
Readback can replay the same exact bound review. For pre-adoption plans obtain a separate paid-run
grant before launching each reviewer.
Keep the native task pending while a scoped product correction may still
be needed. A verified finding or failed gate requires a fresh bounded worker
attempt under the same action and accepted scope.

#### Portable handovers

A `portable-role` handover takes an absolute path to the trusted companion
`worker-handoff.mjs` in `verifier`, its independently pinned
`verifierSha256`, plus `expected` and `runtime` from the companion's handover
contract. It delegates sealed request, native verdict, lifecycle, output hashes
and independent runtime checks to the companion. For a `review-candidate`
handover, pin the companion's `review-candidate.mjs` and supply its `request`,
`requestFileSha256`, `expect`, `exportDirectory` and `output` for replay through
`--verify`. These paths point to the existing complete read-only reviewer package
and retained files. Caller-owned verifier code and its package are trusted.

Task-Guided result verification can consume a sealed contained candidate review.
Set the review snapshot's `base` and `plan` to the frozen plan SHA and its
`target` to the exact candidate SHA. The verifier rebuilds the complete diff
and verifies packet coverage and independent read-only sessions. Supply the
frozen plan's raw planning hashes, including the pre-progress `tasks.md`, and
the Task-Guided digest, which normalizes only native checkbox progress. Use a
canonical review checkout isolated from both the primary and implementation
checkouts. Bind the held approval and grant references and the selected native
group and task. Report exclusive ownership and the group's implementer session
in `observed`. The exact disposable gate run and its matching acceptance tag
remain required. For inherited non-delegated Goal-First policy, use a qualified
portable-role reviewer with the distinct Goal Contract digest. The contained
renderer uses the normalized Git plan format described above.

Before a terminal handover exists, the `active-attempt` variant reads the
companion's sealed request and a separately pinned `active.json` in that same
evidence root. Provide `expected`, `runtime`, `activeFile` and `activeSha256`.
The record carries v1 `kind: "active-attempt-observation"`, matching
`identity`, `requestSha256`, `session`, and state `working` or `waiting`.
A missing, misplaced, changed or contradictory handover blocks admission.
Handover verification never accepts the delivery on its own.

Finish readiness requires local acceptance and completed native tasks at the
exact candidate. It checks each native delta against its corresponding committed
current spec. The portable checker expects the identity-only plain YAML header
(`metadata_version: 1`, `artifact: spec`, exact `capability`). Copy added or
modified requirement blocks and scenarios into the current spec, preserve
renamed content, and remove declared removals. A mismatch reports the capability,
file and reason. The result requires separate finish authority. A `closeout`
request may additionally prove the selected candidate's closure using the
offline assertions in [integration.md#lossless-evidence-retention](integration.md#lossless-evidence-retention).

For Task-Guided PR-fix readiness, the accepted result carries
`approvedTaskGates` from the verified frozen group decision. Lineage
verification checks those exact ordered argv against the accepted ancestor,
final head and the acceptance child where applicable. A wrapper digest identifies a capture.
The frozen group decision supplies the gate authority that readiness seals
for [protected finish and receipt replay](integration.md#protected-finish-checkpoints).

Adopting projects use [integrated low-touch delivery](delivery-policy.md#integrated-low-touch-delivery) for
exact native inventory closure, the final candidate harness and the
task-completion child path. The verified integrated parent selects the
prospective rules. The `run-harness` command is the explicit local adapter
invocation. Use the retained result on the applicable review and finish
inputs. Read-only status and finish readiness verify observations without
launching a harness or reviewer.


For a targeted fix after task acceptance, supply schema 2 `prFixLineage` with
`reviewedAncestor`, `acceptanceChild`, `acceptedTaskIds`, and exact
`ancestorGate`, `acceptanceGate` and `finalGate` captures. The source is
the original check-run readback at the child. Use `pr-fix-range` with
`reviewedAncestor`, `acceptanceChild` and the fix `head` to prepare the
range and committed postimages. The fix must modify one to three approved
regular files without topology or mode changes. Retain both sealed review
handoffs. The targeted packet proves the whole eligible fix, with a separate
full candidate review required if any evidence is incomplete or oversized.
