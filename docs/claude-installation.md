# Claude installation and packaging contracts

See [Agent installation and isolation](harnesses.md) for other clients, bundle selection and independent review requirements.

The packaged [CLI efficiency playbooks](../skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md) cover bound phase briefs, targeted verification, and qualified client controls.

Use the [README quick start](../README.md#install-with-claude-desktop) for the
recommended marketplace route. This guide covers alternatives, limits, and verification.
All packages are community-maintained, not official Anthropic skills. Native
installation does not provide Hermes scanner approval. Review instructions and
scripts before enabling; do not use another client to evade an unresolved security finding.

This guide covers nine packages from this catalog. Before running the OpenSpec workflow, complete
the [separate OpenSpec prerequisite setup](openspec-installation.md) for CLI
2.4.2, Node 22.20.0+ for the OpenSpec npm package, Git and the seven required
upstream workflows. [Presets and dedicated stores](openspec-installation.md#optional-presets-and-dedicated-checkouts)
remain optional. The guide's
[account upload section](openspec-installation.md#claude-desktop-account-uploads-and-cowork)
covers preparing complete individual upstream ZIPs and the unverified metadata/
GUI acceptance boundary; its [Code section](openspec-installation.md#claude-code-including-desktops-code-tab)
covers user-global installation. Our ready-made downloads remain companion-only.

Keep both delivery operations packages together for [verified native wave closeout](delivery-operations.md#shared-vault-delivery). Installation grants no vault writes.

## Choose one installation route

### Recommended: add the repository in Claude

The [Claude setup guide](../docs-lab/start/installation.md#claude) owns the marketplace procedure. Verify the selected repository and plugin inventory.

The workflow plugin contains `openspec-delivery`, `openspec-next`, `git-commit-message`,
and `capability-wireframes`. It does not install OpenSpec or its CLI and does not
transfer another project's records. The separate **autonomous-orchestration**
plugin adds `autonomous-implementation-review` only. It requires
`openspec-development` and separately configured roles; those prerequisites are
not installed automatically. Select **delivery-operations** separately for
`release-train-supervisor` and `wiki-delivery-sync`. Those playbooks use the
[adopting project policy and verified host routes](delivery-operations.md).
Select **intent-driven-testing** separately for `openspec-spec-as-source` and
`test-driven-development`; installation does not adopt them in a project.
No agents, hooks, MCP servers, or permission changes are installed by any plugin.
The bundled role templates remain inert support files.

Plugins require a paid plan (Pro, Max, Team, or Enterprise). Organization policy
may restrict third-party marketplaces or uploads. Ask the owner if the controls
are unavailable rather than trying to bypass policy.

Source: [Anthropic plugin installation and management](https://claude.com/docs/plugins/overview)
and [plugin availability](https://support.claude.com/en/articles/13837440-use-plugins-in-claude).

### Alternative: upload a ready-made plugin ZIP

The **Upload plugin** route expects `openspec-development.plugin.zip` for the core bundle.

The optional `autonomous-orchestration.plugin.zip` and
`delivery-operations.plugin.zip` and `intent-driven-testing.plugin.zip` use the same route. Review and enable each
separately. For only one operations skill, choose `release-train-supervisor.zip`
or `wiki-delivery-sync.zip` through the individual upload route.
Plugin ZIPs contain `.claude-plugin/plugin.json`, a standalone README and license,
and complete `skills/<name>/` directories. Do not unzip before uploading, and do
not upload GitHub's whole-repository ZIP.

Source: [Anthropic's plugin ZIP upload instructions](https://claude.com/docs/plugins/overview#find-and-add-a-plugin).

### Alternative: upload one skill

The **Upload a skill** route requires individual ZIPs and the account's code execution and file creation capability.

Individual skills support Free, Pro, Max, Team, and Enterprise plans. Each ZIP
contains one matching top-level skill folder with `SKILL.md` and all its support
files. Related skills are not installed automatically: for the composed workflow,
prefer the `openspec-development` plugin instead of selecting isolated pieces.

Sources: [Use skills in Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
and [Create and package custom skills](https://support.claude.com/en/articles/12512198-creating-custom-skills).

## Confirm what is installed

Open the plugin's skill list rather than trusting a model's statement that it has
loaded something. The workflow plugin should list exactly
`openspec-delivery`, `openspec-next`, `git-commit-message`, and `capability-wireframes`,
and not `autonomous-implementation-review`.
The optional orchestration plugin should list only that latter skill.
The optional delivery operations plugin should list only `release-train-supervisor`
and `wiki-delivery-sync`. For execution, check that the selected host has the
required read/write scope, terminal and one-shot monitoring capabilities for
supervision, and the trusted naming helper for new wiki briefs.

| Claude Code installation | Read-only inspect | Bounded local delivery |
| --- | --- | --- |
| Direct personal or project copy | `/openspec-next inspect pin-note` | `/openspec-delivery pin-note` |
| Enabled marketplace plugin | `/openspec-development:openspec-next inspect pin-note` | `/openspec-development:openspec-delivery pin-note` |

Use inspect to check an existing change without setup, commits or dispatch.
Resolve related skills and support files relative to the loaded package. Check
the skill picker, active scope and duplicate copies if the command is missing.
The delivery invocation requires the approved mode-specific identity and local
authority. [Claude Code skill locations and namespacing](https://code.claude.com/docs/en/skills#choose-where-skills-load), [host spellings and authority](openspec-workflow.md#short-operator-commands).

Avoid enabling an individual upload, a plugin copy, and a manually copied local
skill for the same workflow at once. Preserve any local customizations before
changing installation routes.

For a reviewed local checkout, the [local installer](package-installation.md#copy-every-local-package-to-global-agent-profiles)
uses `~/.claude/skills` for Claude Code. With both Claude Code and Grok selected,
Grok can reuse the planned portable copies there. Preview first if Grok has an
older dedicated copy. The preview identifies the conflict, and an authorized
update preserves the off-route copy for separate review.

## Installation is not execution compatibility

| Surface | What installation provides | Remaining requirements |
| --- | --- | --- |
| Desktop Chat / claude.ai | Skills and bundled reference material | Not a local repository executor merely because code execution is enabled. Do not assume access to local Git, worktrees, or project subagents. |
| Cowork | Skills in its task environment | Check actual workspace access, tools, and permissions. This repository's Claude Code role protocol is not automatically a Cowork role protocol. |
| Claude Code, including Desktop's Code tab | Coding-agent skill loading | A project checkout, Git, Node 22+ for the packaged guards, project-specific tooling, and explicit execution authority. |

The orchestration path uses an explicitly selected qualified terminal adapter
(`claude-code`, `hermes`, `codex`, `grok-build`) in
[terminal-adapters.md](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md).
The legacy `code-tab-phase-roles` subagent route documented in the
[Claude Code host reference](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md#claude-code-host)
and [role protocol](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md#claude-code-roles)
is retired (`resolveLegacyRouteRequest` stops with `status: "retired-route"`,
without copying `.claude/agents` templates). Installing a plugin neither
configures an adapter nor authorizes commits, checkout creation, publication, or
unattended execution.

Projects selecting the [exclusive worker runtime](worker-runtime.md) can use the separately installed orchestration package. Verify independent native implementer qualification and the exact Direct-CLI reviewer binding.

Anthropic documents account skills and plugins syncing into Claude Code v2.1.273+
when signed in with the same Claude account. API-key and cloud-provider sign-ins
do not use that sync. Account installation is not the same as a local CLI plugin
installation, and CLI installs do not sync back into the account. Check the
actual inventory after starting a new session; account sync and Desktop UI upload
have not been verified by this repository's automated tests.

Sources: [Plugin platform behavior](https://claude.com/docs/plugins/overview),
[skill sync](https://support.claude.com/en/articles/12512180-use-skills-in-claude#use-skills-in-claude-code),
and [plugin sync](https://support.claude.com/en/articles/13837440-use-plugins-in-claude).

## Updates and removal

The [operator runbook](openspec-operator-runbook.md#optional-profile-sync)
defines the separate post-release update decision. Its packaged sync offer
covers Hermes and reviewed native Codex. Use the Claude installation route
below for Claude updates.

Marketplace plugins update from their source. Anthropic documents **Check for
updates** and, for personally added GitHub marketplaces, **Sync automatically**.
Once a new version syncs, account updates are automatic: enabling automatic sync
means trusting future source changes, not approving each update individually.
Manage this deliberately, especially for orchestration.

Uploaded ZIPs are snapshots, not a subscription to this repository. Download and
review a new package when updating; preserve customizations and resolve any
replacement prompt explicitly. Do not assume a local source edit or a new Pages
build updates an uploaded copy.

Use the plugin's toggle to disable it, or its menu's **Remove** action to remove
it. Individual uploaded skills have their own toggle and delete action under
**Customize → Skills**. Organization-required items may not be removable by members.

Sources: [Manage installed plugins](https://claude.com/docs/plugins/overview#manage-installed-plugins)
and [manage skills](https://support.claude.com/en/articles/12512180-use-skills-in-claude).

## Maintainer verification

`npm test` and `npm run build` validate the repository catalog and produce:

- Nine individual ZIPs, each preserving every canonical package file byte-for-byte.
- Four plugin ZIPs for OpenSpec companions, opt-in orchestration, delivery operations and intent-driven testing.
- `dist/downloads/index.html` and `index.json`, including SHA-256 checksums.
- The unchanged-format Hermes `.well-known/skills/` endpoint.

`.claude-plugin/marketplace.json` is the checked-in source catalog. Its root-source,
explicit-skill-list layout follows [Anthropic's own skills marketplace](https://github.com/anthropics/skills/blob/main/.claude-plugin/marketplace.json).
There is deliberately no root `.claude-plugin/plugin.json`: that would conflict
with the four entry-defined plugins. ZIP wrappers are generated from the same
catalog and canonical files; generated output stays untracked. The Git marketplace
uses a repository checkout, while ZIP exports contain only allowlisted package
files plus their generated plugin metadata, README, and license.

Bump the affected plugin version in the catalog whenever its selected skills or
support files change; skill versions alone do not update the enclosing plugin.
See [external AI roles and backend setup](configurable-backends.md) for host setup and qualification status after installation.

Prepare a private standalone project config directory before configuring the
optional reviewer. Project verification evidence goes into per-change state and
disposable detached checkouts use the cache root. Installation and account sync
leave these project locations to the operator.
[Records and scratch retention](openspec-operator-runbook.md#records-and-scratch-retention)

The source catalog's `openspec-development` 1.31.0 includes `openspec-delivery`
1.31.0 with its shared `scripts/git-environment.mjs` and
`references/workspace.md#git-environment` for the Git guard/workspace helpers. Also preserve
`references/integration.md#lossless-evidence-retention`, `scripts/evidence-retention.mjs`,
`scripts/evidence-cli.mjs`, `scripts/delivery-cli.mjs` and
`scripts/skill-specialization.mjs`, `scripts/merge-risk.mjs`,
`scripts/delegated-delivery.mjs`, `scripts/finish-trigger-credits.mjs` and
`scripts/pr-fix-lineage.mjs` and `scripts/agent-discovery.mjs` in complete copies and
skill/plugin ZIP exports. The evidence command supports authorized exact-SHA gate
capture and offline readback. Keep next's `references/routing.md` and
`scripts/next.mjs` with that skill. If direct packages load from different scopes,
use the router's explicit trusted runtime path. The optional
`autonomous-orchestration` is 1.31.1 (core skill 0.41.1) and `openspec-next` is
0.11.6. The current source version of `delivery-operations` is 1.56.3, wiki sync is
1.42.3, and Supervisor is 1.31.23. Enabling this bundle grants no [runner authority](delivery-operations.md#bounded-project-pipelines). Check the public marketplace and downloads for published versions.
The [watchdog and configurator](delivery-operations.md#watchdog-and-pipeline-previews) ship with Supervisor. Installation starts no service. Qualify global policy and composite approvals on each host.

Installing the bundle leaves [exceptional evaluation](delivery-operations.md#exceptional-evaluation) disabled until an independent operator provisions and qualifies the host and signs a single-use grant.
The wiki skill's [workspace setup playbook](delivery-operations.md#bootstrap-a-new-delivery-wiki)
is optional for operators who already use Orca or Herdr.
After installing the wiki skill, use the [wiki bootstrap and upgrade
prompts](delivery-operations.md#bootstrap-a-new-delivery-wiki) to preview
vault changes with the installed runtime.
Preserve delivery's policy/task-authoring references and `delivery-policy.mjs`,
and orchestration's `references/worker-handoff.md`, `scripts/orchestration-core.mjs`,
`scripts/worker-handoff.mjs`,
`references/terminal-adapters.md` and `scripts/terminal-adapters.mjs` in full copies and
generated skill/plugin packages. The terminal-adapters reference includes profile preparation. Keep `scripts/run-implementer.mjs`, the
worker supervision helpers and `scripts/review-preflight.mjs` in the
separate orchestration package. The handoff pair is required portable support,
not disposable worker scratch or evidence of adapter qualification.

The paired delivery and reviewer packages support optional downstream
Intent-Driven ADR custody. Install the external schema separately in the
adopting project when it selects that schema.
[Intent-Driven installation](openspec-installation.md#optional-intent-driven-schema).
The [policy protocol](../skills/software-development/openspec-delivery/references/delivery-policy.md)
adds no automatic plugin dependency: selected approach-review/continuous-goal
policies need the separately installed orchestration package. Its client-neutral
core is not Claude CLI qualification or Desktop execution evidence. Installation
does not adopt policy, retire routes, or authorize changes to installed profiles.
Tests reject omitted/duplicate packages, implicit orchestration or OpenSpec
inclusion, unshared packages in multiple bundles, added active plugin components,
unsafe paths, and symlinks, and verify archive bytes, repeatability, checksums,
and Pages artifact inclusion. They do not prove model obedience, cloud acceptance,
or scanner approval.

For an adopting integrated parent, select the installed Direct-CLI reviewer and bind exact phase authority, packet evidence and offline replay. Earlier parents use their original pinned verifier. [Reviewer setup](claude-reviewer.md)

Validate the marketplace and all four plugin exports with a disposable HOME
and CLAUDE_CONFIG_DIR, without account credentials. Check the exact inventories.

- `openspec-development` contains `openspec-delivery`, `openspec-next`,
  `git-commit-message`, and `capability-wireframes`.
- `autonomous-orchestration` contains `autonomous-implementation-review`.
- `delivery-operations` contains `release-train-supervisor` and `wiki-delivery-sync`.
- `intent-driven-testing` contains `openspec-spec-as-source` and `test-driven-development`.

Verify that none includes active agents, hooks, or servers. Verify Desktop
acceptance and end-to-end workflow execution through separate checks.

Before release, repeat native validation with `claude plugin validate <path>` and
install into an isolated scratch home, never a real agent profile. Run the
repository's separate Hermes release security gate. A native validator pass is
not a directory listing, Anthropic policy review, or Hermes scanner verdict.

```sh
scratch=$(mktemp -d)
for bundle in openspec-development autonomous-orchestration delivery-operations intent-driven-testing; do
  unzip -q "dist/downloads/$bundle.plugin.zip" -d "$scratch/$bundle" || break
  HOME="$scratch" CLAUDE_CONFIG_DIR="$scratch/config" claude plugin validate "$scratch/$bundle" || break
done
```

After an authorized publication, fetch the download inventory and every ZIP,
verify their checksums, and test both GUI upload and repository installation in
Claude Desktop with the intended plan and organization policy. Record actual
skill loading separately from any execution tests. Public repository installation
requires this revision on GitHub; downloads require the matching Pages deployment.
A local build does not publish either surface.

Packaging references: [Marketplace schema](https://code.claude.com/docs/en/plugins/marketplace-reference)
and [plugin manifest schema](https://code.claude.com/docs/en/plugins/manifest-reference).
