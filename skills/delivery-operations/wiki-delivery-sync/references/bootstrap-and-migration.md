# Bootstrap and migrate a delivery wiki

## Fleet records

Preview `wiki.mjs upgrade --dry-run` with 1.51.0 before confirming the exact preview. Both intact 1.50.0 inventories with 39 entries and their 38-entry predecessors are supported. Stop on unknown ownership or changed managed bytes. Upgrade Supervisor to 1.38.0 separately. Inspect [wiki records](local-environment-onboarding.md#wiki-records) and privately reverify runtime pins before use.

On `legacy-wiki-records-unattributed`, inventory the old wiki directory privately. Retain an explicit verified legacy binding if needed. Never automatically copy grants, decisions, locks or pins. On `records-root-shared`, separate copied IDs or overrides and recheck all peers. Suspend dispatch before rollback, restore matching verified runtimes and pins together, and check both stores before resuming.

Upgrade every reader to 1.42.0 or later before adding any `records_root` keys.
Preview and confirm `project-add` with the same optional `--records-root <absolute-dir>`
to store the path in ignored `_meta/local.md`. Keep paths private. Reject traversal,
control characters and backticks. Resolve conflicting bindings by reviewing the private
note. Before downgrading, remove all plain and platform-specific records keys, then
restore the previous package and managed runtime through a reviewed preview.

Use a trusted `node "$WIKI_SKILL/scripts/wiki.mjs" fleet-status --root <dir> --json` to inspect local
projects. It never writes records, runs discovered scripts or grants authority.
Check diagnostics before interpreting null values. Reverify live grants independently.

## External OpenSpec stores

For a fork that must stay free of delivery files, separately authorize
`openspec store setup` outside the vault and product. Never use `openspec store bind`
on this route. It needs product configuration. Verify the ID and root with
`openspec store list --json`. Use `--store <id>` for planning, validation and archive.

Add `--openspec-store <id>` and optionally `--openspec-store-root <dir>` to the
`project-add` preview and confirmed registration below. Only the vault changes.
A new PROJECT.md records the public ID. Reconcile existing profiles manually
before adding a public ID. A private-only ID also selects external mode.
The ignored vault note holds the ID and optional absolute store root in the
project entry. Matching IDs are mandatory. The explicit directory takes precedence
over registry lookup. For stores created with `openspec store setup` or registered
with `openspec store register`, both paths require `.openspec-store/store.yaml`
with exactly one valid `id` matching any configured `openspec_store`. Reject links
and roots that equal, contain or sit inside the repository or vault. Registry
lookup requires exactly one match. Keep the root private.

Use `openspec_mode: external-store` to declare this posture explicitly and
supply an ID or private root. Omit store fields for the default `in-repo` mode.
The external root holds `openspec/specs`, `openspec/changes` and its archive.
Skip reciprocal onboarding for these forks. Verify the product remote and
registered worktrees independently. Stop on unresolved bindings.

## Share private bindings across runtimes

After upgrading all readers, keep one ignored, untracked `_meta/local.md`.
For example, Windows and WSL2 can share this note for an external store.

```yaml
---
projects:
  - project_key: widget
    project_path: projects/widget
    repository: example/widget
    repository_root_win32: '<drive>:\workspace\widget'
    repository_root_linux: /mnt/workspace/widget
    openspec_store_root_win32: '<drive>:\planning\widget'
    openspec_store_root_linux: /mnt/planning/widget
---
```

Replace `<drive>` with the appropriate drive letter. Use the actual absolute paths visible to each runtime. Node selects
`_win32`, `_linux` (including WSL2) or `_darwin` (macOS) independently for
each root, then falls back to `repository_root` or `openspec_store_root`.
The repository needs a match or default. Store paths are optional. The
same keys work in canonical JSON. Switching runtimes leaves the note
unchanged and never infers mount paths.

## Vault bootstrap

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

## Adopt a fork or replace a managed runtime

Use a verified new package outside the target Git vault. Back up the vault,
stop concurrent writers and inspect the preview, including both hook paths.
For a fork without recorded provenance, review every managed script that will
be replaced or created. Adoption takes ownership of those paths even if the
fork lacks a manifest. Run the second command only after approval. Include
`--acknowledge-customizations` when the preview identifies changed or missing
unmanaged starter files.

```sh
node "$WIKI_SKILL/scripts/wiki.mjs" adopt --root "$VAULT_ROOT" --dry-run
node "$WIKI_SKILL/scripts/wiki.mjs" adopt --root "$VAULT_ROOT" --confirm --preview-id "$PREVIEW_ID" --acknowledge-customizations
```

With the installed npm CLI, use `delivery-wiki adopt` in place of
`node "$WIKI_SKILL/scripts/wiki.mjs" adopt` on both steps with the same flags.

Adoption writes the managed runtime, `scripts/runtime-manifest.json` and
`_meta/baseline/1.json`. Local instructions, runbooks, notes, projects, logs
and other unmanaged content stay intact. For subsequent upgrades, review
a fresh preview from the newer installed CLI and confirm its own ID.

```sh
delivery-wiki upgrade --replace-runtime --root "$VAULT_ROOT" --dry-run
delivery-wiki upgrade --replace-runtime --root "$VAULT_ROOT" --confirm --preview-id "$PREVIEW_ID"
```

Replacement requires verified ownership. Reconcile local runtime edits first.
Each file publishes atomically under the scaffold lock. The new baseline
generation publishes last for a recorded vault. After interruption, inspect
the lock and reconcile all paths against the backup before retrying. Run
`doctor` and verify the baseline and ownership before resuming operations.

## Upgrade a customized vault

1. Run `doctor --json` and `upgrade --dry-run` with the explicit vault root.
   Compare the recorded and installed manifests, runtime ownership, and listed
   conflicts. Hashes identify differences. Use retained history for a textual
   comparison when available. Resolve invalid records, unsafe paths, unowned
   runtime and hash conflicts before applying anything.
2. For verified managed files, including upgrades from 1.8.0 to 1.32.0+,
   back up the vault and use the newer installed CLI. Preview and review
   scripts, both hooks and `scripts/runtime-manifest.json` together. Never
   copy or merge runtime files by hand. Stop on ownership conflicts or local
   edits. Preserve the edits and obtain a fresh preview after reconciliation.

   ```sh
   delivery-wiki upgrade --replace-runtime --root "$VAULT_ROOT" --dry-run
   ```

   Only after approval of that exact replacement inventory, use its preview ID.
   This writes managed files and updates recorded provenance.

   ```sh
   delivery-wiki upgrade --replace-runtime --root "$VAULT_ROOT" --confirm --preview-id "$PREVIEW_ID"
   ```

   Both upgrade modes preserve user documents, including concepts/ and
   `## Local Overrides` in runbooks/supervisor-dispatch.md. Preview new
   runbooks and the AGENTS.md boot table separately against your vault.
   Add them together only with consent. Older vaults can use the
   release-train-supervisor skill directly.
3. Rerun the ordinary dry-run after replacement. For a known baseline with the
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
5. Run the offline checks below and a read-only `wave-plan --emit-prompt`.
   Verify the resulting baseline and vault data, and review the exact Git diff
   before any separately authorized commit. Baseline records under
   `_meta/baseline/` are tracked metadata with portable paths and hashes. The
   runtime ownership manifest remains separate.

Both `upgrade --dry-run` and `upgrade --replace-runtime --dry-run` include
`checkPreview`. Review failures and warnings before replacing the pre-commit
hook. The packaged checker scans the current vault offline. It lists locations
and rules without note contents. `newRules` flags Hindsight or contribution
rules absent from the previous checker source. The preview never runs vault
scripts, so existing findings and changes to existing rules may also appear.
If checks are unavailable, run the packaged strict command below. Preview
warnings do not change the exit code or authorize edits.

## Offline verification

```sh
node "$WIKI_SKILL/scripts/wiki.mjs" doctor --root "$VAULT_ROOT" --json
node "$WIKI_SKILL/scripts/wiki-check.mjs" --root "$VAULT_ROOT" --strict
node "$WIKI_SKILL/scripts/wiki.mjs" reconcile --root "$VAULT_ROOT"
```

## Add the contribution lane

For pre-1.33.2 active submissions with `status: contributed` in
`briefs/parked/`, obtain approval for these manual changes in the project directory.

1. Verify the fork and declare `merge_authority: external` and
   `upstream_repository: owner/repo` in `PROJECT.md`.
2. Create `briefs/contributed/` if missing. For each active PR run
   `git mv briefs/parked/<change_id>.md briefs/contributed/` with the actual
   filename. Set `lane: contributed`, retain `status: contributed` and verify
   the matching `upstream_pr`, valid `contributed_date` and full 40-character
   `contributed_commit` against the reviewed submission.
3. In `TRAIN.md`, change the Contributed Dataview query from
   `briefs/parked` to `briefs/contributed`, keeping the project prefix.

Leave closed PR history with `lane: parked` and `status: parked` in place.
An operator project can retain its PR URL, date and SHA without adopting
external governance. Upgrade never performs this migration.

New projects include `briefs/contributed/.gitkeep`. Preview `upgrade --dry-run` and confirm the exact preview with `--confirm --preview-id ID`. Reconcile owned runtime differences under the normal replacement procedure first. Repeat preview after replacement. Keep unmanaged notes intact. For an existing board, separately authorize adding the Contributed query from the release train template immediately before Shipped. An empty lane grants no merge authority.

When a project adopts external merge authority, earlier Shipped briefs without `upstream_pr` retain their operator evidence on the fork. Leave those records intact. Shipments with `upstream_pr` require upstream evidence, a full 40-digit hexadecimal commit ID and a 64-digit hexadecimal receipt digest.
