---
metadata_version: 1
artifact: design
change: openspec-policy-context-git-maintenance-race-fix-01mb5nwcv90r09nqbeqrg1gb3e
---
# Design

## Context

`fixture()` commits the target even for draft plans. It may also commit a parent and plan. Each `run()` compares recursive snapshots around the CLI invocation, including expected error exits. The comparison covers the repository, Git internals, configuration, cache and records under the fixture root.

## Goals / Non-Goals

Prevent automatic maintenance from racing those reads. Preserve the existing Windows profile boundary, cleanup and Git environment. Leave runtime code, shared helpers, CI and shard selection unchanged.

## Decisions

Import `configureFixtureGit` from `./git-fixture-maintenance.mjs` and call it directly after `git("init", "-q", "-b", "main")`. The helper checks the disposable Git directory and config file, removes inherited Git overrides for its subprocesses, targets that directory explicitly and verifies both local settings. Let setup errors propagate. Configuring after the first commit could leave an already detached process running.

Use a dedicated fixture and its existing Git wrapper to read each setting with `git config --local --get`. Check two untouched snapshots for equality. Then take a fresh baseline before each action.

| Action | Required changed digest relative to the fixture root |
| --- | --- |
| Write distinct content to the fixture policy file | `repo/AGENTS.md` |
| Stage that edit with Git | `repo/.git/index` |
| Detach HEAD at the current commit with `git update-ref --no-deref HEAD HEAD` | `repo/.git/HEAD` |

Resolve names with platform path separators. Require both entries to exist and their digests to differ. Check that the same strict equality assertion used by `run()` fails on each snapshot pair. Capture snapshots outside the expected assertion failure so filesystem errors always propagate.

## Risks / Trade-offs

Other Git metadata may change during staging or detachment. Checking the specific digest prevents incidental timestamp changes from satisfying the regression. Keep every path and timestamp in the read-only comparison. Filtering locks, retrying reads or sleeping could hide real writes.

After authorization, run the focused suite repeatedly in sequence and in concurrent processes with separate fixtures. Record run counts, platform, Git version and any failures. Check available Git 2.55+ CI evidence across Linux, macOS and Windows and report missing coverage as pending. No external run is authorized here.
