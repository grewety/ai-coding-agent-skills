# OpenSpec review and finish configuration

## Optional second opinion

A receipt-only candidate host can pin a `secondOpinionReviewer`. For example,
an OpenAI implementer can use a Claude primary and an AgY second reviewer
with a Google model. The additional object requires `client` and `model`.
It accepts optional `reasoningEffort` and its own `authentication`. Timeout,
packet concurrency and proof level are shared. Credentials are separate.
Pin the verified `implementerFamily` in the candidate request. Keep
`secondOpinionRuntime` with the primary expectation. Unknown or repeated
families block admission. Omit fallback. Approach reviews, probes, packet
retries, fixes and citation follow-ups require a single-stage host.

For N packets reserve 2N invocations on the same ledger. Supply two ordered
`nativeQualifications` slots. Use null only for an unneeded proof. Bind each
proof to the exact runtime, account, host, proof level and `authenticationSha256`
of the canonical authentication object or null. Each AgY stage needs verified
command denial and [static preparation](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md#direct-cli-candidate-and-approach-review).
The second reviewer receives identical packet bytes plus the verified first
findings. Offline replay verifies both sessions and preserves blockers from
either reviewer.

See [external AI roles and backend setup](configurable-backends.md) for explicit role settings and route dispositions.

Read the [workflow](openspec-workflow.md) for authorization and the
[operator tutorial](openspec-operator-tutorial.md) for the role and session
setup. The exact frozen plan's verified integrated parent governs these
settings. Changing a branch or host configuration cannot adopt a new policy
for work already governed by an earlier parent.

New Direct-CLI, Hermes and Pi planning launches record `planningRubric` as `lenses-v1`.
Zoom-Out checks for unnecessary scope and opportunities to reuse existing
work. Comprehension checks whether the plan stands alone. Both run in the
same packet with the existing budget and receipt format. Without a marker,
Direct-CLI reconstructs the original prompt and Hermes and Pi retain the
original evidence inventory. Candidate prompts stay unchanged.

Static AgY approach qualifications bind each packet's `promptSha256`.
Regenerate them after any planning prompt change, including the two lenses.

The verified integrated plan parent selects Direct-CLI proof. This repository's
receipt-only marker applies to future plans based on the adopting integrated
parent. Earlier plans retain their proof level and selected reviewer. Whole-file
read is the default for Direct-CLI parents without a proof marker. Match any host proof pin and retain the independently
derived level, actual reviewed identity and sealed status. See
[Direct-CLI independent review](claude-reviewer.md).

## Contained review mode and budget

Newly adopting projects put a schema-2 budget in their integrated root
contributor contract. This repository selects the following ceilings for
plans frozen under the adopting commit.

```html
<!-- openspec-low-touch: {"maxReviews":12,"budget":{"schemaVersion":2,"mode":"tokens","maxInvocationTokens":1000000,"maxRunTokens":10000000,"maxChangeTokens":20000000,"maxPackets":20,"maxRounds":4},"publicZeroCost":true} -->
```

`tokens` requires positive safe integers for `maxInvocationTokens`,
`maxRunTokens` and `maxChangeTokens`, in ascending order. The host operator
declares a conservative token bound for each native invocation. Admission
reserves that amount for every possible invocation, including a second opinion or configured
fallback, before reviewer contact. The ledger counts the result against the
run and change ceilings. Verified Codex or Claude terminal usage may reduce
the reservation. Codex cached input is included in input and reasoning
reported as a subset is removed from output. Claude cache reads and writes
are added to its uncached input. Missing usage keeps the bound for all
unreported reservations, including those left after a stop. Malformed or
out-of-bound usage stops the run and retains the reservation. Operators must
establish the declared bound from their runtime and account limits.

`"budget":{"schemaVersion":2,"mode":"unlimited"}` selects subscription
review with a default of two rounds per phase and purpose. Set
`maxRounds` explicitly to choose another positive limit and optionally add
a cumulative `maxPackets` limit. Separately held review, recovery, runtime
and packet limits still apply. At the round limit, take the unresolved
evidence to a cross-family second opinion or an operator Decision Card.

Use schema 4 for the external reviewer host. It accepts the same reviewer
and containment settings as schema 3. Generate it with
`versionedReviewBudget: true` in the Direct-CLI setup request. A schema-2
admission uses `budget` for tighter limits and `caps` for tighter review
or recovery counts. Keep the integrated per-invocation bound when tightening
run or change totals. The phase grant includes the protected root ledger's
exact `ledgerIdentity`, and the admission binds the raw host SHA and the
exact request. The first claim provisions a private change directory and
seals its identity in the ledger root. Subsequent claims and settlements require
that original directory. An existing unanchored versioned ledger requires
operator recovery of the original history before further admission. Signed schema-2 cap extensions use `maxReviews` and, in
token mode, `maxChangeTokens` in the signed cap records.

For a standalone candidate set `standalone: true` on a candidate request,
use the diff base as the plan revision, use an empty planning inventory,
and set the plan digest to the SHA-256 of canonical JSON bytes for
`{"base":"<base SHA>"}` (including the final newline). Select schema-2
admission with an explicit budget and an exact `explicitGrant`. This route
uses the whole-file proof default and the outer phase grant is omitted. Use a
qualified Claude host with structured Read and a matching expectation. The scope
digest includes the ledger identity and the exact request, export, host
and runtime pins remain required. Use one protected ledger across runs.

Versioned candidate receipts retain well-formed canonical repository-relative
citations outside the assigned packet as warnings and continue eligible packets.
Absolute paths, traversal aliases and malformed receipt identities trigger
integrity failure. A later packet failure preserves the warnings from packets
that already admitted a receipt. A follow-up review can bind the prior
request, export and status with `snapshot.citationPrior`. Attach the
declaration containing the prior status SHA and the exact retained
warnings. An independent reviewer supplies a check for each prior warning
against its assigned committed postimage, with exact line text and independent
reasoning. An unfounded disposition quotes the original line at its surviving
position, accounting for insertions and deletions above it. A fix must show
that the original line changed or was removed and cite a replacement in that
hunk or a surviving line beside the deletion. A whole-file deletion uses the
assigned base preimage, the exact original cited line and the pinned Git
deletion. For a retained
legacy `/review/target/` citation, the independent disposition uses the
verified repository-relative mapping and preserves the original warning.
Use `citationWarnings` from offline replay to carry all
open citations across execution and finish, including warnings added during
a follow-up. Every open warning blocks acceptance.

### Token runtime qualification

The Supervisor owns `scripts/run-readonly-review.mjs --host-auth` for separately authorized read-only Claude host OAuth review. `review-candidate.mjs` with `budget.mode: "tokens"` still requires exact `tokenQualification` runtime digest checks.

Block token-mode launch on missing or mismatched pins, including after a `claude` upgrade to a version such as 2.1.346. Host OAuth cannot qualify a new binary. See [repository worktree review](claude-reviewer.md#repository-worktree-review) for the separate Supervisor procedure.

Token-mode admission requires an independently verified `tokenQualification`
in the private schema-2 admission. Use `schemaVersion: 1`,
`kind: "bounded-review-tokens"`, `verified: true`, an independent
`reference`, an `enforcementReference` and the matching
`configurationSha256`. List the primary followed by the second opinion or a configured free fallback in
`tokenQualification.runtimes`. Each entry binds `runtimeSha256` to the canonical runtime
JSON and declares the enforced `maxInputTokens`, `maxOutputTokens`,
`maxRequests`, tokenizer upper bound `tokensPerByte`, and
`overheadTokens` for system and transport framing. Request and output
limits include retries, repeated context, tool turns and reasoning. Launch
requires a verified control for that exact account, client and model. The
runner checks the encoded packet against the qualified envelope. For Claude
whole-file Read, it budgets tool-call framing, numbered results, path and
line metadata, and earlier context and assistant output in subsequent
requests. The invocation bounds Claude's `--max-turns` by `maxRequests`.
A route without enforceable limits cannot run in token mode.

The same per-change ledger backs token continuations from a frozen brief.
The sealed spend observation includes `ledger`, the change-directory
`ledgerIdentity`, and `tokensUsed` including unsettled planning holds.
Continuation verifies those charges before issuing its local grant, and
review admission checks the same ledger and charges before reserving
execution tokens.

### Frozen USD policy

The following root contributor-contract marker enables schema-agnostic
planning inventory, task-completion child admission and bounded reviews for
plans frozen under the older policy. The defaults are shown explicitly. An empty object selects
these same values.

```html
<!-- openspec-low-touch: {"mode":"auto-approved","maxReviews":10,"maxAutoRecoveries":3,"maxTotalUsd":25,"phases":["planning","execution","finish"],"standingTriggers":[]} -->
```

This repository's previous adopting parent explicitly sets `maxReviews: 12`,
`maxTotalUsd: 30` and `maxPackets: 10`. The packet ceiling is retained across
the change's review ledger, including explicitly granted runs. Earlier parents
and tighter grants retain their original bounds.

`maxReviews` and `maxAutoRecoveries` are positive integer counts and `maxTotalUsd` is a positive USD
amount with at most six decimal places. The count and cost are shared across
the change and all configured phases. A host-owned per-run
`"caps":{"maxReviews":3,"maxTotalUsd":8.50}` lowers the limits on admission.
An omitted cap uses the built-in default up to the integrated ceiling.
Increasing integrated ceilings requires an integrated policy revision for
later changes. Use `"mode":"explicit"` in the integrated marker to require
one distinct grant for every run, or place `"mode":"explicit"` in the
host admission file for one run under automatic policy. Every review mode
uses the integrated phase allowlist. A parent without
the marker follows its existing single-run approval and exact-head rules.
The recovery allowance is separate from the primary review count; both remain
subject to the same dollar ceiling and original process settlement.
A denied automatic attempt stops at that bound.

Keep `host.json`, independently retained expectations and the admission
file outside the repo, review checkout and reviewer data. In adopting
policy, `configurationSha256` is the SHA-256 of the actual `host.json`
bytes, including whitespace and final newline. Pin it in the independently
retained expectation and the external admission file. Read back which
phase and applicable planning, local execution or finish authority covers
the run. `finish` requests bind `request.policy.finishReference` to the
retained finish grant. Review authorization has no effect on approval,
implementation, publication, profile sync or retries.

The schema 3 reviewer host defaults to one packet session at a time. A setting of
2 or 3 must match the independently retained runtime settings and raw host pin.
The reservation covers every packet. A failure stops queued packets and
cancels active siblings. Offline verification checks the sealed schedule and
each outcome. Use the originating pinned verifier and host for frozen earlier plans.

The following admission shape selects automatic mode by omission. Replace
the SHA and references with verified values for one exact run. Use one
stable host-owned mode-0700 ledger per repository across sessions and
phases. For explicit mode add a distinct `explicitGrant` with kind
`contained-review-single-run`, verified status, reference, `runs: 1` and all
fields from the computed spend scope. A retry additionally requires its own
same-scope `contained-review-retry` record, except for a verified automatic
framing or transport recovery or eligible unchanged Cycle-1 approach reset.
Those recoveries use the bounded sub-allowance and a fresh cost reservation.

```json
{
  "schemaVersion": 1,
  "configurationSha256": "<raw host.json SHA-256>",
  "ledger": "/var/lib/operator/review-ledger/project",
  "phase": "execution",
  "caps": { "maxReviews": 3, "maxTotalUsd": 8.50 },
  "phaseGrant": {
    "kind": "contained-review-phase",
    "verified": true,
    "reference": "<independent review-phase record>",
    "change": "<full change name>",
    "phase": "execution",
    "policyRevision": "<verified integrated parent SHA>",
    "requestSha256": "<independently retained request SHA-256>",
    "authorityReference": "<local execution grant reference>"
  }
}
```

Offline preparation and checking use `--host-config HOST` and verify complete
packet feasibility. Claude reserves ten of 128 native turns. The standalone
`--check --admission ADMISSION` verifies phase and spend scope offline.
`--mode ... --host-config HOST --admission ADMISSION` claims a durable
reservation before the first provider contact. Direct-CLI reserves the
sum of the authorized per-session bounds for every packet, including both
invocations for second opinions or configured fallback. Under versioned
review budgets, the packet cap counts each reserved packet once per run.
For a single-model run with an independently supported USD 2.50 bound, six
sessions reserve USD 15.00;
six packets with primary and fallback at that bound reserve USD 30.00.
When any cost is reported, settled runs charge each launched packet's reported
cost or its full packet hold when absent; unlaunched packets are not charged.
No reported cost retains the full reservation, and malformed telemetry
stops without releasing it. The ledger preserves uncertain amounts and refuses replay or excess. A partial
ledger publication requires host reconciliation and preservation of original entries.
Use the [reviewer guide](claude-reviewer.md) for host setup and replay.

## Signed execution cap extension

Use this during automatic candidate execution when a lower count or token
cap must rise within the original plan parent's integrated ceilings.
Schema-1 USD extensions keep their original signed cap fields.
Keep the original admission caps and host pin. The operator independently
provides a canonical JSON key file with one `publicKey` field containing
standard base64 Ed25519 SPKI DER, and supplies the SHA-256 of those file
bytes separately from the grant.

Append `--operator-key KEY --operator-key-sha256 SHA256` to the usual
offline `--check --host-config HOST --admission ADMISSION` command to
read the `ledgerIdentity` for the existing per-change directory. The
signed record is a canonical JSON object with `grant` and `signature`.
Use the repository's canonical JSON encoding for these files and the
signed payload (recursively sorted object keys, compact UTF-8 and one
trailing newline). The signature is standard base64 Ed25519 over the
canonical `grant` bytes. The operator retains the signing key separately.

Both grant formats require these common fields.

| Field | Value |
| --- | --- |
| `kind` | `review-budget-extension` |
| `reference` | Unique operator grant reference for this ledger |
| `change`, `plan`, `planDigest`, `policyRevision` | Exact change, approved plan commit, plan digest and verified integrated parent |
| `approvalReference`, `executionReference` | Exact approval and local execution authority references from the request |
| `ledgerIdentity` | Existing per-change directory identity from the offline check |
| `validFrom`, `expiresAt` | Canonical UTC timestamps with milliseconds, with the expiry exclusive |

Versioned review budgets use these fields.

| Field | Schema 2 token mode | Schema 2 unlimited mode |
| --- | --- | --- |
| `schemaVersion` | `2` | `2` |
| `baseCaps` | Original effective `maxReviews` and `maxChangeTokens` | Original effective `maxReviews` |
| `caps` | One or both of `maxReviews` and `maxChangeTokens` as higher absolute ceilings | Higher absolute `maxReviews` |

Frozen USD plans use the legacy format.

| Field | Schema 1 USD mode |
| --- | --- |
| `schemaVersion` | `1` |
| `baseCaps` | Original effective `maxReviews` and `maxTotalUsd` |
| `caps` | One or both of `maxReviews` and `maxTotalUsd` as higher absolute ceilings |

Keep the private grant file outside checkout, export and evidence roots.
Append the key options and `--budget-extension GRANT` to the authorized
candidate launch to consume the grant with its first successfully reserved
run. An offline check verifies the file and binding. The launch rechecks
expiry, replay and available budget under the ledger lock. Later execution
launches use the key options alone to apply a retained, unexpired extension
for the same plan, authority and lower caps. Keep spent and uncertain
reservations and the retained extension record after expiry. Unsettled
reservations count in full under their original accounting mode. Eligible
automatic recoveries use their bounded allowance; other retries need separate authority.

## Optional local harness

Omit `localHarness` or set it to null to use normal review with no harness.
For an AI-backed harness, declare its external `aiRole` tuple. No configured
AI harness adapter currently supplies the required effective-binding proof.
When configured, use a POSIX host and prepare a clean disposable checkout
as a standalone clone detached at the exact committed candidate. Use
`git clone --no-local --no-checkout SOURCE CLONE` followed by
`git -C CLONE checkout --detach SHA` in an authorized scratch location.
Linked worktrees can cause the Opengrep `git ls-files` failure and are refused.
A separately authorized operator calls the packaged
`delivery-cli.mjs run-harness --input REQUEST --json` with `repo`, `change`,
`plan`, `target`, `candidate`, `checkout`, `output`, `hostConfiguration`
(`file`, `sha256`) and the verified `local-candidate-harness` grant. The
grant binds change, policy revision, candidate, harness ID, checkout,
configuration hash and independently verified exposure (`exposureVerified: true`). Host-owned adapters are pinned by executable path
and SHA-256. CLI receives `--candidate SHA` and `HARNESS_CHECKOUT` with the
canonical scan root. Both adapters run in that root, which is checked for
identity and cleanliness before and after the call. A local stdio MCP adapter
receives `{ "candidate": "SHA", "checkout": "/absolute/path" }` on its
configured tool. Both return JSON with `schemaVersion`, `harnessId`,
`candidate`, `verdict`, `findings` and `observedAt`. A passing result has
an empty findings list. The host writes a schema-version-2 seal with
`configurationSha256`, `executableSha256`, `harnessId`, `candidate`,
`resultSha256` and the schema-version-1 `result`. It checks the pinned
executable before invocation and again before sealing.

The fields below are the optional object in `host.json`. For a CLI adapter
use `"kind":"cli"` and omit `tool`. For tools with external contact,
including outbound findings or metadata, use `"exposure":"separate-run"`
and supply the bound external single-run reservation. A zero-cost local
binding requires an independently verified local-only adapter.

```json
{
  "localHarness": {
    "id": "local-security-logic",
    "kind": "mcp",
    "executable": "/var/lib/operator/harness-adapter",
    "executableSha256": "<SHA-256 of the adapter executable>",
    "args": [],
    "tool": "check_candidate",
    "exposure": "local-only",
    "timeoutMs": 90000,
    "maxAgeMs": 900000
  }
}
```

Bind a byte-for-byte copy of the seal as an approved attachment and name
it in `snapshot.harness`. Retain the original sealed file in a private
host-owned directory. Record its absolute path and digest as
`expect.harness: {file, sha256}` in the private host expectation supplied to
reviewer preparation, offline checks and live admission. Pass that same
reference as `harness` in the delivery input and independently pin the
reviewer's expectation with `handover.expectFileSha256`. Keep the private
seal and its path outside the checkout, request, export and worker evidence.
Admission verifies the original seal against the exact host configuration,
current executable pin, candidate and freshness window, and checks the
exported copy against it before runtime.

When an adopted checkbox-only finish route produces a new head, run the
harness for that SHA before pushing. For the record-only closure, retain
the seal reference as `closureCandidate.harness` and record its digest as
`closureReview.harnessSha256` in the host finish readback. The same
current-head and freshness checks apply while the closure PR is absent
and while it is open. Independent review and exact disposable gates
remain required.

## Repository binding examples

For `grewety/ai-coding-agent-skills`, use a reviewed host adapter around
Aikido **Local Scanner** for code scanning. The vendor's command family is
`aikido-local-scanner scan <isolated-checkout>`. Use the operator-selected
repository name and exact commit and keep the temp directory outside the
checkout. For the MCP scan route, `aikido_scan_paths` accepts concrete
files from the exact checkout and reports paths relative to the configured
root. The documented authenticated integration can send scan results
to Aikido, so bind it as a CLI harness with `"exposure":"separate-run"`
where that behavior is enabled. A host wrapper needs to verify the checked
out SHA, normalize report findings and emit the generic JSON. Keep keys
in the trusted host credential path. [Aikido Local Scanner CLI](https://help.aikido.dev/code-scanning/local-code-scanning/cli-options-for-local-scanner).

For logic and security review from the local checkout, use a host-owned
stdio bridge exposing a wrapper such as `check_candidate`. The bridge
checks detached HEAD and passes the exact checkout directory to
`aikido_deep_review` with `scope: committed` and the pinned approved
`base_ref`. Read the final result through `aikido_deep_review_status` and
then normalize it into the same JSON. Bind it with
`"exposure":"separate-run"`. The Deep Review start uses one credit, and a
new start requires new authority. Recheck scope because this service
analyzes repository context. A status or an agent ID alone cannot pass
the harness. [Aikido MCP tool contract](https://help.aikido.dev/ai-and-dev-tools/aikido-mcp/using-aikido-mcp),
[Aikido local Deep Review](https://help.aikido.dev/deep-review/run-deep-review-locally).

For protected finish, enumerate the repo's live events before each
operation. The versioned inventory includes **Verify skills** on push and
pull request, and **Publish skills** on a push to main (manual dispatch is a
separate event). Ordinary CI continues to run through its existing
workflow. Also inventory installed apps, repository rules and externally
hosted automation before activation.

Aikido's ordinary PR security check and default-branch scan illustrate two
separate standing entries. Substitute independently verified stable app,
installation and check/job identities, exact target strings and actual
configuration hashes for this repository. Verify the covered data and
**incremental $0** in the installed account and its billing configuration
before proposing an allowlist entry. The examples below are templates.
The repository's prospective marker retains an empty named allowlist and selects
`publicZeroCost` for a verified public repository. That route requires a fresh,
repository-matched visibility observation, a complete event inventory, an exact
zero cost, and exposure limited to existing public PR diffs or source. It does
not admit unknown cost, private exposure, tunnels or previews. Deep Review uses credits
and does not qualify based on the PR check display name.

```json
{
  "standingTriggers": [
    {
      "id": "<app/installation/check ID for Aikido PR security>",
      "repository": "grewety/ai-coding-agent-skills",
      "event": "pull_request",
      "target": "main",
      "kind": "repository-check",
      "configurationSha256": "<verified PR settings SHA-256>",
      "exposure": "<verified existing PR scan exposure>",
      "costUsd": 0
    },
    {
      "id": "<app/installation/check ID for Aikido main scan>",
      "repository": "grewety/ai-coding-agent-skills",
      "event": "push",
      "target": "main",
      "kind": "repository-check",
      "configurationSha256": "<verified default-branch settings SHA-256>",
      "exposure": "<verified existing main scan exposure>",
      "costUsd": 0
    }
  ]
}
```

Compare every activated trigger against its exact repository, event, target,
identity, configuration and data exposure. Preserve the current complete
inventory and standing matches with the finish evidence. Unknown or paid
triggers, previews, tunnels and retries require distinct single-run
approval. A missing or stale inventory blocks activation.
[Aikido GitHub PR gating](https://help.aikido.dev/code-scanning/local-code-scanning/pr-gating/github-pr-gating-using-local-scanner),
[Aikido default-branch scanning](https://help.aikido.dev/code-scanning/miscellaneous/scanned-branches-in-aikido),
[Aikido Deep Review credits](https://help.aikido.dev/deep-review/configure-deep-review).

## Repository review and spend policy

- The low-touch marker selects bounded native planning inventory, task-only child admission and automatically bounded contained reviews for later plans whose verified integrated parent has adopted it. Use the external host.json pin, one durable per-change ledger and the separately held authority for each phase. The explicit standing $0 trigger allowlist is empty; authorized finish can also admit verified zero-cost checks exposing existing public source or PR diffs after fresh public-repository and complete event-inventory readback. Require exact approved host harness evidence where configured. See [review and finish configuration](openspec-review-configuration.md).
- Reserve the declared worst-case token bound before launch. Settle verified native usage append-only and retain missing-telemetry holds across halted runs. Malformed or unverified telemetry retains the full hold. Apply the separate automatic recovery allowance only to verified eligible failures. USD-based frozen plans retain their original settlement rules. Under an adopted low-touch finish grant, one genuine in-scope PR logic or custody remediation may use a held spend reservation, regression gate and independent exact-head delta review. Stop on scope expansion, changed planning, safeguard weakening, uncertain classification or false-positive disposition.
- The cumulative review packet limit sums the packets across all change ledger reservations. A one-packet charter and candidate rounds of five and six packets consume 12 packets across three reservations. Track per-export and review-count limits independently. A signed packet extension must bind the exact integrated policy, plan, ledger and lower packet cap, and must stay within the integrated packet ceiling. Keep historical grants and receipts replayable.
- For future plans under an adopting integrated parent, retain the 30-minute Goal-First attempt default and any tighter held deadline. One productive timeout continuation requires original process-tree settlement, independently verified scoped progress and the remaining original grant. Contained review uses exact pinned concurrency and one durable spend ledger. A signed extension stays within integrated ceilings. Protected finish consumes event-bound bundled credits only within a separate grant and verifies exact PR-fix lineage, final-head gates and zero-waiver coverage before relying on an accepted review ancestor. See the [operator runbook](openspec-operator-runbook.md).

## Optional cross-critique

Use `review-cross-critique.mjs --cross-critique` only after two independent sealed Round-1 candidate reviews of the same snapshot. The existing sequential second opinion is a separate workflow. Agreement skips both calls. On divergence check the full two-call allowance and one-round cap before launch. Cross-critique consumes 1 candidate round, 1 review, and 1 packet (2 invocations) under versioned accounting. Two separately reserved Round-1 reviews require `maxRounds >= 3`. Legacy USD ledgers conservatively count both invocations toward any packet ceiling.

Use the [binding and admission procedure](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md#optional-cross-critique). Keep the original ledger, both runtime qualifications and any required exact single-run grant. Planning and verification grant no execution authority.

## Claude failover accounting

Use [bounded Claude failover](claude-reviewer.md#bounded-claude-failover) only with integrated fallback adoption. Retain the whole `configurationSha256` pin. Copy the full `apiKeyFailover` expectation from preparation, including the independent runtime with `authenticationMode` set to `api-key`, proof level and packet cap. Requalify after any host change. Never copy the credential locator or its hash into the expectation.

Supply `apiKeyQualification` using the native qualification fields with its own account and reference, exact runtime and host digests, proof level, `authenticationMode: "api-key"` and `maxBudgetUsd`. For Claude-to-AgY add `fallbackQualification` using the native AgY qualification with `commandDenial` and a separate native home. Pin each free runtime in order for token accounting. The paid runtime must support `--max-budget-usd`.

Use positive USD decimals with at most six fractional digits, `maxBudgetUsd <= 10` and `maxBudgetUsd <= maxRunUsd <= maxChangeUsd <= 25`. For N packets, reserve N free invocations or 2N with AgY. The estimate includes up to N extra paid launches and caps `estimatedFailoverUsd` at the smallest of N times the packet cap, the run cap and the change cap. Explicit and automatic reviews share one change balance. Unlimited token policy retains all three USD limits.

## Recovery trust

[Operator recovery](openspec-operator-runbook.md#operator-recovery) reuses the independent
Ed25519 file and SHA-256 pin described under signed execution cap extension. Supply
a separately pinned current operator-signed revocation snapshot. Refresh both
before use and on resume. Retained pins establish a historical result only.
A cycle decision may increase named phase counters under the independently
integrated rule. The existing execution extension still stops at the original
integrated ceilings. Reject competing authorities. Neither route increases
disclosure rights or renews elapsed time.
