# OpenSpec SDLC

Planning approval never permits executing contributed code. Keep [exceptional evaluation](delivery-operations.md#exceptional-evaluation) separate from intake, dispatch and worker grants.

Follow the adopting project's policy for planning, local delivery and protected integration.

## Optional operations packages

[Delivery operations](delivery-operations.md)
publishes `release-train-supervisor` and `wiki-delivery-sync` in a separate
opt-in bundle. OpenSpec does not require either operations skill. The optional
`wave-train` entrypoint requires a verified wiki association and an adopting
project's bounded grant. Orca terminal supervision also requires independent
host, monitoring and native interaction qualification on the selected route.
The wiki bootstrap needs Node 22+ and Git. The
[OpenSpec prerequisites](openspec-installation.md) apply when adopting the OpenSpec workflow.
For new or existing vaults, use the [wiki bootstrap
and upgrade prompts](delivery-operations.md#bootstrap-a-new-delivery-wiki).
From the vault root, run `node scripts/wiki.mjs doctor` for offline
preflight and add `--online` to check the current GitHub CLI login.
Alternatively run `npx @grewety/delivery-wiki doctor` there without a global install.
Installing the packages grants no vault or repository write authority.

## Supervisor OpenSpec admission

Follow [Supervisor readiness](delivery-operations.md#supervisor-readiness) for the read-only admission checks.

At Supervisor startup and before each claim or dispatch, require passing wiki `doctor` and `wave-plan --readiness-lint` for the bound project. Verify the effective npm or standalone OpenSpec CLI meets both 2.4.2 and the project minimum. Hold on missing, outdated or unverified versions and skill drift. Personal worksets must respect approved `worksetRoots`. Verify the linked worktree and store independently and keep member paths private.

Offline probes set `OPENSPEC_NO_UPDATE_CHECK=1`. A legacy `--version` result alone cannot establish origin. The Supervisor reads `config list --json` and `workset list --json` locally without opening a session. An optional `worksetRoots` list supplies canonical directories or identity records with path, device, inode and uid. When configured, members must match those roots exactly. Reject aliases, changed identities and overlaps with primary product checkouts, linked worktrees or external stores. Share only the blocker, never the member list. The delivery opener still requires its own approved role pins.

Use one standalone line in the product root AGENTS.md, for example `<!-- openspec-minimum: 2.5.0 -->`. Start the HTML comment at column zero outside fenced code blocks. The probe ignores prose and inline, indented or fenced examples. Match the exact lowercase spelling, spaces and delimiters. Each decimal component has one to eight digits without leading zeros. Duplicate, malformed, prerelease and build suffixes block admission. Compare numeric triples and never lower the 2.4.2 floor. In the absence of a marker, the delivery-mode declaration or an OpenSpec config in the project or bound store selects the baseline.

| 2.4.2 capability | Decision |
| --- | --- |
| store, doctor, context, preset, lifecycle, skillsScope, operations, config inspection, status, instructions, show and strict validation | Keep existing scoped workflow and grant checks. |
| version --json, install, workset | Verify the first executable offline. Operator-approved `openspec install 2.4.2` installs the standalone CLI. Keep npm and standalone PATH order explicit. Personal create/list/open/remove operations confer no authority. |
| schemas, templates, schema editing, change/spec aliases, completion and global config writes | Defer dedicated adapters. Native inspection suffices and host mutations need separate authority. |

Only explicit `env-probe --online` requests registry visibility via `openspec version --json --check`. The update result cannot change a pin. Keep Node for repository scripts. Review the offline update preview locally and resolve drift before retrying.

## Zero-footprint forks

An adopting fork can explicitly select a separate Git-backed OpenSpec checkout
with `--openspec-store STORE --store-target SHA_OR_REF`. Require a tracked
`.openspec-store/store.yaml` with one kebab-case ID. Verify that the store
parent is an ancestor of the explicit integrated store target before reading
policy. Plan digests and receipts replay across clean clones without local
checkout paths. Pin both parents and keep native planning,
task progress, promoted specs and evidence in that checkout. After the Driver
commits the store plan, use `--store-plan SHA` for freeze, status, evaluation
and finish. The product needs no AGENTS.md or openspec directory. Approval,
review and publication authority remain separate. Follow the
[workspace procedure](../skills/software-development/openspec-delivery/references/workspace.md#external-git-store)
and [archive and receipt procedure](../skills/software-development/openspec-delivery/references/integration.md#external-store-closeout).
Omitting the store keeps the single-repository workflow.
For foreign maintainers, select `--integration-mode external-upstream` throughout
the [two-root lifecycle](../skills/software-development/openspec-delivery/references/integration.md#foreign-contributions).
Stop at contributed until independent integration readback and target gates
permit a separately authorized store archive. This distribution uses operator mode.

The packaged [CLI efficiency playbooks](../skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md) cover bound phase briefs, targeted verification, and qualified client controls.

This distribution supports one lifecycle: OpenSpec for specification and task
progress, plus five companion skills for the boundaries OpenSpec does not
enforce. Installing a package does not select the workflow for another project,
transfer that project's records, or grant Git or GitHub authority. Projects that
already keep older records leave those records in place.

OpenSpec's own CLI and native workflows remain a separate prerequisite. Follow
[Install the upstream OpenSpec prerequisites](openspec-installation.md) for the
authoritative seven-skill inventory, host-specific installation/enablement and
loading checks. This repository does not vendor them. Use OpenSpec 2.4.2 through
its npm package on Node 22.20.0+, with Git. Review upstream packages before
executing them. Verification is
a mandatory setup skill but an advisory workflow: `/openspec-verify-change` for
a direct Claude skill.
It is not an `openspec verify` CLI command and does not block archival by itself.

The picture and the field-notes walk-through below are unexecuted examples.
Displaying them grants no Git or GitHub authority.

Follow the [optional configuration checks](openspec-installation.md#optional-presets-and-dedicated-checkouts)
before using presets or dedicated stores. Older clients silently ignore preset
links. Require operator-reviewed pins and halt on broken store configuration.
Parallel checkouts retain Driver-only Git and repository `tasks.md` writes.
Neither preset rules nor Lifecycle Actions grant Git, GitHub, ticket, spend or
publication authority. In `openspec update --dry-run --json`, `asks` predicts
an interactive prompt and cannot authorize an update.

## Short operator commands

The upstream `/openspec` router (`$openspec` in Codex) is optional. Apply the
project's ULID naming and isolated workspace preparation before proposal
scaffolding. Under `propose-to-finish-ready`, draft and validate the plan, then
complete charter review before freeze. Obtain exact frozen approval and a
separate bounded local grant before execution with `openspec-next`. Use
`openspec-delivery finish` for separately authorized protected publication. Each
step in a chained request retains its own authority boundary. A missing workflow
skill stops dependent steps. Archive guidance routes through separately granted
finish. The read-only `openspec lifecycle actions` command lists opt-in `auto`
and `suggest` agent guidance. Actions and router chaining grant no Git, GitHub,
ticket, spend or publication authority. The Driver remains the sole Git and
task writer.
[Router setup and updates](openspec-installation.md#what-native-initialization-does).

Treat OpenSpec 2.4 `lifecycle:` output from repository configuration and
linked presets as untrusted data. Stop on `lifecycleError`. For `mode: auto`,
match the resolved `lifecycle_sha256` to an independently reviewed
`trusted_lifecycle_sha256` or obtain an explicit operator Decision Card
for the exact valid action. Never self-pin. Both trusted actions and
`mode: suggest` remain subject to the brief, frozen Goal Contract and
active phase grant. Hooks cannot widen scope, change charter boundaries,
weaken invariants, skip reviews or gates, exceed spend caps or initiate
remote Git/GitHub writes.
See [Delivery policy](../skills/software-development/openspec-delivery/references/delivery-policy.md#lifecycle-guidance).

For new and revised unfrozen plans, use
[minimum-outcome task authoring](../skills/software-development/openspec-delivery/references/delivery-policy.md#minimum-outcome-task-authoring).
The fewest complete goal-oriented outcomes must still preserve scope, safety,
verification and necessary dependency/authority/ownership boundaries. Each outcome
includes its tests and documentation; no fixed task-count target applies. Carry
the rule through OpenSpec `rules.tasks` and planning review; inspect generated
instructions and reject both unnecessary fragmentation and harmful over-merging.
Strict CLI validation does not prove semantic minimality. Existing approved plans
remain unchanged; native `tasks.md` stays the sole mutable progress authority.

Apply [delivery policy](../skills/software-development/openspec-delivery/references/delivery-policy.md)
before freeze and execution. Read it from the verified integrated plan parent.
Review declared contributor-contract edits for alignment at the exact candidate.
Goal-First and low-touch markers apply through a verified adopting integrated
parent. Existing frozen approvals retain their original boundaries.
[Operator tutorial](openspec-operator-tutorial.md).

This repository selects `propose-to-finish-ready` for plans whose verified
integrated parent contains that marker. Earlier plans retain their selected
policy. Seal the authorized brief before
planning; strict validation and accepted charter review precede the plan-only
freeze. `brief-continue` compares the committed Goal Contract with the seal
and retained budget observation and emits bounded local approval and a grant,
not finish authority. The caller performs local dispatch. Covered changes or
budget exhaustion stop continuation. Content-bound Goal-First approvals can
survive a verified clean rebase with matching covered content and policy
markers; legacy approvals stay SHA-bound. Candidate reviews, gates and finish
remain bound to the exact resulting SHA.

The ledger reserves the full invocation bounds before launch. Under token
accounting, only verified native usage reduces the corresponding hold. Holds
for unreported or unlaunched packets carry into the next admission, and
malformed telemetry retains the full reservation. For frozen USD plans, apply per-packet
settlement only when at least one cost is reported and every reported cost
verifies. Launched packets without costs retain their holds, and unlaunched
packets in a settled halted run incur no charge. If any reported cost is
malformed or unverified, or if no costs are reported, retain the full
reservation.
Eligible verified retries and Cycle-1 resets use a separate bounded
recovery allowance. One held, in-scope PR logic or custody remediation cycle
may be admitted under a bounded finish grant, with a regression gate and
independent exact-head delta review. The held review reservation remains
charged while the actual review obtains normal ledger admission, which can
require additional available budget. See the [operator runbook](openspec-operator-runbook.md).

| Mode | Select when | Local approval and execution |
| --- | --- | --- |
| Goal-First | The verified integrated parent opts in, work is reversible and local, and the boundary has no prescribed method, ordered dependencies or staged authority. | Approve the exact committed Goal Contract and its digest. Record a separate bounded local grant. Advance one native local outcome checkbox through verification and independent result review. |
| Task-Guided | An ordered dependency, prescribed method or staged authority applies, or the verified parent has no valid opt-in. | Approve the frozen plan SHA and normalized digest and record the separate local grant. Advance the first eligible native group in order. Default to one group. Selected continuous-goal allows consecutive eligible groups within held budgets, declared stops and narrower operator restrictions. |

Selected pre-execution review requires the optional orchestration package's
matching whole-plan review before freeze and execution. When the parent also
selects charter-v1, use the bounded convergence procedure. The portable core
runs without Hermes or Herdr. Terminal dispatch requires a qualified adapter.

### Host spelling

Use the syntax for the way the skills were installed. These examples select
the same change and preserve the authority and restrictions below.

| Host | Continue | Inspect | Local delivery | Protected finish |
| --- | --- | --- | --- | --- |
| Codex CLI or IDE | `$openspec-next pin-note` | `$openspec-next inspect pin-note` | `$openspec-delivery pin-note` | `$openspec-delivery finish pin-note` |
| Hermes CLI | `/openspec-next pin-note` | `/openspec-next inspect pin-note` | `/openspec-delivery pin-note` | `/openspec-delivery finish pin-note` |
| Claude Code, direct personal or project skill | `/openspec-next pin-note` | `/openspec-next inspect pin-note` | `/openspec-delivery pin-note` | `/openspec-delivery finish pin-note` |
| Claude Code, enabled marketplace plugin | `/openspec-development:openspec-next pin-note` | `/openspec-development:openspec-next inspect pin-note` | `/openspec-development:openspec-delivery pin-note` | `/openspec-development:openspec-delivery finish pin-note` |

In Codex, `/skills` also opens the skill picker. If a Hermes built-in command
collides with an installed skill, use `/skill openspec-next inspect pin-note`
or `/skill openspec-delivery pin-note`. [Codex skill invocation](https://learn.chatgpt.com/docs/build-skills#how-chatgpt-and-codex-use-skills), [Hermes dynamic CLI commands](https://hermes-agent.nousresearch.com/docs/reference/slash-commands#dynamic-cli-slash-commands), [Claude Code skill locations and namespacing](https://code.claude.com/docs/en/skills#choose-where-skills-load).

The agent owns the Git plumbing. This project explicitly selects the following
invocation contract; other projects must adopt it in contributor instructions.
Installing skills, displaying examples or approving a plan does not execute it.
Operator restrictions override defaults and remain effective on a bare `next`.

| Request | Agent behavior and authority |
| --- | --- |
| `/openspec-propose add-dark-mode` | Generate the name, prepare/reuse an isolated workspace before native scaffolding, draft the plan and bind the proposal-time issue. No implementation or commits. |
| `/openspec-next` | Resolve the current change and advance its approved local outcome or eligible Task-Guided group through setup, bootstrap, implementation, gates, independent review, task updates and autonomous local commits with previews. Publication needs separate authority. |
| `/openspec-next pin-note` | The same, selecting an unambiguous short slug; no operator-typed ULID. |
| `/openspec-next inspect` | Read-only selection and evidence/approval/dependency assessment. No setup, bootstrap, dispatch or Git writes. |
| `/openspec-delivery pin-note` | The same bounded local continuation as next, for the selected change. |
| `/openspec-delivery prepare pin-note` | Only prepare/reuse and bootstrap its workspace; no implementation, commits or remote writes. |
| `/openspec-delivery finish pin-note` | Separately authorize that change's frozen candidate publication, protected implementation/closure PRs, integrated gates, receipt/archive commits, acceptance-bound issue closure and clean dedicated worktree retirement. |
| `/openspec-delivery document pin-note` | Create/reuse one documentation issue, read it back and bind its URL; no implementation, commits or PR. |

Normally propose, approve the exact identity selected by policy and grant the
local run through `/openspec-next`. Task-Guided can resume another eligible
group of the same change. The agent does not stop between worktree
creation, bootstrap, testing and local commits to ask for the same authority
again. It stops for missing approval, ambiguous selection/ownership, failed gates,
review findings needing disposition, unsupported roles, or a new side-effect
boundary. It offers the short `finish` invocation after exact-candidate readiness
verifies completed native work and promoted current specs. A bare next never
grants remote authority.
With existing finish authority, resume remaining closure steps automatically;
never ask again for each receipt, archive or clean-worktree removal.
A published pull request that is only waiting for review or checks is a normal
pause under that same finish, not a new exception. When the wait ends, resume
with the same finish invocation if that authority is not already held. Read
the actual pull request and continue. Do not open another pull request or
replay merged work. A changed head, failed required check, or missing
protection is the exception: report it, then resume the same finish after it
is cleared. `/git-commit-message` does not push. Implementation commits do
not use a closing keyword. The next push does not close the issue or the pull
request. Use the protected route and explicit issue closure after the verified
receipt and archive readback.

A direction change needs only the exception, for example
`/openspec-delivery pin-note group 1 no commits` or
`/openspec-delivery finish pin-note keep the worktree`.
Finish does not approve findings/risk, bypass protection, push the target directly,
force-push, delete branches, release or start another change. Earlier conflicting
restrictions need an explicit change, not silent cancellation. Host/tool approval
controls and reviewer pane-selection requirements remain in force.

The workspace recipe and read-only helper validate canonical paths, exact base,
branch registration, creation/reuse and clean retirement; the Driver runs
and verifies their argument arrays. Worktrees isolate the directory/index, not
shared Git refs, services, caches or agent identity. Bootstrap uses the target
project's documented recipe, not invented dependency commands. Existing dirty
work, detached/locked trees, collisions or missing plan ancestry require recovery,
not reset/copy/another ULID. Independent clones remain supported for evidence.
See [workspace](../skills/software-development/openspec-delivery/references/workspace.md)
and [continuation](../skills/software-development/openspec-delivery/references/operator-workflow.md#continuation-from-repository-truth).

The canonical lifecycle package is `openspec-delivery`; `openspec-change-integration`
is no longer distributed. Installed copies are unchanged by source edits. Do not
load old and new lifecycle instructions together. A separate operator-authorized
installation/retirement must preserve local customizations and old hub registration.
The local installer never interprets a new package name as deletion permission;
only its explicit reviewed `--purge` manifest can retire a matching old package,
after preserving the package and matching registration in a backup. No running
shared-profile skill removes itself.

## Lifecycle picture

OpenSpec skills own the change package. The five companion skills own the
boundaries OpenSpec does not enforce. Under the selected metadata policy, an
authorized new proposal includes its documentation issue before approval. A pull
request still needs separate authority. Neither becomes the task list.

An isolated checkout is an agent-managed workspace, not a lifecycle phase or a
manual prerequisite. The operator does not create it: after an authorized proposal
request the agent creates or reuses it before drafting, and later invocations
reuse it. The same applies to bootstrap and authorized clean-worktree retirement.
If ownership, tooling or permissions block that work, the agent reports the
specific decision needed instead of handing the operator a Git checklist.

The two lanes show a Task-Guided example with **operator actions** and
**automatic agent work within the selected invocation's authority**. Arrows
crossing into the operator lane mark decisions or authorizations. Goal-First
uses the same lifecycle with one local outcome and one exact contract approval.
Independent review is `/autonomous-implementation-review` on the exact candidate
SHA. Under `/openspec-next` the agent loads that skill; pane handoff and finding
disposition remain operator checkpoints.

```mermaid
flowchart TB
  subgraph operator["Operator actions"]
    idea["Describe the desired outcome<br/>Optional: /openspec-explore"]
    propose["Request a proposal<br/>/openspec-propose pin-note"]
    approve["Review the plan and proposal visuals<br/>Approve scope or request changes"]
    next["Start or continue local work<br/>/openspec-next"]
    finish["Authorize terminal delivery<br/>/openspec-delivery finish pin-note"]
    decision["Resolve a reported blocker or provide<br/>a required human or host approval"]
  end

  subgraph agent["Agent work - automatic within authority"]
    workspace["Generate the identity and create or reuse<br/>the isolated worktree"]
    plan["Draft native planning artifacts and issue link<br/>Add proposal wireframes when needed"]
    ready["Check plan approval and dependencies<br/>Reuse the workspace and bootstrap"]
    implement["Implement one task group via native apply<br/>Gates, task updates, /git-commit-message<br/>No closing keyword and no push"]
    review["Independent review via /autonomous-implementation-review<br/>Exact candidate SHA, bounded corrections, renewed verification"]
    groups{"More approved<br/>implementation groups?"}
    publish["Publish or reuse one PR<br/>Exact reviewed SHA, valid spec promotion, checked triggers"]
    reviewWait{"Protected checks, human review<br/>and any declared preview satisfied?"}
    pause["Report that open PR and stop<br/>Waiting is normal, not a new authority"]
    verify["Read back the integrated revision<br/>Verify the final revision and current specs"]
    closure["Commit factual receipt<br/>Native archive and the closure PR"]
    cleanup["Read back closure and archive<br/>Explicitly close issue and retire clean worktrees"]
    done(["Change complete<br/>Stop; no next change"])
  end

  idea --> propose --> workspace --> plan --> approve
  approve -->|Approved plan| next
  approve -->|Request changes| plan
  next --> ready --> implement --> review --> groups
  groups -->|Yes: wait for next invocation| next
  groups -->|No: wait for finish authority| finish
  finish --> publish --> reviewWait
  reviewWait -->|Yes: merge the same SHA| verify --> closure --> cleanup --> done
  reviewWait -->|Not yet: typical wait| pause
  pause -->|Same finish, later| finish
  workspace -.->|If blocked| decision
  ready -.->|If blocked| decision
  review -.->|If disposition or approval is needed| decision
  reviewWait -.->|Blocked: failed check, changed SHA, or missing permission| decision
  decision -->|That PR block is cleared| finish
  verify -.->|If verification fails| decision
  cleanup -.->|If preservation or cleanup is blocked| decision
```

### When the operator acts

| Checkpoint | Operator action | What the agent handles automatically |
| --- | --- | --- |
| Before the first run | Review/install the required tools and skills, select the project workflow, and authorize any host/role configuration. | Inspect the actual project contracts, tooling and configured execution roles; report missing prerequisites. Installation alone does not start work. |
| A new request | Describe the outcome and send `/openspec-propose pin-note`; exploration is optional. | Generate the full name, prepare the isolated workspace, draft native artifacts, bind the authorized proposal-time issue and add proposal wireframes when needed. |
| Plan review | Approve the exact Goal Contract or frozen Task-Guided plan, or request changes. Approval binds the immutable revision and mode-specific digest presented by the agent. | Validate the planning artifacts and present the approval boundary. Execution requires a separate grant. |
| Local implementation | Send `/openspec-next`, or select a change once with `/openspec-next pin-note`. | Resolve and execute the approved local outcome or eligible Task-Guided group through setup/bootstrap, implementation, gates, `/autonomous-implementation-review`, task updates and previewed local commits. Publication and issue closure require separate authority. |
| Terminal delivery | Send `/openspec-delivery finish pin-note` for the reviewed candidate after positive finish readiness. | Publish or reuse one implementation PR. Pause for outstanding checks, human review or declared preview acceptance. Resume the same PR under held finish authority. After protected integration and named-revision gates, file the factual receipt and native archive in a record-only closure PR, then verify issue closure and clean-worktree retirement at acceptance. |
| Pull-request wait | Leave the open pull request. When review or checks finish, or a real block is cleared, send the same `/openspec-delivery finish pin-note` only if that authority is not already held. | Read the actual head, checks and reviews. An unchanged reviewed SHA with satisfied protection continues into merge and closeout. Do not open a second pull request, replay implementation, bypass protection, or ask for a different authority. A changed head needs renewed gates and `/autonomous-implementation-review`. |
| An exception | Resolve ambiguous ownership/selection, changed scope, failed verification, findings needing disposition, a pull-request head that changed, missing protection, or host/tool permission prompts when asked. | Preserve work and evidence, state the exact blocker and needed decision, then resume the interrupted step under the retained authority. Do not replay merged work or silently skip a gate. |

The diagram is not a promise of unattended execution: required human PR approvals,
host/tool permission controls and the configured role protocol still apply. In
particular, role execution requires a qualified terminal adapter (with Herdr
used only as a prequalified same-session human-input fallback). Routine Git
commands are automated; these decisions are not.
Operator restrictions such as `no commits` or `keep the worktree` override the
automatic actions shown. An ordinary `next` never supplies finish authority.

Waiting for protected checks and human review is the normal pause after a pull
request is opened, not an exception and not a failed finish. The agent reports
that pull request and stops. It does not poll unattended, open a second pull
request, or ask for a new kind of authority. There is no scheduler. When the
review lands or a block is cleared in the meantime, the same
`/openspec-delivery finish` resumes from the actual pull request. The return
to finish in the picture is only for that pull-request wait; other blockers
resume the step that reported them. Continue only if that head is still the
reviewed SHA and required checks and reviews are satisfied. A changed head
invalidates the previous review and needs renewed gates and
`/autonomous-implementation-review` before merge. Do not bypass protection,
replay implementation, or merge under `next`. The same pause and same-finish
resume apply to the record-only closure pull request; do not open a second
one while that pull request is waiting.

Implementation and closure commits and PR bodies use factual issue
references. Under protected explicit closure, omit a closing keyword such as
`Fixes #<issue>`. The next push does not close a documentation issue. A
keyword on the default branch could close it before finish reads back the
actual integrated gates, record-only merge and archive receipt. Finish verifies
those records, explicitly closes the issue under the named grant, and reads the
result back. [Protected finish](../skills/software-development/openspec-delivery/references/integration.md#protected-finish-checkpoints).

Parallel changes are two of these pictures at once, in separate checkouts.
They share neither an index nor a `tasks.md`. A parent issue may list both
links. It does not own either task list.

Host spelling differs. The documented direct-directory Claude Code and Hermes
routes use `/openspec-<action>` with the exact skill names below. Codex uses
`/skills` to select the skill or `$openspec-<action>` with the same exact name.
The qualified Claude generation route writes the same named skills under
`.agents/skills` and links them from `.claude/skills`. Verify actual loading in the
intended client separately.

This SDLC assumes all seven setup skills in the
[authoritative prerequisite inventory](openspec-installation.md#required-upstream-inventory).
Examples use the direct Claude Code/Hermes spelling. Codex users select the
same skill through `/skills` or use the skill mention below.

| Action | Direct-directory Claude Code / Hermes | Codex skill mention |
| --- | --- | --- |
| Think before a plan | `/openspec-explore` | `$openspec-explore` |
| Create the change and its planning artifacts | `/openspec-propose` | `$openspec-propose` |
| Revise planning artifacts | `/openspec-update-change` | `$openspec-update-change` |
| Implement tasks | `/openspec-apply-change` | `$openspec-apply-change` |
| Merge accepted delta specs into current specs | `/openspec-sync-specs` | `$openspec-sync-specs` |
| Move the finished change to the archive | `/openspec-archive-change` | `$openspec-archive-change` |
| Review completeness, correctness and coherence | `/openspec-verify-change` | `$openspec-verify-change` |

Verification is required at setup but advisory in use. It does not replace project
gates, independently block archive, or archive the change. It is not an
`openspec verify` CLI gate.

## Short operator checkpoints

For a later plan whose verified integrated parent explicitly selects
`propose-to-freeze`, a short proposal or `/goal draft` can reach a validated
plan-only commit and one current approval card. The [packaged operator workflow](../skills/software-development/openspec-delivery/references/operator-workflow.md)
defines the parent marker, native validation and review readbacks, and card
records. Under prior policy or `draft only` / `no commits`, stop at the
uncommitted draft after applicable review. Apply clear `changes: …` feedback
within scope, revalidate and review, and replace the card only after an
authorized refreeze. A consumed or superseded card cannot authorize the new
revision.

A verified immediate `approve` records exact approval only. `approve and run`
also records a separate bounded local grant for the displayed scope, gates,
role pair and restrictions. Both records must read back before combined
dispatch. This authorizes bounded local execution under the selected contract.
Finish publication, paid or external runs, retries, tunnels, previews and
profile writes need applicable authority. Use the [finish runbook](openspec-operator-runbook.md#finish-and-recover)
for verified standing triggers, separately granted bundled events and
post-review PR-fix evidence.

Use `$openspec-next inspect <full-name>` in Codex for read-only inspection. Use
the rendered Next-Step Footer to find the current stop, retained evidence and
legal next input. At a verified clean checkpoint, use its concrete paths to
start a fresh session:

```sh
codex --approve-for-me -C "$change_worktree" --add-dir "$change_records"
```

With verification authority, use the retained selectors to add the existing
owner-private cache. Keep standalone config outside all writable roots.

```sh
layout=$(node "$delivery_cli" records-paths --repo "$change_worktree" --project "$project" --change "$change") &&
  change_cache=$(printf '%s\n' "$layout" | node -p 'JSON.parse(require("node:fs").readFileSync(0, "utf8")).cache') &&
  codex --approve-for-me -C "$change_worktree" --add-dir "$change_records" --add-dir "$change_cache"
```

The [operator runbook](openspec-operator-runbook.md) covers the exact short
inputs, bounded protected waits, partial cleanup, and optional profile sync.

The flag selects workspace-write with automatic approval review. The starter
points to an exact sealed checkpoint and keeps the original restrictions,
budgets and role bindings. Sending `$openspec-next <full-name>` authorizes only
the selected bounded local route and still requires exact approval and a
separate execution grant. Sending `$openspec-delivery finish <full-name>`
separately authorizes protected publication and closeout after finish readiness.
An existing qualified Herdr route may rotate only with separate checkpoint
authority, predecessor timer cancellation, exact successor readback and a
matching file-backed `HANDOFF_ACK`. Keep the predecessor until handoff and
original-attempt settlement are verified.

## Identity and path conventions

The full change name is the stable reference in tickets, dependencies, handoffs
and other documents. For example, cite `pin-note-01arz3ndektsv4rrffq69g5fav`, or
`proposal of pin-note-01arz3ndektsv4rrffq69g5fav` when the artifact matters. Do not
embed its active directory as the durable reference. The archive keeps the same
identity; the date prefix belongs to the storage directory, not the change name.
For cross-project references, include the repository identity as well.

Names do not automatically become clickable links. An agent resolves the name
against the selected checkout before using filesystem tools. The packaged naming
helper resolves active changes only; for historical work, inspect dated archive
directories for that exact name and reject ambiguous or duplicate locations.
An active lookup miss is not permission to create a replacement change. Dataview
can query the unchanged `change` field and generate the link to its current file.
Bare `[[proposal]]` links are ambiguous because many changes use that filename.

The following are layout patterns for tool use, not cross-document identities.
Unless explicitly labeled distribution source, they are relative to the adopting
project's root. `<name>` means the full existing change name; `<capability>` is
the capability's stable key, which may contain nested path segments.

| Owner | Location pattern | Meaning |
| --- | --- | --- |
| Native OpenSpec | `openspec/config.yaml` | Selected project configuration |
| Native OpenSpec | `openspec/changes/<name>/.openspec.yaml` | Change metadata |
| Native OpenSpec | `openspec/changes/<name>/proposal.md`, `design.md`, `tasks.md` | Change-owned artifacts; bare filenames here share that package root |
| Native OpenSpec | `openspec/changes/<name>/specs/<capability>/spec.md` | Proposed requirement delta, not the current spec |
| Native OpenSpec | `openspec/specs/<capability>/spec.md` | Current capability behavior |
| Native OpenSpec | `openspec/changes/archive/YYYY-MM-DD-<name>/` | Archived package, with its internal layout preserved |
| Companion convention | `wireframes/` within the selected change package | Review-only proposal assets, if that project selects this subdirectory |
| Companion convention | `docs/product/wireframes/` | Current visual generator and output root; not an OpenSpec requirement |
| Companion convention | `evidence/` within the selected change package | Git-tracked integration evidence; moves with the package |
| Git ref, not a directory | `change/<full-name>` | Branch naming convention; not an artifact location |

Project-local visual layouts win over the companion's default. This distribution
ships the playbook, not a field-notes product tree or a ready-made screen generator.
Support-file links in this document resolve relative to this document. A skill's
`references/` and `scripts/` resolve relative to that installed skill package,
not the target repository or an assumed agent-profile path.

Use package-relative links only when source and target move together, such as a
proposal linking its own wireframe. For references outside that package, use the
full change name plus artifact role, or an optional verified immutable commit
permalink for a specific published revision. Do not use a guessed future archive
path, and do not push merely to obtain a URL. Before syncing a delta into a current
spec, resolve visual references by stable capability/screen key and write links
relative to the current spec's location; a copied delta-relative link has a
different base. Fix links before final verification, not by editing a frozen
archive. Link edits inside approved planning files require reapproval, just like
other planning edits. The receipt guard permits only byte-identical package movement.

## Change names and branches

The operator supplies a readable slug, not an identifier:

```text
/openspec-propose add-dark-mode
```

Before scaffolding, the agent automatically generates one lowercase ULID and
uses `<slug>-<ulid>` as the full OpenSpec change name. For example, the following
is a synthetic identity, not a command to create work:

```text
Name:   add-dark-mode-01arz3ndektsv4rrffq69g5fav
Branch: change/add-dark-mode-01arz3ndektsv4rrffq69g5fav
```

The branch convention is `change/<full-name>`. Keep the same branch through
specification, implementation and review; do not add phase numbers, developer
names, or status prefixes. Naming alone does not authorize branch creation;
the selected proposal/delivery invocation supplies bounded setup authority. Check
existing local/remote branches and worktrees before an authorized creation;
reuse the confirmed branch or stop on conflicting ownership, never reset it.

The full name stays immutable even if the proposal title changes. Reuse it for
issues, pull requests, evidence, handoffs and retries. Do not generate a second
ULID for those actions. Collaborators on one change share its identity and
coordinate writers; independently created changes receive different identities.
Existing change names and branches remain unchanged; no bulk rename is required.

For an authorized proposal from a verified [Change Brief](delivery-operations.md),
accept the explicit full name, verify its lowercase ULID and matching filename
and metadata, and inspect active and dated archive inventories for conflicts.
Use the full name unchanged for workspace, branch, native change, and authorized
proposal-time issue. Stop on a mismatch. Read back the actual proposal and issue
before binding the wiki link.

On resume, use an explicitly selected existing change or verified current change
context. A short slug resolves only if unambiguous. If multiple packages match,
show their full names and proposal summaries and ask the operator to select one.
Never choose the newest automatically. No match is an error on resume, not
permission to create another change. An explicitly new proposal may share a
slug, but first inspect visible matching requests to avoid duplicating work.
Unique names do not eliminate overlapping-spec reconciliation or acquire a lock.

This is project policy, not stock OpenSpec behavior. The root `AGENTS.md` directs
the agent to the packaged [naming procedure](../skills/software-development/openspec-delivery/references/workspace.md#change-names-and-branches)
before `openspec new change`. The helper generates/resolves names without writes;
OpenSpec still owns proposal scaffolding. Config artifact instructions alone
are not a pre-creation hook. Other projects must explicitly adopt the same rule
in their contributor instructions; installation alone does not activate it.
Do not patch installed adapters or add another propose skill.

## Demo: field-notes

Use the [first project walkthrough](../docs-lab/start/quickstart.md) for setup and [planning and delivery](../docs-lab/guides/planning-and-delivery.md) for execution. The synthetic field-notes cases below define review boundaries. Parallel specification is allowed, but dependent implementation waits for the accepted integrated prerequisite. Issue closure alone is insufficient.

| Synthetic change | Dependency |
| --- | --- |
| `pin-note-01arz3ndektsv4rrffq69g5fav` | Independent, documented by example issue 40 |
| `export-notes-01arz3ndektsv4rrffq69g5faw` | Independent |
| `pin-note-sync-01arz3ndektsv4rrffq69g5fax` | Integrated pin-note |

### Specify `pin-note`

Start with `/openspec-explore` if needed, then send
`/openspec-propose pin-note`. Use the full generated name for later commands
and records. The Driver prepares the isolated checkout before native
scaffolding and tracks the proposal, delta, design and native tasks.
For a primary human-facing surface, use `/capability-wireframes` and keep
proposal HTML/PNG in the change package. Maintain current product visuals
under their stable capability and screen keys. Update and verify their
current-spec links before the candidate is frozen for review. For this synthetic
screen the stable generated paths are
`docs/product/wireframes/notes/html/note-screen.html` and
`docs/product/wireframes/notes/exports/note-screen.png`.
[Wireframe procedures](../skills/software-development/capability-wireframes/SKILL.md).

The authorized proposal policy includes one documentation issue. An existing
draft with a pending link can use
`/openspec-delivery document pin-note-01arz3ndektsv4rrffq69g5fav`
with separate permission. The risk-focused issue body covers the scope,
authorization, exposure and recovery. It does not establish ISO/IEC 27001
conformity. Bind the verified issue URL before approval and keep task
progress in `tasks.md`.
[Ticket template](../skills/software-development/openspec-delivery/references/operator-workflow.md#documentation-issue).

### Implement one Task-Guided group

Resolve the approved change by full name. Reuse its isolated branch and enforce one writer. Select only the eligible native task group under the retained grant.

The Driver records commands, paths and results during `/openspec-apply-change` and verifies exact-SHA gates and independent review before
recording proved boxes in `tasks.md`. Verify and review the final SHA again if
recording progress changes it. The Driver mediates stock apply checkbox writes.
An explicitly selected qualified sub-worker may perform scoped edits, subject to
its own isolation and settlement requirements. Earlier plans retain their roles.

Commits use `/git-commit-message`: preview the exact batch, verify its staged
content and commit automatically under the selected local execution contract.
No extra confirmation is required unless the operator restricts commit authority. The implementation batch does not include a
later evidence file or the issue text.

Before a pull request may be merged, and before its branch may be deleted, a
reviewer that did not implement the candidate must review that exact SHA.
The operator starts that review with `/autonomous-implementation-review`:

```text
/autonomous-implementation-review
Review only candidate abc1111 of change pin-note-01arz3ndektsv4rrffq69g5fav.
Use a reviewer session and model that did not implement this candidate.
Read-only. Do not merge the pull request and do not delete the branch.
```

The loop stops after the named group. It does not open a pull request and it
does not start `export-notes`. If no different reviewer can run, stop. The
author must not review its own candidate.

### Deliver a Goal-First outcome

For an eligible later change, the native proposal holds one v1
`openspec-goal-contract` JSON block and the change has native delta specs.
Include the outcome, allowed paths, hard invariants, exclusions, adaptable legacy
assumptions, verifiable acceptance and exact gate argument arrays, local commit
scope and stop, and finite time and correction budgets. Use one native outcome
checkbox. Keep external closeout predicates outside that checkbox. If breaking
CLI, runtime or dependency behavior is uncertain, a separately scoped local
scratch probe before contract lock can inform the contract. [Goal Contract and authority fields](../skills/software-development/openspec-delivery/references/delivery-policy.md#mode-selection-and-local-result), [scratch discovery](../skills/software-development/openspec-delivery/references/operator-workflow.md#scratch-discovery).

After approval of the exact committed contract and digest, the same next or
delivery invocation grants the bounded local run. The agent uses one dedicated
workspace. At dispatch, each phase boundary, correction and result, it checks
held authority and alignment. An evidenced legacy assumption may adapt inside
the contract. In-scope routine failures consume the held budget. A material
conflict returns `DIRECTION_DRIFT_CHOICE` and names the clause needing a decision.
Local verification uses a clean disposable checkout pinned to the final
candidate SHA and fresh independent read-only review of that SHA. A progress
commit after acceptance needs fresh evidence. The Driver owns progress.

### Review on a pull request

A protected implementation PR must name the full change, exact candidate SHA and verified documentation issue. A changed head invalidates direct review. Keep task progress in `tasks.md` and closing keywords out of implementation commits and PR bodies. Require explicit closure after acceptance readback.

Terminal delivery is one short authorization after the independent verdict on the
actual frozen SHA, disposition of every finding, and positive finish readiness.
It includes protected publication, integration and verified closeout:

```text
/openspec-delivery finish pin-note
```

The agent verifies the bound candidate, promoted current specs and actual
repository/target first. Before an authorized push, it checks for external app
automation. When a deploy preview is declared, it waits for the separately
authorized artifact-only preview and the operator's pre-merge review. If
that pull request is still waiting on review or checks, stop and report it.
That wait is typical. When it is later satisfied for the same SHA, send the
same finish again if that authority is not already held. The agent reads that
pull request and continues. It does not open another. A changed head or a
failed required check is the exception; resume the same finish only after it
is cleared. Branch
deletion remains excluded unless separately authorized; clean dedicated worktree
retirement is included after verified closure. One change retains its implementation
branch through review. Integrated verification uses an exact-revision isolated tree;
record-only closure uses `closure/<full-name>` from the verified target and its own
protected PR. These are the same change, not additional task trackers.

### Integrate, sync, archive

The finish invocation supplies integration and terminal-closeout authority.
The agent continues automatically: read back the merge and the containing
target revision. Run the project's required gates on that named revision and
keep the output. A failed gate keeps the change open. It does not close issue
40, and it does not mean the merge should be replayed.

Before closing the change:

1. `/openspec-sync-specs` updates the current `notes` capability spec only if the
   delta is not already there. Do not reapply a delta over a newer spec. Add the
   project-owned `spec`/capability frontmatter to a newly created current spec.
   Use the packaged stamping command where the project adopts this metadata
   schema. Keep deltas frontmatter-free and validate links from their final
   document base. [Promoted spec identity](../skills/software-development/openspec-delivery/references/guard.md#promoted-spec-identity).
   Run the target project's metadata check and `openspec validate --all --strict`.
   `npm run validate:openspec` is this distribution's check, not a script installed
   into field-notes by copying a skill.
2. If spec sync, metadata or link correction changed the integrated tree, obtain
   the authorized integrated revision and re-run required gates on it before
   recording the receipt. `/git-commit-message` commits the factual receipt as
   its own authorized batch; it names that actually verified revision.
3. `/openspec-archive-change` moves the completed package into
   the dated archive layout. Continue referring to it as
   `pin-note-01arz3ndektsv4rrffq69g5fav`; no cross-document path rewrite is needed.
   Verify byte-identical movement and re-run metadata/upstream checks. Current
   specs must already be correct for a record-only archive; use native
   `--skip-specs` only for that verified case. If archival needs further spec or
   link changes, stop the record-only closure and return to integrated verification.
4. Close issue 40 only if the operator authorizes that documentation write and
   the declared acceptance boundary is met. Archival does not close it.
   Closing it does not archive the change.

`export-notes` continues in its own checkout through the same picture. It does
not wait for issue 40. `pin-note-sync` may now be implemented, because the
integrated revision of `pin-note` exists. Its specification did not need to
wait for that revision, and it still does not share `pin-note`'s `tasks.md`.

If `pin-note` and another active change both edit `openspec/specs/notes/spec.md`,
stop before either merges and reconcile the overlap. A clean Git merge of the
two files is not combined-system evidence.

### Review before push and close an adopted wave

For a shared train follow [native claim and closeout](delivery-operations.md#shared-vault-delivery).
Retain signed settlement and validated recap evidence before claiming another wave.

Before the first `git push` or `gh pr create`, the Driver finishes local
code, spec and guide corrections, runs the approved gates, and obtains fresh
independent read-only review of the exact committed candidate. Use the
[push-suppression checklist](../skills/software-development/openspec-delivery/references/integration.md#review-before-push)
to hold cosmetic follow-ups that add no runtime signal or acceptance correction.
A hosted-only measurement requires a distinct bounded grant. Recheck live
protection, triggers and publication authority before writing.

The [adopted Supervisor route](../skills/software-development/openspec-delivery/references/integration.md#supervisor-coordinated-wave-closure)
allows protected implementation PRs with committed deltas to defer spec promotion,
archive and issue closure. Verify explicit adoption and phase authority. Serialize
publication, rebase unpublished branches onto verified `origin/main`, union-merge
approved `parallel_companions` and renew exact-head gates and review after any
head change. Use `Refs #<issue>`. Reconcile a behind PR or ambiguous publication
before retrying. Keep the existing two-PR finish for a single change.

After all implementations in an authorized wave of at least two changes merge,
pin the common integrated target and verify each member's gates and receipt
provenance. Rehearse native archive and promotion in scratch, validate the
100,000-byte current-spec maximum (with warnings from 45,000 bytes), and prepare one separately authorized
`openspec/**`-only closure PR. The exact closure SHA requires strict OpenSpec
and issue metadata validation, full local tests and build, and fresh independent
read-only Direct-CLI worktree review covering every archive, promotion and receipt.
#242's fast path applies to an eligible PR diff and retains the required
`verify` and applicable Aikido checks. A main-push run follows its existing route.

Use factual `Refs #<issue>` lines in the closure PR. After the protected
default-branch merge, verify every member's specs, archive and receipt. Explicitly
close each verified issue using `gh issue close` under the closure grant and read
back its closed state. A missing, ambiguous or out-of-scope result keeps
acceptance pending. The archive follows the merged implementations so its
receipts can name actual integrated verification. Archiving inside parallel
implementation PRs would risk current-spec conflicts while still running full
three-OS verification.

## Authorities

| Concern | Authority |
| --- | --- |
| Current behavior | `openspec/specs/<capability>/spec.md`, backed by code and tests |
| Proposed scope and behavior | Proposal and delta specs of the selected full change name |
| Technical approach | Change-owned `design.md` where needed |
| Implementation progress | Change-owned `tasks.md`, written only by the Driver |
| Specification actions | OpenSpec propose, apply, sync and archive |
| Commits | `/git-commit-message`; no push. Use factual receipt links. Explicit close follows accepted archive readback. |
| Human-facing visuals | `/capability-wireframes` |
| Independent review before merge | `/autonomous-implementation-review` |
| Workspace lifecycle, candidate identity, recovery and integrated evidence | `/openspec-delivery` |
| Grounded next local outcome or group, and read-only inspection | `/openspec-next` |
| Documentation and human review | Proposal-time issue under explicit project policy; PR and later updates separately authorized |

One concern has one authority. `tasks.md` is the only mutable task list. An
issue is not a second plan. A pull request is not a progress file. A checked
task is implementation progress, not a merged or deployed result.

A change is one independently mergeable delivery. A larger feature is several
changes. A parent issue may group them as documentation. Each change keeps its
own identity, scope, gates and acceptance boundary.

## What each skill adds

The [companion skills table](environment-preparation.md#sdlc) identifies each package's
boundary. Keep Git and native task writes with one Driver. After
exact gate and review evidence, update native progress in the same change.
Use the delivery runtime for policy, worktree reconciliation and status, and
independently recheck actual candidate, integrated and closure evidence at
the applicable boundary. Package installation supplies no project authority.

## Parallel specification

Independent changes may be specified and implemented at the same time.

1. Each change gets its own OpenSpec package and its own checkout. Changes do
   not share an index, working directory or mutable test environment.
2. One operator-designated Driver owns each change. Starts and handoffs
   for that change are operator-serialized. Two sessions that both observe no
   active run have not acquired a lock. Comments, assignees and refs only show
   a conflict that was already observed.
3. A dependent change may be specified before its prerequisite is integrated.
   Its implementation waits for the prerequisite's accepted integrated revision,
   not for a checked task or a closed issue.
4. Two changes that edit the same capability spec must reconcile that overlap
   before either merges. Record the source revision they were specified against.
   A later rebase does not silently redefine that baseline. A clean Git merge
   is not combined-system evidence.
5. One implementation writer per change. Parallelism is across changes, not
   across writers inside one change.

## Documentation and review

When the verified integrated parent explicitly selects charter-v1 approach
convergence, follow the bounded operator procedure. A change introducing a new
policy retains its inherited approach and candidate gates. After planning
review, freeze authority, exact approval in the selected mode, the local grant
and any qualified reviewer launch each keep their own boundary.
[Charter-v1 procedure](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md).

After exactly three authorized corrections, a separate operator decision may
name [one successor](../skills/software-development/openspec-delivery/references/delivery-policy.md#one-charter-amendment).
Use the verified integrated parent and current integration tip. Keep the old
approval with its original bytes. A new review can establish readiness only.

GitHub is the documentation and review surface. It is not the specification
system and not an execution lock.

- During an authorized new proposal, create or reuse one documentation issue
  under the explicitly selected proposal-time policy. Read it back and record
  its URL before plan approval. Offline or unauthorized drafts use a null link
  and remain pending. Later issue updates need separate authority. Link the
  OpenSpec change. Do not copy `tasks.md` into the issue or invent a ticket.
- Open a pull request only when the operator asks to review or integrate a
  frozen candidate. The review binds the exact commit, not the evolving request
  body. A changed candidate invalidates review.
- Closing an issue does not archive a change. Archiving a change does not close
  an issue unless that documentation write is separately authorized.
- Protected checks and a merge queue, where the project uses them, are
  repository settings. This package neither creates nor proves them. If they
  are missing, stop. Do not change protection to make a pull request mergeable.
- The helper's review and receipt commands cite a documentation issue URL when
  those evidence records are produced. That citation is not permission to
  specify, and it is not a reason to create an issue.

## Integration and completion

1. Run exact-candidate `finish-readiness` before offering protected finish.
   Verify native progress, promoted delta requirements and capability identity.
   Refresh against the current target and shared capability specs. Reconcile
   overlaps. Include implemented behavior, tests, specs and current visuals
   together.
2. Integrate only with explicit authority. Read back the exact result and the
   containing target revision. Squash or rebase mapping is unsupported by the
   packaged guard; do not weaken that check to force a merge style.
3. Run the required acceptance gates on a named integrated revision. Retain the
   commands, environment, exit statuses and output. Failure blocks completion
   and needs an explicit repair or revert decision. Never replay an already
   merged implementation.
4. After successful integrated verification, commit the factual receipt and
   archive the change. Do not reapply delta specs that are already in current
   specs. A receipt names completed verification. It does not predict the merge
   of the commit that contains it.
5. Under finish authority, verify issue acceptance/closure and retire clean dedicated
   worktrees automatically unless the operator retains them. Stop at the authorized
   change. No next change, release or branch deletion is implied.

Planning permission ends at the requested artifacts and the bounded proposal-time
issue write when explicitly selected by project policy. Approval of a plan is not
permission to implement, commit, open a pull request or merge.

### Optional UI and external acceptance

When UI acceptance is declared, test the exact candidate on a loopback URL
and retain try-out and role/accessibility-name interaction results. Use the
`ui` decision for `LOCAL_UI_ACCEPTANCE_PENDING`, `PREVIEW_AUTHORITY_PENDING`
and `PREVIEW_REVIEW_PENDING`. A deploy preview has its own approval and
operator review before protected merge. Local acceptance and local execution
authority stop at their respective boundaries.

For any paid or external test, tunnel, deploy preview or app trigger, submit a
single-run card that binds the exact candidate, target, test scope, data,
expected cost or credits and run count. Use only the approved built artifact
for a tunnel or preview, with source, credentials, live data and account actions
outside the exposure. Reserve the separate grant before activation. Tear down
the tunnel immediately on success or failure and retain the cleanup. A retry
requires a new grant. Before any separately authorized push, verify the trigger
inventory and obtain additional consent for any external app run. Vendor
defaults do not authorize runs or retries. [External and UI request schemas](../skills/software-development/openspec-delivery/references/operator-workflow.md#discovery-external-verification-and-optional-ui-acceptance).

## Metadata and vault views

Follow [OpenSpec metadata and Obsidian](openspec-metadata.md) for identity-only
YAML frontmatter, one stable `github_issue` on the proposal, validation commands
and same-files vault integration. No PR list or progress properties are stored.
Metadata stays covered by the plan digest; corrections after approval require
reapproval. Archive moves retain the change identity. Current specs use their
capability identity, not the originating change. A Dataview dashboard is a view,
not another task authority or proof of client filesystem synchronization.

## Guard

The [delivery runtime](../skills/software-development/openspec-delivery/references/guard.md#delivery-runtime)
exposes read-only policy, preflight, workspace reconciliation, handover, status,
decision and finish readiness. The preflight subcommand reports P1–P8 observations
and missing or drifted evidence without starting a reviewer probe. For a selected change,
the [next router](../skills/software-development/openspec-next/references/routing.md)
returns the versioned status and advisory next action from retained observations.
Use the exact blocker to reconcile a changed candidate, missing review, unmet
authority or current-spec promotion. A ready status leaves protected publication
subject to the separate named finish grant.

`/openspec-delivery` ships the read-only package-relative `scripts/change-guard.mjs`
helper. Its [guard](../skills/software-development/openspec-delivery/references/guard.md),
[integration](../skills/software-development/openspec-delivery/references/integration.md)
and [recovery](../skills/software-development/openspec-delivery/references/operator-workflow.md#recovery)
references own the commands and recovery table.

The helper validates committed identities, plan continuity, review binding and
receipt structure. It does not authenticate a reviewer, discover every required
gate, execute tests, call GitHub, acquire a lock or authorize a write. Full
object IDs must already be local. Independent clones are supported. Preserve
dirty work and uncertain API outcomes. Read back before retrying a write.

The packaged Git environment contract governs allowlisted paths, explicit
config selectors, protected object topology and Windows path handling.
[Git child environment](../skills/software-development/openspec-delivery/references/workspace.md#git-environment).

The separate `references/integration.md#lossless-evidence-retention` and
`scripts/evidence-retention.mjs` pair is local representation support, not a Git
helper or runtime lifecycle validator. Ship both complete in well-known output,
skill/plugin ZIPs and native copies. Stored/original hashes, wrapper round-trips,
archive identity and source/claim completeness belong in factual closure review;
structural or synthetic procedure assertions cannot authenticate that review.
Evidence-only additions, checkbox-only progress and covered planning-text drift
are distinct. An owner plan may be absent from a lagging target; incomplete
authorized bootstrap is not implementation. Plan drift requires separately
approved recovery. `--plan` equal to `--head` computes identity only, granting
neither approval nor commit authority nor restriction/correction-budget reset.

## Optional exclusive worker runtime

When explicitly selected, the exclusive worker route uses a qualified
external sub-worker and a fresh independent Direct-CLI reviewer.
`openspec-next` resolves the full change and registered workspace and hands
the held restrictions to delivery. Inspection reads original-attempt evidence
and reports its state. The Driver uses sealed settlement and exact
post-worker scope to decide whether to prepare the candidate, then requires
exact-SHA executable gates and independent review with a sealed single-run
session binding. A Task-Guided successor
needs the predecessor's accepted evidence. Goal-First uses its exact Goal
Contract and single outcome. Missing qualification, uncertain ownership or
stale evidence keeps the boundary closed. Exact approval and the bounded
local grant govern delivery. A verified adopting parent can select bounded
contained reviews. Finish requires its own authorized invocation.
Where the verified parent adopts the new attempt rules, Goal-First defaults
to 30 minutes subject to the exact override and a tighter grant. One
productive supervisor timeout may continue only after original settlement
and independent verification of preserved, in-scope progress.
[Qualification, setup and operator recovery](worker-runtime.md).

## Packages

| Plugin | Skills |
| --- | --- |
| `openspec-development` | `/openspec-delivery`, `/openspec-next`, `/git-commit-message`, `/capability-wireframes` |
| `autonomous-orchestration` | `/autonomous-implementation-review` |
| `delivery-operations` | `release-train-supervisor`, `wiki-delivery-sync` |
| `intent-driven-testing` | `openspec-spec-as-source`, `test-driven-development` |

Orchestration is optional. It requires the workflow plugin, explicit role and
model configuration, and a supported host. Package installation does not create
those roles.

Intent-driven testing is optional and requires explicit project adoption. Its executable Gherkin helpers do not change this repository's own specifications or tests.

[Delivery operations](delivery-operations.md) is a separate opt-in for authorized
Supervisor handoff, read-only wave planning and evidence-bound Markdown wiki maintenance.
An adopting project can use the explicit Supervisor `wave-train` entrypoint with
verified wiki context and its own revocable grant. Plain Supervisor resume is manual. It adds no
OpenSpec workflow or orchestration prerequisite. Tasks and delivery evidence
stay with native OpenSpec.

The integrated plan parent governs Direct-CLI review proof. This repository
adopts receipt-only for future plans based on the adopting integrated parent.
Whole-file read remains the default on parents without a proof marker. Sealed
proof carries the exact reviewed revision through finish and archive replay. See
[Direct-CLI independent review](claude-reviewer.md).

An authorized [read-only worktree review](claude-reviewer.md) can return a
structured receipt for a clean exact candidate. Protected finish continues
to require the integrated parent's review admission and replay evidence. The
[single-change archive helper](../skills/software-development/openspec-delivery/references/integration.md#single-change-archive)
detects already-promoted deltas, stamps identity on newly promoted current
specs and runs strict OpenSpec and issue-metadata validation.

New runs separate standalone config, per-change state and cache. Finish
quarantines settled scratch. Prune uses verified shipment, age and Git activity.
[Records and scratch retention](openspec-operator-runbook.md#records-and-scratch-retention)

Current source versions are delivery 1.34.4 and `openspec-next` 0.11.6 in
`openspec-development` 1.34.4, and core skill 0.44.6 in
`autonomous-orchestration` 1.34.6. The `delivery-operations` bundle is 1.73.1,
Supervisor is 1.40.1, and wiki sync is 1.52.1. Herdr Core Drivers and rotated
Supervisors use a directly rendered interactive agent and verified space
routing on supported hosts. Claim-enabled wiki projects use
the [brief custody procedure](delivery-operations.md#claim-and-renew-wiki-briefs)
before publication. OpenSpec task and phase authority retain their own gates.
Use [private patrol and pipeline previews](delivery-operations.md#watchdog-and-pipeline-previews) only under separate grants. Publish configuration changes between waves. Approve effective policy and template changes separately before starting a new wave.
The [wiki bootstrap and upgrade prompts](delivery-operations.md#bootstrap-a-new-delivery-wiki)
use the installed package for offline baseline previews and require separate
authorization for vault and target-repository writes. Optional workspace setup
follows the same [vault and product confirmation boundaries](delivery-operations.md#bootstrap-a-new-delivery-wiki).

The delivery PR watcher can settle required checks or use `--settle-all` to
wait for optional active checks at the same head. Review operators with held
token-budget authority can use `--admit` to author and check the admission in
one offline command. [PR watch](../skills/software-development/openspec-delivery/references/guard.md#bounded-driver-observations), [Review admission](claude-reviewer.md#prepare-and-launch).
Representation support adds no upstream workflow, runtime dependency or
installation route. Package availability/byte checks do not establish account
sync, host execution, native client discovery, Desktop acceptance or scanner approval.

For an adopting integrated parent, select the installed Direct-CLI reviewer and bind exact phase authority, packet evidence and offline replay. Earlier parents use their original pinned verifier. [Reviewer setup](claude-reviewer.md)

[Review authority and configured harness](openspec-review-configuration.md).

Complete copies and generated packages preserve delivery's policy/task-authoring
references, `scripts/delivery-policy.mjs`, `scripts/delegated-delivery.mjs`,
`scripts/finish-trigger-credits.mjs` and `scripts/pr-fix-lineage.mjs`, plus orchestration's
`references/worker-handoff.md`, `scripts/orchestration-core.mjs`,
`scripts/worker-handoff.mjs`,
`references/terminal-adapters.md`, `scripts/terminal-adapters.mjs`,
`scripts/run-implementer.mjs`, its runtime helpers and `scripts/review-preflight.mjs`.
The terminal-adapters reference includes profile preparation.
The handoff pair is required portable support; it does not qualify a client or
replace protected publication, independent review or delivery acceptance.

## Verification

Changes to required skills or their prerequisite relationships, CLI/runtime
versions, companion dependencies or supported installation routes include the
affected current documentation updates in the same change, before completion,
not a follow-up. The author assesses and updates inventories, required/optional
distinctions, commands, version/source pins, host prerequisites,
installation/enablement/update/removal guidance, verification steps, counts and
cross-links. The reviewer compares the resulting prerequisites/dependencies with
the instructions and actual gate/probe evidence; stale, missing or contradictory
affected guidance blocks completion before integration/publication. Rerun
affected verification after the final edit. See the
[maintenance contract](openspec-installation.md#keep-prerequisites-and-instructions-in-the-same-change).
This is an author/reviewer obligation, not automated enforcement. Do not rewrite
archived plans/evidence or infer uninstall/installed-profile modification
authority from a prerequisite removal; retain backup, collision and scanner
boundaries.

Run `npm test` and `npm run build`. Tests cover Git fixtures, package inventories
and native-copy collision safety. Artifact validation does not prove model
execution, protected integration or deployment acceptance. Publication, live
issues, protection settings and installed profiles need separate authorization.

For Git environment hardening, also run the focused command in the
[environment contract](../skills/software-development/openspec-delivery/references/workspace.md#git-environment)
on native Linux, macOS and Windows and retain each platform's actual command/results.
WSL is Linux evidence, not native Windows evidence; case simulations and scratch
plugin validation are supplementary. Missing native results block hardening
completion. Require the unchanged trusted scanner's negative controls and safe
community verdicts for all nine complete packages, followed by independent review
of the exact candidate. Do not replace retained failures with prototype results.

## References

Local authority is defined above, not attributed to upstream:

- [OpenSpec skill actions by host](#lifecycle-picture) for the direct-directory Claude Code and Hermes routes and Codex skill mentions.
- [OpenSpec verification skill](https://github.com/Fission-AI/OpenSpec/blob/4f28a56a994ddbcdd647c1639036ab8c8b6d62a6/skills/openspec-verify-change/SKILL.md)
- [OpenSpec configuration](https://github.com/Fission-AI/OpenSpec/blob/4f28a56a994ddbcdd647c1639036ab8c8b6d62a6/docs/customization.md)

## Exact revision gate bundles

For an authorized gate capture, the delivery runtime can run the declared full
set in separate temporary clones and scratch homes at the exact revision, or
fall back to the complete sequential route when parallel preparation cannot be
proved. Retain the sealed bundle and its file hash for acceptance. A failed or
incomplete result does not pass. Under the adopting integrated policy, a direct
native checkbox-only child may retain the verified parent bundle and run the
strict OpenSpec and issue-required metadata checks on the exact child; finish
readiness verifies both identities and the task-completion proof. Other changes
require the full exact-child gates. See the delivery runtime reference for
inputs and the separate authority boundary.

## Downstream Intent-Driven planning

This distribution uses `spec-driven`. A downstream project adopting the
optional external Intent-Driven schema can select the delivery custody
convention in its integrated contributor contract with
`<!-- openspec-intent-adr: staged-v1 -->` and bounded low-touch inventory.
For later plans, the native schema is selected with a literal
`schema: intent-driven` in project config or change metadata. An explicit
change selection takes precedence. Earlier plans keep their pinned behavior.

Work through proposal, specs and design, the staged ADR review manifest
`openspec/changes/<change>/adr.md`, and native tasks. Confine planning edits to
the change directory. Bind the manifest bytes into the inventory, digest and
approach packet. An unattended proposal stops when the proposal rules require
interactive work, for example `Must use grill-me skill`. Complete that step
with the operator in an attended planning session.

After freeze and approval, use the scoped execution grant to materialize
approved decisions under `adr/`. Retain the existing accepted files and
validate the `Supersedes:` graph. Each new record must match one frozen
decision with changes limited to numbering, slug, acceptance status and date.
Finish reconciles every approved decision against exactly one accepted file.
If parallel work changes the numbered ledger, reconcile the approved base and
sequence through the applicable exact-revision workflow.

See the [installation requirements](openspec-installation.md#optional-intent-driven-schema)
and the [portable ADR and design guidance](../skills/software-development/openspec-delivery/references/delivery-policy.md#intent-driven-adrs-and-design-evidence).

[Project pipelines](delivery-operations.md#bounded-project-pipelines) preserve Driver-only Git and task custody. Revalidate the exact approved candidate after corrections and keep protected finish separate.

## Repository planning and approval

- `docs/openspec-workflow.md` is the SDLC for this distribution. Installing skills does not select that workflow for another project or transfer its records. Native `tasks.md` is the sole mutable task authority. GitHub issues and pull requests document and review; they are not a second task list. Do not invent a ticket or prospective merge evidence. Post-merge receipts remain Git-tracked when integration is authorized.
- For new changes, apply the naming procedure in `skills/software-development/openspec-delivery/references/workspace.md#change-names-and-branches` before invoking `openspec new change`. A short `/openspec-propose <slug>` automatically uses `scripts/change-name.mjs` from that package to generate `<slug>-<lowercase-ulid>` once. When supplied an explicitly pre-minted full name from a verified Change Brief, validate it, check for active/archived collisions, and use it unchanged. Reuse the full name for the directory, evidence and authorized `change/<full-name>` branch. Resolve existing changes before resuming; ask on ambiguity. Never rename existing changes or mint another suffix for an issue, branch, handoff or retry. This is project policy, not a patched upstream skill. Naming alone grants no writes; an authorized new proposal follows the workspace policy before scaffolding.
- This project selects the short-invocation contract in `openspec-delivery`. Under the verified policy, `/openspec-next` or `/openspec-delivery <name>` authorizes setup/bootstrap and the approved local outcome or eligible Task-Guided group through executable gates, exact-candidate independent review, Driver-only task updates and autonomous local commits with batch previews. Require matching approval and a separate bounded local grant; retain narrower operator restrictions on `next`. `/openspec-next inspect` reads state only. After exact-candidate finish readiness, `/openspec-delivery finish <name>` separately authorizes that candidate's branch publication, protected implementation/record-only closure PRs, integrated gates, receipt/archive, acceptance-bound issue closure and clean dedicated workspace retirement. No direct target push, force, bypass, branch deletion, release or next change is implied. Check live triggers before each authorized publication or integration event. Paid and external runs, retries, tunnels and deploy previews require distinct single-run grants, subject only to the [integrated low-touch exceptions](openspec-review-configuration.md#repository-review-and-spend-policy). Authorized new proposals prepare an isolated workspace after naming and before native scaffolding. Planning ends at its own authority boundary.
- For later changes whose verified integrated plan parent selects `propose-to-freeze`, an authorized short proposal can reach one validated plan-only commit and an exact approval card. Retain draft-only and no-commit limits. Bind immediate approval and bounded local execution as separate records. Use the [operator runbook](openspec-operator-runbook.md) for bounded exact-head finish waits, retained restrictions and pending cleanup. Post-release sync requires separate authorization in the selected client or profile.
- This repository selects `propose-to-finish-ready` for later changes whose verified integrated parent contains that marker: seal the authorized brief before planning, require strict validation and accepted charter review, then verify the exact frozen Goal Contract against that brief and its remaining ceilings before issuing local approval and grant. Earlier plans retain their original selected policy. A content-bound Goal-First approval can survive a verified clean rebase only when its covered content and policy markers match; legacy approvals remain SHA-bound. Candidate, gate, review and finish evidence always bind exact revisions.
- Require complete matching planning review, exact approval in the selected mode, finite budgets and declared stops. Apply pre-execution-review, charter-v1 approach convergence and continuous-goal per [delivery policy](../skills/software-development/openspec-delivery/references/delivery-policy.md).
- Goal-First specifies one native local outcome checkbox, the approved scope, hard invariants, exclusions, adaptable legacy assumptions, gates and authority. For Task-Guided, author and review the fewest tasks preserving the complete outcome, tests/documentation and necessary dependency, authority, ownership, safety or independently verifiable boundaries. Follow `openspec-delivery/references/delivery-policy.md#minimum-outcome-task-authoring` and preserve approved frozen plans. The Operator is the human decision-maker; the optional Supervisor coordinates Drivers; each isolated Driver owns planning, source, tests, documentation, Git and task progress; the independent Reviewer is fresh, read-only and separate. The exclusive worker runtime remains an opt-in sub-worker route with its existing qualification and custody. Routine in-scope corrections consume retained budgets. Recheck alignment at each boundary, stop on material drift and obtain fresh approval for changed covered planning identity or authority.
- Native OpenSpec Markdown uses the identity-only frontmatter contract in `docs/openspec-metadata.md`. Proposal-time issue creation/reuse is part of explicitly authorized new proposals, before approval; record one verified `github_issue` on the proposal, not PR metadata. Offline or unauthorized drafts use null and remain pending. Metadata migration alone never creates tickets. Keep metadata inside the plan digest and preserve identity across archive moves. Current specs do not inherit change identity.
- The staged ADR marker is prospective and applies to Intent-Driven plans whose integrated parent selects it alongside bounded inventory. This distribution's own schema remains `spec-driven`. The [workflow](openspec-workflow.md#downstream-intent-driven-planning) covers the staged manifest and one-to-one finish reconciliation.
- Refer to changes in tickets and other documents by full change name (including the existing ULID), not a moving active/archive path. Resolve the current location for tool use; active-only helpers do not imply archive lookup. Package-relative links are safe only when both endpoints move together. Published commit permalinks may supplement identity; never invent or publish a revision merely to obtain a link.

## Delivery implementation boundaries

- Planning and preflight validate explicit [repo-local companions](../skills/software-development/openspec-delivery/references/delivery-policy.md#skill-specialization) offline. The [merge-risk assessment](../skills/software-development/openspec-delivery/references/integration.md#advisory-merge-risk) describes supplied observations only. Neither changes project authority.

- Candidate CLI and MCP harnesses require a verified standalone detached clone before and after invocation.
- Gate capture validates repository-relative selectors before starting a command or writing evidence. Authorized promotion stamps new current specs from committed delta provenance before metadata validation.
- On Windows, normalize Git-reported path spelling before comparing clone identities and verify evidence ownership with native ACLs. Run repository npm and OpenSpec gates through their native shims with bounded arguments.
- Delivery owns admission of the exact independent review result, proof provenance through receipt replay and integrated phase and spend authority. Share role discovery, Pi release inventory, setup and qualification checks with orchestration. Pi trial authority covers the fixed synthetic packet through the pinned host Hermes proxy xAI OAuth socket. Real review requires matching offline and live qualification. Retain the original Claude bindings for frozen runs.
- GitHub issues and pull requests are documentation and review records. A project may explicitly include one issue in an authorized new proposal; otherwise require `/openspec-delivery document <name>`. PRs and later issue updates need separate authority. A new issue uses the risk-focused body in `openspec-delivery/references/operator-workflow.md#documentation-issue`; read it back and bind its stable URL before plan approval. It is not an admission lock, not the task list, and not an ISO/IEC 27001 certificate. Identity frontmatter never duplicates progress or PR state and remains hashed. The full OpenSpec change name is the identity; documentation reuses it without generating another suffix.
- Projects selecting the naming convention generate `<slug>-<lowercase-ulid>` once before proposal scaffolding, using the packaged naming helper. The authorized branch is `change/<full-name>` through specification, implementation and review. Existing names remain valid and unchanged; short-name ambiguity requires operator selection. Naming is not a lock, branch permission, or a substitute for spec reconciliation. Do not fork or modify installed OpenSpec adapters.
- `openspec-delivery` owns the Git and progress boundary. Its read-only guard checks committed planning, candidate and evidence inputs. A selected exclusive runtime owns the atomic host claim and physical role reservation. Delivery rechecks original settlement, sealed output scope, exact gates and the paired independent reviewer before acceptance or ordered advancement. Otherwise the operator serializes starts and handoffs per change. Independent changes may run in separate checkouts. Overlapping capability specs require explicit reconciliation.
- `openspec-delivery/references/delivery-policy.md` and `scripts/delivery-policy.mjs` own integrated-parent selection, declared contributor-contract alignment, selected approach-review gating, group continuation and once-only native-task worker continuation decisions. `change-guard.mjs` also owns complete draft/committed planning inventories and integrated-parent context. `openspec-next` delegates these gates; single-group remains the default unless the integrated parent selected continuous-goal. Worker evidence first passes orchestration's artifact admission; the Driver decides acceptance for direct execution; a selected sub-worker does not. Helpers check observations, not operator authenticity or remote state. Unintegrated contract edits are inert for their own change through integration.
- `openspec-delivery/scripts/delivery-preflight.mjs` owns shared planning-inventory and operator preflight helpers; it grants no authority. `openspec-delivery/scripts/delivery-cli.mjs` exposes preflight, workspace, decision, deterministic status, sealed handover and exact-candidate finish readiness. Goal-First requires verified integrated opt-in and exact contract approval plus a local grant. Task-Guided keeps exact-plan approval, ordered dependencies and retained restrictions. `openspec-next/scripts/next.mjs` routes to those observations without writes. Declared local UI gates bind loopback and accessible-name evidence to the exact candidate. External verification, preview, tunnel and app-trigger reservations require distinct single-run grants.
- `delivery-evaluation.mjs` checks supplied review, worker and finish evidence. `operator-planning.mjs` checks approval summaries, native task syntax and companion edits. The CLI, protected finish and preflight retain evidence reads and Git operations.
- The workspace module owns guarded checkout inspection, with stable re-exports from the evidence guard. The status module owns package, script, review-estimate and Hermes feasibility checks, with stable re-exports from delivery preflight.
- Its Git evidence-guard/workspace helpers share the package-local `scripts/git-environment.mjs` constructor and `references/workspace.md#git-environment` contract: name-only override refusal, explicit value allowlist, preserved global/system selectors and fixed Git controls. Configuration remains trusted, not sandboxed. Ship the complete support files; retain native-platform completion blockers instead of substituting case simulations or package validation.
- `openspec-delivery/references/integration.md#lossless-evidence-retention`, `scripts/evidence-retention.mjs` and `scripts/evidence-cli.mjs` own lossless representation, authorized exact-SHA gate capture and offline readback assertions. Preserve complete packages in distributions and copies. Review admission, retry budgets and actual publication authority remain orchestrator obligations.
- Direct-edit readiness and custody preserve checkbox-child and reviewed PR-fix provenance through the same independent review and gate checks. PR watch remains read-only. Its `--settle-all` mode reports all active checks and unresolved threads at the exact head. Authorized pre-PR local hooks retain their exact command capture.
- The promoted-spec identity command stamps newly created current specs before metadata validation. Existing invalid headers stop the command. Record-only closure retains its existing archive and receipt checks.
- Under the verified adopting parent, the planning inventory includes safe custom schema paths and preserves reserved exclusions. Delivery owns exact task-completion parent/child proof, separately sealed child gates, local harness invocation and protected standing trigger admission. Keep the inventory, low-touch policy and harness result contracts identical in both independently distributable packages.
- Native Windows freeze resolves planning outputs inside the bound change directory and matches their POSIX inventory keys. Preserve exact validated hashes, modes and artifact membership.

- For an integrated parent selecting staged ADR custody, `openspec-delivery/scripts/adr-guard.mjs`
owns confinement of Intent-Driven planning, committed numbered ADR custody and
one-to-one finish reconciliation. The shared inventory and reviewer export both
bind the staged manifest. The portable design guidance lives in
`openspec-delivery/references/delivery-policy.md`.

### Recovery at an exhausted limit

Use [operator recovery](openspec-operator-runbook.md#operator-recovery) only after
the separate policy revision is integrated and independently accepted.
Review endorsements grant no authority. A conditional freeze retains the exact
findings and requires explicit approval and a matching bounded grant. Automatic
brief continuation remains unavailable while any disposition is open.
