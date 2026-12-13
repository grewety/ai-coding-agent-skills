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
