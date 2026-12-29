---
metadata_version: 1
artifact: tasks
change: wave-drift-2bd1c71a489488602c44-01mazhhg00njvfn1ssewx7p0m5
---
# Tasks

## 1. Spec alignment

- [x] 1.1 Under separate local implementation authority, reconcile the delta against the current native-test-scheduling spec and verify and commit only `openspec/changes/wave-drift-2bd1c71a489488602c44-01mazhhg00njvfn1ssewx7p0m5/**`, leaving `openspec/specs/**` untouched. Verify the three modified requirements against the runner and calibration data, preserve all other scenarios and isolation, concurrency and parity requirements, and run `node scripts/check-candidate.mjs --base origin/main --json`, verifying `main_spec_edits` and `archive_projection` pass with projected spec size below 38,250 bytes. Run `openspec validate --all --strict`, `node scripts/validate-openspec-metadata.mjs --require-issue` and the repository’s applicable local verification gates.

## Workflow follow-up

- After integrated verification and a fresh preimage check, `openspec archive` promotes the delta into `openspec/specs/native-test-scheduling/spec.md` in the separately authorized archive PR. Do not overwrite newer changes; check actual spec size after archive and follow the repository’s receipt and validation procedure.
