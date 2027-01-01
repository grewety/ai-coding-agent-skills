# Environment preparation

Only [exceptional evaluation](delivery-operations.md#exceptional-evaluation) needs a dedicated Linux account, delegated cgroup v2, local Git objects, a minimal isolated Python 3 runtime and qualified unprivileged Bubblewrap with setpriv or rootless Podman. Portable tests use synthetic providers and cannot qualify a host.

Use [host preparation](../docs-lab/start/environment-preparation.md) for setup. Require discovery and execution checks in the actual client, plus separate [role setup](configurable-backends.md) and [worker qualification](worker-runtime.md) for independent review.

Before creating Windows verification worktrees, check [Git for Windows long path support](../docs-lab/help/troubleshooting.md#git-for-windows-reports-a-path-too-long).

Jump to [packaging, versions and release verification](#development-and-publishing) or [standalone orchestration](standalone-orchestration.md).

For shared vaults, prepare [private native state and live wave custody](delivery-operations.md#shared-vault-delivery) before enabling writes.

## SDLC

On the Supervisor host, verify the project’s [OpenSpec minimum and skill freshness](openspec-workflow.md#supervisor-openspec-admission) from the bound checkout before scheduling Drivers.

The process is [OpenSpec plus these companion skills](openspec-workflow.md).

OpenSpec propose, apply, sync and archive own the change package and current behavior specs. This repository does not vendor those actions.

Before using the workflow, follow [Install the upstream OpenSpec prerequisites](openspec-installation.md):
CLI **2.4.2** (the npm package requires Node **22.20.0+**), Git, and **seven required upstream workflow skills**,
including advisory verification. The guide separates Hermes profile enablement,
Claude account uploads versus Code execution, and Codex user-global setup.
The optional upstream `/openspec` router (`$openspec` in Codex) selects workflows. Opt-in Lifecycle Actions supply agent guidance
under the same governed workflow boundaries.
Governed naming, charter review, frozen approval and separate finish authority
apply to every routed step. Project-scoped `openspec update` repairs project
packages and preserves global skills. Refresh global skills from a separate
global-scoped context. [Presets and dedicated store checkouts](openspec-installation.md#optional-presets-and-dedicated-checkouts)
are optional. Preview updates with `openspec update --dry-run --json` and check
`asks` before unattended operation.
The five packages below complement those prerequisites. The separate [delivery operations](delivery-operations.md) packages `release-train-supervisor` and `wiki-delivery-sync` are optional and add no workflow prerequisites.

| Skill | What it adds |
| --- | --- |
| [openspec-delivery](../skills/software-development/openspec-delivery/SKILL.md) | Automatic workspace setup, bounded execution and verified closeout, with lossless evidence representation. |
| [openspec-next](../skills/software-development/openspec-next/SKILL.md) | Inspect or advance the approved local goal or first eligible ordered task group. |
| [git-commit-message](../skills/software-development/git-commit-message/SKILL.md) | Logical batches, a preview, and exact staging. Commit authority stays explicit. |
| [capability-wireframes](../skills/software-development/capability-wireframes/SKILL.md) | Stable HTML/PNG review for a primary human-facing surface. |
| [autonomous-implementation-review](../skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md) | Optional fresh implementer and read-only reviewer for one task group. |

Independent OpenSpec changes may be specified and implemented in parallel, one orchestrator and one checkout each. A dependent implementation waits for the prerequisite's integrated revision. Overlapping capability specs are reconciled explicitly.

With the project's [naming policy](openspec-workflow.md#change-names-and-branches)
selected, `/openspec-propose add-dark-mode` stays short: the agent generates
`add-dark-mode-<lowercase-ulid>` once and reuses it for the change folder and the
authorized `change/<full-name>` branch. Existing names stay unchanged; ambiguous
short names require selection. This is project instruction, not a stock OpenSpec
hook or an installed-profile modification.

GitHub issues and pull requests document and review. They are not the task list and not an execution lock. Under the explicitly selected [metadata policy](openspec-metadata.md), a new proposal includes one authorized documentation issue before approval; offline drafts keep a null link. PR creation remains separately authorized. Do not invent a ticket. Identity-only YAML frontmatter supports Dataview without copying progress or PR state.

Installing these packages does not select the workflow for another project, transfer that project's records, or grant Git or GitHub authority.

The [delivery policy protocol](../skills/software-development/openspec-delivery/references/delivery-policy.md)
checks the integrated plan parent and declared contributor-contract paths before
freeze/execution; independent review determines goal alignment without a separate
approval checkpoint for an in-scope edit. An integrated opt-in selects Goal-First
for eligible reversible local work. It requires an exact approved Goal Contract,
a separate bounded local grant and one native outcome checkbox. Task-Guided
preserves frozen SHA and plan-digest approval for ordered, prescribed or staged
work and when the verified parent has no opt-in. It defaults to one eligible group.
Pre-execution approach review and continuous-goal continuation require explicit
parent selection and the optional orchestration package. Its [portable core](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md)
checks outcome/review evidence without Hermes or Herdr; it does not qualify a
client or retire a legacy route. Terminal adapter qualification remains a separate
prerequisite for new role dispatch. Minimum-outcome authoring accompanies workflow
adoption for unfrozen plans, without rewriting already-approved plans.
The [artifact-first handoff](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md#artifact-first-worker-handoff)
binds immutable requests, complete native reports/captures and atomic adapter-only
results. Execution completion never grants delivery acceptance. Routine corrections
use the permitted writer and retained budget; one verified iteration-cap continuation
is keyed to the native task, not a session or label. Unintegrated contract changes
are inert for their own change through integration. Each freeze keeps its
original policy and approval.

The optional [exclusive worker runtime](worker-runtime.md) uses the separate orchestration package. Codex is the default implementer. The single-worker Antigravity (`agy`) route requires an explicit selection and independent offline and live qualification. Verify the exact Direct-CLI reviewer binding separately.

The delivery Git helpers share an explicit [child environment contract](../skills/software-development/openspec-delivery/references/workspace.md#git-environment):
only allowlisted runtime/configuration values reach Git, with global/system selectors
preserved and topology overrides refused. Configuration remains trusted, not sandboxed.
Copy complete packages, including the shared constructor; Node 22+ and Git remain
the prerequisites. Native macOS/Windows results are required separately from WSL or
case simulations; missing results block hardening completion, not just publication.

Delivery's local evidence support captures authorized exact-SHA gates,
preserves both streams and hashes, and checks retained readback claims offline.
Keep `references/integration.md#lossless-evidence-retention`, `scripts/evidence-retention.mjs` and
`scripts/evidence-cli.mjs` in complete packages and copies.
Rejected records remain distinct from successor dispositions with inherited
two-cycle continuity. Closure requires exact closure gates and, unless the
integrated policy admits a verified schema-2 record-only archive proof, fresh
independent factual review at the closure SHA. Publication remains separately
authorized; implementation, integrated and closure evidence are not interchangeable.

## Development and publishing

Requires Node 22 or newer. Runtime build dependencies are the YAML parser and
`fflate` for deterministic ZIP generation; no system ZIP command is needed.

```sh
npm ci
npm test
npm run build
```

After building, a separately authorized live check can compare every built file with the deployed project endpoint: `node scripts/verify-pages-parity.mjs "$PWD/dist" https://grewety.github.io/ai-coding-agent-skills/`. This reads the endpoint and reports missing files or byte differences; it does not publish.

Canonical source is `skills/<category>/<name>/`. `dist/` is generated and ignored. The generator emits the complete `.well-known/skills/` inventory, with an explicit file list for each package.

The build emits nine skill ZIPs, four plugin ZIPs, a download page and a
SHA-256 inventory in `dist/downloads/`. The checked-in marketplace selects
canonical packages; generated copies stay untracked. Its explicit lists separate
the OpenSpec, orchestration and delivery operations bundles. Bump affected plugin
versions when bundled content changes. Optional `intent-driven-testing` 1.0.0
contains only `openspec-spec-as-source` and `test-driven-development`.
See the [Claude release checks](claude-installation.md#maintainer-verification).

New delivery runs keep standalone host configuration, per-change verification
state and detached scratch in separate OS-specific roots. A dry-run prune shows
which shipped records and quarantined scratch have aged past seven days.
[Records and scratch retention](openspec-operator-runbook.md#records-and-scratch-retention)

### Package versions and support files

Only opted-in [skill specialization](../skills/software-development/openspec-delivery/references/delivery-policy.md#skill-specialization) requires the delivery validator to resolve `yaml` 2.x. Keep all 53 delivery files together, including `scripts/policy-context.mjs`, `references/operator-recovery.md`, `scripts/operator-recovery.mjs` and `scripts/recovery-custody.mjs`.

Keep global policy in a private non-roaming directory per host. Prepare a private external STATE_ROOT and qualify process identity and exit verification before [watchdog enrollment](delivery-operations.md#watchdog-and-pipeline-previews).

Current source versions are delivery 1.34.0 and its affected
`openspec-development` plugin 1.34.0; `openspec-next` is 0.11.6 and
`autonomous-orchestration` is 1.34.0 (core skill 0.44.0). The `delivery-operations`
bundle is 1.69.0, wiki sync is 1.50.0, and Supervisor is 1.37.0. For automatic Wave-Trains, qualify the [private runner host](delivery-operations.md#bounded-project-pipelines) separately. Use the offline heartbeat for advisory dispatch and the portfolio digest for measured outcomes. Wiki operators can commit durable transitions from a linked checkout and keep runtime observations in private records. Complete well-known output,
skill ZIPs, workflow plugin ZIP and isolated native copies must retain all support
files byte-for-byte, including delivery's runtime and evidence commands and next's
read-only routing script and reference. Delivery and orchestration ship the same
Windows Job Object supervisor for validated shell shims. The
[OpenSpec installation guide](openspec-installation.md) lists the native
Python prerequisite for Windows shim discovery. Include `scripts/delegated-delivery.mjs`
with delivery and `scripts/run-implementer.mjs` and its helpers with optional
orchestration. Source assertions are not executed packaging
proof or a claim of updated public downloads, native client discovery, Desktop
acceptance or scanner approval. No upstream prerequisite or installation route is
added by this representation facility.

Delivery includes bounded all-check PR observation and promoted spec identity
stamping. The review CLI can author and verify a token admission offline from
retained grants and qualifications. [Delivery workflow](openspec-workflow.md), [Review admission](claude-reviewer.md#prepare-and-launch).

Downstream projects can opt into staged Intent-Driven ADR custody with the
paired delivery and reviewer packages. The delivery package includes ADR
authoring, Mermaid C4, state projection and counterexample replay guidance.
[Downstream Intent-Driven planning](openspec-workflow.md#downstream-intent-driven-planning).

For an adopting integrated parent, select the installed Direct-CLI reviewer and bind exact phase authority, packet evidence and offline replay. Earlier parents use their original pinned verifier. [Reviewer setup](claude-reviewer.md)

Preserve orchestration's complete `references/worker-handoff.md`,
`scripts/orchestration-core.mjs`, `scripts/worker-handoff.mjs`, `references/terminal-adapters.md`,
`scripts/terminal-adapters.mjs` in well-known output, skill/plugin ZIPs and native
copies. The terminal-adapters reference includes profile preparation. The artifact publisher/reader is part of the portable core, not optional
adapter scratch or a qualification result. Keep delivery's `references/delivery-policy.md` and `scripts/delivery-policy.mjs` as well.

### Release probes

The optional `npm run test:local-update` probe requires the installed `hermes`
CLI and internet access. It installs all local packages into a disposable scratch
home, then tests a real public `git-commit-message` update, scanner acceptance,
category retention, and local-edit protection. It is not part of offline CI and
does not touch live profile skills. Prefer a scratch TMPDIR under the existing
Hermes data root so the CLI can reuse its managed dependency runtime.

Before publishing, run the additional local security gate with a trusted Hermes
source checkout and a compatible Python interpreter (`python3`, Python 3.11+ for
skills-guard-v10):

```sh
HERMES_SOURCE=/path/to/trusted/hermes-agent npm run test:security
```

This rebuilds all packages, tests an inert malicious `.mjs` negative control, then
uses that checkout's actual scanner and community policy. It extends scanning to
every UTF-8 package file, including `.mjs`/`.cjs` and extensionless files, without
renaming files or modifying Hermes. The JSON report includes scanner version/hash,
file counts, findings, and verdicts. Missing scanner, inventory drift, symlinks,
undecodable/binary content needing manual review, or a non-safe verdict fails the
gate. No network, package installation, credentials, or profile writes are used.
This is a stricter local release check, not a promise of approval by other scanner
versions. Ordinary `npm test` and CI remain independent of a Hermes checkout.

The [operator runbook](openspec-operator-runbook.md) covers prospective
short proposals, same-head protected finish, cleanup recovery and the optional
post-release skill sync selection.

Publication and profile updates need separate operator authorization. After
publication, verify the live files and normal hub installation in an isolated
scratch home, then update the intended profile and start a fresh session. Do not
use `--force` to bypass security findings; `--yes` only skips the install question.

Pull requests run credential-free checks. Pushes to main and manual publishing runs build and test before deploying dist/ to GitHub Pages. Deployment packages dot-directories explicitly because the stock upload-pages-artifact action omits them.

The build tests cover metadata, workflow contracts, complete inventories, forbidden paths, symlinks, and deployment packaging. CI runs the full `npm test` inventory on Ubuntu, macOS, and Windows. Long fixture suites use weighted process shards with private scratch paths. Platform-specific fixtures run where their native prerequisites are available. New or revised platform skip guards state the reason. `npm test -- --serial` runs the complete inventory serially without sharding. Release verification must additionally fetch the live index and every advertised file and exercise actual Hermes discovery and installation in an isolated scratch home.
