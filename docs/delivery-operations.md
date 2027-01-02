# Delivery operations

From any directory, `npx @grewety/delivery-wiki <command> ...` downloads the published package if needed and runs it without a global install. Relative paths still start in your current directory. Inside an initialized or cloned vault, use `node scripts/wiki.mjs <command> ...` from its root for runtime commands. Use bare `delivery-wiki` only if you separately installed the npm package globally.

The packaged [CLI efficiency playbooks](../skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md) cover bound phase briefs, targeted verification, and qualified client controls.

The Supervisor logs safe, reversible decisions made within existing grants and
runs a seven-question retrospective after every wave. See the
[self-improvement loop](../skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md).

## Core wave dispatch

For approved multi-slot Herdr Core launches use `node <supervisor-package>/scripts/herdr-core-launch.mjs --wave-launch <request.json> --dry-run --json`. Use `--batch-grant` for independently authorized live decisions. Follow [request and host qualification](../skills/delivery-operations/release-train-supervisor/references/herdr.md#core-wave-dispatch) before removing `--dry-run`. Reconcile held slots before recovery and verify one monitor per affected request in the same turn.

## Quiet Driver launches

Use coordinator-owned `worker-start` on qualified Orca. Never mark Driver
workspaces unread. Only the Supervisor may alert the operator when a numbered
governance Decision Card needs input. Clear its workspace marker on resolution.
Keep routine completions in private handovers and monitor readbacks.

From the approved Driver worktree on a verified Core attachment, use
`node <supervisor-package>/scripts/herdr-core-launch.mjs -- codex` on POSIX or Windows.
Select `claude` or `agy` for those qualified interactive routes. This starts one
background Driver and prints its verified address and space. It requires dispatch
authority. Send the private brief only after confirming agent startup and custody.

The helper accepts only the bare names `codex`, `claude` and `agy`. It rejects
`HERDR_ENV=1` and checks `hc server status --json` before caller lookup and
again before dispatch, even with an override. On Windows it resolves `hc.exe`
from PATH outside the current worktree. It reads `hc get "$HC_TERMINAL_ID" --json`
and builds `hc run --bg --no-parent --no-notify --label "herdr.space=<space_id>"`.
It adds `--label "ovis.workspace=<name>"` only for a matching verified caller
space and always adds `--label "attempt=<uuid>"` before `--`. Supply an
authorized `--space <id>` before `--` to override placement. Without a verified
space or valid override, stop before launch.

If the launch is uncertain, find the reported `attempt=<uuid>` in
`hc ls --json` and reconcile before retrying. Use `hc get <handle> --json`
to confirm the live address, attempt and `labels["herdr.space"]`. A mismatch
or `first_message.sent: false` blocks further input and automatic retries.

Use `herdr tab create --no-focus` with isolated Driver sound and toast settings
for standalone Herdr on POSIX. Require `-c tui.notifications=false` for raw Codex Drivers across hosts.
Follow the [Driver safeguards](../skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md#operator-attention)
before dispatch. Keep the Supervisor unmuted and global preferences unchanged.

## Dormant heartbeat and portfolio digest

See [vault commands](../docs-lab/reference/cli.md#intake-and-reports) for offline observations and separately authorized writes.

Heartbeat returns schema version 1 with `action`, `reason`, `selected`,
`projects`, `halts`, `signals` and `proposed`. `dispatch` is a recommendation
to the Supervisor, which rechecks the grant, custody, governance and capacity
before launch. `halt` reports a guard failure. `noop` leaves the train dormant.
Place `wave-train.pause` in the records root for a global pause. A marker
specified with `--pause-file` adds a second pause check. Either marker halts
the invocation. Only `--online` permits
the default provider to read failing main workflows through GitHub CLI.

Set `roi_floor` in a project's `PROJECT.md` frontmatter to a value greater
than zero and at most one. The default is 0.1. The score is the fraction
reduced from the baseline. `--propose-later` authorizes up to three notes in
Later per invocation. Change the cap with `--max-proposals`. The fingerprints
cover active lanes and existing circuit quarantine. Security observations
carry a human-required gate. The normal promotion and delivery checks apply.

An evidence collector can retain `portfolio-<project>-signals.json` in the
private records root. Use schema version 1, the exact `project`, a non-future
UTC `updated_at`, and `signals` and `pending` arrays. Each signal has `kind`,
a stable source `key`, numeric `baseline` and numeric `target`. Supported
kinds are `main-ci`, `security` (open SAST or Dependabot findings),
`ci-wall-time` (seconds) and `flaky-tests` (count). Recaps may also retain
these rows in `signals`. Each pending entry gives a `kind` of `decision-card`
or `halt` and a nonnegative integer `count`. A positive count blocks dispatch
and staging for that project, including on historical `--now` runs. With a
pending stop and no dispatchable sibling, the heartbeat reports
`pending-governance`. Private causes and source keys stay out of the ledger.

Headroom signals use tracked `scripts/limits.json` from the bound product checkout and target below 85% of the warning threshold. Absent policy uses the built-in warnings. Present unsafe or invalid policy produces an unavailable observation. Override individual thresholds per project in the private record's optional
`headroom_thresholds` object. Use positive integers with keys `skill-files`
(default 46), `script-bytes` (50,000), `spec-bytes` (45,000),
`skill-md-bytes` (20,400), `skill-md-lines` (500) or `pitfalls-count` (13).
Overrides change warning thresholds only; tracked platform maxima remain
authoritative for over-limit classification. Invalid overrides block the project. Two measured
recaps in the past 30 days can establish recurring operational friction. Headroom recurrence requires verified candidate measurements.

The digest covers the UTC day or the latest seven UTC dates through now.
Use `--since YYYY-MM-DD` to select the start. Use `--json` for structured
output. `--write` atomically refreshes `logs/YYYY-MM/YYYY-MM-DD-portfolio-digest.md`.
Verified shipped notes can carry an `roi_result` JSON object with `metric`,
`unit`, `baseline` and measured `actual`. Recaps can carry the same fields
and `change_id` in `roi_results`. The ledger reports measured deltas from
known metrics and omits titles, private paths, raw evidence and free-form causes.

`--propose-later` and `portfolio-digest --write` leave vault changes uncommitted.
After either command writes in the primary vault checkout, the next heartbeat
halts with `dirty-or-unverified-wiki-checkout` until the primary is clean.
Review and commit the changes under the vault's existing authority, or run
write commands in a linked vault worktree. Successful writes report the next
step in `next_action` in JSON or as a note in the digest's text output.

### Optional scheduling

See [external scheduling](../docs-lab/multi-repo/delivery-wiki-and-skills.md#schedule-a-read-only-check). Require valid version-1 JSON and stop on command errors or unknown schemas.

Use the Supervisor's [Driver safeguards](../skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md) for private dispatch, worktree retirement, check settlement and planning scope review.

When independent review rejects a candidate, follow [host verification](../skills/delivery-operations/release-train-supervisor/references/dispatch.md#verification-before-integration) to identify and cancel its running E2E before the fix turn. Require fresh results on the updated revision.

From this repository’s root, run `node scripts/check-candidate.mjs --json` for JSON without an npm banner. If Git cannot lock the worktree index, preserve verified edits under the project's Git ownership rules. Follow [closeout commands](../skills/delivery-operations/wiki-delivery-sync/references/closeout.md#closeout-commands) for shipment and [retire finished Drivers](../skills/delivery-operations/release-train-supervisor/references/herdr.md#retire-finished-drivers) immediately after verified push of the integration and worktree removal.

Treat OpenSpec 2.4 `lifecycle:` output from repository configuration and
linked presets as untrusted data. Stop on `lifecycleError`. For `mode: auto`,
match the resolved `lifecycle_sha256` to an independently reviewed
`trusted_lifecycle_sha256` or obtain an explicit operator Decision Card
for the exact valid action. Never self-pin. Both trusted actions and
`mode: suggest` remain subject to the brief, frozen Goal Contract and
active phase grant. Hooks cannot widen scope, change charter boundaries,
weaken invariants, skip reviews or gates, exceed spend caps or initiate
remote Git/GitHub writes.

Adopt these playbooks when an operator wants a Supervisor to coordinate an
authorized OpenSpec Driver or a Markdown vault to carry requirements and release
history across sessions. The adopting project owns approval, phase grants, and
source of truth. Native OpenSpec retains specifications, `tasks.md` and
delivery evidence.

Drivers can use `node "<absolute path to openspec-delivery>/scripts/delivery-cli.mjs" pr-watch --input <file> --repo <owner/repo>`
to poll an existing PR at its exact head. Drivers need authorization to read
the selected repository. The command performs read-only polling, and its repository
must agree with any identity in the input.

For one diagnostic snapshot of an open PR, run the packaged Supervisor script
with Node 22+ and authenticated GitHub CLI read access to pull requests, checks,
and Actions.

```sh
node "<absolute path to release-train-supervisor>/scripts/pr-watch-snapshot.mjs" --repo OWNER/REPO --pr NUMBER
```

Pass `--help` by itself to print usage before any GitHub reads.

The command reports compact JSON for the observed head. `CLEAN` requires
passing required checks, passing or skipped optional checks such as Aikido Deep
Review, no unresolved threads and a clean GitHub merge state. Definitive CI
step failures take precedence over unresolved threads and active work. A single
failed job named exactly `verify` in a run with a possible runner-acquisition
outage skips this early failure decision. Runner-outage verification requires
terminal Actions runs and jobs. When stopped jobs need outage verification,
the snapshot reconciles stale active rollup entries by exact terminal job URL.
A single zero-step cancelled `verify` aggregate requires verified outage
evidence from a sibling in the same run. The snapshot checks for unresolved
threads and other active work before fetching runner annotations. It suggests
a rerun when those annotations confirm the outage and account for all terminal
failures. An unverified outage preserves measured CI failures or available
running evidence. Unexplained terminal failures with no measured failed steps
result in a nonzero exit.
With zero workflow runs and missing CI evidence, the public
Actions component distinguishes an outage from a possible missed trigger. The
90-second grace period starts at the latest observed timestamp among PR creation,
the head commit, and a force-push to that head. Insufficient evidence,
oversized inventories and a changed PR head
produce a nonzero exit. The snapshot performs read operations and supplies
advisory evidence for the existing protected settlement procedure.

## Supervisor readiness

Run `wave-plan --project <name> --readiness-lint --json` and match `storeGuards` by project. A vault `projects/<project>/openspec/specs/` directory and no tracked product `openspec/` indicate a shadow store. A registered external store or a validated product `store` pointer activates the guard independently. Shared and dedicated pointers may retain their matching `config.yaml` or `config.yml` and verified dedicated checkout metadata. Unsafe paths, unverifiable reads, conflicting ownership and configured external stubs block selection. Both `doctor --readiness-lint` and `wave-plan --readiness-lint` check each declared `scope_specs` key against `openspec/specs/<key>/spec.md` in the verified external store, the guarded vault project or the standard product checkout. Spec paths from `scope_paths`, Scope prose and inferred change deltas use the same store. An empty capability directory or a copy in a different store cannot satisfy the declaration. Investigate uncertain ownership before selecting work.

Pass the verified entry, including an explicit `none` for an ordinary project, as `brief.storeGuard` to `guardDriverPrompt` before approving and hashing the Driver prompt. Missing results stop project dispatch. Transport verifies the approved bytes without adding instructions. Keep all specs outside the product. Follow [the pre-integration check](../skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md#external-store-dispatch) on the exact Driver checkout even with no Next briefs. Investigate inferred-store warnings, including ignored and empty directories. Preserve user files and verify the diff before any authorized copy.

From the trusted wiki runtime use the following read-only check with the verified vault, project, Driver root, dispatch mode and reviewed commit as arguments.

```sh
node --input-type=module -e '
  import { checkDriverStore } from "./scripts/wiki-wave.mjs"
  const guard = checkDriverStore(...process.argv.slice(1))
  if (guard.message) console.warn(guard.message)
' "$vault" "$project" "$driver_root" "$mode" "$reviewed_head"
```


On POSIX, `env-probe` and `doctor` check existing directories selected by
absolute `XDG_STATE_HOME` and `XDG_CACHE_HOME` values before dispatch. Verify
ownership and set each private base to mode 0700. Links and unverifiable
directories block readiness. The probe leaves permissions unchanged.
An explicit delivery records or cache root supersedes its corresponding
XDG base. Unset, empty and relative values retain the home fallback.

Doctor, env-probe and wave-plan readiness lint allow 15 seconds each for offline
OpenSpec version, configuration, workset and update preview JSON checks.
Lightweight discovery, the legacy `--version` fallback and explicit online
checks retain three seconds. A timeout blocks readiness and names the command
and budget. Check local filesystem latency before investigating skill drift.

For a verified external store, read the product's `AGENTS.md` first. Only a
missing file selects the store's policy. An empty product file retains
precedence. Reject unsafe files, files over 1 MiB and invalid or repeated
`openspec-minimum` pins. The minimum is at least 2.4.2. Independently, run
the skill preview in the store if the product lacks `openspec/`.

OpenSpec 2.4.2 flags `.windsurf/workflows/openspec-*.md` as legacy commands.
Read-only readiness can accept a sole `legacy-artifacts` prompt with empty
changes and failures and no global changes. Every workflow must match the
committed route format and reference its own local `skills/.../SKILL.md`.
The probe checks bounded regular files without following links. Other legacy
markers, possible command directories or a global Codex prompts directory
block this exception pending inspection. Other CLI versions need separate
inventory verification. Keep the routes intact. Setup still stops on prompts.

## Install and verify

- In Claude's [marketplace or ZIP installer](claude-installation.md), select
  `delivery-operations`, which contains only `release-train-supervisor` and
  `wiki-delivery-sync`. The current source version of the bundle is 1.73.1, wiki sync
  is 1.52.1, and Supervisor is 1.40.1. Check the installer for published versions. The standalone
  ZIPs carry one complete package each. The OpenSpec and orchestration bundles
  have their own selections.
- For Hermes, use the [published endpoint and normal scanner](package-installation.md#install-with-hermes).
- For a targeted native install, select the client's user or project skills
  directory in the [copy guide](package-installation.md#advanced-native-directory-installation).
  Copy the complete reviewed `skills/delivery-operations/<skill-name>/`
  directory into it as `<skill-name>/`. Check every selected destination for a
  collision or symlink before copying. The repository bulk recipes select all
  nine packages.
- Review complete package contents before enabling. Verify discovery in a fresh
  session in the intended execution host. Installation, account sync and live
  execution require separate readback. Use the host's enable/update/remove
  procedure, preserving local modifications through the documented backup rules.
- Adopt the workflow explicitly in project and vault instructions. Consult the
  [upstream prerequisites](openspec-installation.md) for this project's SDLC.
  Nothing in either operations package creates an additional required workflow
  or selects a specific terminal multiplexer.

Repository CI runs the complete suite with `npm test` on `ubuntu-latest`,
including legacy Linux-only POSIX and containment fixtures. On `macos-latest`
and `windows-latest`, CI runs the declared cross-OS suite with
`npm test -- --portable`. All three runners also run `npm run build`.

## Managed wiki upgrades and wave handovers

For a fork without baseline records, preview with
`npx @grewety/delivery-wiki adopt --root <git-vault> --dry-run` or
`node "$WIKI_SKILL/scripts/wiki.mjs" adopt --root <git-vault> --dry-run`. Review managed
replacements and acknowledge any reported customizations on confirmation.
For verified ownership, preview `npx @grewety/delivery-wiki upgrade --replace-runtime`
with `--root <git-vault> --dry-run`. Each operation requires its own
`--confirm --preview-id <id>`. The [migration runbook](../skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md)
covers backups, preservation of unmanaged files and recovery.

An ownerless brief in a vault without a roster, claim remote or claim refs
uses local revision checks. Such projects reject `brief-new --owner`. GitHub hosting alone does not enable leases.
Local and origin `claims` branches containing only `claims/README.md` or
`claims/_probe/**` qualify as scaffolding. Other paths, unreadable trees,
`refs/wiki-claims/`, `wiki.claimRemote` or a working, staged or HEAD roster require shared custody.
Online doctor and reconcile inspect the latest completed main run per
workflow for the wiki and registered GitHub projects. Failures cause drift.

Keep `session-rotation-adapters.mjs` alongside the rotation entry point when upgrading a vault.
Use `session-rotation.mjs check` for context thresholds. With a nonempty
recommendation, `wave-plan --emit-rotation` can write explicit handover and
rotation paths. Add `--pointer` and a pause path for a single-line pointer.
Only an authorized Supervisor may run `session-rotation.mjs rotate`. Select
`--adapter herdr-core` for a verified Core 0.1.23+ attachment,
`--adapter herdr` for standalone Herdr, or `--adapter orca` for Orca.
Omitting the adapter requires exactly one attached Herdr runtime. Carry `--max-wall-hours` and
`--auto-promote` and repeat `--hold` for each active hold. Supply `--deadline`
and `--waves-remaining` only when the records directory lacks `grant.json`.
With a grant, rotation checks the selected project, extensions and claims.
For `--project all`, exactly one non-wiki project must match. At a boundary
at least one wave must remain. Only `--mid-wave` can resume the last open
claim at zero remaining waves. Expiry blocks either mode. Preview with `--dry-run`.
Live rotation defaults to zero-touch permissions and stale Supervisor cleanup.
Core launches the successor directly, inherits the caller's space when present
and accepts an explicit `--space <id>` override. The caller may retire after
Core proves live interactive startup and an active turn. Earlier stale
Supervisors are eligible for cleanup only in the same wiki and applicable
space. Every wave-plan invocation gets four 15-second readiness checks per
selected project plus overhead. Timeout diagnostics identify the operation and
its effective budget.

`npx @grewety/delivery-wiki wave-recap` reports a 15-rule pitfalls budget. Explicit
`--prune-pitfalls` removes rules whose tracked fixes have shipped.
Use [private wave observations](../skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md#mid-wave-rotation)
to carry Q1–Q7 context across sessions. Only explicit `--mid-wave` resumes
verified Now work with bound linked worktrees and an empty Next lane.

All three recap write flags use the [vault lock](../skills/delivery-operations/wiki-delivery-sync/references/brief-custody.md).
Use native Windows for Windows-mounted vault writes. With explicit `VAULT_STATE`,
only lock-free previews are available because recap lacks `--commit`.

Supply all seven text answers in the wave record's `retrospective` or via
`--retrospective <json-file>`. With answers, `--write-recap` writes Markdown
alongside JSON. Legacy evidence may omit answers.

## Parallel operators and runtimes

Keep the primary checkout on clean `main`. Under one Supervisor, use a linked
worktree and a separate change branch for each concurrent change. When running
two independent runtimes or comparing them at the same revision, give each a
separate clone, records root, cache root and scratch wiki vault. Verify the
checkout, branch, revision and session before giving a Driver write authority.

Record a public `owner` on a brief when several operators share a vault.
`node scripts/wiki.mjs reconcile --owner <handle>` (or `WIKI_OPERATOR`) checks that owner's
local worktrees. `node scripts/wiki.mjs reconcile --change-id <id>` selects one active brief
and works for unowned briefs. Both check primary checkout safety and preserve
the shared view of active work. `--online` verifies declared GitHub issues
and PRs and reports unlinked open PRs on claimed branches. The branch claim
uses the target repository by default and can specify `head_repository`
and `head_branch` for a fork or a custom branch.
Online reconciliation and overlap checks read open PRs with `gh api --paginate`
without requiring `--slurp` for that query. An empty array confirms no open PRs.
Missing or malformed output leaves verification incomplete.

For remote scope preflight, run `node scripts/wiki.mjs overlap-check --project <project> <id> --online`.
It checks open PRs against commit-pinned diffs, including both names of a
renamed file. Incomplete GitHub evidence leaves the result pending. Local
reconcile and overlap checks work offline. Doctor reports skipped GitHub
authentication by default. Use `node scripts/wiki.mjs doctor --online` to check
the current GitHub CLI login. A missing baseline object in a partial clone is
reported as unavailable during local inspection.
Run `node scripts/wiki.mjs doctor --readiness-lint`
or `node scripts/wiki.mjs wave-plan --readiness-lint` for warnings about next-brief scope paths
and unsequenced package or capability collisions. A category contract file
shared by disjoint briefs does not count as a skill package collision. Write an explicit new file path
without a trailing slash and end a directory scope with `/`.

Before moving or shipping a lane entry, fetch the verified shared upstream.
Immediately record the full commit from its tracking ref, for example
`git rev-parse refs/remotes/origin/main`. Rebase onto that exact commit with
`git rebase <recorded-upstream-oid>` and evaluate the lane decision on the
resulting `git rev-parse HEAD`. Keep the primary wiki checkout clean and use
a per-change wiki branch for concurrent edits.
Fetch again just before mutation to refresh the tracking ref. Pass the
evaluated local commit with `--expected-head` and the **original rebase input**
with `--upstream-ref refs/remotes/origin/main --expected-upstream <oid>`.
If the ref advanced, restart from a newly captured upstream commit and
revalidate the lane decision.
The helper checks the local checkout and refreshed tracking ref before writing.
Pass the brief's current file hash separately with `--expected-sha`.
Commit the authorized lane mutation on that branch and publish only with the
adopting project's authority. On a non-fast-forward rejection, fetch, rebase,
and revalidate the lane decision before publishing again. Retain both disjoint
lane changes. For a conflict in a declared
`parallel_companions` path, apply the project's `PROJECT.md` conflict playbook
and verify the resulting semantics. If both changes touch the same brief,
reconcile the current issue, PR and Git evidence before retrying. Record
task completion in the corresponding OpenSpec `tasks.md`.

Wave claims use atomic hard links on supported filesystems. Linux and macOS
also sync the containing directory. Windows flushes the file before atomic
publication and reports persistent rename or custody failures.

## Pre-integration verification

Use the [dispatch protocol](../skills/delivery-operations/release-train-supervisor/references/dispatch.md#verification-before-integration)
to separate sandbox checks from host browser gates. The Supervisor runs declared
Playwright, WCAG and preview checks on the clean Driver HEAD alongside review.
Block push and merge until required checks and review pass on the same revision.
Compare candidate and integrated CI failures separately with the pinned base.
Recorded debt cannot waive green main CI for Refinery release or Wave-Train continuation.


## Run the Supervisor

For read-only orientation use `/release-train-supervisor next [<project>]` or `$release-train-supervisor next [<project>]`. The Supervisor checks live lanes, reconciliation and readiness, reports blockers or up to two next steps, then stops without writes, claims or dispatch. Omit the project to inspect all projects. A plain invocation remains manual.

`brief-new` sets `stage: brief`, `prs: []` and `worktree_head: null`. The
initial `next_action` is to confirm planning authority for Later and Parked
briefs or monitor upstream PR feedback for Contributed briefs.

The wiki CLI provides an advisory `nextHint` with `--json` on `brief-new`, `brief-move`, `brief-ship` and `wave-plan`. Successful brief transitions include `project`, `change_id` and `lane`. Previews and no-ops return a message and a null hint. Successful live brief output remains one line. The planner retains `sequential` for one selected brief. Inspect blockers before acting. No hint grants authority.

For Later, Next, Now and Parked, `wiki-check.mjs` and `wave-plan --readiness-lint` flag links affected by the deeper shipped folder. An advisory alone can trigger the generic inspect-readiness hint. It leaves selection, strict checks and committed moves unchanged. Keep `../../PROJECT.md` in the active brief. Shipment adds `../` automatically after verifying the same target. A manual repair warning blocks strict checks and committed moves. Replace a lane sibling link with a link through a common ancestor or a repo-relative path in backticks.

Use `brief-ship --dry-run` to inspect rewrites in document order, including for verified Contributed shipments. Broken, escaping or ambiguous links stop shipment. Code, header links, external URLs and pure fragments stay untouched. Check the original and destination before retrying any reported rollback conflict.

Verify the integration commit and archive for every shipment. External-authority shipments require a full integration commit and a verified `--receipt` SHA-256 digest. If project policy permits an operator-owned shipment to omit the receipt, the shipped brief records `receipt_sha256: none`. Follow the [closeout procedure](../skills/delivery-operations/wiki-delivery-sync/references/closeout.md) to verify supplied evidence before writing.

Run wiki `doctor` and `wave-plan --readiness-lint` at startup and before claim or dispatch. Follow [Supervisor OpenSpec admission](openspec-workflow.md#supervisor-openspec-admission) to resolve version, skill or personal workset blockers. Prompt, handover and rotation output also check readiness.

If you select Herdr on native Windows, explicitly choose Core or standalone. The
Core 0.1.23 pilot on PowerShell 7.6.10 verified disposable terminal launch,
literal request delivery, bounded wait, readback, checkpoint reconciliation
and cleanup. Core native-agent interaction and lifecycle waits require
separate qualification for the exact client. Standalone Windows agent
interaction and waits remain unqualified. The Driver checkpoint and applicable grant govern phase
progress. See the [native Windows Herdr runbook](../skills/delivery-operations/release-train-supervisor/references/herdr.md#native-windows-powershell).

Select the Core `regular` profile for a bounded run in an approved linked
Driver or implementer worktree. Select `test` for a disposable Core session
with a scratch clone and isolated client state. Keep the validation record
private and check the exact native combination in the qualification matrix
before relying on its lifecycle. [Windows Core agent profiles](../skills/delivery-operations/release-train-supervisor/references/herdr.md#windows-core-agent-profiles).

Drivers can select a separately qualified Windows Core route for exclusive
Codex implementation. The Driver retains assignment custody and admits output
only after the original Windows worker process tree settles. [Windows Core
implementer](worker-runtime.md#windows-core-implementer).

For adopting downstream Intent-Driven projects, relay an interactive proposal
rule stop to the operator. During later phase readback, use the frozen
manifest and the matched numbered output from ordinary delivery evidence.
[Intent-Driven planning and finish](openspec-workflow.md#downstream-intent-driven-planning).

1. Start with the [Supervisor playbook](../skills/delivery-operations/release-train-supervisor/SKILL.md).
   Read the active brief, static hot board, voice guidance and private settings. Check
   the adopting policy and actual worktree, Driver, phase, request and grant.
2. Qualify the selected terminal and one-shot monitoring routes with harmless
   fixtures on the actual host. [Herdr](../skills/delivery-operations/release-train-supervisor/references/herdr.md)
   is an example; [Orca](../skills/delivery-operations/release-train-supervisor/references/orca.md)
   requires explicit selection and independent host and monitor qualification.
   The native Windows Orca 1.4.251 pilot with Codex CLI 0.172.0 verified
   executable discovery, terminal launch, input acceptance and request-ID
   replay, screen readback, stale-handle probe rediscovery, and close.
   The route did not report turn start. Wait success, early wake and rearming,
   actual handle rotation, and same-session
   approval and denial remain unqualified. Use read-only inspection until the
   selected route has the required host, monitor and native interaction evidence.
   A non-null `agentWait` is required for a qualified TUI idle wait. Keep the
   bounded fallback when no supported exit or TUI wait applies.
   Verify scheduler arm, delivery, and retirement; preserve any
   existing Driver and reconcile uncertain submissions before retrying.
3. Relay only the granted phase action. In this project's SDLC an inspect
   invocation is read-only, local delivery has its own bounded grant, and
   protected finish requires exact-candidate readiness and separate authority.
   Use the [invocation and authority table](openspec-workflow.md#short-operator-commands)
   for phase semantics. A launch request or timer cannot widen them.
4. Read back the Driver request and arm the monitor in the same turn. Keep a
   bounded 180–360 second fallback alongside qualified early wakeups. On wake,
   read the [private Driver handover](../skills/delivery-operations/release-train-supervisor/references/handover.md).
   Use `node "$handover_cli" --schema` to inspect both contracts offline. Templates never confer authority.
   Fall back to the pane when it is missing, malformed or stale. Reconcile
   live Git and GitHub before governance actions. Rearm before yielding while
   work remains in flight. One authorized writer updates and reads back the
   selected brief at a stop or terminal completion. Use a Decision Card for
   the applicable governance decision.

### Revisit the backlog

Request `release-train-supervisor revisit [<project>]` in the verified vault. Resolve a missing project from that context or ask if ambiguous. The parser accepts `wiki` for review. Bounded trains exclude it.

1. Run `node scripts/wiki.mjs brief-audit --project <name> --json` and `node scripts/wiki.mjs wave-plan --project <name> --readiness-lint --json` read-only. Compare Next, Later and Parked ages and priority order with the planner's actual eligibility and blockers. Only verified shipments satisfy dependencies. For `wiki` without a separate repository, the audit checks the vault's clean primary checkout on `main`. Unbound, dirty or unavailable checkouts leave stale paths unknown.
2. Present one numbered **Backlog Revisit Card** with full IDs, evidence and proposed changes under **Drop / supersede**, **Promote / defer** and **Reprioritize / re-sequence**. Show the refreshed parallel or sequential wave preview. Check overlaps, shared supersession targets and identical paths shipped within 30 UTC days with a human. A missing path on the product's verified default branch may be new work.
3. Obtain itemized operator approval. Preview only selected items, bind each write to its reviewed digest and stop on drift. Use `brief-move` for lane changes. Run `node scripts/wiki-check.mjs --strict`, preview the diff and commit per repository rules. Refresh the plan on a clean vault and stop with an advisory hint. Never auto-dispatch.

```sh
node scripts/wiki.mjs brief-drop --project <name> --change-id <id> --superseded-by <id> --reason <text> --dry-run --expected-sha <sha256>
node scripts/wiki.mjs brief-reprioritize --project <name> --change-id <id> --priority <int> --depends-on <ids|none> --dry-run --expected-sha <sha256>
```

These previews make no writes. Use the audit's `sourceSha256`. Both commands accept `--root <dir>` and `--json`. Omit `--dry-run` only for an authorized local change or replace it with `--commit` for a separately authorized path-scoped commit. Shared claims and owned briefs require their existing custody workflow.

Use a comma-separated scalar for `scope_paths` or `none`. The audit reports invalid filenames by name in rankings and scope findings. Correct the brief identity before using its change ID for grooming.

- Drop stages `git rm` of a clean tracked backlog brief. Resolve all incoming links and open dependents first. Reason and a distinct active or verified shipped replacement are optional. Never move deleted work to Shipped.
- Reprioritize updates the UTC date and either or both fields. Use nonnegative integers and comma-separated full IDs or `none`. The audit and cycle check combine `depends_on` with wikilinks in Dependencies and Prerequisites sections. Setting `--depends-on none` leaves those links intact. Unknown, self and cyclic prerequisites fail. The returned wave order is advisory and includes blocked Next briefs.
  With required review, you can change priority on an approved Next brief. To change dependencies, move it back to `later`, run `brief-reprioritize --depends-on`, re-review it and record the updated `brief-review-hash` output before promoting it back to `next`.

### Optional brief review

To require review before moving a brief to Next or Now, add these fields to the frontmatter of `projects/<name>/PROJECT.md`. Review existing Next and Now briefs before enabling the gate.

```yaml
brief_review_gate: required
brief_review_rubric: projects/alpha/review.md
```

Omit `brief_review_gate` or use `none` to leave enforcement off. Use `required` for one approval or `dual` for two. Unknown values fail validation. The rubric is optional in every mode. Use a vault-relative path with forward slashes to an existing regular file. Absolute paths, traversal, symlinks, missing files, any `.git` segment and `_meta/local.md` fail validation. The last two exclusions ignore case. Keep the checklist in a project-owned note so `npx @grewety/delivery-wiki upgrade` preserves it. The project pointer counts as an incoming link for strict checks. The CLI never executes the rubric.

1. Read the entire brief and check it against the project's rubric. From the vault, run `node scripts/wiki.mjs brief-review-hash --project <name> --change-id <id>`. Use `--root <dir>` to select another vault. The command only prints the digest. With `--json` it returns `project`, `change_id` and `brief_review_sha256`.
2. For `required`, after approval, the authorized writer records all four fields in the brief frontmatter. Replace the placeholder with the 64 lowercase hexadecimal characters from the command. Use a nonblank reviewer handle or role and a real calendar date in YYYY-MM-DD format.
3. Preview `brief-move` with `--dry-run`, apply the authorized move and run `node scripts/wiki-check.mjs --strict`. Review alone grants no claim, dispatch or publication authority.

```yaml
brief_review_status: approved
brief_review_by: maintainer
brief_review_at: 2026-12-25
brief_review_sha256: <paste-digest-here>
```

For dual review, slot 1 uses the four fields above plus `brief_review_family`. Slot 2 uses `brief_review_2_status`, `brief_review_2_by`, `brief_review_2_at`, `brief_review_2_family` and `brief_review_2_sha256`. Both slots must say `approved` for the same current digest. Use one reviewer per slot. Compare names and families after Unicode NFKC normalization, trimming, collapsing whitespace and lowercasing. Family identifiers use letters or digits with optional internal dots, hyphens or underscores. Family is optional for single review.

Upgrade all readers before enabling `brief_review_gate: dual`. Older readers reject it. Obtain independent approvals for the same content. After intake admission, preview each decision with `node scripts/wiki.mjs brief-review-record --project <name> --change-id <id> --slot <1|2> --status approved --by <reviewer> --at YYYY-MM-DD --family <id> --review-sha <review-digest> --expected-sha <full-file-sha256> --dry-run`. Recheck both hashes, remove `--dry-run` only with write authority and inspect the resulting diff. Refresh the full-file hash between writers. Shared VAULT_STATE allows preview only. Record `changes_requested`, `rejected` or `revoked` when applicable. Each blocks dual admission.

Both reviewer identities and self-reported family labels must differ after normalization. The CLI cannot verify model provenance. In dual mode `brief-audit` highlights broad Later scopes, declared shared companions, common specs and similar goals. Inspect each pair manually and retain path and spec conflicts.

The audit compares title and Goal terms offline. At least three shared terms and 60% intersection over union trigger a suggestion. These hints never affect ranking or promotion.

Use scalar values for all review fields in every lane, even when the gate is off. Reviewer names and rubric paths must be single-line text without control or Unicode format characters. Contributor-supplied fields are refused. Recording or refreshing either slot preserves an existing intake admission. The intake check still binds the brief content and evidence.

The digest is SHA-256 of compact UTF-8 JSON with keys in order `title`, `scope_paths`, `scope_specs`, `depends_on`, `body`. Missing fields use JSON null. The complete Markdown body uses LF line endings and trims outer whitespace. Changes to these values require fresh review. Lane, status, stage, updated, PRs, worktree head, next action, GitHub issue, owner, priority and all `brief_review_*` fields are excluded. The digest cannot authenticate the reviewer or detect rubric edits. Keep using the separate whole-file `sourceSha256` for `--expected-sha`.

In `PROJECT.md`, `next_promotion_policy` defaults to `concurrent`. A live `brief-ship --json` returns the shipped ID as `revisitTrigger` even with active siblings. Choose `after-wave` to defer new Later or Parked admissions until Now is verifiably empty. Rollback and same-lane checks still apply. `revisitStatus: unavailable` leaves shipment complete. Refresh with `brief-audit --project <name> --json` or `brief-audit --all-projects --json`. Its `nextPromotionCandidates` include independent Later briefs. `nextPromotionReviewQueue` identifies those awaiting review. Neither list authorizes dispatch. Inspect `nextPromotionPolicy` and `source` in audit, wave-plan, shipment, env-probe or `wiki-check.mjs --json` output.

Missing or malformed approval produces `brief_review_missing`. A different digest produces `brief_review_stale`. Both block Next and Now promotion and appear in wiki-check for those lanes. Wave planning excludes affected Next briefs. `brief-audit` reports both conditions in Next and Later and omits affected Later briefs from `promotionCandidates`. You can still move a brief to Later or Parked for revision.

When a dependency edit would invalidate a required Next approval, the command refuses the edit. Use `brief-move --lane later`, run `brief-reprioritize --depends-on` with the revised prerequisites, then re-review the brief. Record the new `brief-review-hash` output with reviewer and date in each required slot before using `brief-move --lane next`.

### Custom review gates

Omit `custom_review_gates` or use `[]` in `projects/<name>/PROJECT.md` to keep this feature off. It operates independently of brief approval. Start with a flat list of mappings in the existing frontmatter. This example selects visual evaluation for UI changes, an API contract review for tagged briefs and a performance budget on request.

```yaml
custom_review_gates:
  - id: visual-check
    phase: pre_finish
    trigger: "paths:ui/**/*.tsx,assets/**"
    mode: evidence_only
    rubric: projects/alpha/visual-check.md
    required: true
  - id: api-contract
    phase: pre_plan
    trigger: "brief_tag:api,public"
    mode: skill
    skill: contract-review
    required: true
  - id: perf-budget
    phase: post_merge
    trigger: opt_in
    mode: command
    command: measure-latency
    trusted_sha256: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
    required: false
```

- Use unique lowercase kebab-case IDs, the three phases and modes shown, and literal booleans. A required gate blocks its phase. An advisory gate reports findings. Optional Markdown rubrics follow the same safe path rules as brief review above and count as incoming links.
- Use `always` for every brief. Tag triggers match exact `tags` or `labels` entries in lists or comma-separated scalars. Blank tags and null `review_gates` add no selections.
- Path triggers match any comma-separated `scope_paths` entry. Use forward slashes, `*` and `?` within a component (including leading dots), and `**` for zero or more directories. Declare scope before scheduling or shipping with required path gates. Every entry must be a nonempty relative path without `..` segments. Use `scope_paths: none` alone for read-only work. Capitalization of `none` is immaterial.
- End directory scopes with `/` or use `.` for the whole repository. With path gates configured, `wave-plan` blocks a known directory such as `src` until you write `src/`. Offline checks conservatively match literal prefixes before `**`, so `src` matches `src/**/*.mjs`. A file such as `src/app.ts` does not match `src/**/*.tsx`.
- Add a brief scalar such as `review_gates: perf-budget, visual-check` to request extra reviews. It cannot remove automatic matches. Unknown IDs block planning. Check `recommendation.briefs[].customReviewGates` in `wave-plan --json` before dispatch and include each definition and rubric in both review packets.
- Markdown never runs commands or skills. Use a single-line command descriptor with a 64-digit lowercase hex `trusted_sha256` pin or a kebab-case skill name for the corresponding mode. Replace the synthetic pin with the approved executable digest. The authorized Driver or host verifies trust, permissions and the pin before invocation. Never pipe descriptors to a shell.

Append attempts in execution order to a private JSON array at `<records-root>/changes/<change-id>/review-gates.json`. Use a regular file without symbolic links. Keep reviewer and evidence references nonblank and all free text single-line without control or format characters. Use shareable failure summaries because they appear in retained recaps.

```json
[
  {
    "gate_id": "visual-check",
    "phase": "pre_finish",
    "head_sha": "0123456789abcdef0123456789abcdef01234567",
    "status": "pass",
    "reviewed_by": "ui-reviewer",
    "reviewed_at": "2026-12-25",
    "evidence_ref": "reports/visual-check",
    "findings_count": 0,
    "findings_summary": "No regressions",
    "rework_rounds": 0,
    "duration_ms": 1250
  }
]
```

Use a real YYYY-MM-DD date, nonnegative integer findings and optional rework counts, and optional nonnegative elapsed milliseconds. Record `pass`, `fail`, `skipped` or `waived`. Only the latest attempt for each required ID and phase can qualify. A waiver requires a nonempty `waiver_reason` and an explicit operator decision. Independently verify the reviewer and waiver against trusted records. JSON alone cannot prove authority.

Check the corresponding phase before planning and finish. For `brief-ship`, pass the absolute `--records-root <dir>` or set `RECORDS_ROOT`. Required `pre_plan` and `pre_finish` gates need a pass or waiver on the shipped commit, including with `--commit`. Use the same 40 lowercase hex digits for `head_sha` and `--shipped-commit`. Rerun stale reviews after a revision change.

Shipment stamps the required matches in `review_gates_required`, for example `visual-check:pre_finish, smoke:post_merge`, or `none`. Bare checks and hooks validate policy, brief structure and stamp syntax without reading private gate records, even with `RECORDS_ROOT` set. After integration, run `node scripts/wiki-check.mjs --strict --records-root <dir>` to verify every stamped pair including `post_merge`. Policy changes and retired IDs leave historical requirements intact. Unstamped legacy shipments have no gate evidence requirement.

Provide a nonblank `findings_summary` for every failure or positive finding count. Recap checks summaries for private paths, account names, environment references and secrets before writing either format or staging drafts.

Preview `wave-recap` with the closed record’s `shipped_change_ids` and the same records root (defaults to the evidence root when unset). Use `--json` for `review_gates` or `--markdown` for the table. All attempts contribute to status totals, failure reasons, findings, rework and elapsed time. The evidence digest covers compact JSON of each change’s ordered array. A current failure or positive finding count that repeats within the wave or across retained project recaps yields a candidate. Clean gates generate none. With authorization, `--write-recap` retains JSON and Markdown and `--write-briefs` stages Later drafts. Each gate draft carries its gate ID in `review_gate_key`. An existing match in Now, Next or Later prevents another draft across waves.

### Plan the next wave

Ask the Supervisor to plan the next wave, or resume a train with an empty Now
lane. From the verified vault it runs
`node scripts/wiki.mjs wave-plan --project <name> --json`. Use
`--max-drivers <n>` to change the default limit of 3 or `--emit-prompt` for the
advisory card. With an eligible target, reply `1` for the planner's recommendation,
`2` for the top single brief, or `3` to inspect or adjust. Option 1 retains a safe
wave even when an excluded brief overlaps one of its members. If the planner
reports sequential mode, the card includes its reason and blockers. With an
empty or all-blocked Next lane, only inspection is available.

Copy the request for the chosen option from the card or its JSON `prompt`
field. The [Supervisor protocol](../skills/delivery-operations/release-train-supervisor/references/dispatch.md)
covers monitoring and escalation. Each request uses verified IDs and requires
a passing overlap check against active Now work. Unverified choices show
blockers. Older vaults without runbooks/supervisor-dispatch.md use the skill
directly. Pasting a request authorizes no launch, writes or spend.

The planner checks prerequisites and compares scope using the project's
overlap and companion rules. It ranks eligible loop improvements before regular
briefs when selecting a safe wave, and reports coarse-path decoupling options.
Ready wiki Later observations appear in their own
track for possible promotion. After selecting a Driver target, the Supervisor
revalidates the live state and checks each selected brief against every active
Now Driver in the same project using the overlap and companion rules. Conflicts
or unverifiable scope require a refreshed card. The Supervisor asks for explicit
confirmation and verifies each applicable phase grant before dispatch.
See the [wiki playbook](../skills/delivery-operations/wiki-delivery-sync/SKILL.md#plan-a-driver-wave)
for readiness checks, [wave selection](../skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md#select-a-driver-wave) for metadata and priority rules, and [brief custody](../skills/delivery-operations/wiki-delivery-sync/references/brief-custody.md) for lease and publication checks.

### Plan across repositories

From the vault, run `node scripts/wiki.mjs wave-plan --all-projects --portfolio
--max-drivers 3 --json`. Set `RECORDS_ROOT` or pass `--records-root` with an
existing owner-private directory outside Git. The planner checks registered
product checkouts and Next briefs. Urgent and security briefs come first.
When main CI is broken, recovery markers such as `track: ci-recovery`,
`priority_class: main-ci`, or `fixes_main_ci: true` put the recovery brief in
that same band. Other briefs retain their rank by loop-improvement track and
numeric priority. Within a priority class it gives each repository a turn,
prefers earlier dispatch times and older brief updates, and uses stable
identifier order for ties. Same-repository selections must pass overlap checks
and keep companion paths scoped to their project. The plan is advisory. Its
`activeDrivers` counts all product Now briefs, including those in paused
projects. `availableSlots` is the remaining capacity under `--max-drivers`.

`budget-status --project <name>` or `budget-status --all-projects` shows rolling
24-hour and 7-day USD and run usage. Add `--json` for structured output or
`--now <iso>` for a reproducible snapshot using the current limits. Set limits
with `--daily-usd`, `--weekly-usd`, `--daily-runs`, and `--weekly-runs`.
Unconfigured caps are unlimited. `--warn-pct` defaults to 80 and still permits
dispatch. `--pause-pct` defaults to 100 and excludes the project while at least
one metric remains at or above the limit. Use `--record-run <event-id>
--spend-usd <amount> --runs <count>` after usage settles and
`--record-dispatch <event-id>` after an authorized dispatch. Each event ID is
unique within its ledger. Reuse it for retries of the same event.

Use `circuit-record --project <name> --change <id> --event <event-id>
--outcome <pass|fail> --stage <verification|review|ci> --reason <text>` for a
settled outcome. Two consecutive failures quarantine a brief and three
quarantine its project by default. Change these limits with `--brief-failures`
and `--project-failures`. A pass clears the project's streak and the selected
brief's streak. Increasing a threshold preserves any existing quarantine.
`circuit-reset --project <name> [--change <id>] [--reason <text>]`
clears the project or brief streak. Use `--main-ci` on an integrated main CI
outcome to update the separate urgency signal. A project with an invalid
budget or circuit record is excluded. Healthy sibling repositories remain eligible.

Ledger reads and explicit updates use separate private JSON files per project.
Events in each ledger are chronological and retained for reproducible inspection.
Each ledger has a 1 MiB read and write limit.
Writes reject timestamps more than 60 seconds ahead of the wall clock.
Live planning and budget inspection block projects with entries beyond that
tolerance and account for entries within it.
If an interrupted write leaves an update guard, settle the original writer
and reconcile the private record before clearing the guard.

### Publish and close an ordered wave

For portfolio integration, the Supervisor uses a private
[Refinery checklist](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#serialized-repository-integration)
to serialize merges per Git origin. Acquire the claim, record a clean rebase
onto freshly fetched `origin/main` with approved `parallel_companions`, and
rerun the exact-head gates. Confirm merge admission before the authorized
protected merge. Refresh `origin/main`, record the merge and retain green CI
evidence for the exact integrated head before releasing the claim. The
checklist validates Git and operator-provided evidence using the adopter's
existing integration authority.
If the candidate cannot proceed, `refinery abandon` releases the active
claim with a reason. The claimant can supply its claim ID, or an authorized
operator can explicitly recover it with `--force` from the same Git origin.

The [Supervisor wave procedure](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#ordered-publication-and-batched-closure)
requires explicit adoption in the verified integrated parent and separate phase
grants. Prepare in parallel, then publish implementation PRs in order. Verify
the predecessor's protected merge, rebase the next unpublished branch onto
verified `origin/main`, and union-merge the approved `parallel_companions`.
Check literal version pins and spec conflicts before renewing exact-head local
gates and independent review. Publish with `Refs #<issue>`. Stop on a behind
or ambiguous publication and reconcile live state before any retry.

After at least two admitted implementations merge, verify the common target,
each member's integration evidence and the separate closure grant. Use one
closure Driver and one `openspec/**`-only protected PR with factual
`Refs #<issue>` lines. Confirm the full local closure gates, fresh independent
read-only Direct-CLI worktree review of the exact closure SHA and all required
hosted checks. Read back the protected merge and every member's promoted spec,
archive and factual receipt before the Driver explicitly closes any issue.
Verify each issue's closed state before recording wave acceptance or advancing
the train. A one-member wave uses the existing single-change two-PR finish.

### Continue a bounded Wave-Train

Choose the invocation for the installed harness. Only `wave-train` requests bounded continuation.

| Installation | Inspect | Review backlog | Request train |
| --- | --- | --- | --- |
| Hermes or direct Claude Code install | `/release-train-supervisor next [<project>]` | `/release-train-supervisor revisit [<project>]` | `/release-train-supervisor wave-train [<project>]` |
| Claude Code `delivery-operations` plugin | `/delivery-operations:release-train-supervisor next [<project>]` | `/delivery-operations:release-train-supervisor revisit [<project>]` | `/delivery-operations:release-train-supervisor wave-train [<project>]` |
| Codex | `$release-train-supervisor next [<project>]` | `$release-train-supervisor revisit [<project>]` | `$release-train-supervisor wave-train [<project>]` |

Plain Supervisor resume stays manual. The explicit Wave-Train request defaults to three waves, six wall hours,
operational auto-promotion enabled and `wave-train.pause` in the verified
private records directory. The [skill entrypoint](../skills/delivery-operations/release-train-supervisor/SKILL.md#choose-the-entrypoint)
defines the accepted overrides. For in-repo projects the Supervisor verifies the reciprocal project
binding even when the project is named. Missing or ambiguous context leads to
a manual Decision Card.

### Config-only OpenSpec projects

Use `store: <id>` or `store: { id: plans, checkout: dedicated }` in
`openspec/config.yaml` or `openspec/config.yml` without local planning directories.
Check the canonical project and store paths in each linked worktree's
`openspec/.local/store-checkout.yaml` after propagation. Confirm `--store <id>`
selects the intended checkout. Follow [local onboarding](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md)
to verify CLI readiness and diagnose ignored pointers, inert declarations and
unavailable references offline.

Doctor, reconcile and wave readiness lint report invalid change metadata,
nested change namespaces, conflicting `skip_specs` and unlinked presets.
A scaffold with a schema or preset can supply scope through nested Markdown
and delta specs before a root proposal exists. Review the offline lifecycle
digest in doctor or env-probe before setting `trusted_lifecycle_sha256`.
Automatic triggers without trust produce warnings. No actions run.

### Zero-footprint forks

Use [external store registration](../skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md#external-openspec-stores)
with OpenSpec 2.4. Authorize `openspec store setup` separately. Never use
`openspec store bind` on a fork that must stay free of delivery files.
Preview and confirm `project-add` with `--openspec-store <id>` and optional
`--openspec-store-root <dir>`. The vault stores the public ID and keeps the
absolute path private. Check `env-probe`, `doctor`, `reconcile` and `wave-plan`.
A reciprocal product note is inapplicable. The wiki reads scope and spec sizes
from the store even before a change exists. Product code stays in the worktree.

Start the Supervisor in the wiki and dispatch Drivers in clean fork worktrees
with `--store <id>`. Follow [Driver safeguards](../skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md#external-store-dispatch)
for exact product review using `review-direct-worktree.mjs` and a diff free
of delivery records.

### Wave-Train startup and closeout

Use the Supervisor's [bootstrap preflight](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#bootstrap-preflight)
to check authority, private storage, grant and binding together. Verify registry and
directory access for external stores. Unbound shadows need only a usable
vault shadow directory. A grant-bound shadow also requires registration at
the canonical vault project root.
Resolve failures before dispatch and repeat all startup checks. Preview
[synthetic wave evidence](../skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md)
with `wave-recap --project example --scaffold-record`. Replace the new brief
default `scope_specs: none` with the affected capability keys before shipping.

One authorized `wave-train` request runs eligible waves continuously under
a separate revocable grant. A plain resume stays manual.
At startup and clean halt show the [capability report](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#capability-report).
For example, startup without a private binding shows `continuous: on`,
`auto_recap: on` and `upstream_feedback_relay: held (missing private binding)`.
Report intake and notification separately. At halt show `continuous: off`,
the exact reason, remaining limits and recap and relay outcomes.

The grant binds `max_waves`, `max_wall_hours`, expiry, a pause file and
`auto_promote_loop_improvements`. At wave close the Supervisor runs
`wave-recap` on retained verification and friction evidence. The audit is
read-only by default. Separate write flags record the recap and Later briefs.
It distinguishes unavailable retry evidence from a measured zero. Governance
observations require human review. Verified operational candidates can be
promoted when the flag and all delivery gates permit it.

At wiki-backed wave closeout, include the exact full change IDs in
`shipped_change_ids` on the closed verification record. Including this field
automatically enables the drift audit without a flag, even for an empty array.
Only for a standalone friction-only preview, omit it and all drift options.
The following preview reads
the bound product's committed HEAD offline and writes nothing.

```sh
node scripts/wiki.mjs wave-recap --project example --evidence-root "$EVIDENCE_ROOT" --wave-record wave.json
```

Nested keys such as `auth/oauth-token` retain their full path. A separate
planning checkout must be clean. The request ID binds its `store_head` for
spec citations and the product `head` for implementation citations. In-repo
audits use `head` for both. A missing shipped spec requires a committed
removal delta and `retire_capabilities: true` in its archived change.
Review `retired_capabilities` separately from active requests.

For a shadow store, `wave-recap` reads only the selected project's
`projects/<project>/openspec/` tree at clean vault `HEAD` (`store_head`).
Cite specs as `openspec/...` and implementation files at product `head`.
Keep the vault clean, including untracked files, and use the same vault
`HEAD` for preview and `--findings`. A new vault commit changes the request
IDs and requires a fresh preview. When authorized, run `--write-recap` and
`--write-briefs` together or commit the writes before another audit.
After the final retirement, the vault archive still supplies evidence when
the product checkout has no `openspec/` directory.

Under that project OpenSpec tree, `wiki-check --strict` exempts Markdown
in `specs/` and `changes/`, including archives, from orphan warnings.
Hygiene and broken-link checks still apply.

For external or pointer-bound stores, verify promoted specs and spec citations
at `store_head` and product paths and code citations at integrated `head`.
Require the archived `retire_capabilities: true` flag, complete requirement
removal and an absent spec at the owning commit for retirement. Stop on
missing promotion or if the installed tooling cannot verify both roots.

Each `drift.requests` entry names a canonical spec and tracked files referenced
by repo-relative path. The default scope combines comma-separated `scope_specs`
from those shipped briefs, ignoring `none`. Only explicit `--all-specs` selects
every canonical spec. Follow the [Supervisor review procedure](../skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md#spec-drift-audit)
for one fresh read-only Direct-CLI session per capability within existing caps.
The CLI never launches a reviewer. Supply a JSON array under the evidence root
with one response per request, substituting the emitted ID and verified data.

```json
[{
  "request_id": "<request_id>",
  "findings": [{
    "key": "default-mode",
    "type": "contradiction",
    "summary": "The spec promises manual startup but the CLI starts automatically.",
    "confirmed": true,
    "citations": ["openspec/specs/startup/spec.md:12", "src/start.mjs:8"]
  }]
}]
```

Repeat with `--findings results.json` and identical scope. Use `spec-ahead` for
missing behavior and `code-ahead` for undocumented behavior. Cite both sides
at the request commit. For missing behavior, cite a line in the tracked module
where it belongs. Keep private paths and usernames out of public summaries.
The check uses vault hygiene rules and explicit patterns for drive and UNC paths,
home references and username assignments. It accepts API routes, public URLs,
scoped package names and ordinary mentions of a username field. The host account
name has no effect. If any summary is unsafe, even for an unconfirmed finding,
`--findings` fails during the read-only preview and when either write flag is set.
The command writes no recap or brief. Later briefs quote each line of the checked
summary. A clean response uses `"findings": []`. Inspect the
completed recap before authorizing the wiki writer. `--write-recap` retains
the evidence and findings. Independently, `--write-briefs` stages confirmed
items in Later, skipping existing capability/key pairs in Now, Next or Later.
Keep keys stable across waves. Zero findings create zero drift briefs.
Friction candidates and all subsequent promotion gates remain independent.

Before launching, the Supervisor checks live scope and ownership, grant and
phase authority, pause, budgets, CI, security and adapter qualification, then
acquires one durable exclusive wave claim. Reconcile any uncertain launch to
settlement before claiming another wave. Use `wave-plan --emit-handover` for
advisory JSON and bind a private verified handover to the fresh Supervisor's
Herdr, Orca or Antigravity conversation. Revalidate live state after rotation.
See the [Wave-Train contract](../skills/delivery-operations/release-train-supervisor/references/wave-train.md)
and [wave evidence format](../skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md).

## Bootstrap a New Delivery Wiki

> Use the wiki-delivery-sync bootstrap and migration runbook for my selected
> vault and projects. Displaying this prompt grants no write authority. Inspect
> the roots, preview the vault bootstrap and each project registration, and
> obtain vault authorization before writing. For in-repo projects preview reciprocal onboarding in
> each target repository and obtain separate authorization for that repository.
> Follow [local environment onboarding](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md)
> to preserve private bindings, review the host-specific note and report offline checks and pending actions.

The Configuration Overview Report includes Workspace & Multiplexer Setup with
read-only Worktrunk and herdr-worktrunk discovery.
After the operator opts in, follow the [workspace setup playbook](../skills/delivery-operations/wiki-delivery-sync/references/workspace-multiplexer-onboarding.md)
for primary-vault registration, separate product worktree ownership decisions
and the four portable lifecycle hooks shared by Orca, Herdr with Worktrunk,
ADR 005 and plain Git.

## Upgrade an Existing Delivery Wiki

> Use the wiki-delivery-sync bootstrap and migration runbook with the installed
> package. Displaying this prompt grants no write authority. Inspect baseline
> and runtime drift offline, preview every vault write and obtain vault
> authorization before applying. Preserve customized notes, briefs, decisions
> and private bindings. Preview legacy baseline establishment separately and
> ask for specific confirmation. Preview any target-repository edits separately
> and obtain authorization for each affected repository.

Use the packaged [bootstrap and migration runbook](../skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md)
for commands and readback.

## Versioned wiki distribution

The static build provides the hosted installers, starter ZIP and checksum
inventories. A separately authorized numeric version tag enables the release
workflow after tests and build verify the inputs. To publish to npm, configure
`release.yml` as the trusted publisher for the package in npm and set the
repository variable `DELIVERY_WIKI_NPM_MODE` to `oidc`. The job uses Node 24
on a GitHub-hosted runner. Leave the variable unset to skip npm publication.
Selecting `token` fails the read-only `npm-token-retired` job after verification.
It prints migration instructions without accessing secrets. The GitHub Release
job depends only on verification and can still publish.
See [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/).

Before live publication, enable a GitHub repository ruleset that prevents
updates and deletion of `v*.*.*` tags. The workflow rechecks the verified commit
against the remote tag. The ruleset keeps the tag stable during publication.

Local tests and builds verify the distributions before publishing. Confirm
the release assets and the matching npm version from their live endpoints
after separately authorized publication.

## Keep primary checkouts clean

Keep the wiki primary checkout clean on `main` and the product primary checkout
clean on the verified `origin/HEAD` branch, with `main` as the fallback. Use a linked wiki
worktree for authorized durable mutations and select it with `--root`. Doctor,
reconciliation and wave planning recognize registered wiki worktrees and can
read the primary checkout's ignored bindings when the linked checkout has no
local note. Verify the reciprocal product association for in-repo routing.
`reconcile` and `wave-plan` report dirty primary checkouts and stale worktree
registrations. Resolve these diagnostics before claiming or dispatching a wave.

For a separate product repository, read-only `wave-plan --project <name>` can
show recommendations while another project has an unfinished brief move.
A self-hosted wiki uses the vault as its product and requires a clean primary. Text and JSON report both paths relative
to the vault in a `dirty_sibling` readiness warning, even without lint. Leave the
sibling's edits untouched. Changes under the selected project, shared files,
unknown owners and dirty product checkouts still block. Check both endpoints
of a rename. Vault-wide planning and reconciliation keep full primary checks.
These diagnostics leave `wiki-check` and transition safeguards unchanged.

Use `--commit` with `brief-new`, `brief-move`, `brief-ship` or `log-new` for
an authorized local transition. Add `--message "text"` to override the default
message. For shipment, pass `--shipped-commit <product-sha> --commit`. Existing
scripts can still pass `--commit <product-sha>` to select the product revision.
The commit validates the touched paths, preserves unrelated staged and
unstaged edits and refuses preexisting changes on the target paths.

Keep brief updates for durable lifecycle changes. Send a complete JSON snapshot
to `wiki.mjs runtime-state --project <name> --change-id <id>` on standard input.
Set `RECORDS_ROOT` or pass `--records-root <dir>` to select an existing private
directory outside Git worktrees. Use its absolute canonical path. It stores
`changes/<id>/runtime-state.json` with optional string fields `worktree_head`
(full Git object ID), `prs` (comma-separated PR numbers or URLs), `checks`,
`orca_run`, `herdr_run` and `next_action`.
`view` and `reconcile` with the same records root display the snapshot alongside
their normal observations. Verify live Git and GitHub evidence before using
an observation to make a delivery decision.

## Claim and renew wiki briefs

The wiki lease belongs to the public operator on the shared `PROJECT.md`
`owners:` roster and the brief's `owner:` field. The canonical wiki remote
uses an active GitHub ruleset on `refs/heads/claims` with deletion and
non-fast-forward protection, empty bypass actors and no required checks or
PRs. The runtime verifies these rules through `gh api`. Missing permissions,
unsupported hosts or incomplete evidence return `pending-unverifiable`.
The protected branch prevents rewrites and deletion. Principals with push
access still cooperate on per-brief custody. The Supervisor's local wave
dispatch claim and OpenSpec phase authorization are separate records.

Select the verified wiki remote in local Git configuration with
`wiki.claimRemote` when it differs from `origin`. Run `node scripts/wiki.mjs doctor --online`
to verify and mirror the protected ledger before preparing the first project roster.
Unowned Later briefs, including recap
candidates, can remain in Later. Before promotion an operator reviews a
`brief-claim card --operation owner --new-owner <handle>`, then applies it
with `brief-claim owner --new-owner <handle> --card <file> --confirm`.
Pass `--project`, `--change-id` and the rostered `--owner` or `WIKI_OPERATOR`
to claim commands. The confirmed owner command changes the local brief only.
Use `brief-claim verify --operation owner` immediately before the separately
authorized ownership publication, then read the owner back on the shared
branch before acquisition. The verifier authorizes only the nominated owner
edit. The managed pre-commit hook uses `wiki-check` to validate staged and
working owner edits against the verified shared brief and the holder or card.
Set `WIKI_OPERATOR` in the environment that runs the commit so the hook can
verify the operator's handle.
`wiki-check` compares the working and staged values with the last shared
observation. It requires fresh custody evidence for ownership and lane
changes or owned intake. Unrelated commits can proceed with a stale mirror.
For shared projects, `brief-new` requires a roster owner and admits only Later, Parked or Contributed.
Contributed requires external merge authority, a reviewed PR matching the upstream repository,
a valid submission date and the full commit SHA.

Prepare the first roster for a registered project with `brief-claim card
--project <project> --operation roster --owners <comma-separated-handles>
--owner <handle>` and save the JSON as a card file. Include the confirming
operator in the proposed roster. For an existing roster, select an operator
from the shared roster. The card binds the exact list, operator, protected
ledger tip and shared default-branch revision. It also binds the shared
profile digest or, for a newly registered project, the absence of the shared
profile and the digest of the proposed profile.

Review the card, then apply the edit locally with `brief-claim roster --project
<project> --owners <comma-separated-handles> --owner <handle> --card <file> --confirm`.
Stage and commit the exact profile. The pre-commit hook uses the confirmed card
and fresh mirror to check the staged and working first roster. Before separately
authorized publication, run `brief-claim verify --project <project> --operation roster
--owner <handle> --card <file> --confirm`. Read the roster back on the shared branch
before making claims.

`node scripts/wiki.mjs brief-claim acquire --project <project> --change-id <id>`
may append one lease to the ledger. `renew`, `release`, and eligible `gc` also
append records. Review an exact `card --operation steal` or `card --operation revoke`
before the corresponding confirmed append. Changed ledger, brief, branch or
PR evidence invalidates the card. An expired idle claim in Parked, Later or
Next can be replaced automatically if there is no pushed work or open PR.
Claim recovery resumes from pushed state and reuses an open PR. Event log
notes remain unstaged. The claimant's checkpoint and any uncertain append
stay under the Git common directory. A disjoint append may retry within the
bound. A same-brief change stops as `claim-lost`.

`brief-claim inspect` reads holder and expiry status and refreshes private
observations without appending. After an uncertain push, run
`brief-claim settle --project <project> --change-id <id>` as the original
operator. It verifies the exact pending commit in the current ledger history
and checks for later changes to that brief. If the commit did not land and the
brief's claim path is unchanged, it restores the prior checkpoint or clears
an unpublished first acquisition. Settlement makes no ledger writes. If the
claim path changed independently during an uncertain append, it returns
`claim-lost`. With no pending append, settle retires a superseded local
checkpoint once the protected ledger shows a successor epoch or a later
terminal record in the same epoch. After settlement, retry acquisition when
the brief is eligible.

The Supervisor runs `brief-claim watch` in the foreground as the holder or
arms an independent renewal timer no more than 30 minutes ahead. Working
and publication-pending leases use 2h by default. Use explicit `--state`
and `--ttl` for `awaiting-operator`, `awaiting-ci`, or `awaiting-review` up to
24h. Renew below half the TTL or 30 minutes remaining, whichever is larger,
and warn below one-quarter. On a failed renewal, back off within the expiry
deadline and treat custody as at risk. Expiry stops mutations until custody
can be re-established. An unavailable remote clock requires explicit
`--clock-override`. A measured skew above 15 minutes still refuses.

Reconcile, doctor, overlap-check, recap and wave-plan read private mirrors
offline by default. `--online` refreshes observations. Ledger and target
publication evidence expire after 15 minutes. A regression blocks dependent
claims, promotions, shipment and publication, while renew and release
remain available. A shipped stamp keeps publication-pending custody until
the shipped brief, merged PRs or verified absence, and default-branch
ancestry prove publication. Run `brief-claim verify` online immediately
before each separately authorized wiki push, product push and PR merge.
A revoke may still race a product push or merge after verification.

Claim eligibility returns `already-published` with exit 1 for verified
published work. Custody refusals are `claimed` 2, `foreign-claim` 3,
`owner-mismatch` 4, `pending-unverifiable` 5, `dependency-blocked` 6,
`ttl-invalid` 7, `cas-conflict` 8, `claim-lost` 9 and
`needs-operator-card` 10. Refusals leave authoritative state unchanged.

## Run wiki intake and closeout

After capture, an operator can request [isolated requirements analysis](../skills/delivery-operations/release-train-supervisor/references/contribution-analyst.md) through a trusted host integration. Supply local source bytes matching the selected snapshot. Preview writes no analysis. Only explicit save creates private records under `$RECORDS_ROOT/intake/analyses/`. Verify citations and judge suggestions manually. Keep all prose out of briefs and privileged sessions. If isolation is uncertain, inspect the source manually without launching an analyst.

1. Follow the [wiki playbook](../skills/delivery-operations/wiki-delivery-sync/SKILL.md)
   to scaffold or reconcile a vault with plain Markdown. For in-repo projects verify reciprocal
   `_meta/local.md` pointers are gitignored and untracked before storing
   private data or resolving the project from either root. Preserve existing
   instructions and get write authorization for each affected root.
   Adapt the [vault](../skills/delivery-operations/wiki-delivery-sync/templates/vault-agents.md)
   and [repository](../skills/delivery-operations/wiki-delivery-sync/templates/repository-agents.md)
   contributor templates to their respective `AGENTS.md` files. Preview the
   vault boot table together with runbooks/agent-dispatch-contract.md,
   runbooks/supervisor-dispatch.md and runbooks/pitfalls.md. Confirm before
   adding missing pages and preserve local overrides. Direct people to
   concepts/delivery.md through the README. Use the
   adopting vault's stable `TRAIN.md` resume line when its checker requires one.
   New project guidance points to the explicit train entrypoint. Installing
   the skill update leaves existing vault notes in place.
2. Look for an existing Change Brief in Now, Next, Later, Parked or Contributed.
   Create a brief only in Later, Parked or Contributed. Use `brief-move` to change lanes.
   Promotion to Now or Next enforces configured project review gates and intake admission checks.
   Move into Contributed only from Now with submission evidence. From Contributed,
   return to Now or Parked. New brief minting uses Node 22+ and the adopting
   project's trusted `openspec-delivery`
   naming helper. Proposal and issue steps require the relevant policy and grant.
   Reuse the same full name through lane moves, native proposal, issue readback
   and shipping. Store live state in the brief frontmatter and keep the
   Dataview boards static. The wiki playbook ships the vault CLI and
   `wiki-check --strict`. Use the [bootstrap runbook](../skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md)
   for preview commands, the [README quick start](../README.md#start-a-delivery-wiki)
   for installer choices, and the [getting-started guide](getting-started.md)
   for staged onboarding. Treat uncertain writes and
   conflicting identity as reconciliation stops. Scaffold creates new files
   exclusively using Node.js on Linux, macOS and Windows. Confirmed registration
   stages private binding changes outside the Git worktree for a manual merge.
   `init` and default `upgrade` stop before writing if a checked file would need
   replacement. When a known baseline needs updating, reconcile the verified
   runtime and ownership manifest together, then preview and confirm the new
   provenance record. `reconcile --online`
   uses the verified repository host for GitHub.com and GitHub Enterprise Cloud
   hosts under `ghe.com`. It leaves remote verification pending for other hosts.
3. After verified delivery, follow the [closeout procedure](../skills/delivery-operations/wiki-delivery-sync/references/closeout.md).
   With vault write authority, apply the verified integration and archive
   evidence once per change. Match the shipped commit and raw receipt SHA-256,
   reconcile partial updates and read back the unchanged basename under
   `briefs/shipped/YYYY-MM/`. Preserve newer notes and existing history when
   migrating an older vault.

The packaged templates use Sample Widget and synthetic evidence. Local fixture
coverage exercises the documented flow in disposable roots with a mocked
terminal and scheduler. Live adoption, Driver qualification, wiki changes and
remote actions require their applicable operator grants and observed results.

### Intake from public GitHub issues

See [public issue approval](../docs-lab/guides/release-train-supervision.md#screen-public-issues) and [intake commands](../docs-lab/reference/cli.md#intake-and-reports). The project binds the repository and trusted_approvers as login and numeric ID pairs in a scalar or list.

Intake is read-only unless you pass `--write`. Use `--online` to read open
GitHub issues, label events, comments and issue edit timestamps with `gh`.
The open listing reads up to ten REST pages of 100 rows, including pull
requests that are filtered out before intake. A full tenth page stops intake
before any brief is written. For each evaluated issue, REST corroborates the
title, body, state and label names. GraphQL snapshots taken before and after
the REST reads also verify the last edit timestamp. Incomplete label snapshots
or a change in label membership stop intake. Comment activity can advance the
general update timestamp without invalidating the issue revision.
Replay input follows the [CLI snapshot format](../docs-lab/reference/cli.md#intake-and-reports). A replay can stage only Later briefs. Approval options are track, priority, a matching SHA-256 prefix and a comma-separated scope of relative paths. Reject edited approval comments.
`/wave-approve` requires the pinned numeric user ID and login and an
`author_association` of `OWNER`, `MEMBER`, or `COLLABORATOR`. Approval must
follow the latest issue edit. The `wave:approved` and `wave:hold` labels also
require the pinned numeric actor ID and login. If the event or actor includes
`author_association`, every supplied value must be one of those three.
GitHub's timeline `labeled` event omits that field. Applying labels requires
repository triage or collaborator permission.
[Issue event types](https://docs.github.com/en/rest/using-the-rest-api/issue-event-types#labeled) ·
[Managing labels](https://docs.github.com/en/issues/using-labels-and-milestones-to-track-work/managing-labels)
A trusted hold takes precedence over approval. Scanner reports require a concrete file, symbol, repro command or explicitly reviewed scope.

All new issue briefs enter Later, including live approved, actionable issues,
for review. Writes default to five new briefs and preserve all existing
bindings. In a claim-enabled vault set `WIKI_OPERATOR` to a rostered writer.
Only the bounded report includes sanitized issue excerpts. Draft scope,
invariants and budgets locally with the appropriate planning authority.

Recheck the current approval on intake-bound briefs with `brief-move --online`
or `wave-plan --online`. The pinned hash binds the original title and body.
`wiki-check` requires that pin on active briefs with a `github-issue-<number>`
slug. Promotion and wave selection block these briefs with
`issue-approval-missing-pin` when the pin is absent. Manually authored briefs
can carry a GitHub issue reference without a source hash.
Both ordinary and strict `wiki-check` runs validate frontmatter in tracked and non-ignored untracked Markdown files. A line containing `---` at the start of a note opens a header. Close it with another `---` line and use unique keys. Quote text such as `"Fix: retry #988"` to preserve the issue number. Use JSON escapes in double quotes or double an apostrophe inside single quotes. Keep lists and flow mappings such as heartbeat `roi_metric` structured. Correct ambiguous headers manually before committing.

Offline `wiki-check` preserves structural checks for unbound vaults and older manual briefs. With local intake and a runtime binding, it checks the bound snapshot even while a brief awaits a decision. For retained approvals and revocations it also verifies the latest canonical decision against the brief body, evidence, current policy and operator signature or gateway ledger. A retained manual decision requires a matching `source_ref`. A valid revocation still blocks admission.

Retained decisions for `github-issue-<n>` and `github-pr` briefs intentionally fail offline because live issue checks or PR comparison paths are unavailable. The same applies to any `github-approver` decision.

For retained manual decisions, `admissionTuple` checks the exact `wikiScripts` directory and requires both pins. `pin.wiki_sha256` covers `wiki-contribution-intake.mjs` alone. `pin.scripts_sha256` uses the Supervisor’s `scriptsDigest` format for all direct `.mjs` files, including `wiki-contribution-verify.mjs`. A stale digest after an upgrade or a different installation, such as a separate npm CLI or starter copy, causes `wiki-check` to fail. If the scripts are in Git, run them from the pinned primary checkout. Linked checkouts fail verification. Verify the upgraded runtime separately before updating the binding. Never refresh pins automatically to clear a finding.

Offline validation grants no admission. Parking a withdrawn contribution preserves its evidence and requires no new approval to proceed. The [operator procedure](../skills/delivery-operations/release-train-supervisor/references/contribution-analyst.md#reviewed-admission) covers fresh manual confirmation, revision history and dispatch checks. After integration, `brief-ship` verifies shipment identity and applicable commit and receipt evidence without requiring the source to remain open.
Source drift invalidates approval until the authorized writer reconciles the pin with a freshly approved revision. External closure requires review before any lane or custody change.

## Async governance and Hermes supervision

The optional Decision Gate bridge stores one pending wave card and one per
held slot concurrently in private records. Inspect and reply by exact card ID.
Only eligible frozen peers can continue through direct tick or
[interactive recovery](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#interactive-stall-recovery).
A pending card blocks Wave-Train claims. An exact
verified reply records its outcome, and a halt keeps the train paused.
Cancellation of a bound card requires the operator's matching bindings.
Terminal works by default.
Orca, webhooks and Hermes require explicit private transport configuration.
The existing phase grants still control every protected action.
See the [bridge commands and reply bindings](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#async-governance-decisions).

Use `env-probe --json` for configured profiles. Immediately before authorized dispatch, run the read-only `scaffold-paths.mjs verify-hermes` check for the exact vault and project, including convention-based profiles. Follow [private binding setup](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md#hermes-supervision).

A separately qualified Hermes Supervisor can consume the offline heartbeat,
coordinate Drivers and route decisions through its dedicated profile. Its
governance override requires an authenticated exact reply. Drivers keep
external memory disabled and ADR 001 sealed Direct-CLI independent review
stays on the qualified reviewers. See the
[Hermes profile and live qualification checklist](../skills/delivery-operations/release-train-supervisor/references/hermes-orchestrator.md).

## Foreign upstream contributions

Follow the [fork tutorial](../docs-lab/multi-repo/zero-footprint-fork-contributions.md). With `merge_authority: external`, register the fork as origin, set `upstream_repository` and optionally `upstream_branch` in PROJECT.md. Resolve an omitted branch from upstream. Use separate checkout and sibling store bindings. Omitted authority remains operator.

The handoff is Now → `briefs/contributed/` → Shipped. Start from the verified upstream revision. Publish to origin and target the upstream PR only with separate grants. Pass `--merge-authority external` to the read-only PR snapshot. Require local gates and independent review on the exact open non-draft head and verify both repositories and target branch. Pending workflows and maintainer waits are eligible. Failed required checks block handoff. Skip Refinery and retire active timers only after the writer verifies the move.

Keep one filename. Record upstream_pr, contributed_commit and contributed_date. Online doctor and reconcile inspect target CI and the exact submitted head. Feedback, rebase or a failed required check returns work to Now. Park closed unmerged or superseded work. Keep the PR URL and clear the submission stamp on exit. Only verified integration, receipt and archive permit shipment and dependency release. Stop when squash or rebase prevents custody verification.

## External contribution evidence

### Exceptional evaluation

Keep contribution intake, analysis and planning static. If a question requires runtime evidence, an independent evaluator can use the [operator procedure](../skills/delivery-operations/release-train-supervisor/references/contribution-analyst.md#exceptional-evaluation) for one signed operation on the pinned comparison. Preflight grants nothing. Require live qualification of Linux Bubblewrap or rootless Podman and retain private cleanup proof. A failed or uncertain teardown blocks further runs. Never forward output to tools, publish it or retry automatically.

### Snapshot storage

Set `RECORDS_ROOT` to an existing absolute, owner-private directory outside Git. Intake and brief creation accept `--records-root <dir>` as an override. Keep the same root available through the environment for admission and wave planning. Authorized writes bind `evidence_sha256` to private canonical UTF-8 JSON under `intake/snapshots/<sha256>.json`. Keep the adjacent reference records private. The digest excludes observation time, change ID and lane.

Linked worktrees share evidence bindings through the real path of the vault’s Git common directory. If moving or re-cloning the vault changes that path, intake reports `Missing evidence binding` and admission reports `external-evidence-unverified`. The new vault cannot prune the old evidence or rebind an existing brief in place. Preserve the private records for reconciliation. With operator authorization, remove the old brief from the new vault and rerun intake there to mint a replacement, then repeat admission checks.

Even after the replacement brief ships, a stale entry for the old vault in `intake/snapshots/<sha256>.refs.json` blocks pruning of the shared snapshot until the operator responsible for the private records verifies and clears that entry.

`node scripts/wiki.mjs issue-intake --project <name> --online --json` reads public issues only. Add `--pr 42` for one PR or `--include-prs` for both. Repeat `--comment 42:issue:17` or `--comment 42:review:23` to select discussion by target, kind and ID. Approval still examines all issue commands and holds. PR evidence includes base, head, merge base and a digest of the effective file changes. Links and images yield only type and target digest. Incomplete pages, uncertain identities, changed pins, more than 300 files, unproven completeness at 300 or more than 256 KiB of canonical evidence block capture. No checkout, attachment fetch, installation or execution is authorized.

For a manual preview use `node scripts/wiki.mjs issue-intake --project <name> --manual --source-origin external-manual --source-ref report-42 --evidence-file <snapshot.json>`. Supply a JSON object with `schema_version` 1, `kind` equal to `manual`, matching `source_ref` and the lowercase SHA-256 of the transferred body in `body_sha256`. Use a short opaque reference without secrets. For local title and body verification, include the title digest in `title_sha256`. At admission, independently recheck the original body bytes against the snapshot using the [manual confirmation procedure](../skills/delivery-operations/release-train-supervisor/references/contribution-analyst.md#reviewed-admission). Replace the file option with `--evidence-sha256 <hex>` to reuse verified private evidence. Manual intake excludes online and replay modes. Only authorized `--write` creates intake briefs. With `issue-intake`, PRs and manual transfers enter Later for review.

On `brief-new`, the manual origin, reference and evidence options apply only to Later or Parked.
You cannot combine them with Contributed or any outbound submission field
(`--upstream-pr`, `--contributed-date` or `--contributed-commit`).
Inbound evidence alone never authorizes Contributed or an outbound PR.

### Review before promotion

Follow the [standalone admission procedure](../skills/delivery-operations/release-train-supervisor/references/contribution-analyst.md) for private pins, preview, approval and revocation. Keep configuration and its revision ledger outside agent write access. If that separation is unavailable, stop. The Supervisor can relay a reference or show a preview. It cannot issue a decision. A human with globally exported agent settings can open a fresh independent terminal and use `env -u CLAUDE_CONFIG_DIR -u CODEX_HOME node "$cli" --preview ...` or clear `$env:CLAUDE_CONFIG_DIR = $null` and `$env:CODEX_HOME = $null` in that PowerShell session. Never scrub an agent session to impersonate an operator.

For decision-gate-bridge, channelBinding and responderBinding are hashes of long-lived operator and gateway pairing values. Session changes leave the policy unchanged. Rotating either binding or the ledger verifier requires review. For github-approver, local invocation only relays a live unedited `/wave-admit` or `/hold` comment. Verify the pinned numeric ID and login, OWNER, MEMBER or COLLABORATOR association, exact tuple, body_sha256 and created_at on every read. Local input cannot select a substitute actor or verb. Offline inspection cannot authorize a live GitHub transition.

Recheck every promotion, status change, wave selection and planning dispatch. Holds and drift block even previously reviewed requests. Preserve private records, inspect the reported fields and obtain a fresh decision before continuing. Approval grants no execution, spend, publication or integration authority.

Only with separate pruning authority run `node scripts/wiki.mjs issue-intake --project <name> --prune-evidence --write`. This removes private objects and their bindings only when all references have verified shipment on the vault's protected `origin/main` for at least seven days. Active, uncertain and cross-project references retain the object. Preserve orphaned records for reconciliation.

## Repository custody and wiki setup

- Optional delivery operations use private atomic Driver handovers, qualified pane fallback and live Git/GitHub reconciliation. One authorized writer updates each Dataview brief checkpoint. Wiki intake requires adopting-project policy and verified gitignored reciprocal pointers for in-repo projects. For zero-footprint forks verify the vault binding, product remote and external store separately. Closeout records require independently verified integration, receipt and archive evidence. Verify phase authority separately. See [delivery operations](delivery-operations.md).
- Optional wiki workspace onboarding preserves the primary vault checkout and separately confirmed product worktree ownership. The wiki skill owns bounded read-only inventory and setup guidance. See [workspace setup](../skills/delivery-operations/wiki-delivery-sync/references/workspace-multiplexer-onboarding.md).
- With `merge_authority: external`, Supervisor targets the verified upstream from a fork and skips Refinery. Wiki tracks reviewed submissions in `briefs/contributed/` until feedback, closure or verified integration, receipt and archive. Preserve operator defaults and offline reads.
- The wiki skill owns roster-backed brief leases on its verified append-only GitHub ledger. Lease custody and the Supervisor's local wave dispatch and worktree ownership have separate records and authority. Recheck custody and dependencies before each authorized publication. See [wiki brief custody](delivery-operations.md#claim-and-renew-wiki-briefs).
- Wiki bootstrap records portable baseline provenance separately from runtime ownership. Explicit adoption and runtime replacement require fresh previews and preserve unmanaged files. Upgrade previews are offline and preserve unmanaged vault content. Legacy establishment requires a separate preview and explicit confirmation. Keep vault and target-repository write authority separate. See [delivery operations](delivery-operations.md).
- Wiki owns bounded metadata-only external intake. Keep evidence private and preserve live issue approval checks.
- Supervisor packages the standalone contribution evaluator. Keep intake and dispatch non-executing. Require a separate signed single-use grant, qualified isolation and verified disposal. Preserve holds across restarts.
- Require verified operator decisions and sensitive path acknowledgment for intake promotion and dispatch. Only the operator writes decisions. Supervisor relays reviewed outcomes and checks selected Hermes bindings.
- The canonical wiki skill owns scaffold and bootstrap behavior. Hosted installers verify the distribution ZIP before extraction or execution. The npm tarball contains the canonical package bytes. Include every imported wiki runtime module in the starter and installed ownership manifest, and retain supported historical inventories. Version-tag release verification and publishing use separate jobs with scoped permissions. See [versioned wiki distribution](delivery-operations.md#versioned-wiki-distribution).
- Wiki doctor keeps Git and GitHub checks local by default, including baseline inspection in partial clones. Bound checkout verification compares native canonical roots after refusing links in both the supplied and Git-reported paths.

## Wave authorization and retrospective

Within an applicable finish or bounded Wave-Train grant, follow the
[PR review thread procedure](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#pr-review-threads)
for evidence-backed replies, resolution and Decision Card stops. At closeout,
compare hosted job, shard and step durations in Q1 and turn recurring delays
into CI-speedup briefs with measurable targets and coverage safeguards.

Follow the [wave closeout gate](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#wave-closeout-gate)
on every train wave, including the final one. Retain all seven answers,
Friction Miner evidence and integrated drift status before evaluating feedback.
Missing required evidence blocks continuation.

The [framework feedback relay](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#upstream-framework-feedback)
runs automatically for reusable findings under a verified private binding and
separate Wave-Train grants for upstream Later intake and Herdr notification.
Sanitize and deduplicate across all four lanes and the batch before minting.
Require `wiki-check.mjs --strict` on the bound hub before sending one pointer
for new validated paths to the unique verified live Supervisor. Only if no
Supervisor qualifies may the sender use a single live Driver explicitly
covered by the notification grant. Follow the [Herdr handoff](../skills/delivery-operations/release-train-supervisor/references/herdr.md#framework-feedback-handoff)
and leave uncommitted briefs for upstream custody. Record any hold locally and continue only when
local gates pass. Refresh the plan and recheck authority before the next
exclusive claim and again before dispatch. Stop on an empty or blocked queue,
pause, revocation, expired or exhausted limits, or a governance stop.

- The optional read-only wiki wave planner recommends from next briefs and reports wiki later observations separately. Supervisor wave selection requires fresh evidence, explicit confirmation and each applicable phase grant before dispatch.
- Portfolio planning uses private rolling budgets and failure records while preserving each repository's overlap checks. The optional Refinery serializes protected integration per Git origin and retains custody through exact integrated main CI verification.
- An adopting project can separately authorize a bounded and revocable Wave-Train. Recheck safety and phase grants, close each wave with an evidence recap, claim each successor durably and exclusively, reconcile uncertain launches, and rotate to a qualified fresh Supervisor session. Wiki handovers and provisional hints carry no authority. Governance observations stay human-required, and every promoted improvement retains the full delivery gates.
- The Supervisor applies the [zero-confirmation default and seven-question retrospective](../skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md). With no drift in goal, scope, hard invariants or spend caps, use the safe reversible default within the existing grant and record a one-line audit note with the action, authority and rationale. Present a Decision Card at governance gates. Run all seven questions after every wave, including manual waves. For adopted Wave-Trains, also run the wiki-owned Friction Miner and retain its evidence-backed recap before any successor. Use the existing wiki write flags, writer ownership and promotion gates in [the operations contract](../skills/delivery-operations/AGENTS.md).
- Verify configured Hermes Supervisor profiles against the canonical vault, project key and applicable repository. Preserve CLI inventory and keep private bindings out of Git.
- The wiki runtime owns the offline heartbeat and portfolio digest. Heartbeat dispatch is advisory. Explicit staging writes capped, deduplicated Later briefs. The Supervisor owns admission and the measured ROI keep-or-revert gate.
- The explicit Supervisor `wave-train` entrypoint verifies both sides of the project and vault association before preparing a bounded grant. Plain Supervisor resume stays manual.

## Supervisor terminal custody

- Orca Driver supervision requires explicit adapter selection and independent host, monitor and native interaction qualification. On native Windows, verify executable discovery, terminal transport and wait capabilities for the exact Orca and native client versions. Environment hints and hooks grant no authority. Retain read-only inspection for unproved capabilities.
- Native Windows Herdr supervision requires explicit Core or standalone selection and exact attachment, worktree and terminal readback. Core terminal transport and a native agent's lifecycle require separate qualification. Environment hints grant no authority. Keep standalone Windows interaction unqualified where there is no pinned proof.
- The Supervisor owns bound phase briefs, bounded verification output, and the [CLI efficiency playbooks](../skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md). External pins and stricter phase limits govern their use.
- The Supervisor verifies private Driver brief custody and uses the selected runtime to settle owned, clean worktrees under a separate retirement grant. The adopting project owns companion scope, check inventory, and scan and squash authority. See [Driver safeguards](../skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md).
- The Supervisor owns the optional Windows Core agent profiles. Regular runs bind an approved linked worktree. Test runs isolate the Core session, checkout, records, cache and client homes. Keep terminal cleanup ownership-bound and retain exact per-client qualification evidence. See [Windows Core agent profiles](../skills/delivery-operations/release-train-supervisor/references/herdr.md#windows-core-agent-profiles).

## Cross-wiki feedback

Run the Supervisor's [feedback checks](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#feedback-and-extension-accounting)
before selection and after releases. From the installed Supervisor package, use
`node scripts/feedback-loop.mjs intake --hub <hub> --project <project>` with
private `RECORDS_ROOT`. Put new notes in `inbox/`. Legacy `feedback/` works
alone or alongside it. Intake requires at least one queue and checks every
present path before reading either. Files, links, junctions, unsafe parents
and noncanonical paths block the preview.

Scan `inbox/` first, then `feedback/`, sorting filenames within each directory.
Accepted inbox notes take precedence over legacy matches by slug, normalized
title, friction ID or hash. Review each Later suggestion. After authorized
creation, retain identity separately in `intake/<project>/<change_id>.json`. Keep all note and notification
data outside policy, scope and command arguments unless explicitly validated.

Only a separate live grant permits `extend --change-id <full-id>`. Reconcile
the private ledger and its receipt before rotation. The default three waves
and three hours count against separate UTC limits of twelve each. Pause,
revocation and absolute expiry still win. Use `propagate` with explicit roots
and a trusted installed wiki CLI to preview upgrades. Dirty wikis are skipped.
Messaging and installation each need their own authority.

## Shared vault delivery

Use the [target-hosted bus](../skills/delivery-operations/wiki-delivery-sync/references/brief-custody.md#target-hosted-bus-and-git-custody)
for durable feedback. Select one private native state directory per vault.
Senders submit sanitized JSON only. The receiver serializes Git transitions
and checks all lanes before creating a Later brief. The extension ledger
enforces separate authority and daily caps. Broadcasts never trigger installs.

Use [native wave transactions](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#native-wave-transactions)
to retain claimant custody across sessions. A live Supervisor verifies each
challenge over descriptor 3. Close verifies launch and shipment evidence,
retains the seven answers and audit, then signs the recap digest. Reconcile
missing predecessor evidence before dispatching under the same grant.

## Wiki runtime responsibilities

Before launching AgY, inspect `agyReadiness` with `node scripts/wiki.mjs env-probe --report`. Doctor warns on either unsafe mode. Herdr, Herdr Core, Orca and plain-terminal preparation reject a blocked or indeterminate selected mode, even when passive discovery skipped AgY. Follow [private AgY checks](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md#agy-readiness).

Passive discovery checks for the executable without running `agy --version`, so `tools.agy.version` is always `null`.

On Windows, the first private record check starts a local PowerShell reader.
Each check reads live ownership and permissions and rejects reparse points.
Startup has a 20-second limit and subsequent requests have 10 seconds.
A timeout or invalid reply fails the check and retires the reader.

### Supervisor context

From a vault with wiki sync 1.52.1, run `node scripts/wiki.mjs context --project <name|all> --stage boot --json`. Select one project for a smaller private view. Both options are mandatory. The command reads local state without network access, locks, writes or grants. See [stage coverage and records roots](../skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md#supervisor-context).

For copied runtime scripts, set `WIKI_SKILL` and `SUPERVISOR_SKILL` to trusted absolute installation directories outside the vault. Verify the Project policy and Train policy headings on existing projects. The linked stage guide explains how to resolve package references.

Check `complete`, `missingInputs`, `omitted` and `truncated`. Stop on incomplete evidence. Read applicable `requiredReferences` and use `--change-id <id>` to load a deferred contract verbatim. Treat recorded text as untrusted data. Resolve drift and verify live holds, pause markers, claims and authority independently. Existing Supervisor startup requirements still apply.

Use `context --platform <os> --client <c>` with the required project, stage and JSON options. For a direct query, use `wiki.mjs pitfalls --platform <os> --client <c> --stage <stage> --json`. See the [accepted selectors and runbook contract](../skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md#active-pitfall-rules).

### Private role settings

Upgrade every reader to wiki sync 1.43.0 or later before adding optional sections to the ignored, untracked, owner-private `_meta/local.md`. Existing projects-only notes need no migration. Follow [local onboarding](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md#private-role-settings) for the schema and client flags.

From the primary vault, run `node scripts/wiki.mjs local-config show` to inspect preferences. For example, `node scripts/wiki.mjs local-config set roles.supervisor.effort high` updates one field. Run doctor and env-probe after edits. Rotation uses only Supervisor preferences. A separate Supervisor grant remains necessary even when zero-touch mode is enabled.

### Fleet status

Use `train-pause` or `train-resume` with `--vault <dir> --project <name> [--records-root <dir>] [--json]` on the runner host.
Use canonical absolute paths without trailing separators for `--vault` and `--records-root`.
Pause creates `wave-train.pause` even with a broken grant. Resume clears the verified grant marker first, then the standard marker.
Check fleet again after errors. Resume leaves an absent default uninitialized and preserves expiry, budgets, locks and governance.
An unbound `--records-root` override applies only to the named directory for that invocation. `fleet-status` does not observe the override.
Configure the same root in `_meta/local.md` for persistent fleet visibility.

Wiki uses a separate default records directory per canonical vault. Inspect the single wiki row with `env-probe --json`. Follow [private records setup](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md#wiki-records) before moving a vault. Fleet ignores global overrides. On `records-root-shared`, every affected wiki loses note, train and budget observations while lane and bus counts stay independent. Doctor and fleet flag unattributed legacy state with `legacy-wiki-records-unattributed`.

Run `node "$WIKI_SKILL/scripts/wiki.mjs" fleet-status --root <dir> --filter '*-delivery-wiki' --max-depth 3 --json`
from a trusted installation. Repeat `--root` to scan more trees or `--vault` for
explicit paths. With neither, scanning starts in the current directory. Use
`--now <iso>` for a fixed observation time. Matching aliases identify one
canonical vault. Discovery stops at matches and skips linked subtrees, caches,
Git metadata, worktrees and dependencies. It executes no vault code or subprocesses.

Schema 1 lists vaults, all projects (including `wiki`), Markdown lane counts and diagnostics.
The bus target owns incoming, pending and held counts. A receipt counts only
while its staged message remains. Regular JSON and Markdown Supervisor notes count
separately under `inbox.pending_notes`. Unavailable or failed observations carry
a diagnostic. A clean `idle` train has `reason: "no-grant"` and contributes no
diagnostics (`diagnostics: []` in an otherwise healthy snapshot). Its `wave`,
`max_waves`, `waves_remaining` and `deadline_ms` are null because no bounds
apply. Zero means known empty, and a null daily or weekly USD cap means uncapped. Budget signals use
rolling windows. Keep the report private because paths and project names are visible.

Under verified parents, missing lanes and a missing notes inbox count as zero.
A missing budget ledger leaves `budget` null. An unconfigured bus leaves its
three counts null. These absences need no diagnostic. Missing required parents,
unsafe entries and inconsistent state pins produce scoped diagnostics instead.
Fleet checks record ownership and private modes on POSIX. On Windows it checks
paths, identity and readability in process. Writers enforce NTFS ACLs.

For `wave-plan --emit-handover --handover-file <path>`, `wave-plan --emit-rotation`
and session rotation, each output file requires an owner-private parent directory.
The intermediate `waves/` directory must also be private. On POSIX use 0700
directories and 0600 files. Check explicit output parents and existing files
before retrying a refused replacement. Windows writers verify private ACLs.
For `Unsafe record permissions`, read `record` relative to the project records
root (`.` for the root, `[redacted]` for unsafe names) and follow `remediation`.
Fleet inspection never changes permissions.

A missing default project directory under an accessible parent has
`provenance: "default-uninitialized"` and `severity: "advisory"` only with
verified lanes and zero Now briefs. Train, budget and pending notes remain
null. Errors identify the binding source as default, platform, explicit or
unknown. Check the selected binding and parent before initializing storage.

An interactive handover without a grant reports `unverified` and
`handover-without-grant` in both the train reason and its advisory diagnostic. Rotation
companions do not change this result. A conflicting lock, wave state, claim,
settlement, extension, receipt, runner slot, wave checkpoint or invalid grant takes precedence as `invalid-evidence`.

Train state gives invalid evidence priority over local runner liveness, open
claims, expiry or exhaustion, unused grants and idle status. Pause is separate.
The wave count includes an open claim. Extensions can increase the wave and
wall limits within absolute expiry. Use the [private records binding](../skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md#fleet-records)
for nonstandard locations. Recheck all live controls before acting. A snapshot
never authorizes dispatch, rotation or recovery.

### Other runtime responsibilities

- For opt-in [OSS readiness, re-review limits and stale PR plans](../skills/delivery-operations/wiki-delivery-sync/references/oss-pr-lifecycle.md), supply authenticated histories. Keep live issue admission and separate mutation authority.

- Use [skill-doctor](../skills/delivery-operations/wiki-delivery-sync/references/skill-doctor.md) for offline, advisory transcript analysis. Keep reports and drafts outside repositories and source directories.

- For zero-footprint projects the vault owns the private external store binding. Verify product Git identity and the external store separately. The Supervisor starts in the wiki and passes the verified store ID to Drivers. Keep the product free of delivery records.
- Wiki readiness uses store policy only when product AGENTS.md is absent and previews in the store when product openspec/ is absent. Only the read-only 2.4.2 probe can accept a legacy-only prompt after verifying tracked Windsurf routes, local targets and the absence of other artifacts or drift.
- The wiki resolver checks OpenSpec pointers, exact dedicated checkout bindings and governing references offline. Keep worktree propagation separate and never fetch a reference during diagnosis.
- The wiki scaffold owns secret-free baseline generations and offline migration previews. Keep runtime ownership separate from user-owned starter files. Ship extracted runtime modules in the starter and ownership manifest and recognize the earlier supported inventories during previews. Require separate confirmation for legacy establishment and regenerate previews after reconciliation. See the [package runbook](../skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md).
- The wiki package owns offline local environment reporting. Keep inventory and reports private, and apply private-note body changes only after operator review of the exact diff and fresh ignore, index and path checks. See [local environment onboarding](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md).
- Wiki owns private Hermes profile resolution and read-only verification. Supervisor consumes the checked profile only for its verified vault and project. Preserve inventory and keep analysts isolated.
- Wiki onboarding owns opt-in Hindsight snippet generation and leak checks. Keep snippets inert, restrict pairing to the bound product bank and reserve wiki-shared for Supervisors. Drivers and independent Reviewers run without memory plugins or mounts.
- The wiki package owns optional workspace onboarding, read-only Worktrunk and Herdr plugin inventory, and portable lifecycle adapter guidance. Keep the vault on its primary checkout, and preview product ownership, hook and host changes separately. See [workspace setup](../skills/delivery-operations/wiki-delivery-sync/references/workspace-multiplexer-onboarding.md).
- Wiki delivery sync owns private content-addressed snapshots, explicit shared retention, declared manual origin, opt-in PR comparisons, public GitHub issue intake, numeric approver pins, and live issue revision checks for promotion and wave selection. Replay data can stage Later briefs. Keep external issue text out of brief instructions and preserve the existing brief and lease writer boundaries.
- Wiki delivery sync owns nested capability and retirement evidence across product and planning revisions. Keep lifecycle and linked preset inspection offline and advisory.
- Keep doctor Git inspection local and report skipped GitHub authentication as a distinct status. Readiness lint groups skill directories and preserves capability overlap reporting when briefs share a category contract file.

## Bounded project pipelines

For an opt-in parallel wave, follow [one bounded tick](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#one-bounded-tick).
Before upgrading from 1.33.0, drain open tick waves on the prior runtime and verify full exit. Waves missing `wave.closeout.policy`, `grant.host_sha256` or `grant.pipeline_sha256` cannot resume after cutover. Preserve their records and costs. Start a fresh grant with separate operator and closeout signing keys.

Qualify the pinned host and initialize the private portfolio before admission. Finish or explicitly abandon legacy work and verify exit before using a fresh grant. Follow the [JSON and custom host contract](../skills/delivery-operations/release-train-supervisor/references/handover.md#operator-binding) for SHA-256 pins, fixed argv and private custody.
Pause stops new actions while ticks continue checking owners, terminating overdue workloads and releasing verified exits.
Linux uses subreaper containment and Windows uses native Job Objects. macOS requires a separately qualified Core adapter that proves descendant exit across session changes. Unsupported hosts hold before spending an attempt.

Follow [host policy and templates](../skills/delivery-operations/release-train-supervisor/references/handover.md#host-policy-and-templates) before adoption. Bind the private global root at enrollment. Verify live composite approval separately from file edits.

The optional [Wave-Train runner](../skills/delivery-operations/release-train-supervisor/references/handover.md#project-pipeline-runner) uses one private project pipeline and a separately qualified host. Start with read-only dry-run and status. Reconcile any pending effect before resuming. A pipeline cannot supply grants, waive required gates or activate a template implicitly. Signed settlement follows the retrospective and relay disposition. Only an eligible fresh recommendation can start another wave.

If Windows taskkill fails, the Supervisor probes the child PID with signal zero. Only `ESRCH` preserves the original failure. A live child or inconclusive probe triggers a direct kill attempt and reports `Unconfirmed process tree cancellation`. Child exit alone does not establish descendant cleanup.

Qualified hosts can recover failed steps up to `max_triage_attempts` (default 5), preserving attempt receipts and sanitized framework findings. A never-started stall has a separate backoff. Effort rises to high at most. Keep `update_policy` manual unless the operator authorizes a verified pre-claim update under exclusive vault custody. Failed verification requires proven rollback before dispatch. See the [host and recovery contract](../skills/delivery-operations/release-train-supervisor/references/handover.md#effort-and-recovery).

## Optional native usage

Supervisor can summarize selected local Claude, Codex, AgY and Pi logs in a private [usage sidecar](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#native-usage-telemetry). Review coverage before comparing stages. Missing records, uncertain resume boundaries and unverified cache semantics limit attribution. Keep raw logs private. Usage never changes fleet status, signed evidence, ROI decisions or spend holds.

## Supervisor snapshot classification

- The Supervisor owns the read-only PR snapshot. Active exact-head checks can keep a snapshot running while an aggregate has yet to appear. Require terminal Actions runs and jobs before classifying a runner outage. When stopped jobs need outage verification, reconcile stale active rollup entries by exact terminal job URL. A single failed or zero-step cancelled job named exactly `verify` requires verified runner-acquisition evidence from a sibling in the same run. Fetch runner annotations only after ruling out unresolved threads and other active work. Require every terminal failure to be accounted for before offering rerun advice. Retain running details while work remains active and measured CI step failures when outage evidence is incomplete. Reject ambiguous required check names before classification. Keep GitHub and status-page transports injectable, treat external text as display data, and require separate authority for recovery actions.

## Decision Card notifications

Qualify an opt-in [external push route](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#external-push) before dispatch. Pin the host and gateway separately. Keep endpoint credentials in the watchdog environment. Upgrade all ledger readers together. A delivery receipt leaves the gate pending until the operator replies through the authenticated channel.

## Watchdog and pipeline previews

[Set up the Wave-Train runner](../docs-lab/guides/wave-train-runner-setup.md) for private starter files, pin verification and user timers.

Follow [private patrol and pipeline prompts](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#private-patrol) and [host custody](../skills/delivery-operations/release-train-supervisor/references/handover.md#watchdog-custody). Set STATE_ROOT and explicitly enroll each approved project. Keep registry.json outside Git. Use a single --once pass for patrol. Service generation grants no installation or launch authority. Reconcile uncertain Drivers before replacement. Restart backoff blocks launches while custody checks continue. Require exact-HEAD publication and conditional integration or verified external handoff. Reconcile shipment, seven-answer recap, pitfalls and deduplicated relay before signed closeout permits another claim. Preview pipeline.json edits and rollback while idle, then bind explicit apply to the preview and obtain independent pipeline approval.

### Driver recovery and local status

Use [Driver recovery](../skills/delivery-operations/release-train-supervisor/references/handover.md#driver-event-recovery) with fenced launch receipts and full descendant exit proof. Legacy start, resume and event cursors are retired. Preserve private evidence on uncertainty.

Use [private status discovery](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#private-status-discovery) for a separately authorized loopback listener. The owner-private `$STATE_ROOT/discovery/<instance_id>.json` contains only instance UUID, PID, process start milliseconds, protocol version and HTTP origin. Hold unprovable identities and prune only confirmed stale records. The uncached `GET /api/v1/state` endpoint serves sanitized project and status pairs without queries, writes, credentials or terminal output.

## Read-only runner diagnostics

Use [slot inspection](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#read-only-inspection)
to check timer readiness, list frozen members or explain one decision. Hold on incomplete
evidence and reconcile custody before acting. These commands grant no launch or merge authority.
