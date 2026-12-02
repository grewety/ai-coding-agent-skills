# Bootstrap and migrate a delivery wiki

Use the complete installed wiki skill on Node 22+ with Git. Resolve
`WIKI_SKILL` to that package and `VAULT_ROOT` to the canonical, operator-selected
directory. Work from the installed CLI so an older vault runtime cannot
misidentify the candidate package. Previewing and displaying commands grant
no writes. Confirm the vault and each target repository separately.

## Bootstrap a new vault

1. Inspect the selected directory and existing Git configuration. If needed,
   preview `git init` as a vault write and obtain authorization before running
   it. Keep the vault and every repository at distinct roots.
2. Preview the scaffold and its baseline. Confirm the shown vault changes
   and set `PREVIEW_ID` to the returned `previewId` before running the second
   command. Stop for collisions and preserve the
   existing files during reconciliation.

   ```sh
   node "$WIKI_SKILL/scripts/wiki.mjs" init --root "$VAULT_ROOT" --dry-run
   node "$WIKI_SKILL/scripts/wiki.mjs" init --root "$VAULT_ROOT" --confirm --preview-id "$PREVIEW_ID"
   ```

   For an already extracted starter ZIP with a runtime manifest, follow the
   legacy baseline procedure below. Create or complete the ignored vault
   binding only as a separately previewed vault edit. If Git hook configuration
   is pending, inspect existing hooks and preview the first command before
   asking for vault authorization. After confirmation, write and read back
   `.githooks` in the same vault:

   ```sh
   git -C "$VAULT_ROOT" config --local core.hooksPath .githooks
   git -C "$VAULT_ROOT" config --local --get core.hooksPath
   ```
3. For each project, read its contributor instructions and verify the checkout's
   origin and the chosen project key. Preview registration in the vault.
   Repeat the command with `--confirm` in place of `--dry-run` only after
   confirming that vault preview.

   ```sh
   node "$WIKI_SKILL/scripts/wiki.mjs" project-add --root "$VAULT_ROOT" --project "$PROJECT_KEY" --repository "$OWNER_AND_REPO" --repository-root "$REPO_ROOT" --dry-run
   ```

   Pass `--repository-host` if the origin uses another provider. If registration
   outputs a private binding proposal, confirm and merge it into the latest
   ignored `_meta/local.md`, remove the temporary proposal, and rerun registration.
   Check its linkage from `PROJECT.md` and `TRAIN.md`. Optional voice guidance
   in `_meta/voice.md` and adapter notes under `runbooks/adapters/` are separate
   vault edits. Confirm any adapter installation or execution separately.
4. If the project opts into reciprocal discovery, preview its contributor
   instruction changes and private pointer using the [repository instructions
   template](../templates/repository-agents.md) and [repository pointer
   template](../templates/repository-local.md). Check `git check-ignore` and
   `git ls-files` on both sides before placing any local paths. Obtain
   repository-specific authorization before editing that checkout, then verify
   the reciprocal repository, vault and project identity. Repeat for each
   project. Keep OpenSpec tasks in the adopting repositories.
5. Run the offline checks below. Read back the baseline, links and both private
   pointers, and report pending verification. With separate authority and a
   supported authenticated host, run `doctor --online` and
   `reconcile --online` with the same explicit vault root.

## Upgrade a customized vault

1. Run `doctor --json` and `upgrade --dry-run` with the explicit vault root.
   Compare the recorded and installed manifests, runtime ownership, and listed
   conflicts. Hashes identify differences. Use retained history for a textual
   comparison when available. Resolve invalid records, unsafe paths, unowned
   runtime and hash conflicts before applying anything.
2. If runtime replacements are listed, generate a clean comparison vault in
   a scratch Git root using the installed package and the bootstrap preview.
   Review runtime scripts, both hooks and `scripts/runtime-manifest.json`
   as one inventory. Preview the precise vault edits and obtain confirmation
   before a manual merge. Verify current source and target hashes immediately
   before editing and stop if either changed. Preserve custom runtime edits
   until reconciled, keep the hook executable where applicable, and leave
   starter documents, briefs, decisions, projects and private bindings alone.
   Portable scaffold refuses replacements when it cannot guarantee a
   conditional write.
3. Rerun the dry-run after reconciliation. For a known baseline with the
   verified candidate runtime in place, confirm that preview's `recordPath`
   and use its `previewId` for the apply:

   ```sh
   node "$WIKI_SKILL/scripts/wiki.mjs" upgrade --root "$VAULT_ROOT" --dry-run
   node "$WIKI_SKILL/scripts/wiki.mjs" upgrade --root "$VAULT_ROOT" --confirm --preview-id "$PREVIEW_ID"
   ```

   The CLI checks the package, ownership and observed vault hashes again under
   its lock. An ordinary upgrade leaves legacy provenance absent. If the
   preview changed, inspect it again and renew confirmation.
4. To establish a baseline on a manifest-only vault, preview this distinct
   operation. Read the installed version, revision and complete manifest,
   check verified runtime ownership, and explain each differed or missing
   unmanaged path. Matching starter documents remain user-owned. Unverifiable
   evidence and runtime ownership conflicts block the write.

   ```sh
   node "$WIKI_SKILL/scripts/wiki.mjs" upgrade --root "$VAULT_ROOT" --establish-baseline --dry-run
   node "$WIKI_SKILL/scripts/wiki.mjs" upgrade --root "$VAULT_ROOT" --establish-baseline --confirm-establishment --preview-id "$ESTABLISH_PREVIEW_ID"
   ```

   Ask for specific confirmation to establish the **installed candidate** and,
   where applicable, explicit acknowledgment of the listed unmanaged differences
   as preserved. Pass `--acknowledge-customizations` only with that acknowledgment.
   Stop on cancellation. The record establishes candidate identity. Historical
   creation bytes may be unknown.
5. Verify the resulting baseline and vault data, and review the exact Git diff
   before any separately authorized commit. Baseline records under
   `_meta/baseline/` are tracked metadata with portable paths and hashes. The
   runtime ownership manifest remains separate.

## Offline verification

```sh
node "$WIKI_SKILL/scripts/wiki.mjs" doctor --root "$VAULT_ROOT" --json
node "$WIKI_SKILL/scripts/wiki-check.mjs" --root "$VAULT_ROOT" --strict
node "$WIKI_SKILL/scripts/wiki.mjs" reconcile --root "$VAULT_ROOT"
```
