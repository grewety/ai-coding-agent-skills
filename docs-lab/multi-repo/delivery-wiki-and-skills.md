# Connect a delivery wiki

Use a Markdown vault to coordinate repositories while each change keeps its own plan and progress.

## Register a product

After [bootstrapping the vault](../start/installation.md#bootstrap-a-delivery-wiki), open its primary checkout. The examples assume the `delivery-wiki` executable is available. Replace paths and repository names with your own. For a foreign project, use the [external registration procedure](zero-footprint-fork-contributions.md) instead.

```sh
delivery-wiki project-add --root . --project shop --repository example/shop --repository-root /work/shop --dry-run
```

Check the remote, checkout and proposed vault files. With separate vault write authority repeat with `--confirm` in place of `--dry-run`. For in-repo adoption verify reciprocal pointers including the ignored product `_meta/local.md` under separate product authority. Check ignore rules and ensure private paths remain untracked. Run `delivery-wiki doctor` and `delivery-wiki reconcile` from the vault.

## Move a brief through the lanes

Start the Supervisor in the vault. The operations bundle provides **wiki-delivery-sync** for durable briefs and **release-train-supervisor** for dispatch. Each Driver uses the development bundle, with separate orchestration for independent review and optional intent-driven testing for executable examples.

| Lane | What the wiki records |
| --- | --- |
| `briefs/later/` | Ideas awaiting prioritization |
| `briefs/next/` | Candidates with scope, dependencies and a full identity |
| `briefs/now/` | Active custody, assigned worktree and last verified checkpoint |
| `briefs/shipped/` | Closure backed by integrated evidence, receipt and archive |

Keep one authorized writer per brief. Record implementation progress only in the change’s OpenSpec `tasks.md`. A stale checkpoint requires reconciliation before another dispatch.

## Check parallel work

Run these read-only checks in the vault. Substitute two actual change IDs.

```sh
delivery-wiki wave-plan --project shop --json
node scripts/wiki.mjs overlap-check --project shop CHANGE_A CHANGE_B --json
```

Separate Drivers into linked worktrees and resolve shared scope first. For explicitly approved `parallel_companions` use the project’s conflict playbook and verify both contributions survive. Recheck the new HEAD after rebase. Close with the [seven-question retrospective](../guides/release-train-supervision.md#close-and-rotate) and a `wave-recap` evidence check.

## Upgrade an owned runtime

Run `delivery-wiki upgrade --replace-runtime --root . --dry-run` from the vault using the reviewed distribution. Inspect the managed file list, baseline and customization warnings. Only for verified ownership and explicit replacement authority run `delivery-wiki upgrade --replace-runtime --root . --confirm --preview-id PREVIEW_ID`. Check the diff and rerun doctor. Preserve unmanaged notes. Legacy baseline establishment and adoption each require their own preview.
