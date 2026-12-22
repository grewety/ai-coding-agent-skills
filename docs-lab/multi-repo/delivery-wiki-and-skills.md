# Connect a delivery wiki

Use a Markdown vault to coordinate repositories while each change keeps its own plan and progress.

```mermaid
flowchart LR
  W["Delivery wiki"] -->|"verified brief"| R["Product repository"]
  R -->|"verified shipment"| W
  H["Private host state"] -.->|"grants and evidence"| R
  H -.->|"wave custody"| W
```

Check [where to run each command](../reference/cli.md#invocation) before switching between the product and vault. For cross-project observations, follow the [Hindsight bank and role boundaries](../customize/reviewer-and-worker-backends.md#isolate-optional-hindsight-memory) before considering a shared bank.

## Register a product

After [bootstrapping the vault](../start/installation.md#bootstrap-a-delivery-wiki), open its primary checkout. Replace paths and repository names with your own. For a foreign project, use the [external registration procedure](zero-footprint-fork-contributions.md) instead.

```sh
node scripts/wiki.mjs project-add --root . --project acme-notes --repository example/acme-notes --repository-root /work/acme-notes --dry-run
```

Check the remote, checkout and proposed vault files. With separate vault write authority repeat with `--confirm` in place of `--dry-run`. For in-repo adoption verify reciprocal pointers including the ignored product `_meta/local.md` under separate product authority. Check ignore rules and ensure private paths remain untracked. Run `node scripts/wiki.mjs doctor` and `node scripts/wiki.mjs reconcile` from the vault.

## Private vault example

At the vault root run `node scripts/wiki.mjs env-probe --root . --json` privately. Match the remote and canonical checkout to the approved registration. In the gitignored `_meta/local.md`, `projects:` accepts either a block YAML list as shown below or a one-line flow-style JSON list. Preserve the existing frontmatter byte for byte when editing the body. Let `project-add` manage bindings.

```yaml
---
projects:
  - repository: example/acme-notes
    project_key: acme-notes
    project_path: projects/acme-notes
    repository_root: "/work/acme-notes"
---
```

Replace these synthetic values with verified observations. Use only one approved policy per project. Choose `orca-managed` for Orca ownership or `external-adr005` for externally managed worktrees.

```text
# Private delivery environment

## Project Checkouts
- acme-notes uses /work/acme-notes. Reciprocal pointer pending.

## Runtime State, Config & Worktrees
- Config /work/runtime/config/openspec-delivery
- State /work/runtime/state/openspec-delivery/acme-notes
- Worktrees /work/runtime/cache/openspec-delivery/acme-notes/worktrees

## Local Host CLIs & Multiplexers
- Node 22.20.0, Git 2.49.0, OpenSpec 2.4.2.
- codex and claude found, versions pending. agy and Orca missing.

## Role-Based Agent & Model Routing
- Proposed Driver Codex, independent reviewer Claude, model pins pending.
- Antigravity (agy) disabled pending selection and qualification.

## Workspace & Worktree Policy
- Wiki workspace uses the primary checkout.
- acme-notes: external-adr005

## Provisioned & Pending on This Host
- Verify the product pointer and qualify clients before dispatch.

## Async Decision Gate & Orchestrator
- Terminal only. Supervisor profile pending.
```

### Private note setup prompt

```text
Inspect the vault and product read-only. Report the verified checkout and missing tools privately. Preview project-add with --dry-run. Show a separate diff per root and request explicit approval for each. Before writing _meta/local.md require git check-ignore --quiet -- _meta/local.md to succeed and git ls-files --stage -- _meta/local.md to succeed with empty output in that root. Stop on links, changed inputs or tracked files. Preserve the binding during body edits. Never stage the note or include credentials. Recheck after writing.
```

## Move a brief through the lanes

Start the Supervisor in the vault. The operations bundle provides **wiki-delivery-sync** for durable briefs and **release-train-supervisor** for dispatch. Each Driver uses the development bundle, with separate orchestration for independent review and optional intent-driven testing for executable examples.

| Lane | What the wiki records |
| --- | --- |
| `briefs/later/` | Ideas awaiting prioritization |
| `briefs/next/` | Candidates with scope, dependencies and a full identity |
| `briefs/now/` | Active custody, assigned worktree and last verified checkpoint |
| `briefs/parked/` | Paused or superseded work |
| `briefs/contributed/` | Reviewed PR awaiting an external maintainer, outside Driver capacity |
| `briefs/shipped/` | Closure backed by integrated evidence, receipt and archive |

With `merge_authority: external`, follow [Now → Contributed → Shipped](zero-footprint-fork-contributions.md). Feedback returns to Now. An unmerged closure goes to Parked. Only verified shipment releases dependencies.

Keep one authorized writer per brief. Record implementation progress only in the change’s OpenSpec `tasks.md`. A stale checkpoint requires reconciliation before another dispatch. For public repositories follow the [issue-intake checks](../guides/release-train-supervision.md#screen-public-issues) before selecting a brief.

## Check parallel work

Run these read-only checks in the vault. Substitute two actual change IDs.

```sh
node scripts/wiki.mjs wave-plan --project acme-notes --json
node scripts/wiki.mjs overlap-check --project acme-notes CHANGE_A CHANGE_B --json
```

Separate Drivers into linked worktrees and resolve shared scope first. For explicitly approved `parallel_companions` use the project’s conflict playbook and verify both contributions survive. Recheck the new HEAD after rebase. Close with the [seven-question retrospective](../guides/release-train-supervision.md#close-and-rotate) and a `wave-recap` evidence check.

## Upgrade an owned runtime

Run `npx @grewety/delivery-wiki upgrade --replace-runtime --root . --dry-run` from the vault using the reviewed distribution. Inspect the managed file list, baseline and customization warnings. Only for verified ownership and explicit replacement authority run `npx @grewety/delivery-wiki upgrade --replace-runtime --root . --confirm --preview-id PREVIEW_ID`. Check the diff and rerun doctor. Preserve unmanaged notes. Legacy baseline establishment and adoption each require their own preview.

## Schedule a read-only check

Try the [heartbeat and portfolio-digest commands](../reference/cli.md#intake-and-reports) manually before authorizing an external scheduler. Bind absolute paths to Node, the vault and private records. A wrapper should run the offline heartbeat with JSON output. Stop on errors, malformed JSON or unknown schema versions.

For schema version 1, leave `noop` idle and investigate `halt`. A `dispatch` recommendation can wake the Supervisor to recheck phase authority, capacity, governance and custody. It never starts a Driver by itself. Place `wave-train.pause` in the records root for a global stop. An optional `--pause-file PATH` adds a second stop.

| Scheduler | Example wiring |
| --- | --- |
| Orca AutomationService | Set `--precheck /absolute/heartbeat-dispatch` on a scheduled automation. Have the wrapper exit zero only for a valid version-1 `dispatch`. Manual Run Now bypasses the precheck. [Orca automations](https://github.com/stablyai/orca/blob/main/skill-guides/orca-cli/references/automations.md) |
| POSIX cron | `*/5 * * * * /absolute/heartbeat-observe` runs the read-only heartbeat wrapper. |
| systemd | Set `OnCalendar=*:0/5` in a timer and `ExecStart=/absolute/heartbeat-observe` in its service. [systemd.timer](https://freedesktop.org/software/systemd/man/latest/systemd.timer.html) |
| Windows Task Scheduler | Set a five-minute repetition trigger, Program to `node.exe`, and Arguments to `"<vault>/scripts/wiki.mjs" heartbeat --root "<vault>" --records-root "<records>" --all-projects --json`. [Task Scheduler CLI](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/schtasks-create) |
| Hermes cron | Place the read-only wrapper at `heartbeat-observe.sh` under the profile scripts directory and use `hermes cron create "every 5m" --no-agent --script heartbeat-observe.sh --deliver local`. [Hermes script jobs](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/guides/operate-teams-meeting-pipeline.md#option-1-hermes-cron-recommended-if-you-already-run-the-hermes-gateway) |

Schedule the digest separately for the reporting period you need. Omit write flags on unattended observations. Check that a paused run cannot launch work.
