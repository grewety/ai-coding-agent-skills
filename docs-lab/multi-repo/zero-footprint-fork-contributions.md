# Contribute without adding OpenSpec files

Keep plans and receipts in a separate Git store so maintainers receive only the product change.

## Verify the fork

Check `git remote -v`, `git status --short` and the intended upstream base. Use three disjoint canonical directories for the fork, wiki and store. Install skills in a personal profile. Keep the fork free of added `openspec/`, `AGENTS.md`, `CLAUDE.md` and `_meta/local.md` files.

> [!WARNING]
> Never run `openspec init` or `openspec store bind` in this fork. Even a config-only pointer would change the product.

Use `/work/widget` for the fork, `/work/wiki` for the vault and `/work/fork-plans` for the sibling store. In this example origin is `example/widget` and upstream is `maintainers/widget`. From the product checkout, verify both URLs. If upstream is missing, add it only with repository setup permission. The following example changes local remote configuration and fetches both histories. Skip the first line when the correct upstream already exists.

```sh
git remote add upstream https://github.com/maintainers/widget.git
git fetch origin
git fetch upstream
git remote -v
gh repo view maintainers/widget --json defaultBranchRef
```

With authorized GitHub reads, verify that the default is `main` for this example. Resolve `git rev-parse upstream/main` and compare it with the live upstream branch before assigning the Driver. Stop on any mismatch.

## Provision a store

From outside the vault and product, obtain separate authority to create and register a Git-backed store. The first command initializes the store and its Git history. The second reads the registry.

```sh
openspec store setup fork-plans --path /work/fork-plans
openspec store list --json
```

Verify exactly one `fork-plans` entry and a matching `id` in `.openspec-store/store.yaml`. Check the store checkout is clean. Reject links and overlapping paths.

## Register the fork in the vault

Run the preview from the vault. Replace `example/widget` with the verified fork owner and repository. Omit `--openspec-store-root` to use an unambiguous registered path.

```sh
node scripts/wiki.mjs project-add --root . --project widget --repository example/widget --repository-root /work/widget --merge-authority external --upstream-repository maintainers/widget --openspec-store fork-plans --openspec-store-root /work/fork-plans --dry-run
```

After reviewing the preview and obtaining vault write permission, replace `--dry-run` with `--confirm`. Verify `openspec_store: fork-plans` in the new project profile. This selects external mode even without an explicit `openspec_mode: external-store` field. Keep the absolute location in the ignored vault note. Public and private IDs must agree. Skip the reciprocal product note.

```sh
node scripts/wiki.mjs doctor --json
node scripts/wiki.mjs reconcile
node scripts/wiki.mjs wave-plan --project widget --json
```

Check `merge_authority: external` and `upstream_repository: maintainers/widget` in PROJECT.md. To target a release branch, include `--upstream-branch release/2` at registration and use that verified branch throughout. Without an explicit branch, resolve the upstream default. An omitted authority defaults to operator. If the registration stages a private binding for manual merge, follow its instructions, verify ignored and untracked status and repeat the confirmed registration.

## Propose and apply

Start the Supervisor in the vault. Locate the one authorized brief by its full ID, verify prerequisites and custody and move it to Now. With local worktree authority, run `git worktree add -b change/FULL_NAME /work/widget-driver upstream/main` in the fork. Assign this clean linked worktree to the Driver. Pass `--store fork-plans` on every change-related OpenSpec command. Check the selected root before writes. The example uses an already allocated full change name. Only run the creation step once, with store write permission.

```sh
openspec context --store fork-plans --json
openspec new change FULL_NAME --store fork-plans
openspec status --change FULL_NAME --store fork-plans --json
```

Have the proposal workflow write the proposal, design, specs and tasks in the store. Run `openspec validate FULL_NAME --strict --store fork-plans`. Require review, approval and an execution grant before editing product code. Keep Git commits separate by root. The Driver records progress in the store’s native tasks.

## Review and send upstream

