## MODIFIED Requirements

### Requirement: Record and inspect vault baseline provenance
Wiki lifecycle SHALL record portable secret-free baseline provenance and report verifiable baseline/drift offline.
#### Scenario: Initialize provenance
- WHEN confirmed clean vault init
- THEN record skill version, deterministic baseline revision and init time with package-relative paths; no local absolute/host paths, usernames, hostnames, secrets
#### Scenario: Inspect and preview offline
- WHEN offline doctor/upgrade dry-run inspects vault
- THEN report recorded/installed baselines, verifiable drift/customizations; flag unknown/unavailable history, no writes
#### Scenario: Legacy or invalid provenance
- WHEN provenance absent/malformed/unverifiable or conflicts with evidence
- THEN report uncertainty; guide manual reconciliation, no verification claims or silent overwrite
#### Scenario: Confirm an ordinary legacy upgrade
- WHEN confirmed manifest-only pre-provenance upgrade
- THEN keep provenance absent despite runtime upgrade
#### Scenario: Establish a legacy baseline separately
- WHEN preview pins installed skill version/deterministic manifest/revision, checks runtime-only ownership/hashes, compares candidate paths to vault bytes
- THEN non-runtime starter docs (e.g. `README.md`, `_meta/voice.md`) stay user-owned/unmanaged even on byte match; accept acknowledged differences as preserved customizations
- AND establishment needs separate candidate confirmation, resolved runtime/evidence conflicts, locked package/ownership/vault recheck
- AND on cancellation/drift/missing evidence/snapshot change keep original metadata; reconcile, re-preview
#### Scenario: Reconcile a customized legacy starter document
- WHEN verified clean owned runtime, customized `README.md`, operator acknowledgment of customization and separate preview confirmation
- THEN establish baseline; keep unmanaged bytes; cancellation or unresolved runtime drift preserves original metadata
#### Scenario: Deterministic baseline revision
- WHEN filesystem enumerates identical bytes in varied orders
- THEN versioned canonical manifest of `a.txt` = `alpha` + LF, `z.txt` = `zeta` + LF yields `8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5`
#### Scenario: Upgrade updates provenance
- WHEN confirmed upgrade with verified provenance passes preview/source recheck
- THEN record new verified baseline/upgrade time; claim no migration success on failure
