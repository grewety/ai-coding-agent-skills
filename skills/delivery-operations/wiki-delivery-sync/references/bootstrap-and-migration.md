# Bootstrap and migrate a delivery wiki

Use the complete installed wiki skill on Node 22+ with Git. Resolve
`WIKI_SKILL` to that package and `VAULT_ROOT` to the canonical, operator-selected
directory. Work from the installed CLI so an older vault runtime cannot
misidentify the candidate package. Previewing and displaying commands grant
no writes. Confirm the vault and each target repository separately.

## Choose a bootstrap entry point

The hosted installers and npm package use the canonical wiki runtime. The
hosted routes verify the exact starter ZIP checksum before extraction or
execution. Use public Pages by default, or select a specific GitHub Release.
Mirrors selected with the base URL override must host the ZIP and its matching
`SHA256SUMS.txt` at that base URL. A local `file:` base works for offline
verification. Check the source before running an installer.

| Purpose | Shell | PowerShell | Environment variable |
| --- | --- | --- | --- |
| Vault directory | `--dir <path>` or positional | `-Dir <path>` | `DELIVERY_WIKI_DIR` |
| Exact release tag | `--version vX.Y.Z` | `-Version vX.Y.Z` | `DELIVERY_WIKI_VERSION` |
| Preview only | `--dry-run` | `-DryRun` | `DELIVERY_WIKI_DRY_RUN=1` |
| Confirm the displayed plan | `--yes` or `-y` | `-Yes` | `DELIVERY_WIKI_YES=1` |
| Preserve hook configuration | `--no-hooks` | `-NoHooks` | `DELIVERY_WIKI_NO_HOOKS=1` |
| First project key | `--project <key>` | `-Project <key>` | `DELIVERY_WIKI_PROJECT` |
| Repository identity | `--repo <owner/name>` | `-Repo <owner/name>` | `DELIVERY_WIKI_REPO` |
| Checkout directory | `--repo-root <path>` | `-RepoRoot <path>` | `DELIVERY_WIKI_REPO_ROOT` |
| Provider host | `--repo-host <host>` | `-RepoHost <host>` | `DELIVERY_WIKI_REPO_HOST` |
| Asset base URL | `--base-url <url>` | `-BaseUrl <url>` | `DELIVERY_WIKI_BASE_URL` |
| Usage | `--help` or `-h` | `-Help` | |

A command-line value takes precedence over its environment default. The
default provider host is `github.com`. Supply the project key, repository
identity and checkout directory together. The preview-only route creates no
vault files or Git configuration. An interactive run can prompt for the target
directory and confirmation. A noninteractive run requires an explicit target
and either dry-run or affirmative confirmation. When piping into PowerShell,
use environment settings to prefill values. To supply named parameters,
download the script and run it as a file.

For npm, preview with `npx @grewety/delivery-wiki init ./delivery-wiki --dry-run`.
Use an exact published version as `@grewety/delivery-wiki@X.Y.Z` to pin it.
The npm init command also supports `--yes`, `--no-hooks` and first-project
flags. It accepts `--repository`, `--repository-root` and `--repository-host`.
For follow-up operations, run the matching `project-add`, `upgrade`,
`doctor`, `reconcile` or `view` command with the selected vault root.

For manual setup, download the [starter vault ZIP](https://grewety.github.io/ai-coding-agent-skills/downloads/delivery-wiki-starter.zip)
and the [checksum inventory](https://grewety.github.io/ai-coding-agent-skills/SHA256SUMS.txt).
Compute SHA-256 with `sha256sum`, `shasum -a 256`, or PowerShell's
`Get-FileHash -Algorithm SHA256`. Compare the digest with the exact asset
entry before extracting to a scratch directory. The inventory uses asset
basenames so the same checksum can verify a release download.

The bootstrap writes only the selected vault. If project registration yields
a private binding proposal, follow the merge and retry steps below. Bootstrap
output describes local setup. GitHub Release and npm availability require
separate publication verification.

The installer displays the Git hook configuration and the full checkout and
repository identity for first-project registration. Use `--no-hooks` or
`-NoHooks` to preserve an incompatible inherited hook setting or shared Git
configuration. Bootstrap can write worktree-specific hooks when Git already
has worktree configuration enabled. Choose a temporary directory outside
the selected vault for asset extraction and scaffold previews.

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

Follow [local environment onboarding](local-environment-onboarding.md) after
registration to inventory the host, approve a private note and review the
Configuration Overview Report.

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

## Runtime provenance

The initial `scripts/lib.mjs`, `scripts/wiki.mjs`, `scripts/wiki-check.mjs`, and
`assets/pre-commit` were adapted from the delivery wiki at commit
`aba94e008199ab0171499e43327088a865b9d7da`. They are maintained in this
package; they do not depend on that checkout or its local configuration. The
overlap-check helpers from `wiki.mjs` now reside in `scripts/wiki-overlap.mjs`.
The managed runtime also includes `scripts/wiki-wave.mjs`, which uses those
same comparisons to recommend a wave from the next lane.
For a prior managed inventory, `upgrade --dry-run` previews that script as an
addition and the ownership manifest as a replacement. If the runtime cannot
replace existing files, it leaves the manifest and script inventory intact.
Reconcile the reviewed runtime and manifest together, including any unowned
file at the planner path.

The inventory also includes `scripts/wiki-wave-recap.mjs`. An upgrade from
either prior inventory previews missing planner and recap modules as additions.
Resolve any unowned file at either path before upgrading.

The 1.9.0 inventory adds `scripts/wiki-claims.mjs`. A managed 1.8.1 vault
retains its pre-claims baseline for offline upgrade preview and reconciliation.
The verified upgrade adds the module and records the new runtime and baseline
without changing user-owned wiki content. Claim snapshots and holder
checkpoints live under the Git common directory outside the starter inventory.

The 1.10.0 inventory adds `scripts/wiki-transition.mjs`, `scripts/wiki-help.mjs`,
`scripts/wiki-runtime.mjs` and the shared `scripts/record-io.mjs`. Preflight
with `upgrade --dry-run` and reconcile the runtime and manifest together.
Runtime observations live in the separately selected private records root.

Tracked `_meta/baseline/<generation>.json` records the skill version, sorted
vault-relative starter hashes, baseline revision, event time and any preserved
unmanaged differences. A missing file is recorded as missing. For differing
content the record includes a SHA-256, so later inspections can distinguish a
preserved customization from a subsequent edit. A historical difference
without a digest cannot prove that the bytes were preserved.
An upgrade adds a generation linked by the previous
record's SHA-256. Use `doctor --json` and the migration instructions above to inspect these records, reconcile
runtime changes or establish the installed baseline on a manifest-only vault.
`scripts/runtime-manifest.json` remains the runtime ownership inventory.

The 1.14.0 inventory adds `scripts/wiki-portfolio.mjs`. Upgrade previews include
that module and the ownership manifest. Portfolio ledgers use the selected
private records root and stay outside vault runtime ownership.