Run product tests and inspect `git diff --name-only BASE_SHA...HEAD_SHA` and `git status --short` in the fork. Check for accidental local files as well as tracked delivery metadata. Obtain an authorized [review-direct-worktree.mjs review](../guides/independent-review.md#inspect-a-product-diff) of the exact fork diff. Stop if delivery files leaked into it. Publish a clean upstream PR only with separate permission and follow the upstream contribution rules.

From the Driver checkout, these commands publish the feature branch and create the upstream PR. Run each only under its own grant. Substitute the allocated ID, verified target and reviewed PR description.

```sh
git push origin HEAD:refs/heads/change/FULL_NAME
gh pr create --repo maintainers/widget --base main --head example:change/FULL_NAME --title "Fix widget validation" --body-file /work/pr-description.md
```

Assume GitHub returned PR 42. With read permission, run `node scripts/pr-watch-snapshot.mjs --repo maintainers/widget --pr 42 --merge-authority external` from the Supervisor package. Check that the open non-draft PR targets the selected branch and that the fork head matches the full SHA that passed local gates and independent review. Pending checks, maintainer ACTION_REQUIRED and review-only BLOCKED can wait. A failed required check stops handoff. Skip Refinery.

## Seal the submission

Select `--integration-mode external-upstream` with `--openspec-store` from proposal through replay. Keep the original base and plan digest. Run `contribute` with the canonical PR URL, independently retained open PR observation, exact contributor gate bundle and full independent read-only review. Store the returned checkpoint under its digest before moving the brief.

The writer independently retains a fresh PR readback for each submission. Offline replay checks that `observedAt` increases strictly through the chain and precedes the merge observation. The writer checks freshness against the actual handoff time. The helper does not compare the timestamp with the clock or gate capture time.

The PR's `baseSha` must equal `codeParentSha`. If the upstream tip advances, rebase onto `upstream/<default>`. Never merge `upstream/<default>` into the feature branch. Keep `base..head` linear because `submittedPaths` checks every parent edge and rejects imported out-of-scope paths. Before first handoff, the base must still match the original freeze. If it moved, refreeze on the new tip, obtain approval and repeat gates and full independent review before `contribute`.

Each rebase or maintainer-feedback renewal requires fresh contributor gates and a fresh full independent read-only review of the new `codeHeadSha` with zero waivers. Use `renew-contribution` with the prior seal and refreshed upstream tip. A changed plan requires refreeze and approval.

## Wait for maintainers

In the vault, preview this move. Replace SUBMITTED_SHA and the example UTC date with the verified values. The authorized writer repeats the command without `--dry-run` and verifies the tracked move before committing the vault checkpoint.

```sh
node scripts/wiki.mjs brief-move --project widget --change-id FULL_NAME --lane contributed --upstream-pr https://github.com/maintainers/widget/pull/42 --contributed-date 2026-12-13 --contributed-commit SUBMITTED_SHA --dry-run
```

Verify the sole copy in `briefs/contributed/FULL_NAME.md` and retire active Driver timers. This frees capacity while dependent work remains blocked. With online read authority use `node scripts/wiki.mjs reconcile --change-id FULL_NAME --online` or `node scripts/wiki.mjs doctor --online`. These commands inspect upstream without modifying it.

- For requested changes, a rebase request or failed required checks on the submitted head, preview `node scripts/wiki.mjs brief-move --project widget --change-id FULL_NAME --lane now --dry-run`. After the authorized move, retain the PR thread, address feedback in an approved worktree and repeat gates, review and submission with a fresh date and head.
- For closure without merge or supersession, preview the same command with `--lane parked`. Both exits clear the contribution date and SHA.
- For MERGED, verify the integrated revision, target history, CI and immutable receipt. If a squash or rebase prevents commit-custody verification, keep the brief in Contributed until separate custody support can verify it. Never substitute the submitted SHA for missing integration proof.

## Audit both revisions

For merge, squash or rebase, verify the exact landing and run integrated gates on the containing target. Archive the completed change in the sibling store, commit the receipt separately and replay it offline. A verified external-upstream receipt and matching archive supply the writer's integration custody evidence. Use the actual `integrated` SHA for `brief-ship --shipped-commit` and the committed receipt digest for `--receipt`. The wiki command does not ingest the proof bundle. If verification fails or the wiki's own checks refuse the move, leave the brief in Contributed and dependencies blocked.

After verified integration and separate closure authority, check the clean store and retained archive. From the vault preview `node scripts/wiki.mjs brief-ship --project widget --change-id FULL_NAME --summary "Merged upstream" --shipped-commit INTEGRATED_SHA --receipt RECEIPT_SHA256 --dry-run`. After verifying permissions and evidence, repeat without the preview flag. On a shared lease ledger, include `--online` with live custody authority. Check the single copy in `briefs/shipped/YYYY-MM/`, retained PR URL and actual integrated SHA before releasing dependencies. Record the full ID in `shipped_change_ids` on the closed wave record. Return to the vault root and set `EVIDENCE_ROOT` to the absolute directory holding that record.

```sh
node scripts/wiki.mjs wave-recap --project widget --evidence-root "$EVIDENCE_ROOT" --wave-record wave.json
```

Check spec citations and promoted requirements at `store_head` and code citations at integrated product `head`. Stop on either drift, a missing promotion or a tool that cannot verify both roots. Keep private evidence outside the upstream PR.
