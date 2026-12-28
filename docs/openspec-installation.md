# OpenSpec prerequisite contracts

Follow [installation](../docs-lab/start/installation.md#add-upstream-workflows) for setup. The [OpenSpec SDLC](openspec-workflow.md) requires four independent checks.

1. Make OpenSpec CLI **2.4.2** available through its npm package on Node
   **22.20.0+**, with Git, in the actual execution host. A Desktop account upload
   does not install local executables.
2. Install and enable the seven upstream workflows below in the intended host.
3. Install this repository's [companion packages](../README.md#choose-a-skill--bundle) separately:
   `openspec-delivery`, `openspec-next`, `git-commit-message`, and
   `capability-wireframes`. `autonomous-implementation-review` is a fifth,
   separately selected optional package. [Delivery operations](delivery-operations.md)
   publishes `release-train-supervisor` and `wiki-delivery-sync` in a separate
   opt-in bundle. OpenSpec does not require either operations skill. The optional
   `wave-train` entrypoint requires a verified wiki association and an adopting
   project's bounded grant. Orca terminal supervision also requires independent
   host, monitoring and native interaction qualification on the selected route.
   The wiki bootstrap needs Node 22+ and Git. The
   OpenSpec version and runtime below apply when adopting the OpenSpec workflow.
   For new or existing vaults, use the [wiki bootstrap
   and upgrade prompts](delivery-operations.md#bootstrap-a-new-delivery-wiki).
   From the vault root, run `node scripts/wiki.mjs doctor` for offline
   preflight and add `--online` to check the current GitHub CLI login.
   Alternatively run `npx @grewety/delivery-wiki doctor` there without a global install.
   Installing the packages grants no vault or repository write authority.
4. Explicitly adopt the SDLC in the target project's contributor instructions.
   Installing skills neither adopts it nor transfers records or grants Git/GitHub
   authority. This repository already has its OpenSpec project configuration.

Neither our marketplace, ZIPs, well-known endpoint nor `npm run install:local`
installs upstream OpenSpec. The catalog contains nine complete packages
and four plugins. `openspec-spec-as-source` and `test-driven-development` are optional; they do not change the required upstream workflows. No upstream packages are vendored here.

For the [local companion installer](package-installation.md#copy-every-local-package-to-global-agent-profiles),
Codex and Antigravity share one portable copy in `~/.agents/skills` when the
installed Antigravity release verifies at 1.5.20 or later. Claude Code uses
`~/.claude/skills`, which also serves Grok for portable packages in a combined
plan. Preview to see resolved destinations, version verification, and duplicate
discovery warnings before copying companions.

Keep companion packages complete when installing or updating: the delivery Git
helpers import `scripts/git-environment.mjs` and document their allowlist and trusted
configuration selectors in
[references/workspace.md#git-environment](../skills/software-development/openspec-delivery/references/workspace.md#git-environment).
This adds no upstream skill or runtime dependency. Package installation/validation
does not establish native Git behavior; missing native macOS/Windows results remain
hardening completion blockers, and WSL or case simulations do not replace them.

For explicit role setup and version policy, see [external AI roles and backend setup](configurable-backends.md).

Select a standalone project config directory for Direct-CLI setup. A schema 2
setup request can use `project` to resolve that directory automatically. Create
the private directory first and retain the established preview and confirmation
steps. See [records and scratch retention](openspec-operator-runbook.md#records-and-scratch-retention).

On Windows, CLI discovery observes supported shell shims through a trusted
native Python 3 interpreter and a Windows Job Object. Install native Python
when the tools you need are available only as `.cmd`, `.bat`, or `.ps1`
shims. This discovery path retains the native-executable requirements for workers and reviewers.

Delivery 1.31.0 (in `openspec-development` 1.31.0) also includes
`references/integration.md#lossless-evidence-retention`, `scripts/evidence-retention.mjs`,
`scripts/evidence-cli.mjs`, `scripts/delivery-cli.mjs` and
`scripts/skill-specialization.mjs`, `scripts/merge-risk.mjs`,
`scripts/delegated-delivery.mjs`, `scripts/finish-trigger-credits.mjs` and
`scripts/pr-fix-lineage.mjs`. Keep the complete
evidence and runtime support in companion copies and ZIPs. `openspec-next` is 0.11.6
and ships `references/routing.md` and `scripts/next.mjs` for read-only routing to
delivery. Install both complete packages in the intended host. The separate optional
`autonomous-orchestration` plugin is 1.31.0 (core skill 0.41.0). Installation, account sync and
host execution verification remain separate; package byte checks establish none
of native client discovery, Desktop acceptance or scanner approval.

For an adopting integrated parent, select the installed Direct-CLI reviewer and bind exact phase authority, packet evidence and offline replay. Earlier parents use their original pinned verifier. [Reviewer setup](claude-reviewer.md)

The [exclusive worker runtime](worker-runtime.md) uses the optional
orchestration package only when the project selects delegated delivery.
Before use, verify the approved native implementer's qualification, the
exact Direct-CLI reviewer binding and the role records, and provision the
dedicated operator configuration.
Dispatch requires bounded workflow authority and separate per-run inference
authority. Its packaged `scripts/run-implementer.mjs` launch, recovery and
evidence interfaces retain the seven upstream skills, CLI pin and installation
procedures.

Keep delivery's `references/delivery-policy.md`
and `scripts/delivery-policy.mjs`, plus orchestration's `references/worker-handoff.md`
and `scripts/orchestration-core.mjs`,
`scripts/worker-handoff.mjs`, `references/terminal-adapters.md`,
`scripts/terminal-adapters.mjs` in complete copies and generated skill/plugin
packages. The terminal-adapters reference includes profile preparation. Handoff support is not disposable worker scratch. Follow the
[policy protocol](../skills/software-development/openspec-delivery/references/delivery-policy.md)
for integrated-parent selection and contract-alignment/readiness checks.
Goal-First applies to eligible local work with integrated parent opt-in.
Task-Guided retains approved ordering and defaults to one group. Explicitly
selected pre-execution-review or continuous-goal policy
requires the optional orchestration package; missing it blocks freeze/execution.
Core checks run without Hermes/Herdr, but do not qualify any terminal client,
retire legacy routes or change installed profiles. No new installation route or
upstream workflow dependency is introduced; use the existing reviewed install,
update/removal and collision/backup procedures. Policy adoption is a separate
project decision and never retroactively rewrites frozen plans.

## Required upstream inventory

These are this project's seven mandatory setup prerequisites, not a claim that
all OpenSpec users need all workflows. Use this table as the authoritative inventory.

| Upstream skill | Purpose |
| --- | --- |
| `openspec-explore` | Investigate ideas and requirements before implementation. |
| `openspec-propose` | Draft a new change's planning artifacts. |
| `openspec-update-change` | Revise an existing plan; not the CLI adapter-update command. |
| `openspec-apply-change` | Implement the authorized tasks within the project's delivery boundaries. |
| `openspec-sync-specs` | Reconcile change deltas into current capability specifications. |
| `openspec-archive-change` | Archive a completed change with the required sync assessment. |
| `openspec-verify-change` | Advisory completeness, correctness and coherence review. |

Verification is required in the installed inventory but remains advisory in use.
It is not an `openspec verify` CLI gate and does not independently block archive.
Project gates, independent review and finish authority still apply. Do not use an
upstream apply/archive prompt to bypass `openspec-delivery`: one approved local
outcome or eligible ordered task group, Driver-owned Git/task writes, and separately authorized finish
remain the local policy. Other upstream workflows, including bulk archive and
OpenSpec's own release/docs-maintainer skills, are not selected by these recipes.

OpenSpec 2.4.2 includes the optional `openspec` router (`/openspec`, or `$openspec`
in Codex). It selects upstream workflows and can chain them. The seven
required workflows above still have direct invocations. Governed requests use
the adopting project's ULID naming procedure and `propose-to-finish-ready`
policy, including charter review and exact frozen approval. Route approved
execution through `openspec-next` and protected publication through a separately
authorized `openspec-delivery finish`. If a required skill is missing, identify it and stop the dependent step.
Keep completed steps and route archive through separately authorized finish.

OpenSpec 2.4.2 supports opt-in Lifecycle Actions in `openspec/config.yaml`.
Use `openspec lifecycle actions` or `openspec lifecycle actions --at <hook> --json`
to inspect the guidance. OpenSpec lists instructions for the agent to handle.
Both `auto` and `suggest` preserve the phase checks above and grant no Git,
GitHub, ticket, spend or publication authority. The Driver owns Git and task
writes. This distribution leaves Lifecycle Actions unconfigured.

## Optional presets and dedicated checkouts

Neither feature is required. Check `openspec --version` first. Older CLIs
silently ignore preset links. Inspect the commands with `openspec preset --help`
and `openspec store --help` before proposing configuration changes.

- **Presets.** With separate operator approval, `openspec preset add` links
  reviewed configuration, `openspec preset update` advances the linked revision
  and `openspec preset extract` moves project settings into a preset. Pin the
  reviewed source commit and inspect the resulting rules and Lifecycle Actions
  on every change. They grant no Git, GitHub, ticket, spend or publication authority.
- **Dedicated store checkouts.** Use `checkout: dedicated` only for parallel
  isolation. Confirm the store identity (`--store <id>` where supported) and
  expected path before authorizing `openspec store bind <path>` or
  `openspec store unbind`. Verify with `openspec store doctor`. Stop on broken
  configuration or an ambiguous binding. Never skip OpenSpec or substitute
  a second task list. The Driver alone writes Git and the repository's native
  `tasks.md`.

For the preview contract see [project settings](#openspec-242-project-settings). Inspect `changes`, `notes` and `failures` even for an empty update. The boolean `asks` indicates whether a prompt would appear.

## OpenSpec 2.4.2 project settings

Use OpenSpec 2.4.2 on Node 22.20.0+. Commit
`skillsScope: project` in `openspec/config.yaml` for repository skills
or select `skillsScope: global` for user skills. Authorized
`openspec init --scope project` records the project choice. In a config-only
`store:` checkout, keep placement and the optional boolean
`githubCopilot.cloudAgent` local. Put shared constraints in `context`,
artifact-specific `rules` keyed by artifact ID and execution guidance in
`operations.apply.guidance` and `operations.archive.guidance` (string lists)
in the effective store. For quick global configuration reads use
`openspec config path`, `openspec config list` and `openspec config get <key>`.
Check the project file separately.

For skill freshness, run `openspec update --dry-run --json`. Stop on invalid output, failures, `asks: true` or edited or unverifiable global files. For 2.4.2 read-only readiness, the Supervisor readiness probe accepts a sole `legacy-artifacts` note only with empty changes and failures, global changes absent or empty and all legacy artifacts verified as tracked `.windsurf/workflows/openspec-*.md` pointers to local `skills/.../SKILL.md`. Keep routes intact.

Verify every workflow against its committed format and matching local skill using bounded, link-free regular files inside the checkout. Other legacy markers, possible command directories or a global Codex prompts directory block the exception. Setup and updates still stop on prompts. Never auto-pass `--force`. Drivers and Supervisors must never use `openspec init --force` or `openspec update --force` without explicit Operator Decision Card approval.

For read-only [Supervisor readiness](delivery-operations.md#supervisor-readiness),
the product's missing policy and missing OpenSpec directory independently
select the external store for minimum and preview checks. Only a verified
2.4.2 legacy prompt caused solely by tracked Windsurf routes can pass this
probe. Preserve the routes and all setup approval requirements.

Non-interactive 2.4.2 init and update halt before discarding global edits.
Inspect `globalSkills.changes` when present. An `edit` of `edited` or
`unknown` requires review even with `asks: false`. Preserve the files and
show the affected paths and overwrite risk. A preview grants no writes.

See the [project configuration example](../docs-lab/customize/project-config.md#set-the-defaults) and the [2.4.2 release](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.4.2).

## CLI and release alignment

Check `node --version`, `git --version`, and `openspec --version` in the environment
where the agent runs commands, not just in a different terminal. Stop on a
version mismatch; do not silently upgrade the project's pin. After reviewing and
authorizing installation into your chosen npm prefix, the pinned npm route is:

```sh
npm install --global --ignore-scripts @fission-ai/openspec@2.4.2
openspec --version
```

The expected CLI version is `2.4.2`. A skill's own `metadata.version` is separate.
The upstream Windows install script retries a locked `openspec.exe` for up to
five seconds. The npm example above skips install scripts, and the Linux
compatibility probe does not qualify native Windows installation.
[Upstream 2.4.2 release notes](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.4.2).
The release is [pinned to commit `4f28a56a994ddbcdd647c1639036ab8c8b6d62a6`](https://github.com/Fission-AI/OpenSpec/tree/4f28a56a994ddbcdd647c1639036ab8c8b6d62a6/skills).
The compatibility probe installs the exact npm tarball from
[the npm registry](https://registry.npmjs.org/@fission-ai/openspec/-/openspec-2.4.2.tgz)
after checking this SHA-512 integrity value:

```text
sha512-Ys5uQAjCtEnMUw7PD3EfFNTd666hKZB3Rowby/a1/O4aZe3ACiO2rlYXH88XFn5QBRDbBebT3p5wfkejXYGRTQ==
```

In a fresh review
directory outside this distribution and outside an agent's installed skills:

```sh
# Release source and explicit workflow selection; reuse in the sections below.
set -eu
export OPENSPEC_TELEMETRY=0 DISABLE_TELEMETRY=1 DO_NOT_TRACK=1
OPENSPEC_REF=4f28a56a994ddbcdd647c1639036ab8c8b6d62a6
OPENSPEC_SOURCE="$PWD/openspec-v2.4.2-review"
OPENSPEC_WORKFLOW_SKILLS='openspec-explore openspec-propose openspec-update-change openspec-apply-change openspec-sync-specs openspec-archive-change openspec-verify-change'
OPENSPEC_NATIVE_SKILLS="$OPENSPEC_WORKFLOW_SKILLS"
git clone --depth 1 --branch "v2.4.2" https://github.com/Fission-AI/OpenSpec.git "$OPENSPEC_SOURCE"
test "$(git -C "$OPENSPEC_SOURCE" rev-parse HEAD)" = "$OPENSPEC_REF"
git -C "$OPENSPEC_SOURCE" status --short
for skill in $OPENSPEC_WORKFLOW_SKILLS; do
  git -C "$OPENSPEC_SOURCE" ls-tree -r --name-only HEAD -- "skills/$skill"
done
```

Stop if the revision differs or the checkout is dirty. Inspect every listed file.
`openspec-explore` requires `SKILL.md`, `references/create-change.md` and
`references/project-recovery.md`. The other six workflows each contain only
`SKILL.md`. Reject links and unexpected files. Preserve complete packages.
For optional native copies or ZIPs of the router, inspect `skills/openspec`
including `SKILL.md` and its three references (`answers.md`, `project-config.md`
and `where-things-stand.md` under `references/`). Then add `openspec` to
`OPENSPEC_NATIVE_SKILLS`.

Optional discovery through the third-party skills CLI (not installation):

```sh
DISABLE_TELEMETRY=1 DO_NOT_TRACK=1 npx --yes skills@1.7.4 add "$OPENSPEC_SOURCE/skills" --list
```

The explicit `skills/` source avoids discovering upstream-maintainer packages
elsewhere in the checkout. Still select only the seven names above, never
`--all` or `--skill '*'`. `skills-sh/fission-ai/openspec/<name>` in Hermes and
`npx skills add Fission-AI/OpenSpec` resolve moving upstream content, not our
2.4.2 release pin. Directory discovery is neither release compatibility evidence
nor Hermes scanner approval. Optional discovery telemetry is disabled above.

### What native initialization does

The probe qualified Linux CLI generation for Claude using a custom profile.
Run this recipe with reviewed absolute paths to OpenSpec and Node on Linux.
It creates a disposable working directory with fresh, distinct scratch
`HOME`, `USERPROFILE` and `XDG_CONFIG_HOME` directories and passes only the
environment needed for the probe. These commands write OpenSpec configuration and generated
files. Use separate fresh fixtures for the two scopes. Switching an existing
project to global scope can remove its generated project skill copies.
Installation alone grants no authority to
initialize a target repository or modify a live profile.

```sh
probe_openspec_init() (
  set -eu
  scope="$1"
  openspec_cli=$(command -v openspec)
  node_cli=$(command -v node)
  case "$openspec_cli:$node_cli" in /*:/*) ;; *) exit 1 ;; esac
  OPENSPEC_SCRATCH=$(mktemp -d /tmp/openspec-init.XXXXXXXX)
  mkdir "$OPENSPEC_SCRATCH/home" "$OPENSPEC_SCRATCH/profile" \
    "$OPENSPEC_SCRATCH/config" "$OPENSPEC_SCRATCH/project" "$OPENSPEC_SCRATCH/tmp"
  probe_exec() {
    /usr/bin/env -i PATH="${node_cli%/*}:/usr/bin:/bin" \
      HOME="$OPENSPEC_SCRATCH/home" USERPROFILE="$OPENSPEC_SCRATCH/profile" \
      XDG_CONFIG_HOME="$OPENSPEC_SCRATCH/config" TMPDIR="$OPENSPEC_SCRATCH/tmp" \
      OPENSPEC_TELEMETRY=0 DISABLE_TELEMETRY=1 DO_NOT_TRACK=1 "$@"
  }
  cd "$OPENSPEC_SCRATCH/project"
  OPENSPEC_PROBE_SENTINEL=fixture probe_exec "$node_cli" -e \
    'require("node:assert/strict").equal(process.env.OPENSPEC_PROBE_SENTINEL, undefined)'
  workflows='["explore","propose","update","apply","sync","archive","verify"]'
  probe_exec "$openspec_cli" config set profile custom
  probe_exec "$openspec_cli" config set workflows "$workflows"
  observed=$(probe_exec "$openspec_cli" config get workflows)
  probe_exec "$node_cli" -e 'require("node:assert/strict").deepEqual(JSON.parse(process.argv[1]), JSON.parse(process.argv[2]))' "$observed" "$workflows"
  probe_exec "$openspec_cli" init --tools claude --profile custom --scope "$scope" --no-animation
  case "$scope" in global) target="$OPENSPEC_SCRATCH/home" ;; project) target="$PWD" ;; *) exit 1 ;; esac
  for skill in $OPENSPEC_WORKFLOW_SKILLS openspec; do
    shared="$target/.agents/skills/$skill"
    link="$target/.claude/skills/$skill"
    test -L "$link"
    test "$(cd "$link" && pwd -P)" = "$(cd "$shared" && pwd -P)"
    diff -r "$OPENSPEC_SOURCE/skills/$skill" "$shared"
  done
)
set -e
probe_openspec_init global
probe_openspec_init project
```

The function verifies the configured IDs exactly. An unknown ID can be saved
and ignored by generation, so successful exit alone is insufficient. The `update` ID selects
the planning skill `openspec-update-change`.

Global scope writes the seven workflows and router under `$HOME/.agents/skills` with links
from `$HOME/.claude/skills`. Project scope uses the corresponding directories
under the project root and writes a tool marker in `.agents/skills`. Verify
all eight names, package bytes (including router references) and exact link targets.
Core emits six workflows and the router. A fresh custom profile with an empty
workflow selection emits no skills. In Claude Code the
direct skill spelling is `/openspec-propose`, for example. See the
[workflow invocation table](openspec-workflow.md#lifecycle-picture) for the
other names. This generation probe covers neither client loading nor execution.
Other host routes below use reviewed copies, scanning or uploads as applicable.

Before an authorized migration, check both directories at the intended scope
for existing copies, links, and customizations. Back up and resolve collisions
outside discovery paths first. Init can replace the selected skill paths.
For existing projects that only need reviewed skill copies, use the copy
route below. The
[pinned CLI reference](https://github.com/Fission-AI/OpenSpec/blob/4f28a56a994ddbcdd647c1639036ab8c8b6d62a6/docs/cli.md)
and [init source](https://github.com/Fission-AI/OpenSpec/blob/4f28a56a994ddbcdd647c1639036ab8c8b6d62a6/src/core/init.ts)
describe native generation.

## Hermes: selected profile, scanning and enablement

Use an existing, deliberately selected profile. Replace `my-profile` below;
confirm the resolved path before installing or configuring anything. Keep `-p`
on every profile-specific command, rather than relying on the shell's active
profile or hardcoding `~/.hermes` as the destination.

```sh
PROFILE=my-profile
hermes -p "$PROFILE" config path
hermes -p "$PROFILE" skills list
hermes -p "$PROFILE" skills list --enabled-only
for key in skills.disabled skills.platform_disabled; do
  if value=$(hermes -p "$PROFILE" config get "$key" --json 2>&1); then
    printf '%s\n' "$value"
  elif [ "$value" = "Config key not set: $key" ]; then
    printf '%s is unset: no exclusions at this scope\n' "$key"
  else
    printf '%s\n' "$value" >&2
    exit 1
  fi
done
```

Compare installed and enabled inventories first. An installed-but-disabled skill
needs enablement, not a reinstall. Inspect its loaded path, source revision and
local edits; a same-name package from another source is a collision, not an
invitation to overwrite it. Check project/external skill directories too.

The raw URL adapter cannot install `openspec-explore`. Require a complete
package route that scans the entire reviewed `skills/openspec-explore/`
directory with normal Hermes security scanning. Verify all three files against
the pinned checkout. If unavailable, incomplete or blocked, stop and report
the missing prerequisite. Never install Explore from a bare Markdown URL.

Use the commit-qualified URL adapter only for missing single-file workflows.
Set `MISSING_SKILLS` to the missing subset of the six reviewed names below.

```sh
SINGLE_FILE_SKILLS='openspec-propose openspec-update-change openspec-apply-change openspec-sync-specs openspec-archive-change openspec-verify-change'
# Use the full list only when all six are missing.
MISSING_SKILLS="$SINGLE_FILE_SKILLS"
for skill in $MISSING_SKILLS; do
  case " $SINGLE_FILE_SKILLS " in *" $skill "*) ;; *) exit 1 ;; esac
  source_url="https://raw.githubusercontent.com/Fission-AI/OpenSpec/$OPENSPEC_REF/skills/$skill/SKILL.md"
  hermes -p "$PROFILE" skills inspect "$source_url" || exit 1
  hermes -p "$PROFILE" skills install "$source_url" --category software-development || exit 1
done
hermes -p "$PROFILE" skills list
```

These remain community sources. Keep the normal quarantine/security scan and
read the verdict and installed result, not just the process exit code. Stop on a
blocked or unresolved finding, missing package or incomplete fetch; retain the
output. Never force, bypass, hide files, or switch installers to evade it. An
operator-authorized noninteractive probe may add `--yes` to the install command;
that answers confirmation only and does not bypass scanning. Byte-compare the
installed file inventory with the reviewed packages before claiming completeness.

For existing disabled packages, `hermes -p "$PROFILE" skills config` provides
individual enable/disable controls. Select the intended platform and individual
skills, not an entire category. Global disabling and per-platform disabling are
cumulative. Preserve unrelated exclusions, including exclusions for packages not
currently installed. For a precise config change, read the two values above,
remove only the seven selected names from the applicable lists, and review the
result before writing. For example, if the global list contains these seven plus
`unrelated-disabled`, its replacement is `["unrelated-disabled"]`, not `[]`:

```sh
# Set this JSON to YOUR reviewed remaining list, not an unreviewed empty list.
REMAINING_DISABLED_JSON='["unrelated-disabled"]'
hermes -p "$PROFILE" config set skills.disabled "$REMAINING_DISABLED_JSON"
hermes -p "$PROFILE" config get skills.disabled --json
hermes -p "$PROFILE" skills list --enabled-only
```

The example name is illustrative, not a new exclusion to add to your profile.
For a relevant platform list, use its actual key, for example
`skills.platform_disabled.cli`, with the same read/review/selective-write process;
do not clear the whole platform map. Some Hermes versions warn that these keys
are unrecognized even though skill discovery consumes them. Do not suppress the
warning with force; verify the enabled inventory and actual platform's loading.
If the key is rejected or loading still excludes a skill, stop and resolve the
version/configuration discrepancy. Do not parse mixed warning text as pure JSON.

Start a fresh session in that profile (or refresh its skill picker), check all
seven names, and ask for a read-only `skill_view` of each. Check the returned
path/content, not merely a model assertion. The list command is inventory
evidence; a successful download alone is not evidence of model loading or execution.
For the companion skills in that profile, use `/openspec-next inspect pin-note`
for a read-only check and `/openspec-delivery pin-note` for an approved local run.
If a built-in command collides, use `/skill openspec-next inspect pin-note` or
`/skill openspec-delivery pin-note`. [Hermes CLI skill commands](https://hermes-agent.nousresearch.com/docs/reference/slash-commands#dynamic-cli-slash-commands).

Source: [Hermes skills, profiles, discovery and scanning](https://hermes-agent.nousresearch.com/docs/user-guide/features/skills).

## Native user-global packages

Claude Code and Codex can load complete directories from a reviewed source.
These native copies do **not** run the Hermes scanner or receive its approval.
They do not register with Hermes or the skills CLI for updates. Review all files,
preserve local edits and resolve account/plugin/project duplicates first. Never
use a native copy as a workaround for a blocked Hermes scan.

Use the release variables above in a POSIX shell (Linux/macOS or WSL/Git Bash).
This helper preflights every selected name before copying, refuses symlinked
package entries and destination components, and copies complete directories. Run without
concurrent installers. It refuses existing copies rather than merging/overwriting.

```sh
# Upstream-only native helper; not the README's companion helper.
install_openspec_skills() (
  set -eu
  destination="$1"
  case "$destination" in /*) ;; *) printf 'Use an absolute destination\n' >&2; exit 1;; esac
  parent="$destination"
  while [ "$parent" != / ]; do
    test ! -L "$parent" || { printf 'Symlink: %s\n' "$parent" >&2; exit 1; }
    parent="${parent%/*}"
    test -n "$parent" || parent=/
  done
  test -z "$(git -C "$OPENSPEC_SOURCE" status --porcelain)"
  test "$(git -C "$OPENSPEC_SOURCE" rev-parse HEAD)" = "$OPENSPEC_REF"
  for skill in $OPENSPEC_NATIVE_SKILLS; do
    test -f "$OPENSPEC_SOURCE/skills/$skill/SKILL.md"
    test ! -L "$OPENSPEC_SOURCE" && test ! -L "$OPENSPEC_SOURCE/skills"
    test -z "$(find "$OPENSPEC_SOURCE/skills/$skill" -type l -print)"
    if [ -e "$destination/$skill" ] || [ -L "$destination/$skill" ]; then
      printf 'Refusing to overwrite %s\n' "$destination/$skill" >&2
      exit 1
    fi
  done
  mkdir -p "$destination"
  for skill in $OPENSPEC_NATIVE_SKILLS; do
    cp -R "$OPENSPEC_SOURCE/skills/$skill" "$destination/$skill"
  done
)
```

### Claude Code, including Desktop's Code tab

For a user-global directory installation (not an additional copy after account
sync), use:

```sh
install_openspec_skills "$HOME/.claude/skills"
```

Start a new Code session with access to the target checkout. Check `/skills` and
`/` autocomplete for all seven, then inspect the selected path/content. Direct
skills use `/openspec-propose`; do not use that write workflow as an installation
smoke test. Ask instead: “Read the installed OpenSpec skill instructions and
report their paths and prerequisites. Do not create, edit, apply or archive.”

The host needs local OpenSpec 2.4.2 through its npm package on Node 22.20.0+,
Git, project tools and repository permissions. A local directory copy is not a
Claude account upload and does not
sync back to the account. Avoid a second account/plugin/directory copy of the
same skill. For direct companion copies, use `/openspec-next inspect pin-note`
or `/openspec-delivery pin-note` under the applicable authority. Use
`/openspec-development:openspec-next inspect pin-note` or
`/openspec-development:openspec-delivery pin-note` when the plugin is enabled.

Source: [Claude Code skill locations and invocation](https://code.claude.com/docs/en/skills).

### Codex

For user-global Codex setup, use:

```sh
install_openspec_skills "$HOME/.agents/skills"
```

This location is shared with other Agent Skills clients, not Codex-exclusive.
Check existing user, project and administrator copies; Codex does not merge
same-name skills. Open `/skills` or mention `$openspec-propose` in the CLI/IDE
when intentionally proposing, not as a setup test. Use the read-only inspection
request above for loading verification. Codex detects changes automatically;
restart if entries do not appear. Inspect any disabled `[[skills.config]]` entry
in the intended Codex config and enable only the reviewed paths; preserve
unrelated settings. For the companions, use `$openspec-next inspect pin-note`
or `$openspec-delivery pin-note` under the applicable authority.
There is no assumed `codex skills install` subcommand.

Source: [OpenAI skill discovery, invocation and enablement](https://learn.chatgpt.com/docs/build-skills).

## Claude Desktop account uploads and Cowork

For our companions, retain the [GUI-first marketplace or ready-made ZIP route](claude-installation.md).
That route does not supply the seven upstream skills. No upstream OpenSpec
marketplace or ready-made upstream ZIP downloads are assumed here.

For upstream account uploads, prepare **one complete skill folder per ZIP** from
the reviewed release. A maintainer can supply these files to a GUI-only user;
they are not artifacts hosted by this distribution. With Python 3 available for
this packaging step, choose a new output directory outside the source checkout:

```sh
# Local ZIP preparation only; does not upload or install anything.
export OPENSPEC_SOURCE OPENSPEC_NATIVE_SKILLS
OPENSPEC_ZIPS="$PWD/openspec-v2.4.2-zips"
export OPENSPEC_ZIPS
python3 - <<'PY'
import os
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
source = Path(os.environ['OPENSPEC_SOURCE']) / 'skills'
out = Path(os.environ['OPENSPEC_ZIPS'])
packages = []
for name in os.environ['OPENSPEC_NATIVE_SKILLS'].split():
    package = source / name
    files = sorted(package.rglob('*'))
    if package.is_symlink() or not (package / 'SKILL.md').is_file():
        raise SystemExit(f'Invalid package: {package}')
    if any(p.is_symlink() or not (p.is_dir() or p.is_file()) for p in files):
        raise SystemExit(f'Unsupported package entry: {package}')
    packages.append((name, package, [p for p in files if p.is_file()]))
out.mkdir(exist_ok=False)
for name, package, files in packages:
    with ZipFile(out / (name + '.zip'), 'x', ZIP_DEFLATED) as archive:
        for file in files:
            archive.write(file, name + '/' + file.relative_to(package).as_posix())
    with ZipFile(out / (name + '.zip')) as archive:
        expected = {name + '/' + f.relative_to(package).as_posix(): f.read_bytes() for f in files}
        assert set(archive.namelist()) == set(expected)
        assert all(archive.read(path) == data for path, data in expected.items())
    print(out / (name + '.zip'))
PY
```

Each ZIP contains `<skill-name>/SKILL.md` and every package support file, not the
whole repository, loose files at ZIP root, or our `.plugin.zip` format. Review the
source inventory before packaging and compare ZIP bytes as above.

1. In the intended Claude account, enable **Settings → Capabilities → Code
   execution and file creation** (also called **Create and edit files**).
2. Subject to organization policy, open **Customize → Skills → + → Create skill
   → Upload a skill**. Upload the seven required workflow ZIPs and, if you
   selected the optional router, upload `openspec.zip` too.
3. Enable each selected skill. Start a new conversation or task, then verify
   each selected skill appears as enabled and loads. Contact the account or
   organization owner if the controls are unavailable.

**Upload compatibility is unverified.** Anthropic's custom-skill documentation
states a 200-character description limit; all seven reviewed upstream descriptions
exceed it. Local ZIP checks cannot establish that the account UI accepts this
metadata. Preserve upstream bytes, report any rejection and stop for a reviewed
compatibility decision; do not silently shorten descriptions or claim GUI success.

| Surface | What still needs verification |
| --- | --- |
| Desktop Chat / claude.ai | Account upload, enablement and loading. Cloud code execution is not access to the user's local Git/OpenSpec checkout. |
| Cowork | Its actual task workspace, CLI/runtime availability, filesystem access and permissions; account visibility is not proof of a working SDLC host. |
| Desktop Code tab / Claude Code CLI | Local CLI and repository prerequisites, actual loaded paths, and explicit execution authority. |

Anthropic documents one-way account skill sync into Claude Code **v2.1.273+**
when signed in with the same Claude account; API-key/cloud-provider sign-ins do
not use that sync. Check `/skills` under **claude.ai sync** in a new session.
Do not assume acceptance, sync, or execution from ZIP validation. Account upload,
sync, Cowork execution and end-to-end Code execution require separate authorized
client probes; they have not been established by this guide's package checks.

Sources: [Use skills in Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude),
[create/package custom skills](https://support.claude.com/en/articles/12512198-creating-custom-skills),
and [plugin/account platform boundaries](https://claude.com/docs/plugins/overview).

## Verification, updates and ownership

The [operator runbook](openspec-operator-runbook.md#optional-profile-sync)
describes the separately approved post-release Hermes scanner or reviewed
native Codex route, complete-byte verification, backups and fresh-session
readback. Keep upstream copies commit-pinned and preserve their provenance.

Record CLI/client versions, upstream commit, source/installed inventories and
byte comparisons. Verify all seven enabled names in the real host, then actual
read-only loading. If you installed the optional router, also verify its complete
package and resolved loading path. No proposal/apply/sync/archive action is a safe installation
smoke test. Package tests do not prove model obedience, permissions or execution.
For isolated probes, put `HOME`, `USERPROFILE`, `XDG_CONFIG_HOME`, `HERMES_HOME`,
`CLAUDE_CONFIG_DIR` and `CODEX_HOME` under disposable scratch roots. Use a credential-free environment and
scratch cwd, and disable optional telemetry. Never inherit real account tokens
or redirect a probe to real profiles to make it pass. If the installed launcher
cannot start with an isolated home, report that separately from package results;
do not repair the real installation as part of a documentation probe.

Updates belong to the route that installed the copy:

- **Hermes hub:** inspect/check the selected profile with
  `hermes -p "$PROFILE" skills check <skill-name>`, then explicitly authorize
  `hermes -p "$PROFILE" skills update <skill-name>` after review. A commit-qualified
  URL stays on that commit; update does not choose a newer release. Moving
  skills.sh sources can advance independently of CLI 2.4.2. Preserve edits and
  registrations before an operator-reviewed source migration; never force it.
- **Native copies above:** there is no updater registration. Review a new matching
  source revision, back up existing packages outside discovery paths, resolve
  edits/collisions, then authorize replacement. The helper intentionally refuses
  existing copies. Updating this repository's companions does not update upstream.
- **Third-party skills CLI installations:** use its scoped inventory and update
  commands only for copies it owns; review source/ref tracking and collisions.
  Do not assume `skills update` preserves a release pin or manages manual copies.
  See the [skills CLI reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md).
- **Generated skills:** Review the new release and its generation in scratch.
  In 2.4.2, project-scoped `openspec update` repairs project packages and
  router references without refreshing global `~/.agents/skills`. Update
  global packages from a separate global-scoped context. Review
  `openspec update --dry-run --json` and obtain authority for any affected
  profile before a real update. The Linux `npm run test:openspec` gate enforces
  isolated `HOME`, `USERPROFILE` and `XDG_CONFIG_HOME` and checks project reference
  repair, global edit protection, scope isolation and sibling byte preservation in core and
  configured custom profiles. It also checks read-only Lifecycle Actions
  inspection in default and opted-in scratch projects.
  Preflight both shared packages and client links at the selected scope, including
  duplicate manual, project or synced copies. Back up complete packages and
  links outside discovery before separately authorized replacement or removal.
  Verify exact identities, bytes and resolved links, then verify loading in the
  intended client. Keep unrelated packages and links.
- **Uploaded ZIPs:** snapshots. Prepare/review new complete ZIPs, preserve
  customizations and explicitly resolve replacement prompts in the account UI.
  Account sync is not an independent upstream updater.

A removed/renamed prerequisite is not automatic uninstall permission. Identify
obsolete copies and registrations, preserve local edits/backups, and obtain
operator approval for migration or removal. A running shared-profile skill must
not modify or remove its own installed package.

Optional orchestration still needs a qualified terminal adapter and separately
configured role/model/permission bindings:
[terminal-adapters.md](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md)
(`hermes`, `claude-code`, `codex`, `grok-build`), with
[Herdr](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md#herdr)
serving only as the prequalified same-session human-input fallback and the legacy
[Claude Code role protocol](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md#claude-code-roles)
retired via `resolveLegacyRouteRequest`. Installing either upstream or companion
skills does not configure those adapters or authorize execution.

## Keep prerequisites and instructions in the same change

The author of any change to required skills (addition/removal/rename or dependency
relationships), CLI/runtime versions, companion dependencies, or supported
installation routes must assess documentation impact and update all affected
current instructions **in that same change, before completion**, not a follow-up.
Cover the inventory and required/optional distinctions, commands, version/source
pins, host prerequisites, install/enable/update/removal guidance, verification
steps, counts and cross-links in this guide, the [README](../README.md),
[Claude guide](claude-installation.md) and [SDLC](openspec-workflow.md).

The reviewer compares those instructions against the resulting prerequisite and
dependency configuration and the actual gate/probe evidence. Stale, missing or
contradictory affected instructions block completion before integration/publication.
Rerun affected command probes and documentation gates after the final edit; change
existing tests only when separately in scope. This is an author/reviewer obligation,
not a claim of new automated enforcement. Preserve archived plans and evidence as
historical records; do not rewrite them. Migration documentation grants no uninstall,
real-profile modification, scanner bypass or account-installation authority.

## Optional Intent-Driven schema

Downstream projects can review and pin the external Intent-Driven schema
version 1 for OpenSpec 2.4.2. Under a project setup grant, copy its complete
schema directory into the adopting project's `openspec/schemas/` and run
`openspec schema validate intent-driven`. Use the paired delivery and reviewer
versions above for staged custody and packet verification.
[Intent-Driven schema source](https://github.com/intent-driven-dev/openspec-schemas/tree/main/openspec/schemas/intent-driven).

Select the schema in the adopting project or on the individual change. Stage
ADR decisions in the native `adr.md`, following the integrated
[delivery policy](openspec-workflow.md#downstream-intent-driven-planning).
The portable ADR, Mermaid and counterexample guidance ships in the delivery
package. The schema setup adds no required skills or model-checking runtime.
