# AI Coding Agent Skills

[Install](#install) · [Environment Setup](#environment-setup) · [Quickstart](#try-your-first-change) · [Documentation Site](https://grewety.github.io/ai-coding-agent-skills/docs/) · [Skills](#choose-a-skill--bundle) · [Security](#security)

Give your coding agent a repeatable way to take a change from proposal to reviewed commit. Pick up where a previous session stopped, see which checks passed and decide when to publish.

## How It Works

Start with one small outcome. A Driver records the plan, makes the change and runs your checks. A fresh reviewer compares that exact revision with the plan. OpenSpec keeps the work readable across sessions.

| Role | Context | Responsibility |
| --- | --- | --- |
| OpenSpec | Project specs and change files | Track requirements and design. Keep all task progress in `tasks.md`. |
| Driver | One isolated Git worktree | Implement, test, commit and update task progress within your grant. |
| Independent Direct-CLI Reviewer | Fresh, read-only session | Check the exact candidate against the goal and report findings without editing it. |
| Release-Train Supervisor (optional) | Multiple Drivers and a delivery wiki | Check dependencies, coordinate handovers and sequence authorized integrations. |

You choose the scope, budget and permissions. Installing skills leaves your project's workflow and permissions unchanged.

## Environment Setup

For this workflow, use Git, Node.js **22.20.0+**, OpenSpec CLI **2.4.2** and the [seven upstream workflow skills](docs/openspec-installation.md). Install those separately in the host that will run your project.

**60-second check** — run these read-only commands in your project terminal.

```sh
node --version
git --version
git status --short --branch
openspec --version
```

Confirm the repository and branch, then check the upstream skills in a fresh session. Follow [environment preparation](docs/environment-preparation.md) for missing tools, host checks and package versions.

## Install

Start with `openspec-development`. The commands below register sources or install packages in the selected client. Check the [host guide](docs/harnesses.md) for scope, updates, removal and limitations. Verify the four core skills in a fresh session before granting access.

| Coding agent | First step |
| --- | --- |
| Antigravity CLI / App / IDEs | Try `agy plugin install https://github.com/grewety/ai-coding-agent-skills` and inspect `agy plugin list --json`. In the App or IDE, open `/plugin` and add that URL. Verify compatibility per client. |
| Claude Code & Cowork | Use the [Desktop marketplace](#install-with-claude-desktop) for Cowork. In Code, run `claude plugin marketplace add grewety/ai-coding-agent-skills` then `claude plugin install openspec-development@ai-coding-agent-skills`. |
| Codex CLI & Desktop | Run `codex plugin marketplace add grewety/ai-coding-agent-skills` then `codex plugin add openspec-development@ai-coding-agent-skills`. In Desktop, enable core from the configured Plugins Directory. |
| Cursor / Windsurf / Copilot / omp / Muse | Follow the [per-client steps](docs/harnesses.md#install-and-enable) for local plugins, rules or agent descriptors. Verify omp and Muse in a scratch profile first. |
| Hermes / Kilo / Pi | Use [scanned Hermes installation or native copies](docs/package-installation.md). |
| Optional delivery wiki | Preview a separate vault with `npx @grewety/delivery-wiki init ./delivery-wiki` outside the product checkout. Confirm only after reviewing the destination. |

## Install with Claude Desktop

Open **Customize → Plugins → Add → Add marketplace**. Choose **Add from a repository**, enter `grewety/ai-coding-agent-skills` and add **openspec-development**. Select `autonomous-orchestration` separately if you need it.

Alternatively, upload a [ready-made plugin or skill ZIP](https://grewety.github.io/ai-coding-agent-skills/downloads/index.html). Check the picker in a new conversation and verify shell access separately. See [Claude installation](docs/claude-installation.md) for plan limits, account sync and [Anthropic's plugin instructions](https://claude.com/docs/plugins/overview).

## Try Your First Change

After the [60-second check](#environment-setup), use a sandbox that has adopted the [delivery workflow](docs/openspec-workflow.md). Pick an existing guide such as `docs/install.md` that the README doesn't link to yet.

1. **Propose.** Ask your agent to “Draft only, using `/openspec-propose link-install-guide`. Add one README link to the installation guide and preserve existing links. No remote writes.” Review the proposed files, acceptance test and limits. Keep the returned full change name for `FULL_NAME` below.
2. **Apply.** Use `/openspec-next inspect FULL_NAME` for read-only status. Once planning requirements, approval and the local grant are in place, `/openspec-delivery FULL_NAME` authorizes bounded local work including setup and commits. The Driver uses `openspec-apply-change`, proves the link test fails, adds the link and reruns the checks.
3. **Review.** Open the link, run `openspec validate FULL_NAME --strict` and check the diff. Obtain [independent review](docs/claude-reviewer.md) for the exact commit under the applicable review grant. Repeat checks and review after edits.
4. **Archive.** Stop at local readiness unless you authorize publication. Under this policy `/openspec-delivery finish FULL_NAME` separately authorizes protected publication, integration checks and closure. Verify the integrated link, promoted spec, archived change and receipt.

See [host-specific requests](docs/standalone-orchestration.md) for Codex and marketplace spellings. Printing an example grants no authority.

## Choose a Skill / Bundle

For [two-stage candidate review](docs/openspec-review-configuration.md#optional-second-opinion), pin a second reviewer from a third model family. Both verdicts and all blockers survive replay. Static AgY sends approved packets over stdin.

| Bundle | Skill | Use it to |
| --- | --- | --- |
| `openspec-development` | [openspec-delivery](skills/software-development/openspec-delivery/SKILL.md) | Prepare a workspace, run gates and close an approved change. |
| `openspec-development` | [openspec-next](skills/software-development/openspec-next/SKILL.md) | Inspect state or advance approved work. |
| `openspec-development` | [git-commit-message](skills/software-development/git-commit-message/SKILL.md) | Preview logical commit batches and draft messages. |
| `openspec-development` | [capability-wireframes](skills/software-development/capability-wireframes/SKILL.md) | Create an HTML or PNG wireframe for review. |
| `autonomous-orchestration` | [autonomous-implementation-review](skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md) | Coordinate a qualified implementer and independent reviewer. See [POSIX Core session requirements](docs/worker-runtime.md#posix-core-implementer). |
| `delivery-operations` | [release-train-supervisor](skills/delivery-operations/release-train-supervisor/SKILL.md) | Coordinate Drivers and verify handovers. |
| `delivery-operations` | [wiki-delivery-sync](skills/delivery-operations/wiki-delivery-sync/SKILL.md) | Track project briefs and release evidence in a vault. |
| `intent-driven-testing` | [openspec-spec-as-source](skills/software-development/openspec-spec-as-source/SKILL.md) | Extract executable scenarios from specifications. |
| `intent-driven-testing` | [test-driven-development](skills/software-development/test-driven-development/SKILL.md) | Build one tested behavior at a time. |

For a [foreign fork](docs-lab/multi-repo/zero-footprint-fork-contributions.md), set `merge_authority: external` and `upstream_repository`. Move reviewed PRs from Now to `briefs/contributed/` while maintainers decide. Only verified shipment releases dependencies. OpenSpec Delivery 1.30.0 in `openspec-development` 1.30.0 supports `--integration-mode external-upstream` with a separate store for [submission, renewal and offline closeout](skills/software-development/openspec-delivery/references/integration.md#foreign-contributions).

For [private evidence snapshots](docs/delivery-operations.md#external-contribution-evidence), preview issues by default and opt into inbound PRs explicitly.

Returning to a vault? Use `release-train-supervisor next [<project>]` for a read-only summary or consult the [stage-to-skill guide](docs/getting-started.md#stage-to-skill).

The `delivery-operations` bundle is 1.49.21, wiki sync is 1.39.15, and Supervisor is 1.31.14. Herdr Core launch and rotation use the verified space. [Project pipelines](docs/delivery-operations.md#bounded-project-pipelines) default to manual updates. Choose `intent-driven-testing` 1.0.0 separately for executable specs and TDD.

One authorized `wave-train` request continues through eligible waves within its limits. The Supervisor retains every recap and automatically relays reusable findings only under a private binding and separate grants. See the [wave closeout gate](skills/delivery-operations/release-train-supervisor/references/wave-train.md#wave-closeout-gate).

[Contribution evaluation](docs/delivery-operations.md#exceptional-evaluation) requires a separately signed single-use grant and a qualified Linux host. Ordinary intake never runs contributed code.

## Start a delivery wiki

> **Using with a Delivery Wiki & Contributing to Foreign Forks (Zero-Footprint External Store)**
>
> Start `@grewety/delivery-wiki` outside the fork. Separately authorize `openspec store setup` for an external store. Avoid `openspec store bind`. Preview and confirm `project-add` with `--openspec-store <id>`, then run `doctor` and `reconcile`. Keep `openspec/`, `AGENTS.md` and `_meta/local.md` out of the foreign checkout.
>
> Start the Supervisor in the wiki. Drivers use `--store <id>` in clean worktrees. Verify the product diff contains only upstream changes. See [zero-footprint forks](docs/delivery-operations.md#zero-footprint-forks) for binding and review checks.

<details>
<summary>Bootstrap with npm, shell or PowerShell, including download and inspection</summary>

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

See [shared vault delivery](docs/delivery-operations.md#shared-vault-delivery) for native inbox writes and signed wave closeout.

Use `project-add` to register a checkout, `doctor` to check the vault and `reconcile` to check local delivery state. Follow the [bootstrap runbook](skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md) for flags, pinned releases, package verification and upgrades.

</details>

## Learn More

Browse the [documentation site](https://grewety.github.io/ai-coding-agent-skills/docs/) or its [source map](docs-lab/README.md).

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

Follow the [first project walkthrough](docs-lab/start/quickstart.md) and check [onboarding responsibilities](docs/getting-started.md).
After initialization and project registration, use the [private note setup prompt](docs-lab/multi-repo/delivery-wiki-and-skills.md#private-note-setup-prompt) to review the binding and Configuration Overview Report.
The report includes optional Orca and Herdr workspace observations and product worktree hints.

- [Delivery wiki and skills coordination](docs/delivery-operations.md), [external stores for forks](docs/delivery-operations.md#zero-footprint-forks) and [Supervisor CLI playbooks](skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md)
- [Delivery policy](skills/software-development/openspec-delivery/references/delivery-policy.md) and [Git child environment](skills/software-development/openspec-delivery/references/workspace.md#git-environment)
- [Build, packaging and publishing](docs/environment-preparation.md#development-and-publishing)

## Security

These are community skills, not Hermes built-in or official skills. Hermes scans hub installs. Native copies skip that scan. Scanning is not a safety guarantee: review the source and any findings. Stop on scanner refusal and never bypass it with `--force`.

Distribution includes `SKILL.md` and allowlisted support directories. It excludes repository controls and credential paths and rejects symlinks. This packaging boundary does not establish that arbitrary source content is safe.

Neither installation route proves a client can execute the workflow safely. Follow the target project's root and child `AGENTS.md` files.

## Provenance and license

The original skills come from [AI Software Blueprint](https://github.com/forgegod/ai-software-blueprint) with authors and versions preserved. This repository maintains, tests and publishes them. The scanner-blocked migration initializer stays in the blueprint.

[MIT license](LICENSE).
