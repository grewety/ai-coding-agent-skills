# Operator handoff contracts

Start from the [workflow](openspec-workflow.md) and use the [operator runbook](openspec-operator-runbook.md)
for checkpoint and recovery commands. The integrated parent of the frozen plan
selects the policy. Use the original records when picking up a change in a new
session.

## Walk through one change

```mermaid
flowchart TB
    proposal["Operator requests proposal"] --> freeze["Orchestrator prepares isolated draft, native validation and planning review"]
    freeze --> card["Exact plan approval card"]
    card -->|changes| freeze
    card -->|approve| hold["Wait for bounded local grant"]
    card -->|approve and run| local["Implement, commit candidate and run exact gates"]
    hold -->|local grant| local
    local --> harness["Configured local harness on the committed SHA"]
    harness --> review["Independent result review and sealed readback"]
    review --> tasks["Record accepted native task progress"]
    tasks --> ready["Finish readiness at the exact head"]
    ready -->|Head moved outside adopted task exception| local
    ready -->|operator grants finish| pr["Protected implementation PR and integrated gates"]
    pr --> closure["Record-only closure PR and archive readback"]
    closure --> issue["Explicit issue close and clean worktree retirement"]
    issue -->|separate grant| sync["Optional named profile sync"]
```

```mermaid
sequenceDiagram
    actor O as Operator
    participant R as Role 1 orchestrator
    participant I as Role 2 implementer
    participant V as Role 3 independent reviewer
    O->>R: /openspec-propose pin-note
    R->>V: Review the bounded draft under applicable authority
    V-->>R: Sealed planning result
    R-->>O: Frozen plan and exact approval card
    O->>R: approve and run
    R->>I: Implement the named local outcome within the grant
    I-->>R: Changed paths and local verification
    R->>V: Review the exact committed candidate and gate evidence
    V-->>R: Sealed exact-SHA result
    R-->>O: Verified finish head and evidence
    O->>R: /openspec-delivery finish pin-note-01arz3ndektsv4rrffq69g5fav
    R-->>O: Protected PR checkpoint for the exact head
    O->>R: continue
    R-->>O: Verified closure or one bounded decision
```

A verified adopting policy can reuse the sealed review of a checkbox-only
child's exact parent. This route still gates the child independently. Under
inherited policy, rerun the review for the actual final head after a task
commit.

### Steer with three or four short turns

