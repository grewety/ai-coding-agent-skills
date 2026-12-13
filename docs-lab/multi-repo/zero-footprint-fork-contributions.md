# Contribute without adding OpenSpec files

Keep plans and receipts in a separate Git store so maintainers receive only the product change.

## Verify the fork

Check `git remote -v`, `git status --short` and the intended upstream base. Use three disjoint canonical directories for the fork, wiki and store. Install skills in a personal profile. Keep the fork free of added `openspec/`, `AGENTS.md`, `CLAUDE.md` and `_meta/local.md` files.

> [!WARNING]
> Never run `openspec init` or `openspec store bind` in this fork. Even a config-only pointer would change the product.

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
node scripts/wiki.mjs project-add --root . --project widget --repository example/widget --repository-root /work/widget --openspec-store fork-plans --openspec-store-root /work/fork-plans --dry-run
```

After reviewing the preview and obtaining vault write permission, replace `--dry-run` with `--confirm`. Verify `openspec_store: fork-plans` in the new project profile. This selects external mode even without an explicit `openspec_mode: external-store` field. Keep the absolute location in the ignored vault note. Public and private IDs must agree. Skip the reciprocal product note.

```sh
node scripts/wiki.mjs doctor --json
node scripts/wiki.mjs reconcile
node scripts/wiki.mjs wave-plan --project widget --json
```

## Propose and apply

Start the Supervisor in the vault and assign a clean fork worktree to the Driver. Pass `--store fork-plans` on every change-related OpenSpec command. Check the selected root before writes. The example uses an already allocated full change name. Only run the creation step once, with store write permission.

```sh
openspec context --store fork-plans --json
openspec new change FULL_NAME --store fork-plans
openspec status --change FULL_NAME --store fork-plans --json
```

Have the proposal workflow write the proposal, design, specs and tasks in the store. Run `openspec validate FULL_NAME --strict --store fork-plans`. Require review, approval and an execution grant before editing product code. Keep Git commits separate by root. The Driver records progress in the store’s native tasks.

## Review and send upstream

Run product tests and inspect `git diff --name-only BASE_SHA...HEAD_SHA` and `git status --short` in the fork. Check for accidental local files as well as tracked delivery metadata. Obtain an authorized [review-direct-worktree.mjs review](../guides/independent-review.md#inspect-a-product-diff) of the exact fork diff. Stop if delivery files leaked into it. Publish a clean upstream PR only with separate permission and follow the upstream contribution rules.

## Audit both revisions

After verified integration and separate closure authority, promote accepted specs and use the adopting store’s archive procedure, for example `openspec archive FULL_NAME --store fork-plans`. Verify the archive and resulting clean store commit. Record the full ID in `shipped_change_ids` on the closed wave record. Return to the vault root and set `EVIDENCE_ROOT` to the absolute directory holding that record.

```sh
node scripts/wiki.mjs wave-recap --project widget --evidence-root "$EVIDENCE_ROOT" --wave-record wave.json
```

Check spec citations and promoted requirements at `store_head` and code citations at integrated product `head`. Stop on either drift, a missing promotion or a tool that cannot verify both roots. Keep private evidence outside the upstream PR.
