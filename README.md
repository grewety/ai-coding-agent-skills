# AI Coding Agent Skills

Portable engineering workflows for AI coding agents that use OpenSpec. This repository owns the companion skill sources and their static distribution endpoint. Adopting projects own their product behavior. OpenSpec owns specification and task progress.

Read the [documentation site](https://grewety.github.io/ai-coding-agent-skills/docs/) or browse the [source guide](docs-lab/README.md) to prepare a host, deliver a change or coordinate repositories.

## Start a delivery wiki

Use Node 22+ and Git. Each bootstrap command previews the new vault before asking to write it. The commands use the public Pages and npm endpoints once the corresponding artifacts are published.

```sh
curl -fsSL https://grewety.github.io/ai-coding-agent-skills/install.sh | sh
```

```powershell
irm https://grewety.github.io/ai-coding-agent-skills/install.ps1 | iex
```

```sh
npx @grewety/delivery-wiki init ./delivery-wiki
```

For download-and-inspect setup, download the installer into a fresh temporary directory and review its contents.

```sh
wiki_tmp=$(mktemp -d "${TMPDIR:-/tmp}/delivery-wiki.XXXXXXXX") &&
  curl -fsSLo "$wiki_tmp/install.sh.part" https://grewety.github.io/ai-coding-agent-skills/install.sh &&
  mv "$wiki_tmp/install.sh.part" "$wiki_tmp/install.sh" &&
  less "$wiki_tmp/install.sh"
```

```powershell
$installer = $null
try {
    $wikiTemp = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
    New-Item -ItemType Directory -Path $wikiTemp -ErrorAction Stop | Out-Null
    $download = Join-Path $wikiTemp 'install.ps1'
    Invoke-WebRequest https://grewety.github.io/ai-coding-agent-skills/install.ps1 -OutFile $download -ErrorAction Stop
    Get-Content -LiteralPath $download -ErrorAction Stop
    $installer = $download
} catch {
    throw
}
```

After a successful download and inspection, run the installer in a separate step.

```sh
test -n "$wiki_tmp" && sh "$wiki_tmp/install.sh"
```

```powershell
if ($installer) { & $installer }
```

Use `project-add` to register a checkout, `doctor` to check the vault and `reconcile` to check local delivery state. Follow the [bootstrap runbook](skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md) for flags, pinned releases, package verification and upgrades.

## Active guides

| Guide | Use it for |
| --- | --- |
| [Agent installation and isolation](docs/harnesses.md) | Choose a host, check bundle selection and verify reviewer boundaries. |
| [Autonomous workflow guide](docs/autonomous-workflow-guide.md) | Run a bounded Wave-Train with Orca or Herdr, from intake to protected closeout. |
| [Operator tutorial](docs/openspec-operator-tutorial.md) | Lifecycle, exact replies, session handoff, four role bindings and Intent-Driven planning. |
| [Operator runbook](docs/openspec-operator-runbook.md) | Prepare, deliver, resume protected finish and recover. |
| [OpenSpec workflow](docs/openspec-workflow.md) | Repository SDLC and governing authority. |
| [External AI roles and backend setup](docs/configurable-backends.md) | Client discovery, preview and confirmation of Direct-CLI setup, and optional role bindings. |
| [Review and finish configuration](docs/openspec-review-configuration.md) | Paid review modes, host pins, local harness and standing triggers. |
| [OpenSpec installation](docs/openspec-installation.md) | Upstream prerequisite and upgrade procedures. |
| [Claude installation](docs/claude-installation.md) | Native marketplace, ZIP installation and host checks. |
| [Direct-CLI independent review](docs/claude-reviewer.md) | Native review through supported installed CLI clients, with offline packet preparation and receipt verification. |
| [Exclusive worker runtime](docs/worker-runtime.md) | Qualified worker setup, role bindings and recovery. |
| [Delivery operations](docs/delivery-operations.md) | Optional wave planning, bounded Wave-Trains, fresh Supervisor rotation, one-shot monitoring, and wiki friction recaps. |
| [OpenSpec metadata](docs/openspec-metadata.md) | Native identity, issue links, validation and vault views. |

For a portable wiki starter and progressive setup prompts, see [Getting started](docs/getting-started.md).
After initialization and project registration, use the [local environment onboarding prompt](docs/getting-started.md#stage-2-delivery-wiki) to review the private note and Configuration Overview Report.
The report includes optional Orca and Herdr workspace observations and product worktree hints.

## SDLC

The process is [OpenSpec plus these companion skills](docs/openspec-workflow.md).

OpenSpec propose, apply, sync and archive own the change package and current behavior specs. This repository does not vendor those actions.

Before using the workflow, follow [Install the upstream OpenSpec prerequisites](docs/openspec-installation.md):
CLI **2.4.0** (the npm package requires Node **22.20.0+**), Git, and **seven required upstream workflow skills**,
including advisory verification. The guide separates Hermes profile enablement,
Claude account uploads versus Code execution, and Codex user-global setup.
The optional upstream `/openspec` router (`$openspec` in Codex) selects workflows. Opt-in Lifecycle Actions supply agent guidance
under the same governed workflow boundaries.
Governed naming, charter review, frozen approval and separate finish authority
apply to every routed step. Project-scoped `openspec update` repairs project
packages and preserves global skills. Refresh global skills from a separate
global-scoped context. [Presets and dedicated store checkouts](docs/openspec-installation.md#optional-presets-and-dedicated-checkouts)
are optional. Preview updates with `openspec update --dry-run --json` and check
`asks` before unattended operation.
The five packages below complement those prerequisites. The separate [delivery operations](docs/delivery-operations.md) packages are optional and add no workflow prerequisites.

| Skill | What it adds |
| --- | --- |
| [openspec-delivery](skills/software-development/openspec-delivery/SKILL.md) | Automatic workspace setup, bounded execution and verified closeout, with lossless evidence representation. |
| [openspec-next](skills/software-development/openspec-next/SKILL.md) | Inspect or advance the approved local goal or first eligible ordered task group. |
| [git-commit-message](skills/software-development/git-commit-message/SKILL.md) | Logical batches, a preview, and exact staging. Commit authority stays explicit. |
| [capability-wireframes](skills/software-development/capability-wireframes/SKILL.md) | Stable HTML/PNG review for a primary human-facing surface. |
| [autonomous-implementation-review](skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md) | Optional fresh implementer and read-only reviewer for one task group. |

Independent OpenSpec changes may be specified and implemented in parallel, one orchestrator and one checkout each. A dependent implementation waits for the prerequisite's integrated revision. Overlapping capability specs are reconciled explicitly.

With the project's [naming policy](docs/openspec-workflow.md#change-names-and-branches)
selected, `/openspec-propose add-dark-mode` stays short: the agent generates
`add-dark-mode-<lowercase-ulid>` once and reuses it for the change folder and the
authorized `change/<full-name>` branch. Existing names stay unchanged; ambiguous
short names require selection. This is project instruction, not a stock OpenSpec
hook or an installed-profile modification.

GitHub issues and pull requests document and review. They are not the task list and not an execution lock. Under the explicitly selected [metadata policy](docs/openspec-metadata.md), a new proposal includes one authorized documentation issue before approval; offline drafts keep a null link. PR creation remains separately authorized. Do not invent a ticket. Identity-only YAML frontmatter supports Dataview without copying progress or PR state.

Installing these packages does not select the workflow for another project, transfer that project's records, or grant Git or GitHub authority.

The [delivery policy protocol](skills/software-development/openspec-delivery/references/delivery-policy.md)
checks the integrated plan parent and declared contributor-contract paths before
freeze/execution; independent review determines goal alignment without a separate
approval checkpoint for an in-scope edit. An integrated opt-in selects Goal-First
for eligible reversible local work. It requires an exact approved Goal Contract,
a separate bounded local grant and one native outcome checkbox. Task-Guided
preserves frozen SHA and plan-digest approval for ordered, prescribed or staged
work and when the verified parent has no opt-in. It defaults to one eligible group.
Pre-execution approach review and continuous-goal continuation require explicit
parent selection and the optional orchestration package. Its [portable core](skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md)
checks outcome/review evidence without Hermes or Herdr; it does not qualify a
client or retire a legacy route. Terminal adapter qualification remains a separate
prerequisite for new role dispatch. Minimum-outcome authoring accompanies workflow
adoption for unfrozen plans, without rewriting already-approved plans.
The [artifact-first handoff](skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md#artifact-first-worker-handoff)
binds immutable requests, complete native reports/captures and atomic adapter-only
results. Execution completion never grants delivery acceptance. Routine corrections
use the permitted writer and retained budget; one verified iteration-cap continuation
is keyed to the native task, not a session or label. Unintegrated contract changes
are inert for their own change through integration. Each freeze keeps its
original policy and approval.

The optional [exclusive worker runtime](docs/worker-runtime.md) uses the separate orchestration package. Codex is the default implementer. The single-worker Antigravity (`agy`) route requires an explicit selection and independent offline and live qualification. Verify the exact Direct-CLI reviewer binding separately.

The delivery Git helpers share an explicit [child environment contract](skills/software-development/openspec-delivery/references/workspace.md#git-environment):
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

Companion installation: [Claude Desktop (no terminal)](#install-with-claude-desktop) ·
[Hermes](#install-with-hermes) ·
[Other agents / advanced directory installation](#advanced-native-directory-installation).

## Catalog

| Skill | Purpose |
| --- | --- |
| [openspec-delivery](skills/software-development/openspec-delivery/SKILL.md) | Workspace, candidate review, recovery and protected closeout when authorized. |
| [openspec-next](skills/software-development/openspec-next/SKILL.md) | Grounded continuation without a long operator prompt. |
| [git-commit-message](skills/software-development/git-commit-message/SKILL.md) | Dependency-aware logical Git batches, a preview before apply (or autonomous execution), and tiered Conventional Commit messages. |
| [capability-wireframes](skills/software-development/capability-wireframes/SKILL.md) | Stable HTML/PNG visual handoff for a human-facing surface. |
| [autonomous-implementation-review](skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md) | Bounded implementation and independent review loop. |
| [release-train-supervisor](skills/delivery-operations/release-train-supervisor/SKILL.md) | Manual Supervisor resume, explicit bounded `wave-train` entrypoint, and verified Driver dispatch and handovers. Use `pr-watch-snapshot` for read-only PR diagnosis. See the [CLI efficiency playbooks](skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md). |
| [wiki-delivery-sync](skills/delivery-operations/wiki-delivery-sync/SKILL.md) | Portable vault runtime, baseline-aware bootstrap and migration, Dataview lanes and verified release history. |
| [openspec-spec-as-source](skills/software-development/openspec-spec-as-source/SKILL.md) | Opt-in executable Gherkin extraction and delta-aware composition. |
| [test-driven-development](skills/software-development/test-driven-development/SKILL.md) | Opt-in vertical test-driven development and model counterexample replay. |

## Install with Claude Desktop

**Recommended: use Claude's built-in plugin installer.** No Git, shell commands,
or hidden-folder copying is needed for installation.

1. Open **Customize → Plugins → Add → Add marketplace**.
2. Choose **Add from a repository** and enter `grewety/ai-coding-agent-skills`.
3. Select **openspec-development**, review its contents, and click **Add**.
4. Start a new conversation or task and check that its skills appear in the skill picker.

This installs delivery, next-step execution, commits and wireframes. It does not install OpenSpec
or its CLI. **autonomous-orchestration** is a separate optional plugin: review it
and its host/role prerequisites before adding it. Choose **delivery-operations**
separately for `release-train-supervisor` and `wiki-delivery-sync`. The
[operations guide](docs/delivery-operations.md) covers adoption and host verification.
Choose **intent-driven-testing** separately for the optional executable-spec and TDD skills; their use requires explicit project adoption.
Plugin installation does not create execution roles, transfer project records, or change permissions.

Prefer a file upload? The [download page](https://grewety.github.io/ai-coding-agent-skills/downloads/index.html)
offers ready-made plugin ZIPs and individual skill ZIPs. Upload a plugin with
**Customize → Plugins → Add → Upload plugin**, or an individual skill with
**Customize → Skills → + → Create skill → Upload a skill**. Do not upload GitHub's
whole-repository ZIP. Plugin installation requires a paid Claude plan; individual
skills also support Free plans with code execution enabled, subject to organization policy.

The repository route requires the marketplace revision to be published to GitHub;
download links require its matching Pages deployment. A local build alone publishes
neither. Local ZIPs are generated in `dist/downloads/` for pre-release testing.

**Installation is not execution compatibility.** Chat, Cowork, and Claude Code have
different tools. Git/worktree workflows need a capable coding host and project access;
they are not made runnable in ordinary Chat merely by installing a skill.

See [Claude installation, updates, compatibility, and verification](docs/claude-installation.md).
Install the [separate upstream prerequisites](docs/openspec-installation.md#claude-desktop-account-uploads-and-cowork)
as well; our marketplace and downloads do not include them.
Primary sources: [Anthropic's plugin installation guide](https://claude.com/docs/plugins/overview)
and [custom skill installation](https://support.claude.com/en/articles/12512180-use-skills-in-claude).

## Install with Hermes

Discovery index:

https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/index.json

Search the project URL (the project path is required):

```sh
hermes skills search https://grewety.github.io/ai-coding-agent-skills/
```

Install an individual skill and its advertised support files through the well-known adapter:

```sh
hermes skills install well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-delivery --category software-development
```

To target a named profile, add `-p <profile>`; for example:

```sh
hermes -p hermes-dev skills install well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-delivery --category software-development
```

Install the workflow skills (POSIX shell; omit `-p hermes-dev` to use the active profile):

```sh
for skill in openspec-delivery openspec-next git-commit-message capability-wireframes; do
  hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/$skill" --category software-development || break
done
```

`autonomous-implementation-review` is published separately because it can coordinate editing
agents and worktrees. Review its complete package before installing it; the normal
four-package example does not establish scanner approval for it:

```sh
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/autonomous-implementation-review" --category autonomous-ai-agents
```

For individually selected operations packages, use the regular scanner-backed
install route after reviewing the [operations guide](docs/delivery-operations.md):

```sh
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/release-train-supervisor" --category delivery-operations
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/wiki-delivery-sync" --category delivery-operations
```

For an adopting project, select either optional testing package through the normal scanner:

```sh
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-spec-as-source" --category software-development
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/test-driven-development" --category software-development
```

The commands use the published endpoint, not this checkout:

```sh
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-delivery" --category software-development
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-next" --category software-development
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/git-commit-message" --category software-development
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/capability-wireframes" --category software-development
```

OpenSpec's CLI and native workflows remain [separate prerequisites](docs/openspec-installation.md#hermes-selected-profile-scanning-and-enablement).
Check all seven installed/enabled upstream skills in the intended profile; the
four-package example above installs companions only. No command above selects
that workflow for a project or grants execution authority.

Source edits do not update installed copies. After an authorized publication,
install through the normal hub and start a new session, or use the reviewed local
installer below to copy unpublished source. For an unmodified hub-tracked copy
(including copies registered by the local installer), use
`hermes -p <profile> skills update <skill-name>`; preserve and
resolve local edits/name collisions explicitly rather than forcing replacement.
On a first install, `--yes` answers the install confirmation only, after operator
authorization; it does not bypass scanning or resolve existing-copy conflicts.

### Copy every local package to global agent profiles

Fresh installs register the current `grewety.github.io` well-known source and refuse an orphaned legacy `forgegod.github.io` lock entry without `--update`. Explicit `--update` transitions an exact legacy registration at its managed path to `grewety.github.io`; explicit `--purge` recognizes legacy-registered retired historical packages. Other source or install-path mismatches are refused before any selected profile changes.

Run these commands from the reviewed repository checkout. Local installation
copies this checkout's bytes to each eligible destination. Only selected Hermes
profiles register the public source for future Hermes updates; local installation
does not download the published version or start a skill workflow.

#### Choose where updates come from

| Intent | Command | Content source |
| --- | --- | --- |
| Install missing local packages; refuse existing copies | `npm run install:local` | Reviewed checkout |
| Install missing packages and replace existing copies with backups | `npm run install:local -- --update` | Reviewed checkout |
| Update registered packages in one profile | `hermes -p <profile> skills update` | Published internet sources |

The local commands default to all recognized profiles, not just the active profile,
plus detected user-global Claude Code and Codex installations. An existing
`~/.claude` receives packages under `~/.claude/skills/<skill-name>/`. The installer
detects Codex from `~/.codex` alone and puts its portable packages in
`~/.agents/skills/<skill-name>/`.
An absent client is left untouched. The installer never writes a project skill directory.
Project paths such as `$PWD/.claude/skills` and `$PWD/.agents/skills` stay untouched.

Use `--profile <name>` to limit the run to Hermes profiles, or `--client
claude-code` / `--client codex` to limit it to detected global native clients.
Use explicit `--client agy` or `--client grok` for installations under the
detected `~/.gemini` or `~/.grok` configurations. Antigravity shares
`~/.agents/skills` with Codex when its installed version verifies at 1.5.20
or later. An older or unverified version uses `~/.gemini/config/skills`.
Grok reuses each planned portable Claude Code copy in `~/.claude/skills`
when both clients are selected. A standalone Grok selection uses `~/.grok/skills`.
See [Antigravity skill discovery](https://antigravity.google/docs/skills).

All nine packages are portable. An optional `metadata.local-install-client`
string in a package's `SKILL.md` restricts its native install to that client's
dedicated directory. A Claude Code declaration credits Claude Code alone,
although Grok can discover the Claude directory at runtime. A Grok declaration
installs only into Grok's dedicated directory. Hermes still gets its usual copy
when selected.
Selectors may be combined; `--all` selects every recognized target within the
home-root scope below and cannot be combined with either selector.
`--hermes-home <path>` selects an alternate base containing the default profile
and `profiles/`; `--user-home <path>`
selects the user home used for native-client detection. Neither path is a named
profile home, and the installer does not infer its Hermes base from HERMES_HOME.
On Windows, the default Hermes base is an existing `%LOCALAPPDATA%\Hermes`
directory, with `~/.hermes` as the fallback. An explicit `--hermes-home` takes precedence.

Without selectors, one explicit home root isolates the run to that family:
`--hermes-home` alone selects only Hermes profiles, and `--user-home` alone selects
only native clients. This also applies with `--all`. Supply both roots to enable
both families under those roots; with neither override, both families use their
normal user-home defaults. Explicit `--profile` / `--client` selectors take
precedence and select only their named targets, including opting in to the other
family. If that family's root is omitted, it uses the real user's default home
location; `--user-home` does not relocate the Hermes base. For fully isolated
scratch runs covering both families, supply both home roots.

#### Install or refresh local packages

For a reviewed checkout on the local machine, the repository script copies all
nine complete packages to the default profile, every recognized named profile,
and detected user-global Claude Code/Codex targets. This bulk install includes
both operations skills.

```sh
npm run install:local
```

For targeted installation of an operations skill, see the
[individual ZIP and native copy routes](docs/delivery-operations.md#install-and-verify).

To limit the copy to named profiles, repeat `--profile`; `default` names the
base profile under the resolved Hermes root. Windows uses the precedence described above.

```sh
npm run install:local -- --profile hermes-dev --profile default
```

To install only into a detected global native client, use its client selector:

```sh
npm run install:local -- --client claude-code
npm run install:local -- --client codex
```

Preview all four native clients together to see both shared destinations and
the Antigravity version check:

```sh
npm run install:local -- --client codex --client agy --client claude-code --client grok --dry-run
```

Use these commands when installing only Antigravity or only Grok:

```sh
npm run install:local -- --client agy
npm run install:local -- --client grok
```

Install missing packages and update existing packages across all recognized
targets, including `openspec-delivery`:

```sh
npm run install:local -- --update --dry-run
npm run install:local -- --update
```

Use `--profile <name>` or `--client <name>` (both repeatable) to limit updates,
just as for installation. Existing package destinations and stale off-route
copies block a live run without `--update`. For example, a former Grok copy in
`~/.grok/skills` is stale when the plan credits Grok to Claude Code. An update
permits the plan to proceed and preserves off-route copies for separate review.
Hermes copies preserve canonical category/package paths; native clients
use their global flat `<skill-name>/` directory. Bare Hermes directories and absent
native client configurations are ignored.

Update replaces each complete package, removing obsolete support files from the
installed copy. Before replacement it moves the entire previous package—including
local edits—to `<target-home>/.skills-backups/<batch>/...` and prints each backup
path. Unrelated skills and profile configuration are untouched. Backups stay
outside skill discovery and are not automatically deleted. To recover local edits,
compare or restore from the printed backup after stopping the affected agent.

#### Retire historical packages

The installer does not remove historical packages by default. After reviewing the
dry run and stopping affected agents, `--purge` retires only these package names
from the main-to-current catalog transition: `application-records`,
`phased-plan-closeout`, `phased-plan-design`, `phased-plan-execution`,
`phased-plan-next`, `phased-plan-overview`, and `phased-plan-refactoring`.
It never infers a retirement from a missing current package and leaves all other
skills alone.

```sh
npm run install:local -- --update --purge --dry-run
npm run install:local -- --update --purge
```

Each retired package is moved into the target backup batch. The backup records a retired Hermes registration before removing a matching project-owned lock entry.
A conflicting registration from another source aborts without deleting it. Native
client copies have no Hermes lock entry to remove.

Source validation and destination preflight cover all selected targets; symlink
destinations/parents and source overlap are refused. All copies are staged before
replacing installed packages. This is not an all-targets transaction: a runtime
failure can leave earlier packages installed, updated, or purged; inspect the
error and backups before retrying. `--dry-run` shows physical install and update
counts by destination, client attribution, and duplicate discovery warnings
without writing. An observed OpenCode configuration can discover both the shared
and Claude directories. Grok can discover a pre-existing Claude copy in a
standalone Grok run. The installer reports these overlaps without editing either
client's configuration. Stop agents using the selected targets and avoid concurrent installers
or source edits during updates; start fresh sessions afterwards.

This is a direct local copy for a checkout you have reviewed; it does **not** run
the Hermes Skills Hub security scanner, establish scanner approval, or make Claude
Code/Codex execution capabilities equivalent to Hermes. Use the normal `hermes
skills install` workflow above when that scanner-managed installation path is
required.

Hermes installations also register each package in the selected profile's
`skills/.hub/lock.json`, pointing to this repository's public well-known endpoint.
Registration records the exact locally installed hash and category, with
`local-checkout` metadata and an `unscanned` verdict—not a fabricated scan
attestation. Claude Code and Codex copies do not create Hermes registrations.
Existing unrelated registrations are preserved; conflicting sources/paths or
malformed locks are refused rather than silently reassigned.

#### Migrate existing local copies to internet updates

For copies made by the older untracked installer, stop agents using the selected
profile, review the checkout and local edits, then preview and apply one refresh:

```sh
npm run install:local -- --update --profile hermes-dev --dry-run
npm run install:local -- --update --profile hermes-dev
```

This replaces the package files and preserves the previous packages in backups
for every selected target. Only selected Hermes profiles register the new
installed-content baseline. There is no registration-only mode. Without selectors,
replacement and backups apply to every recognized target. Refresh native Claude
Code/Codex copies by rerunning this local installer with `--update`, not
`hermes skills update`. Start a fresh session after installation. Later, use the
normal internet updater for the Hermes profile copy:

```sh
hermes -p hermes-dev skills update
hermes -p hermes-dev skills update openspec-delivery
```

The first command updates all eligible registered skills in that profile, including
skills from other sources; the second targets only `openspec-delivery`. Unlike the
local installer, Hermes does not update every profile at once.

Internet updates run Hermes's normal scanner, keep the category, and protect edits made after that
installation. Local installation does not publish anything: a newly added skill
needs to reach the public endpoint before Hermes can fetch it. Hermes compares
content hashes, not version ordering, so an internet update can replace newer,
unpublished local source with the currently published version. Publish first if
that replacement is not wanted. Do not run Hermes updates and the local installer
concurrently.

If registration fails because a skill already belongs to another source or
install path, preserve that copy and resolve its ownership explicitly. Do not
hand-edit the hub lock or use `--force` to suppress a scan failure. A missing
public package is a publication prerequisite, not a reason to change its source.
`npm run test:local-update` checks the local-to-internet workflow using a scratch
profile and a real public update; it does not update your live installations.

### Run the autonomous implementation-review goal

Use `autonomous-implementation-review` from the orchestrator session, not an
executor pane. It coordinates implementation and review for one authorized
OpenSpec task group. It does not replace OpenSpec artifacts or create a second
progress tracker.
Role execution uses an explicitly selected qualified terminal adapter
(`hermes`, `claude-code`, `codex`, `grok-build`) under
`skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md`.
Legacy requests for operator-selected Herdr pane dispatch (`herdr-pane-dispatch`)
or `code-tab-phase-roles` stop at `resolveLegacyRouteRequest` with
`status: "retired-route"`, without fallback or `.claude/agents` edits (`HERDR_ENV`
does not select a role transport; Herdr remains available as the prequalified
same-session human-input fallback).

For a project that explicitly adopts the short-invocation policy, the operator
sends the host-native next or delivery invocation to advance the approved local
outcome or Task-Guided group. The bounded grant includes setup, bootstrap,
Driver-owned task updates and previewed local commits; an explicitly selected sub-worker does not write Git or task progress. Operator restrictions
persist and inspect is read-only.

| Host | Inspect | Continue | Local delivery |
| --- | --- | --- | --- |
| Codex CLI or IDE | `$openspec-next inspect pin-note` | `$openspec-next pin-note` | `$openspec-delivery pin-note` |
| Hermes CLI | `/openspec-next inspect pin-note` | `/openspec-next pin-note` | `/openspec-delivery pin-note` |
| Claude Code direct skill | `/openspec-next inspect pin-note` | `/openspec-next pin-note` | `/openspec-delivery pin-note` |
| Claude Code enabled marketplace plugin | `/openspec-development:openspec-next inspect pin-note` | `/openspec-development:openspec-next pin-note` | `/openspec-development:openspec-delivery pin-note` |

After the exact candidate passes readiness, the delivery skill's `finish <name>`
verb separately authorizes the protected PR and verified receipt, archive, issue
closure and clean-worktree retirement. Declared local UI gates use loopback
try-out and accessible-name checks. External tests, tunnels, app triggers
and PR deploy previews require separately held authority. The runbook
describes exact standing $0 matches, event-bound bundled finish credits and
the permitted identical-SHA CI retry. [Authority and finish examples](docs/openspec-operator-runbook.md#finish-and-recover).

For later plans whose integrated parent selects `propose-to-freeze`, the
short workflow can display a frozen approval card and record `approve` or
`approve and run` against it. Use the Next-Step Footer to inspect the
retained decision or reopen its checkpoint in a fresh session.
[Short operator checkpoints](docs/openspec-workflow.md#short-operator-checkpoints).

For a persisted Hermes goal, the optional short form is below. Displaying the
template grants no authority.
Hermes' `/goal draft` expands the request into a persisted completion contract
and immediately starts it:

```text
/goal draft /openspec-delivery <name>
```

The agent loads delivery, the configured role-loop skill and selected artifacts before
dispatching. Use `/goal show` to inspect the drafted contract. Pause or clear it
if it materially misstates the change.

The operator decides when and where to send the goal. After submission,
the authorized Driver edits directly in the isolated checkout after checking
the integrated-parent policy and its local grant. An explicitly assigned
terminal sub-worker uses the qualified adapter and publishes a sealed attempt
handoff. The independent reviewer uses a fresh read-only session. Git and
native task progress stay with the Driver. A displayed goal grants no execution
authority.

#### Configure and verify qualified terminal adapters

For a project that selects the exclusive runtime, use its separate
[role, sandbox and recovery procedure](docs/worker-runtime.md). Adapter
qualification applies to the exact tested route. An unavailable exclusive
pair blocks the assignment.

See [`references/terminal-adapters.md`](skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md)
for the complete adapter inventory and executable JSON examples:

- **Supported clients and selectors:** `hermes` (`>=0.23.0 <1.0.0`, `--profile <verified-profile> chat --query-file <-|prompt.md> --oneshot --format stream-json --pass-session-id --in <workspace> -t <file|file,terminal>`, profile keys `model.default`, `model.provider`, `display.busy_input_mode = queue`, declarative frontmatter `autonomous_ai_agents.implementer` / `autonomous_ai_agents.reviewer`), `claude-code` (`>=2.1.273 <3.0.0`, `--print --output-format json --session-id <session> --permission-mode <plan|manual> --tools <...> --disallowed-tools <...>` with `stdin`), `codex` (`>=0.167.0 <1.0.0`, `exec - -C <workspace> -s <read-only|workspace-write> --json -o <captureDir>/last-message.txt` with `stdin`), and `grok-build` (`>=1.0.89 <2.0.0`, `--prompt-file <captureDir>/prompt.md --cwd <workspace> -s <session> --no-subagents --no-leader --output-format json --permission-mode <plan|default> --disallowed-tools <...>`). Workers run with scratch `HOME=<scratchRoot>` and `TMPDIR=<scratchRoot>`; external-client model/provider selection is verified via caller-supplied `effectiveReadback` in `resolveRoleConfiguration` rather than injected into `preparePromptTransport` argv. `opencode`, `kilo-modern`, `kilo-legacy`, `pi`, and chat-only `grok-bot` remain explicit unsupported candidates.
- **Precedence, effective verification, and changing/removing selections:** `resolveRoleConfiguration` applies `per-run-override` > `project-default` > `client-default` within project restrictions (`allowedClients`, `allowedProviders`, `allowedModels`, `requireDistinctModels`), requires positive `effectiveReadback` (`verified: true`, `credentialsRead: false`, `aliasOnly: false`, `entitlementOnly: false`, `globalDefaultsModified: false`), and supports one-client sequential (same or different model) or mixed-client execution in distinct fresh sessions. Change a selection with a new `perRunOverride`; remove it by clearing `perRunOverride` or retiring the disposable role profile/scratch config root without modifying persistent global settings.
- **Native CLI default, interaction exposure, and artifact handoffs:** Native CLI execution is default (`native-cli` qualification requires no Herdr); Herdr is mandatory only as the bound `herdr-fallback` when unavoidable operator input cannot use native exposure (orchestrator-created fresh pane without per-pane approval or setup, verified prior-process termination before resume, and state preservation on unavailable routes). Adapters write sealed `request.md` (`0400`), `report.md`, `native.txt`, `stderr.log`, `exit.txt`, `lifecycle.jsonl`, and atomic `result.json` (`0400` in a `0700` attempt directory, plus `<scratchRoot>/transport/` for `stdout.log`, `stderr.log`, and `exit.txt`) outside the checkout; lifecycle completion never implies delivery acceptance, and invalid or incomplete artifacts throw in `readHandoff` (not admitted; preserving the `0700` attempt directory and any sealed `0400` files inside it as evidence) and recover only via a new `predecessor` (`predecessorAttemptId`)-linked attempt directory.

Publication, a pull request, and merge need separate authorization. The
[SDLC](docs/openspec-workflow.md) owns that boundary. A pull request documents
review of the frozen candidate. It is not the task list.

#### Start bounded standalone work

For work that is not an OpenSpec change, use `/goal draft <concise objective>`.
State any required verification and constraints in that objective. Do not create
a profile-local continuation document. If the adopting project requires a durable
artifact, use only its documented repository-tracked location.

#### What persists across sessions and machines

- `openspec/changes/<name>/tasks.md` is the sole mutable task authority for the
  selected change. The Driver is the only writer. An explicitly selected sub-worker does not edit it.
- A GitHub issue or pull request, when the operator asked for one, is a
  documentation or review record. It is not another plan.
- Scratch logs, patches, and agent reports are temporary evidence only. They are
  never required to resume work.

#### Fresh-session busy-input protection

When the `hermes` terminal adapter is used, Hermes role profiles are prepared
offline via `references/terminal-adapters.md#profile-preparation` (`hermes --profile <name> config set display.busy_input_mode queue`
and `verifyHermesProfilePreparation` two-process readbacks) rather than injecting
live `/new`, `/busy queue`, `/model`, or `/status` commands into a pane. Queue
mode keeps any later operator message as the next turn instead of redirecting
active work.

#### Stop an execution deliberately

Stopping is an explicit operator decision. The operator sends `/goal pause` in
the orchestrator session; the orchestrator does not dispatch another packet.
To stop a running terminal worker, the adapter terminates the exact owned
process tree only after immediate identity readback (`handleWorkerStopOrViolation`),
never by injecting `/stop` into an executor pane or scraping live pane state.
In an interactive Hermes session, `/stop` is not an immediate foreground-turn
interrupt. Do not use `ctrl+c` as an undocumented substitute.

Do not use `/loop` for implementation and review: it replays a fixed prompt on
a cadence and lacks `/goal`'s outcome, verification, constraint, boundary, and
stop-condition contract. It can therefore re-fire stale work after a verified
checkpoint. Reserve `/loop` for bounded external polling, such as CI status.
Use `/goal pause`, `/goal resume`, and `/goal clear` to control the objective;
add a newly discovered acceptance criterion with `/subgoal <criterion>`.

Hermes automatically compresses the orchestrator context at its configured
threshold (50% by default). Goal state persists independently of the active
transcript, but `/goal resume` is not a context reset. To compact earlier, the
operator—not the running agent—must enter these commands in the orchestrator
session:

**Operator commands, not an agent response:**

```text
/goal pause
/compress here 2
/context
/goal resume
```

An agent printing a slash command does not execute it in its own session. Keep
the selected change's `tasks.md` current so automatic compression and a
later fresh session have grounded task state without replaying full logs or
diffs.

### GitHub fallback

The well-known endpoint is the preferred, host-independent distribution route. The categorized source packages can also be installed directly:

```sh
hermes skills install grewety/ai-coding-agent-skills/skills/software-development/openspec-delivery --category software-development
```

Other Agent Skills-compatible agents can consume the same SKILL.md packages using their own installation mechanism. Well-known discovery and Hermes-specific metadata support depend on the client.

## Advanced: native directory installation

For Claude, prefer the [built-in plugin or ZIP installer](#install-with-claude-desktop).
The following Claude Code, Codex, Kilo, and Pi recipes are advanced alternatives,
not additional steps after plugin installation. Avoid duplicate installations.

These recipes use each agent's native skill directories. They assume the agent
and Git are already installed, and use a POSIX shell (Linux, macOS, or Windows
through WSL/Git Bash). Native installs do not run the Hermes security scanner and
do not receive its approval or hub update tracking. Review the skill instructions
and all supporting files before installing; do not use another agent merely to
evade a finding you have not reviewed.

### Prepare a reviewed checkout

Clone into a new review directory. Inspect the source and note
`git -C ai-coding-agent-skills-review rev-parse HEAD`
to record the revision you reviewed. Do not automatically pull
unreviewed changes into a global skill directory.

```sh
git clone https://github.com/grewety/ai-coding-agent-skills.git ai-coding-agent-skills-review
```

After review, from the directory containing that checkout, define this helper in
the same shell used for the agent-specific commands below. It copies all nine
package directories, preflights all name collisions, and never overwrites local
edits.

```sh
# Native installation helper
skills_source="$PWD/ai-coding-agent-skills-review/skills"
install_reviewed_skills() (
  set -eu
  destination="$1"
  for package in autonomous-ai-agents/autonomous-implementation-review delivery-operations/release-train-supervisor delivery-operations/wiki-delivery-sync software-development/capability-wireframes software-development/git-commit-message software-development/openspec-delivery software-development/openspec-next software-development/openspec-spec-as-source software-development/test-driven-development; do
    skill="${package##*/}"
    test -f "$skills_source/$package/SKILL.md"
    if [ -e "$destination/$skill" ] || [ -L "$destination/$skill" ]; then
      printf 'Refusing to overwrite %s\n' "$destination/$skill" >&2
      exit 1
    fi
  done
  mkdir -p "$destination"
  for package in autonomous-ai-agents/autonomous-implementation-review delivery-operations/release-train-supervisor delivery-operations/wiki-delivery-sync software-development/capability-wireframes software-development/git-commit-message software-development/openspec-delivery software-development/openspec-next software-development/openspec-spec-as-source software-development/test-driven-development; do
    skill="${package##*/}"
    cp -R "$skills_source/$package" "$destination/$skill"
  done
)
```

Choose the agent and scope deliberately. Run only the desired recipe; some agents
also discover other agents' compatibility directories, so duplicate names can
cause conflicting copies. Project-scoped destinations are relative to the target
project, not this review checkout: switch to that project before using them.

### Claude Code

Personal installation, available across projects:

```sh
install_reviewed_skills "$HOME/.claude/skills"
```

For project-only installation, use `install_reviewed_skills "$PWD/.claude/skills"`
from the target project. Start a fresh Claude Code session, inspect `/` autocomplete
for `openspec-delivery`, or explicitly invoke `/openspec-delivery`. Verify the
loaded skill path and content rather than relying only on the model's claim.

Reference: [Claude Code skills](https://code.claude.com/docs/en/skills).

That copy installs skills only. With `replacementReadiness` verified, the legacy
`code-tab-phase-roles` subagent route is retired (`resolveLegacyRouteRequest`
stops with `status: "retired-route"` and redirects to the standalone `claude-code`
terminal adapter in `references/terminal-adapters.md`). Leave any retired
code-tab templates from earlier packages out of `.claude/agents/` and use the
qualified standalone adapter for role execution.

### Codex

Personal installation uses the current Agent Skills directory, not a guessed
`codex skills install` subcommand:

```sh
install_reviewed_skills "$HOME/.agents/skills"
```

For project-only installation, use `install_reviewed_skills "$PWD/.agents/skills"`
from the target repository. Open `/skills` or mention `$openspec-delivery` in
Codex CLI/the IDE extension. Codex detects skill changes automatically; restart
if the new entries do not appear. Reuse an existing portable copy in
`~/.agents/skills` from another compatible client. Codex can also discover
`~/.codex/skills`, so review same-name copies before switching routes.

Reference: [OpenAI local skill discovery](https://learn.chatgpt.com/docs/build-skills).

### Kilo

Use the dedicated `.kilo` route for the current Kilo CLI and VS Code platform
while shared user-directory discovery remains unverified for this setup:

```sh
install_reviewed_skills "$HOME/.kilo/skills"
```

For project-only installation, use `install_reviewed_skills "$PWD/.kilo/skills"`.
Start a new session or run `/reload`; invoke `/openspec-delivery` and inspect
the `skill` tool call to confirm the selected package.

The legacy Kilo Code extension uses `~/.kilocode/skills/` and project
`.kilocode/skills/` instead. For that version only, use
`install_reviewed_skills "$HOME/.kilocode/skills"`, then reload the VS Code window.
Do not install identical copies into both modern and compatibility directories.

Modern Kilo also supports `skills.urls` pointing at a well-known directory, but
its discovery behavior does not imply that Kilo applies the Hermes scanner policy.

References: [Current Kilo skills](https://github.com/Kilo-Org/kilocode/blob/main/packages/kilo-docs/pages/customize/skills.md)
and [legacy Kilo skills](https://github.com/Kilo-Org/kilocode-legacy/blob/main/docs/legacy-ides/customize/skills.md).

### Pi

Use the shared `~/.agents/skills/` directory for portable packages on Pi.
If another compatible client already installed the packages there, Pi can reuse
that copy.

```sh
install_reviewed_skills "$HOME/.agents/skills"
```

For a Pi-specific installation, use its dedicated directory instead. The
default is `~/.pi/agent/skills`, and this command honors an explicitly
configured `PI_CODING_AGENT_DIR`:

```sh
install_reviewed_skills "${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}/skills"
```

For project-only installation, use `install_reviewed_skills "$PWD/.pi/skills"`
from the target project and review its project-trust prompt. Start a new session
or run `/reload`, then invoke `/skill:openspec-delivery`. Keep one user-level
copy of each portable package across the shared and Pi-specific directories.

References: [Pi skills](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md)
and [Pi agent/project directories](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/configuration.md).

These packages contain Hermes-specific tool names such as `terminal`, `read_file`,
`patch`, and `skill_view`. In another agent, use its equivalent shell/read/edit
tools and resolve support paths from the loaded skill directory; do not assume
Hermes tools or `metadata.hermes` integrations exist there. Package placement is
portable, but correct workflow execution depends on the host's available tools
and the target project's contracts. Keep permission and project-trust checks on.

## Discovery on skill directories

GitHub source, the well-known endpoint, and third-party directory listings are
separate distribution surfaces. A successful Pages deployment does not submit
this collection to a catalog or guarantee a listing.

### skills.sh

The [skills.sh FAQ](https://skills.sh/docs/faq) describes automatic listing through
anonymous installation telemetry from the `skills` CLI. There is no separate
registry publish command or submission form for this route. This public repository
already contains discoverable SKILL.md packages; a root SKILL.md is not required.

Inspect the available packages without installing:

```sh
npx skills add grewety/ai-coding-agent-skills --list
```

After reviewing the selected package, a genuine user installation can use:

```sh
npx skills add grewety/ai-coding-agent-skills --skill openspec-delivery --agent claude-code
```

The default scope is the current project; add `--global` for a personal install.
Choose explicit skill names rather than `--all` or `--skill '*'`. The `skills` CLI
is not the Hermes installer, and its installation/audit behavior must not be
presented as Hermes scanner approval. Review replacement prompts and preserve
existing edits.

When install telemetry is enabled, genuine installations contribute to the
directory's indexing/ranking. Do not manufacture installs to inflate the listing.
Users can opt out with `DISABLE_TELEMETRY=1` or `DO_NOT_TRACK=1`; opted-out installs
should not be relied on to seed leaderboard visibility. A `--list` discovery check
is not an installation and does not establish a directory entry.

Indexing and ranking belong to skills.sh. Use the GitHub or well-known
installation routes independently of directory visibility.

References: [skills.sh documentation](https://skills.sh/docs) and
[upstream skills CLI](https://github.com/vercel-labs/skills#telemetry).

### SkillsLLM (skillsllm.com)

The verified SkillsLLM site is `https://skillsllm.com`. Its
[submission page](https://skillsllm.com/submit) requires GitHub OAuth:

1. Sign in as the operator and submit `https://github.com/grewety/ai-coding-agent-skills`.
2. Describe it as a collection of **nine** categorized Agent Skills packages and
   retain the README's installation and security boundaries.
3. Confirm the platform accepts the collection layout, wait for its scanning and
   catalog policy checks, and read back the resulting listing before claiming success.

There are two material catalog constraints to resolve with the operator/site:

- The [About page](https://skillsllm.com/about) states that only repositories with
  **100+ GitHub stars** are included. Submitting a new repository does not guarantee
  public visibility; ask the platform whether submitted collections have an
  exception before relying on this route.
- The [FAQ](https://skillsllm.com/faq) describes a root `SKILL.md`, while the
  [submission guide](https://skillsllm.com/blog/skillsllm-features-guide) says any
  public GitHub URL can be submitted. Our canonical packages live under
  `skills/<category>/<name>/`. Authenticated acceptance of that nested
  collection is not established by the public instructions. Do not add a dummy root skill
  or flatten/duplicate the collection just to satisfy a scraper; confirm collection
  support or an accepted per-package submission format first.

SkillsLLM also documents daily GitHub discovery through SKILL.md files and relevant
topics. Accurate topics such as `agent-skills`, `claude-code`, and `ai-agent` can
help discovery, but do not bypass its star threshold or review. Submissions, OAuth,
moderation, scanner results, and public listing approval remain separate operator
actions, not part of this repository's Pages publishing workflow.

## Security and boundaries

These are community skills, not Hermes built-in or official skills. Hermes fetches and scans hub-installed packages for suspicious instructions, exfiltration, shell injection, and destructive commands. Scanning is not a safety guarantee: review the source and any findings. Do not bypass a blocked install with `--force`.

Only SKILL.md and allowlisted support directories are distributed. Repository-control documents and hidden or credential-file paths are excluded or rejected; symlinks are rejected. This packaging boundary does not establish that arbitrary source content is safe.

Skills are execution aids. The target project's root and child AGENTS.md files remain authoritative.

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
See the [Claude release checks](docs/claude-installation.md#maintainer-verification).

New delivery runs keep standalone host configuration, per-change verification
state and detached scratch in separate OS-specific roots. A dry-run prune shows
which shipped records and quarantined scratch have aged past seven days.
[Records and scratch retention](docs/openspec-operator-runbook.md#records-and-scratch-retention)

Current source versions are delivery 1.27.0 and its affected
`openspec-development` plugin 1.27.0; `openspec-next` is 0.11.3 and
`autonomous-orchestration` is 1.28.24 (core skill 0.38.24). The `delivery-operations`
bundle is 1.29.0, wiki sync is 1.22.0, and Supervisor is 1.19.0. Use the offline heartbeat for advisory dispatch and the portfolio digest for measured outcomes. Wiki operators can commit durable transitions from a linked checkout and keep runtime observations in private records. Complete well-known output,
skill ZIPs, workflow plugin ZIP and isolated native copies must retain all support
files byte-for-byte, including delivery's runtime and evidence commands and next's
read-only routing script and reference. Delivery and orchestration ship the same
Windows Job Object supervisor for validated shell shims. The
[OpenSpec installation guide](docs/openspec-installation.md) lists the native
Python prerequisite for Windows shim discovery. Include `scripts/delegated-delivery.mjs`
with delivery and `scripts/run-implementer.mjs` and its helpers with optional
orchestration. Source assertions are not executed packaging
proof or a claim of updated public downloads, native client discovery, Desktop
acceptance or scanner approval. No upstream prerequisite or installation route is
added by this representation facility.

Delivery includes bounded all-check PR observation and promoted spec identity
stamping. The review CLI can author and verify a token admission offline from
retained grants and qualifications. [Delivery workflow](docs/openspec-workflow.md), [Review admission](docs/claude-reviewer.md#prepare-and-launch).

Downstream projects can opt into staged Intent-Driven ADR custody with the
paired delivery and reviewer packages. The delivery package includes ADR
authoring, Mermaid C4, state projection and counterexample replay guidance.
[Downstream Intent-Driven planning](docs/openspec-workflow.md#downstream-intent-driven-planning).

For an adopting integrated parent, select the installed Direct-CLI reviewer and bind exact phase authority, packet evidence and offline replay. Earlier parents use their original pinned verifier. [Reviewer setup](docs/claude-reviewer.md)

Preserve orchestration's complete `references/worker-handoff.md`,
`scripts/orchestration-core.mjs`, `scripts/worker-handoff.mjs`, `references/terminal-adapters.md`,
`scripts/terminal-adapters.mjs` in well-known output, skill/plugin ZIPs and native
copies. The terminal-adapters reference includes profile preparation. The artifact publisher/reader is part of the portable core, not optional
adapter scratch or a qualification result. Keep delivery's `references/delivery-policy.md` and `scripts/delivery-policy.mjs` as well.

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

The [operator runbook](docs/openspec-operator-runbook.md) covers prospective
short proposals, same-head protected finish, cleanup recovery and the optional
post-release skill sync selection.

Publication and profile updates need separate operator authorization. After
publication, verify the live files and normal hub installation in an isolated
scratch home, then update the intended profile and start a fresh session. Do not
use `--force` to bypass security findings; `--yes` only skips the install question.

Pull requests run credential-free checks. Pushes to main and manual publishing runs build and test before deploying dist/ to GitHub Pages. Deployment packages dot-directories explicitly because the stock upload-pages-artifact action omits them.

The build tests cover metadata, workflow contracts, complete inventories, forbidden paths, symlinks, and deployment packaging. CI runs the full `npm test` inventory on Ubuntu, macOS, and Windows. Long fixture suites use weighted process shards with private scratch paths. Platform-specific fixtures run where their native prerequisites are available. New or revised platform skip guards state the reason. `npm test -- --serial` runs the complete inventory serially without sharding. Release verification must additionally fetch the live index and every advertised file and exercise actual Hermes discovery and installation in an isolated scratch home.

## Provenance and license

The initial collection was extracted from [AI Software Blueprint](https://github.com/forgegod/ai-software-blueprint), preserving skill authors and versions. Skill source, testing, and publication are owned here; the scanner-blocked one-time blueprint initializer remains local to that blueprint for migration.

MIT; see [LICENSE](LICENSE).
