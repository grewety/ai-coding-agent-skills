# Driver safeguards

## External store dispatch

Root the Supervisor in the wiki. With separate setup authority, use
`openspec store setup` outside the checkouts. Never use `openspec store bind`
on a zero-footprint fork. Check the vault registration against the Git remote,
the private root and exactly one matching `openspec store list --json` entry.
Stop on disagreement or an unverified ID. Recheck before each dispatch.

Launch the Driver in the fork's clean registered worktree. Include the verified
ID and root in its private phase brief. Require `--store <id>` on each OpenSpec
command, including those invoked through skills. Keep native tasks and archive
in the store. A tool that requires in-repo records must stop.

Under separate review authority, use `review-direct-worktree.mjs` with the
product worktree and exact base and head. Check the PR diff and checkout for
unexpected `_meta/`, `AGENTS.md`, `.openspec.yaml` or `openspec/` changes.
Block publication on any such change. Product review alone cannot establish
store custody or authorize archive.

## Operator attention

On qualified Orca orchestration use `orca orchestration worker-start --from <supervisor_handle>`
for coordinator-owned Drivers. Never substitute human-owned `orca terminal create`
or `orca agent launch` tabs. Never mark Driver workspaces `--unread`.
Only the Supervisor may notify the operator for a numbered governance Decision Card
that needs input. Verify its dedicated workspace before setting
`orca worktree set --worktree current --unread` and again before clearing
with `--read` after resolution. Routine stops go to the Supervisor monitor.

For every raw Codex Driver, insert the fixed `-c tui.notifications=false`
before caller arguments after validating them with `codexArguments`. Keep
the Windows restrictions on `--approve-for-me` and never use YOLO on Drivers.
Require verified Driver-only suppression on hosts without argument passthrough.
Follow the [Herdr launch rules](herdr.md#quiet-driver-launches) for both runtimes.

## Dispatch and retry

The Supervisor owns the local request journal and qualifications. Use the same change, phase, linked worktree, runtime, request digest and grant throughout dispatch and retry.

- Use `commandFor` in `scripts/orca-driver-adapter.mjs` for the established terminal route. Use `orchestrationStartFor` only when the exact Orca host qualifies `worker-start`. On an existing linked worktree, use `--agent` for a fresh terminal or the settled `--terminal` for reuse. Observe prior dispatch settlement and terminal and worktree ownership before supplying `reuse`. Retain the original request identity after any ambiguous submission. Use `orchestrationMailFor` to build literal reply or send arguments from the qualified Run and binding. A question reply carries the original message ID.
- Use `prepareDriverPrompt` for qualified terminal transports and follow the [phase brief and verification playbook](cli-efficiency.md). Provision the private `changes/<change-id>` directory under the verified records root before dispatch. Multiline or oversize requests bind their bytes to the original request ID and use a quoted pointer of at most 500 characters. Supply the transport's quoting mode and owner ACL readback on Windows. Keep pointer paths and file content in the private journal.
- Use `codexArguments` for argv-capable Codex launchers, including direct and tmux launchers that execute a literal vector. Pass the exact working directory, private roots and native canonicalization for Windows attachment checks. Windows accepts explicit read-only or workspace-write sandbox modes and verified writable roots. Profile selection, bypass flags and unrecognized config overrides fail admission. The Orca builders return `codexStartup` alongside `argv` for Codex launches. Orca 1.4.251 has no native Codex argument passthrough. Use host Codex configuration or a separately qualified argv-capable launcher for startup settings.
- Use `retireDriver` in `scripts/driver-retirement.mjs` with a separate exact retirement grant. Each observation must prove ownership, Git registration and cleanliness, and the selected runtime's current state. Orca stop may close the terminal itself. Read back absence before issuing a terminal close or worktree removal. Select Git-only cleanup up front on a verified non-Orca host. A scratch quarantine needs the approved source identity and a verified private destination on the same filesystem.
- Use `scanLinkedCheckout` and `settleExactPullRequest` in `scripts/driver-closeout.mjs`. Provide verified linked checkout evidence and the approved scan paths. The qualified OpenGrep callback may run only under the fallback grant after the linked-worktree diagnostic. Pin the verified delivery package by its root and a complete map of package-relative file paths to SHA-256 digests, including the entrypoint and imports. The helper runs `pr-watch --settle-all` from its private verified copy with the provided JSON input and remaining deadline. Include Deep Review when the project adopts it. For `verifiedSquashArguments`, bind the adopted `requiredChecks` and `requireDeepReview` to the protected squash grant. Supply the settled checks and fresh authenticated account with verified email and PR head readback.
- Run `companionPreflight` in `scripts/companion-preflight.mjs` before freezing skill changes. Provide the verified project `PROJECT.md`, Git-tracked paths, explicitly selected test and guide files, mechanical companions from the adopting project's contributor contract, declared plan scope and active parallel ownership observations. Use an inline comma-separated scalar for `parallel_companions` in project frontmatter. This distribution can select its own inventories with `distribution: true`. Carry each reported path and reason into the scope review. An unresolved collision or missing required path blocks freeze.
- For [ordered wave publication](wave-train.md#ordered-publication-and-batched-closure),
  bind the next Driver to the latest verified target, the approved companion
  union and the authorized exact implementation head. Reconcile behind or
  ambiguous publication before any retry. The closure Driver needs a separate
  grant and full per-member evidence before issue writes. The Supervisor
  reconciles acceptance before releasing a successor or retiring owned assets.