See [planning and delivery](../docs-lab/guides/planning-and-delivery.md#recognize-the-approval-boundary). A verified card reply of `approve and run` binds approval and the displayed bounded grant separately. Approval alone never starts execution. Preserve the integrated policy even for chained router requests.

Use the full change name after registration. In Codex, use `$` for installed
skill names, such as `$openspec-next` and `$openspec-delivery`. Follow the
[command map](openspec-workflow.md#host-spelling) for your host.

Use these modifiers when you want to narrow the selected workflow.

| Modifier | When to use it |
| --- | --- |
| `draft only` | Keep an authorized proposal uncommitted and stop at the draft boundary after applicable planning checks. |
| `no commits` | Preserve an uncommitted draft during planning or prohibit commits during local execution. Stop if the next gate requires a committed candidate. |
| `group 1` | Limit a Task-Guided execution grant to eligible work in native group 1. Carry the limit into corrections and resumption. |
| `keep the worktree` | Narrow cleanup authority so the dedicated worktree remains after finish. |
| `task-guided` | Request Task-Guided during planning when you want a prescribed method, ordered dependencies or staged authority. Keep the approved mode on resume. |
| `explicit` | Use the host admission file's per-run explicit review override where supported. Require an exact single-run grant before that review launches. |

### Write a reviewable goal or Change Brief

The [brief boundary](../docs-lab/guides/planning-and-delivery.md#define-the-boundary) must separate hard invariants from adaptable assumptions. Verify the integrated baseline and prerequisites before freezing.

- **Planning acceptance** checks that the outcome, scope, dependencies,
  authority, gates and stop are explicit, native validation passes, and the
  required planning review covers the exact plan.
- **Execution acceptance** checks visible behavior such as pin, unpin and
  reopen, plus declared gates and independent review of the exact candidate.
  Keep execution tasks and verification with native OpenSpec.

Goal-First fits eligible reversible local work under an adopting integrated
parent. Give the agent one bounded outcome with verifiable acceptance and
room to choose the implementation. Use Task-Guided for prescribed methods,
ordered dependencies, staged authority, or an unproved reversible local
boundary. See the [delivery mode policy](../skills/software-development/openspec-delivery/references/delivery-policy.md#mode-selection-and-local-result)
and the optional [Change Brief template](../skills/delivery-operations/wiki-delivery-sync/templates/change-brief.md).

### Handle an exception

1. Read back the exact change, checkpoint and evidence first. For an
   interrupted or uncertain action, determine whether the original process or
   write took effect before resuming or retrying.
2. If the fix fits the approved scope, safeguards, remaining authority and
   budget, correct it and rerun the affected checks. A local test regression
   can enter this loop. Preserve the original evidence and reverify the new
   candidate under the applicable gates and review policy.
3. Stop on material drift, unresolved process custody, a blocked safeguard,
   exhausted budget or a missing grant. Report the exact stop, supporting
   evidence, remaining bounds and the smallest decision needed. Resume from
   verified state after the applicable decision. A changed frozen plan needs
   fresh exact approval and a matching local grant.

#### Never Auto-Approves

- Exact approval of a frozen plan and its separate bounded local grant.
- Material changes to approved scope, safeguards, permissions or review
  binding, including a different protected head that needs fresh admission.
- Paid or external work outside existing verified authority. Check the
  integrated review allowance, exact standing $0 triggers and separately
  granted bundled events before acting. Other paid or unknown triggers,
  external tests, retries, deploy previews and tunnels need their applicable
  separate grants.
- Protected publication and closeout for the named finish head.
- Post-release sync or other live changes to an installed profile. Authorize
  the named client or profile, immutable source revision and selected scope.

### Roll over at a verified checkpoint

Use a fresh session at a settled phase boundary or when context use approaches
60 percent. At the fresh-session checkpoint, open the registered worktree and
its approved records directory. Use the footer's sealed checkpoint and
`$openspec-next inspect <full-change>` to verify the worktree owner, HEAD,
frozen digest, candidate or interrupted attempt, original grant, restrictions,
deadline and remaining budgets. Keep the original attempt and claim when
settlement remains uncertain. A new session carries the original authority.

After separately authorized skill sync, compare the complete installed
package bytes and versions with the approved source. Open a fresh session in
the selected client or profile and check that it discovers and loads the
updated skill. See [profile sync and verification](openspec-operator-runbook.md#optional-profile-sync).

## Codex CLI launch and approvals

Use this launch template at an authorized checkpoint. Set the variables to
the exact registered worktree and approved records paths from the footer.

```sh
codex --approve-for-me -C "$CHANGE_WORKTREE" --add-dir "$CHANGE_RECORDS"
```

`-C` sets the working root and `--add-dir` adds a writable root.
`--approve-for-me` uses workspace-write with automatic review of tool approval
requests. In the new session, use `/status` to check the working directory,
sandbox, approval settings and writable roots against the intended scope.
Resolve mismatches before writes. The launch starts an interactive process.
Tool approvals govern sandbox operations. OpenSpec planning, local execution,
review spend, protected finish and profile changes each follow their own
authority.

Use `apply_patch` for authorized file edits. Launch the packaged
`review-candidate.mjs` as a standalone Node command after offline export
preflight and exact review admission. A direct command prefix rule matches
the actual command form. Heredocs, redirects and compound shell wrappers can
keep it from matching the standalone invocation. Use the positively matched
command form and follow the host decision. Before provider contact, verify
the phase and single-run authority or applicable bounded automatic admission,
and reserve the full packet cost. Replay the sealed result offline. See
[independent review commands](openspec-operator-runbook.md#launch-independent-review).

If `gh auth status` fails in a network-blocked workspace-write session, the
network restriction can make working credentials look invalid. Where the host
permits it, request Codex approval for the direct, read-only
`gh auth status` network check and verify its result before changing
authentication. If that approval path is unavailable, leave authentication
unresolved until the operator can verify it on the intended host.

## Configure AI roles

| Role | Configuration owned by the operator |
| --- | --- |
| **Role 1 · Orchestrator** | Bind the interactive client, provider, model, effort and version policy. It owns Git, `tasks.md`, evidence admission and protected closeout. |
| **Role 2 · Implementer** | Select a standalone bounded implementer allowed by the integrated policy, or the exact qualified exclusive binding. The implementation outcome, editable paths, time and correction budget belong in the request. |
| **Role 3 · Independent reviewer** | Select the installed reviewer, model, exact settings, phase and exposure. Keep a separate reviewer session. Review has read-only scope over its approved manifest. |
| **Role 4 · Optional AI helper or harness** | Select an explicit role tuple when enabled. The effective-binding gate currently blocks AI helper and AI harness execution. A configured non-AI harness uses the [standalone detached clone contract](openspec-review-configuration.md#optional-local-harness). |

### Role 1 · Interactive workset opener

OpenSpec **2.4.1** reads `openers.codex.args` from its user-global
`config.json` under `$XDG_CONFIG_HOME/openspec/` or the platform default.
An override replaces the built-in argument list. Generate the complete
entry with the [external AI roles and backend setup](configurable-backends.md).
Its `args` start with the launcher, `--launch-opener`, roles file path and
SHA-256. Setup pins the approved directory identities in that roles file.
For a workset that attaches multiple directories, include each exact
canonical member in the setup request's `worksetRoots` array. The Codex
native argument suffix preserves workspace-write.

```json
{
  "openers": {
    "codex": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/setup.mjs", "--launch-opener", "/absolute/path/to/roles.json", "ROLES_SHA256", "--sandbox", "workspace-write", "-m", "gpt-6.2-sol", "-c", "model_provider=\"openai\"", "-c", "model_reasoning_effort=\"high\""]
    }
  }
}
```

The 2.4.1 `attach-dirs` workset opener is disabled by default, including Codex
and Claude. If the operator explicitly enables that upstream feature for this
launch, the switch is `OPENSPEC_ENABLE_CLI_AGENT_OPENERS=1`. Read back the
primary member and writable roots. The opener starts in one primary cwd and
does not register a dedicated delivery worktree. A qualified standalone Codex
launcher with an exact `-C` and retained records is also available through the
runbook. [OpenSpec 2.4.1 opener source](https://github.com/Fission-AI/OpenSpec/blob/288182470c89874d098609396b98ce129ff4d4ab/src/core/openers.ts).

### Role 2 · Scoped implementer

The recorded legacy Linux pairing used Codex **0.171.0**, `gpt-6.2-sol`,
the dedicated `worker` profile and the native
`codex-native-named-workspace-write` adapter. Bind the effective model, client,
binary, profile, writable roots and attempt in the host registry. Other
standalone implementers require applicable local policy and their own
effective role readback. The explicit Codex pilot shares the same supervised
native route for standalone Goal-First and exclusive assignments.
[Qualified worker setup](worker-runtime.md).

### Role 3 · Direct-CLI independent review

Use the proof level derived from the verified integrated plan parent. An
explicit receipt-only level still requires every packet receipt and zero-waiver
acceptance. Retain the level with the exact reviewed revision and host pin.
The one-file compatibility probe has its own authority and evidence contract.
See [Direct-CLI independent review](claude-reviewer.md).

Pin the external schema 3 `host.json` and the offline runtime readback.
The reviewer uses its qualified host authentication and a fresh disposable
packet workspace. Set the approved native home in the external host pin when
using Claude OAuth or Grok native login. Confirm the exact phase grant and reserve the complete cost before
provider contact. These settings show a serial launch with a 300000 ms timeout.

```json
{
  "schemaVersion": 3,
  "reviewer": {
    "client": "claude",
    "model": "claude-sonnet-4-6",
    "timeoutMs": 300000,
    "packetConcurrency": 1
  },
  "maxBudgetUsd": 2.5
}
```

Use the [direct Node launch](openspec-operator-runbook.md#launch-independent-review)
after offline export preflight and exact run admission.

## Optional Intent-Driven planning

Choose the reviewed external Intent-Driven schema **version 1** with OpenSpec
2.4.1. Pin the schema source to the operator-reviewed commit and copy its
complete `intent-driven` directory to `openspec/schemas/` only under a
separate project setup grant. Install optional authoring or executable
acceptance skills through their own reviewed setup. In a project that has
adopted the schema configuration, set `schema: intent-driven` in
`openspec/config.yaml`, or select it per new change with
`openspec new change <full-name> --schema intent-driven` after the naming and
workspace steps. Check the installed schema with
`openspec schema validate intent-driven`.
[Intent-Driven source and schema documentation](https://github.com/intent-driven-dev/openspec-schemas/tree/main/openspec/schemas/intent-driven).

Read `openspec status --change <full-name> --json` and
`openspec instructions apply --change <full-name> --json` to verify native
artifact paths before freezing. The upstream flow adds a change-local ADR
review manifest after specs and design and before tasks. In a project adopting
staged ADR custody, put complete proposed decisions in that manifest and
include it in the bounded draft inventory and charter review. Materialize
numbered project-level ADRs after approval under scoped execution authority.
For legacy Intent-Driven plans, include the manifest and any applicable safe
custom artifacts in the bounded inventory according to the plan's pinned policy.
The archive preserves the approved change-local files and their relative paths.
[Staged ADR planning and finish](openspec-workflow.md#downstream-intent-driven-planning).

The selected integrated parent still governs delivery mode, exact approval,
task authority, scoped implementation, independent review and protected
closeout. The [configuration guide](openspec-review-configuration.md) shows
the adoption marker, offline review bounds and optional local harness.

## Hand a fork PR to upstream maintainers

For a downstream fork, keep the product and OpenSpec store in separate Git
histories. Select `--integration-mode external-upstream` before freeze. Use
the [foreign contribution inputs](../skills/software-development/openspec-delivery/references/integration.md#foreign-contributions)
to bind the original upstream base, approved digest and canonical PR.

After separately authorized publication and fresh PR readback, verify the
submission offline. This example only evaluates retained inputs.

```sh
node "$delivery_cli" contribute --integration-mode external-upstream --openspec-store STORE --store-plan PLAN_SHA --store-target STORE_REF --input SUBMISSION_JSON
```

Persist the checkpoint and stop at contributed. Each upstream rebase or
maintainer-feedback renewal costs another complete gate run and a fresh full
independent read-only review of the new `codeHeadSha` with zero waivers. Use
`renew-contribution` with the previous seal and the refreshed input. Preserve
the original plan digest. For a squash, compare the entire landing against
the submitted delta before running integrated gates at the containing target.
After verified archive and receipt replay, give the authorized wiki writer
the actual integrated commit and receipt digest.
