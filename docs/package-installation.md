# Package installation and updates

Choose [Hermes](#install-with-hermes), [local profile updates](#copy-every-local-package-to-global-agent-profiles) or [native directory installation](#advanced-native-directory-installation). See [directory discovery](#discovery-on-skill-directories) for listing and submission limits. For [standalone orchestration](standalone-orchestration.md), qualify the selected host first.

## Install with Hermes

Discovery index:

https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/index.json

Search the project URL (the project path is required):

```sh
hermes skills search https://grewety.github.io/ai-coding-agent-skills/
```

See [scanned installation](../docs-lab/start/installation.md#hermes) for individual packages. The following reference uses a named profile and the published endpoint.

```sh
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-delivery" --category software-development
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
install route after reviewing the [operations guide](delivery-operations.md):

```sh
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/release-train-supervisor" --category delivery-operations
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/wiki-delivery-sync" --category delivery-operations
```

For an adopting project, select either optional testing package through the normal scanner:

```sh
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-spec-as-source" --category software-development
hermes -p hermes-dev skills install "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/test-driven-development" --category software-development
```

The example loop covers all four workflow companions. Each installation must preserve advertised support files and stop on scan failure.

OpenSpec's CLI and native workflows remain [separate prerequisites](openspec-installation.md#hermes-selected-profile-scanning-and-enablement).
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
[individual ZIP and native copy routes](delivery-operations.md#install-and-verify).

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

If a Hermes Hub registration conflicts during default `--update`, preflight
names the profile and skill and stops with no writes to any target, including
backups. Review the source, identifier and install path in that profile’s
`skills/.hub/lock.json` against the installed package. Confirm ownership and
resolve the registration through Hermes before retrying. Preserve unfamiliar
entries. To update only Claude Code and Codex with the usual backups, preview
`npm run install:local -- --update --client claude-code --client codex --dry-run`
and repeat without `--dry-run` after review.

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

### GitHub fallback

The well-known endpoint is the preferred, host-independent distribution route. The categorized source packages can also be installed directly:

```sh
hermes skills install grewety/ai-coding-agent-skills/skills/software-development/openspec-delivery --category software-development
```

Other Agent Skills-compatible agents can consume the same SKILL.md packages using their own installation mechanism. Well-known discovery and Hermes-specific metadata support depend on the client.

## Advanced: native directory installation

For Claude, prefer the [built-in plugin or ZIP installer](../README.md#install-with-claude-desktop).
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

See [catalog discovery](../docs-lab/reference/supported-tools.md#find-a-package) for inspection, installation and opt-out. A public package needs no dummy root skill. The [upstream CLI](https://github.com/vercel-labs/skills#telemetry) controls telemetry and ranking. Installation outside Hermes provides no Hermes scanner approval.

### SkillsLLM (skillsllm.com)

[Submission](https://skillsllm.com/submit) requires GitHub OAuth and operator authority. Describe the public repository as a collection of **nine** categorized Agent Skills packages. Verify listing readback after scanning and policy review.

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

## Local installer implementation safeguards

- The local installer preserves category/package paths for Hermes and flat package-name paths for native clients. It detects Hermes profiles by identity file, Claude Code from an existing `.claude`, and Codex from an existing `.codex`. Antigravity and Grok require explicit selection. Codex shares `.agents/skills` with Antigravity after a noninteractive version check verifies Antigravity at 1.5.20 or newer. An older or unverified Antigravity uses `.gemini/config/skills`. Grok shares the planned portable Claude Code destinations when selected together. OpenCode and Pi have observation-only capability rows, and Kilo's shared support is unverified. A valid local-only `metadata.local-install-client` declaration directs a package only to the named native client's dedicated directory, with no change to Hermes routing or public discovery metadata.
- Group native package operations by canonical destination with all selected clients attributed. Preflight every selected destination before copying. Dry-run reports deduplicated counts, version checks, and collisions without writes. Existing destinations and stale off-route copies block live installation without `--update`. Updates preserve the full replaced package outside discovery under the destination's `.skills-backups/<batch>/` and leave off-route copies intact. Stage all copies before replacement, reject destination/backup-parent symlinks, source overlap, and checkout writes, leave unrelated skills alone, and report partial failure. This direct copy is not Hermes scanner-approved or proof of cross-host execution compatibility.
- `--purge` is the only retirement authority. It removes only the reviewed historical manifest derived from the main-to-current catalog transition, preserves each complete package in the target backup batch, and never infers deletion from a package missing in current source. Before removing a matching Hermes registration, preserve it in the backup batch; a conflicting source/path registration blocks the whole preflight. Native targets have no Hermes registration.
- Register Hermes local packages against the canonical public well-known endpoint, with community trust, `unscanned` verdict, empty scan provenance, and explicit `local-checkout` metadata. Native client copies never create Hermes registration. Never reuse a previous scan attestation or upstream revision for newly copied bytes. Hashes must match Hermes's POSIX-path/NUL/raw-byte SHA-256 format and string ordering. Preflight malformed/unsupported locks and conflicting names, sources, or install paths; preserve unrelated entries and refuse observed concurrent lock changes. Do not run local installs concurrently with Hermes skill updates. Future hub updates use their normal scanner and protect post-install local edits; unpublished local content can be replaced by older published bytes.
