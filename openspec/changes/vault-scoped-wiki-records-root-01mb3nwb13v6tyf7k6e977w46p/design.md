---
metadata_version: 1
artifact: design
change: vault-scoped-wiki-records-root-01mb3nwb13v6tyf7k6e977w46p
---
# Design

## Context

The standalone layout interpolates the project key into state, config and cache paths. Fleet resolves records separately, env-probe prepends a synthetic wiki row, and legacyAbsence can return when the selected store lacks intake. Driver dispatch also checks associations before deciding whether to run preflight. Changing only the default directory would leave these paths inconsistent.

## Goals / Non-Goals

Make every vault-aware consumer agree on records identity while preserving caller-specific trust checks. Keep configuration and intake-runtime.json under the existing project key. Preserve the vault lock and bus algorithm, promotion policy, guarded transitions and all generic standalone layouts. Leave provisioning and migration under operator control.

## Decisions

### Resolve identity separately from access

Define the shared self-project resolver as a pure function in the existing `skills/delivery-operations/wiki-delivery-sync/scripts/local-config.mjs`. Resolve at caller boundaries to avoid a reverse import from wiki-runtime.mjs, which local-config.mjs already imports. Pass the verified canonical vault, platform context, raw settings and row presence. Recognize the generated type: project profile at projects/wiki without requiring project_key. Reject contradictory identities. Permit a records-only self row while keeping readBindingDocument and verifiedProjectBinding strict for ordinary rows. Reject duplicate or malformed bindings. Within each tier select native before plain, preserving invalid and foreign-only states as errors.

For an unbound self-project without a private ID, derive wiki- plus 12 lowercase hex digits from sha256Hex(nativePathKey(realpathSync.native(vaultRoot))). A private `settings.vault_id` in ignored `_meta/local.md` must match `^[a-z0-9][a-z0-9-]{0,63}$` exactly. Reject invalid supplied IDs without falling back to the path. Derive `wiki-${sha256('wiki-vault-id\0' + vaultId).slice(0, 12)}` using UTF-8, one NUL byte between the prefix and ID, and lowercase hexadecimal output. The shared test vector for `wiki-delivery-sync` and `driver-prompt.mjs` maps `alpha-01` to `wiki-998b4bc20326`. Never seed it from a tracked repository, basename or scaffold. Pass the generated key only to standalone state derivation with global overrides filtered. Retain the original project for config and cache. Keep provenance separate from the path so derived defaults never become explicit through repeated resolution.

Thread this result through CLI runtime reads and writes, views, reconciliation, recap, doctor and env-probe. Retain supported explicit command inputs. Merge the synthetic wiki row with its binding before mapping projects. Use local env-probe JSON for printable resolution. Keep policy source and guarded actions unchanged.

In `scripts/wiki-context.mjs`, have `runContext` use the shared vault-aware resolver for the wiki project's `wave-train.pause` in both named and all-project views. Preserve supported explicit inputs and report unknown pause state on unverifiable roots. Test two vaults with a pause in only one. Update `references/runtime-provenance.md` to explain the default and override behavior.

### Separate fleet discovery from observation

Deduplicate canonical vaults first. Use localSections settings and rows with existing identity and probe checks. Avoid privateSettings, PowerShell ACL calls, child processes, vault imports and state creation. Group canonical root keys before counting notes, train or budget. Suppress those fields on every collision, even for the first alias encountered. Preserve isolated lane and bus results. Keep unavailable default diagnostics distinct from invalid explicit bindings. Inspect the legacy default independently with bounded metadata reads, deduplicate advisories by store and count explicitly attributed records at most once.

### Verify admission before taking the ordinary path

Pass vault context through issue intake, wiki-check, grooming and every `admissionRoots()` call. For wiki, compare the canonical paths of all supplied explicit sources — `--records-root` (`options.recordsRoot`), `RECORDS_ROOT`, `OPENSPEC_DELIVERY_RECORDS_ROOT` and any active verified self-binding from `[projects.wiki]` or `settings.wiki_records_root[_<platform>]`. Reject invalid inputs and hold distinct canonical paths with `records-root-ambiguous`. When the set is empty, derive the scoped `wiki-<hash>` default using `XDG_STATE_HOME` or the platform state base. Otherwise exclude that fallback from comparison. Preserve non-wiki rules and separate configuration checks including `config-root-ambiguous`.

Update `skills/delivery-operations/release-train-supervisor/references/contribution-analyst.md` in place to keep Supervisor at 50/50 files. At line 40 explain that the XDG state base cannot conflict with a verified legacy wiki pin or a sole explicit root. Test each CLI and environment source separately with XDG set, no self-binding and a valid private root different from the derived default. Verify each succeeds and a second conflicting source blocks. At line 50 require a verified `vault` in the Orca binding or Herdr request even for marker-free wiki dispatch. Hold dispatch if absent or unverifiable.

For marker-free handling, enumerate the effective and unoverridden legacy wiki roots, deduplicating equal identities. Validate each existing path and private store independently. A verified missing optional directory completes only that lookup. Reject unsafe ancestors, unreadable entries, malformed evidence, inconclusive source matching and missing required pins. Check associations, snapshots, analyses, decisions and revocations by change and source before any early return. Preserve the full authenticated decision path for marked intake. Offline checks cannot grant live admission.

In `driver-prompt.mjs`, marker-free `wiki` dispatch fails closed before any early return if the vault is missing or cannot be verified. Use a self-contained path and evidence check against the same fixtures or invoke a verified pinned wiki runtime via an argument array. Never import a sibling installation or execute discovered vault code. Verify pin, vault, script digests and trusted location before runtime use. Missing context or incompatible proof holds dispatch. Keep authenticated preflight in the existing standalone admission command.

During implementation, limit changes in `tests/delivery-operations-supervisor.test.mjs` to the existing fixture at lines 846–851. Supply a verified synthetic vault to both `dispatch("wiki")` calls through the fixture helper. Preserve the unnamed and other-project cases and all assertions about unrelated broken stores and matching associations. Keep the frozen 171-test inventory with no added, removed or renamed titles.

## Risks / Trade-offs

- A move changes a path-derived key. Provision a private ID before moving or retain a verified explicit path. Copied IDs and digest collisions require independent operator resolution.
- The unscoped config may pin a different vault. Hold on mismatch and require operator verification. Never silently repoint it.
- Keep wiki at 58/60 files and 39 `runtimeNames` entries including `wiki-pitfalls.mjs`. The resolver adds zero files or manifest entries. Supervisor is at 50/50. Reuse scoped modules and add no Supervisor files. Keep the 24,430-byte AGENTS chain flat or smaller. Move detail to existing references given wiki-help.mjs at 46,914 bytes and wiki SKILL.md at 18,446. Check the synchronized intake spec against its 38,045-byte baseline and enforce scripts/limits.json including line limits.

## Migration Plan

Preview against synthetic fresh, 38-entry pre-pitfalls and exact 39-entry 1.50.0 manifests. Preserve both in parseRuntimeOwnership. Keep the 39-entry runtime inventory unchanged. Verify managed bytes, dist and isolated installs before operator-authorized upgrades. Reverify existing legacy paths and refresh runtime pins only with explicit authority. Do not copy grants, locks, decisions or pins. To roll back, suspend affected dispatch, restore the verified matching runtime and pins together, and recheck both stores before resuming.
