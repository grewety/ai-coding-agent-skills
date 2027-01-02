# AI Coding Agent Skills

[Install](#install) · [Environment Setup](#environment-setup) · [Quickstart](#try-your-first-change) · [Documentation Site](https://grewety.github.io/ai-coding-agent-skills/docs/) · [Skills](#choose-a-skill--bundle) · [Security](#security)

## How It Works

OpenSpec tracks plans and progress across sessions.

| Role | Context | Responsibility |
| --- | --- | --- |
| OpenSpec | Project specs and change files | Track requirements and design. Keep all task progress in `tasks.md`. |
| Driver | One isolated Git worktree | Implement, test, commit and update task progress within your grant. |
| Independent Direct-CLI Reviewer | Fresh, read-only session | Compare the exact revision with the goal and report findings. |
| Release-Train Supervisor (optional) | Multiple Drivers and a delivery wiki | Check dependencies, coordinate handovers and sequence authorized integrations. |

You set scope, budget and permissions. Installation preserves project workflow and access.

## Environment Setup

Install Git, Node.js **22.20.0+**, OpenSpec CLI **2.4.2** and the [seven upstream workflow skills](docs/openspec-installation.md) separately on the host.

**60-second check** in your project terminal (read-only).

```sh
node --version
git --version
git status --short --branch
openspec --version
```

Verify repo and branch, then upstream skills in a fresh session. See [environment preparation](docs/environment-preparation.md) for tools, host checks and versions.

## Install

Start with `openspec-development`. See the [host guide](docs/harnesses.md) for source registration, installation, scope, updates, removal and limits. Verify all four core skills in a new session before granting access.

| Coding agent | First step |
| --- | --- |
| Antigravity CLI / App / IDEs | Try `agy plugin install https://github.com/grewety/ai-coding-agent-skills` and inspect `agy plugin list --json`. In App or IDE, add that URL via `/plugin`. Verify each client. |
| Claude Code & Cowork | Use the [Desktop marketplace](#install-with-claude-desktop) for Cowork. In Code, run `claude plugin marketplace add grewety/ai-coding-agent-skills` then `claude plugin install openspec-development@ai-coding-agent-skills`. |
| Codex CLI & Desktop | Run `codex plugin marketplace add grewety/ai-coding-agent-skills` then `codex plugin add openspec-development@ai-coding-agent-skills`. In Desktop, enable core in the configured Plugins Directory. |
| Cursor / Windsurf / Copilot / omp / Muse | Follow [per-client steps](docs/harnesses.md#install-and-enable). Test omp and Muse in a scratch profile first. |
| Hermes / Kilo / Pi | Use [scanned Hermes installation or native copies](docs/package-installation.md). |
| Optional delivery wiki | Preview a vault with `npx @grewety/delivery-wiki init ./delivery-wiki` outside the product checkout. Review the destination before confirming. |

## Install with Claude Desktop

Open **Customize → Plugins → Add → Add marketplace**. Choose **Add from a repository**, enter `grewety/ai-coding-agent-skills` and install **openspec-development**. Install `autonomous-orchestration` 1.34.4 (core 0.44.4) separately if needed. For optional [bounded Claude failover](docs/claude-reviewer.md#bounded-claude-failover), use a private host. For authorized brief or diff advice, see [read-only dispatch](docs/claude-reviewer.md#advisory-dispatch).

For eligible top-level `tests/*.mjs` edits above 128 KiB, Direct-CLI scans both sources and sends source notices with every changed hunk. Whole-file limits apply to citation follow-ups, targeted fixes, impacted files, attachments and plans.

Or upload a [plugin or skill ZIP](https://grewety.github.io/ai-coding-agent-skills/downloads/index.html). Check the new chat picker and verify shell access separately. See [Claude installation](docs/claude-installation.md) for plan limits, account sync and [Anthropic's plugin instructions](https://claude.com/docs/plugins/overview).

## Try Your First Change

After the [60-second check](#environment-setup), try the [delivery workflow](docs/openspec-workflow.md) in a sandbox. Pick an unlinked guide like `docs/install.md`.

1. **Propose.** Ask: “Draft only, using `/openspec-propose link-install-guide`. Add one README link to the installation guide and preserve existing links. No remote writes.” Review files, acceptance test and limits. Use the full change name for `FULL_NAME`.
2. **Apply.** `/openspec-next inspect FULL_NAME` shows read-only status. After planning, approval and a local grant, `/openspec-delivery FULL_NAME` authorizes bounded local work including setup and commits. The Driver uses `openspec-apply-change`, checks that the link test fails, adds the link and reruns the checks.
3. **Review.** Test the link, run `openspec validate FULL_NAME --strict` and check the diff. Obtain [independent review](docs/claude-reviewer.md) for the exact commit under the review grant. Repeat checks and review after edits.
4. **Archive.** Stop at local readiness unless you authorize publication. Under this policy, `/openspec-delivery finish FULL_NAME` separately authorizes protected publication, integration checks and closure. Verify the integrated link, promoted spec, archived change and receipt.

See [host-specific requests](docs/standalone-orchestration.md) for Codex and marketplace spellings. Examples grant no authority.

After three charter corrections, stop. A Supervisor can submit [one exact amendment](skills/software-development/openspec-delivery/references/delivery-policy.md#one-charter-amendment) only under verified integrated policy and separate operator authority. Changed plans require fresh review and approval.

## Choose a Skill / Bundle

For [two-stage review](docs/openspec-review-configuration.md#optional-second-opinion), pin a second reviewer from a third model family. Replay retains both verdicts and all blockers. Static AgY sends approved packets over stdin.

| Bundle | Skill | Use it to |
| --- | --- | --- |
| `openspec-development` | [openspec-delivery](skills/software-development/openspec-delivery/SKILL.md) | Set up, verify and close an approved change. |
| `openspec-development` | [openspec-next](skills/software-development/openspec-next/SKILL.md) | Inspect state or advance approved work. |
| `openspec-development` | [git-commit-message](skills/software-development/git-commit-message/SKILL.md) | Preview logical commit batches and draft messages. |
| `openspec-development` | [capability-wireframes](skills/software-development/capability-wireframes/SKILL.md) | Create HTML or PNG wireframes. |
| `autonomous-orchestration` | [autonomous-implementation-review](skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md) | Coordinate a qualified implementer and independent reviewer. See [POSIX Core session requirements](docs/worker-runtime.md#posix-core-implementer). |
| `delivery-operations` | [release-train-supervisor](skills/delivery-operations/release-train-supervisor/SKILL.md) | Coordinate Drivers and verify handovers. |
| `delivery-operations` | [wiki-delivery-sync](skills/delivery-operations/wiki-delivery-sync/SKILL.md) | Track project briefs and release evidence in a vault. |
| `intent-driven-testing` | [openspec-spec-as-source](skills/software-development/openspec-spec-as-source/SKILL.md) | Extract executable scenarios from specs. |
| `intent-driven-testing` | [test-driven-development](skills/software-development/test-driven-development/SKILL.md) | Build one tested behavior at a time. |

For a [foreign fork](docs-lab/multi-repo/zero-footprint-fork-contributions.md), use a separate store and `--integration-mode external-upstream`. See [submission, renewal and offline closeout](skills/software-development/openspec-delivery/references/integration.md#foreign-contributions) for OpenSpec Delivery 1.34.2 in `openspec-development` 1.34.2.

For stalled planning, implementation or review, [inspect the remaining limits](docs/openspec-operator-runbook.md#operator-recovery). A signed cycle increase leaves findings open. Conditional local approval requires verified repair before publication.

For [private snapshots](docs/delivery-operations.md#external-contribution-evidence), issues are previewed by default. Inbound PRs require opt-in.

Use `release-train-supervisor next [<project>]` for read-only status. See the [stage-to-skill guide](docs/getting-started.md#stage-to-skill).

Use `npx @grewety/delivery-wiki fleet-status --root <dir> --json` for a read-only [fleet snapshot](docs/delivery-operations.md#fleet-status). It runs no vault code and grants no authority.

Upgrade all wiki readers before using [private role settings](docs/delivery-operations.md#private-role-settings). Inspect them with `node scripts/wiki.mjs local-config show` in the vault.

The `delivery-operations` bundle is 1.72.0, wiki sync is 1.52.0, and Supervisor is 1.39.0. Preview [Core waves and decisions](docs/delivery-operations.md#core-wave-dispatch) before dispatch. See [Later previews](docs/delivery-operations.md#cross-wiki-feedback) and opt-in [pipelines and templates](docs/delivery-operations.md#bounded-project-pipelines). For executable specs and TDD, add `intent-driven-testing` 1.0.0.
[Set up the Wave-Train runner](docs-lab/guides/wave-train-runner-setup.md). Review [watchdog enrollment and pipeline previews](docs/delivery-operations.md#watchdog-and-pipeline-previews) before unattended use.

One authorized `wave-train` request covers eligible waves within its limits. Supervisor keeps every recap. Automatic relay of reusable findings requires a private binding and separate grants. See the [wave closeout gate](skills/delivery-operations/release-train-supervisor/references/wave-train.md#wave-closeout-gate).

[Contribution evaluation](docs/delivery-operations.md#exceptional-evaluation) requires a separately signed single-use grant and a qualified Linux host. Ordinary intake never runs contributed code.

## Start a delivery wiki

> **Using with a Delivery Wiki & Contributing to Foreign Forks (Zero-Footprint External Store)**
>
> Start `@grewety/delivery-wiki` outside the fork. Separately authorize `openspec store setup` for an external store. Avoid `openspec store bind`. Preview and confirm `project-add` with `--openspec-store <id>`, then run `doctor` and `reconcile`. Keep `openspec/`, `AGENTS.md` and `_meta/local.md` out of the foreign checkout.
>
> Run Supervisor in the wiki. Drivers use `--store <id>` in clean worktrees. Verify the product diff contains only upstream changes. See [fork guidance](docs/delivery-operations.md#zero-footprint-forks) for binding and review checks.

<details>
<summary>Inspect and install via npm, shell or PowerShell</summary>

Use Node 22+ and Git. Published Pages and npm installers preview the vault before requesting write access.

```sh
curl -fsSL https://grewety.github.io/ai-coding-agent-skills/install.sh | sh
```

```powershell
irm https://grewety.github.io/ai-coding-agent-skills/install.ps1 | iex
```

```sh
npx @grewety/delivery-wiki init ./delivery-wiki
```

Inspect the installer in a new temporary directory.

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

After review, run it separately.

```sh
test -n "$wiki_tmp" && sh "$wiki_tmp/install.sh"
```

```powershell
if ($installer) { & $installer }
```

See [shared vault delivery](docs/delivery-operations.md#shared-vault-delivery) for native inbox writes and signed wave closeout.

Register with `project-add`. Check the vault with `doctor` and local state with `reconcile`. See the [bootstrap runbook](skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md) for flags, pinned releases, package verification and upgrades.

</details>

## Learn More

[Documentation site](https://grewety.github.io/ai-coding-agent-skills/docs/) and [source map](docs-lab/README.md).

| Guide | Use it for |
| --- | --- |
| [Agent installation and isolation](docs/harnesses.md) | Host selection, bundles and reviewer boundaries. |
| [Autonomous workflow guide](docs/autonomous-workflow-guide.md) | Bounded Orca or Herdr Wave-Trains from intake to protected closeout. |
| [Operator tutorial](docs/openspec-operator-tutorial.md) | Lifecycle, exact replies, session handoff, four role bindings and Intent-Driven planning. |
| [Operator runbook](docs/openspec-operator-runbook.md) | Prepare, deliver, resume protected finish and recover. |
| [OpenSpec workflow](docs/openspec-workflow.md) | Repository SDLC and governing authority. |
| [External AI roles and backend setup](docs/configurable-backends.md) | Client discovery, Direct-CLI setup preview and confirmation, optional roles. |
| [Review and finish configuration](docs/openspec-review-configuration.md) | Paid review modes, host pins, local harness and standing triggers. |
| [OpenSpec installation](docs/openspec-installation.md) | Prerequisites and upgrades. |
| [Claude installation](docs/claude-installation.md) | Native marketplace, ZIP installation and host checks. |
| [Direct-CLI independent review](docs/claude-reviewer.md) | Supported CLI clients, offline review packets, optional annotated diffs and receipt verification. |
| [Exclusive worker runtime](docs/worker-runtime.md) | Qualified worker setup, role bindings and recovery. |
| [Delivery operations](docs/delivery-operations.md) | Wave planning, bounded Wave-Trains, Supervisor rotation, one-shot monitoring and wiki friction recaps. |
| [OpenSpec metadata](docs/openspec-metadata.md) | Native identity, issue links, validation and vault views. |

[First project walkthrough](docs-lab/start/quickstart.md) and [onboarding responsibilities](docs/getting-started.md).
After registration, use the [private note setup prompt](docs-lab/multi-repo/delivery-wiki-and-skills.md#private-note-setup-prompt) to review the binding and Configuration Overview Report.
It includes optional Orca and Herdr workspace observations and product worktree hints.

- [Delivery wiki](docs/delivery-operations.md), [fork stores](docs/delivery-operations.md#zero-footprint-forks) and [Supervisor CLI playbooks](skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md)
- [Delivery policy](skills/software-development/openspec-delivery/references/delivery-policy.md) and [Git child environment](skills/software-development/openspec-delivery/references/workspace.md#git-environment)
- [Build and publish](docs/environment-preparation.md#development-and-publishing)

## Security

These are community skills, not Hermes built-in or official skills. Hermes scans hub installs. Native copies skip that scan. Scanning is not a safety guarantee: review the source and any findings. Stop on scanner refusal and never bypass it with `--force`.

Distribution includes `SKILL.md` and allowlisted support directories. It excludes repository controls and credential paths and rejects symlinks. This packaging boundary does not establish that arbitrary source content is safe.

Neither installation route proves a client can execute the workflow safely. Follow the target project's root and child `AGENTS.md` files.

## Provenance and license

Skills come from [AI Software Blueprint](https://github.com/forgegod/ai-software-blueprint) with original authors and versions. We maintain, test and publish them here. The scanner-blocked migration initializer stays in the blueprint.

[MIT license](LICENSE).
