# Troubleshooting

Find the first failed check and preserve its evidence before retrying.

## The skill is missing

Verify the active profile and scope, inspect the package’s `SKILL.md` and support directories, then restart the session. Check for an older copy shadowing the intended path. Use the [installation table](../start/installation.md#native-directories) before changing any files.

## The wrong plan opens

Check `git worktree list`, `openspec context --json` and `openspec store list --json`. Look for an unexpected local planning directory or stale dedicated binding. For a fork, specify the registered store on the context command. Follow [store selection](../multi-repo/stores-and-pointers.md) before writing.

## Review cannot start

Compare the registered client, proof level, model family and credential route with [supported tools](../reference/supported-tools.md#direct-cli-reviewers). Check the retained reservation and private evidence path. Resolve missing settlement or authentication before another authorized run. Never paste secrets into a review packet.

## A wave stalls

Read the Driver handover, check terminal ownership and reconcile the active change. Verify dependencies, lease and remaining budget. If a launch might have succeeded, locate the existing session before dispatching another. See [monitoring](../guides/release-train-supervision.md#monitor-and-decide).

## Published bytes differ

Compare the failing path against the exact built revision. Check the project URL prefix, deployed revision and both `docs/index.html` and `llms.txt`. Preserve the mismatch report. Request deployment authority separately if a correction needs publication.

## Recover a timed out attempt

Where adopted, a Goal-First attempt defaults to 30 minutes subject to the selected override and tighter grant. A supervisor timeout permits at most one productive continuation. Verify that the original process tree settled and independently confirm preserved in-scope progress. Reuse only the remaining original budget. Hold if custody, progress or time is uncertain.

## Recover a missing receipt

Check the actual protected target, PR and integrated SHA before retrying. If the change landed, verify its containing revision and gates and locate any existing closure PR. Resume only the missing authorized receipt or archive step. Never replay a merge, fabricate a receipt or close an issue on a local result. Keep the worktree and evidence when a check fails.

## Inspect retained scratch

ADR 005 separates standalone configuration, per-change state and disposable cache worktrees. Gate capture quarantines scratch after sealing success or failure. Finish checks archive, receipt and writer settlement before retiring owned scratch. Inspect retained evidence and any ignored or untracked files before cleanup.

Preview from the delivery package with `node scripts/delivery-cli.mjs prune --repo REPO --project PROJECT --target refs/remotes/origin/main --dry-run`. Use a protected tracking ref containing the archive. Check first-parent receipt ancestry, inactivity and age against the default seven-day threshold. Preserve active, legacy and unverified data. Removing the preview flag requires separate deletion authority.
