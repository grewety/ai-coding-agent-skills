# Choose where specs live

Decide whether the product can carry planning files before initializing a project.

| Topology | Product contents | Planning root | Best fit |
| --- | --- | --- | --- |
| Zero-footprint external store | No delivery files | Registered Git checkout selected by `--store` | [Foreign fork](zero-footprint-fork-contributions.md) |
| Config-only pointer | `openspec/config.yaml` with `store:` and no local planning directories | Shared or dedicated checkout | Several repositories using a common plan |
| In-repo | `openspec/` with specs and changes | Product checkout | Standalone adopting project |

Store placement and merge rights are independent. For a foreign upstream, keep the fork as origin and register `merge_authority: external` with `upstream_repository` in the wiki. Keep the sibling store outside the vault. Track published PRs in `briefs/contributed/` until verified closeout.

## Share or isolate a pointer

Use `store: plans` for the registered shared checkout. For parallel work that needs checkout isolation, set the following in a pointer project with permission to change its configuration.

```yaml
store:
  id: plans
  checkout: dedicated
```

Inspect `openspec store list --json`. After verifying the intended store checkout and obtaining binding authority, run `openspec store bind /work/plans-feature` from the product worktree. Check `openspec store doctor` and `openspec context --json`. Verify the canonical project root, checkout and ID in `openspec/.local/store-checkout.yaml` in each worktree. Never copy a sibling’s binding.

> [!IMPORTANT]
> Local `openspec/specs/` or `openspec/changes/` directories can take precedence over a pointer. Stop on a mismatch and resolve ownership before moving anything.

## Refer to another store

A governing store can declare `references: [platform, billing]` to make related registered stores discoverable. Verify each ID locally and check availability with doctor. Keep references, presets and lifecycle rules in the effective configuration. A reference supplies context without moving task ownership or authorizing writes.
