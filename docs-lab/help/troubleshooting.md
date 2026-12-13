# Troubleshooting

Find the first failed check and preserve its evidence before retrying.

## The skill is missing

Verify the active profile and scope, inspect the package’s `SKILL.md` and support directories, then restart the session. Check for an older copy shadowing the intended path. Use the [installation table](../start/installation.md#native-directories) before changing any files.

## Git for Windows reports a path too long

In an existing checkout, run `git config --local core.longpaths true` only with permission to change that repository’s Git configuration. This writes to the local Git config, which linked worktrees can share. Verify with `git config --local --get core.longpaths` and expect `true`.

If the initial checkout would fail, use `git clone -c core.longpaths=true REPOSITORY DIRECTORY` with the approved source and a new destination. This writes the setting in the new clone before checkout. See [Git for Windows long paths](https://gitforwindows.org/git-cannot-create-a-file-or-directory-with-a-long-path.html).

## A private binding appears in Git status

If `git status` lists `_meta/local.md`, stop before adding local paths or staging files. From the affected repository root, run `git check-ignore -v -- _meta/local.md` and `git ls-files --stage -- _meta/local.md`. The first must show a matching ignore rule and the second must return no entries. An untracked file marked `??` still needs ignore coverage. If the note is already tracked, ask the repository owner to resolve it before continuing. Keep private bindings out of commits.

## A command finds the wrong repository or a dirty primary checkout

Check the absolute root with `git rev-parse --show-toplevel`, the branch and pending edits with `git status --short --branch`, and the origin with `git remote get-url origin`. Compare them with the expected product and vault bindings. Preserve existing edits and resolve ownership before retrying.

From the verified vault root, run `node scripts/wiki.mjs doctor` and `node scripts/wiki.mjs reconcile`. Resume only when the bindings agree and the primary checkout is clean.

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
