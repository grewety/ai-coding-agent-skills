---
metadata_version: 1
artifact: tasks
change: local-structured-role-config-and-rotation-01mb33xhr64wmfesc5w6fbrwr1
---
# Tasks

## 1. Private role configuration and rotation

- [ ] 1.1 Under separate execution authority, deliver the delivery-wiki and hermes-supervisor-dispatch deltas within the Goal Contract. Demonstrate legacy compatibility, lossless private edits, redacted diagnostics and exact launch behavior with isolated positive and negative fixtures. Verify portable upgrades, synchronize source versions and operator guidance across all companions, and pass the contract gates and size checks.

Acceptance evidence for 1.1 includes the following work.

- Verify that optional sections preserve the product-only return value, per-product hermes_profile and designated Markdown wiki override.
- Exercise builder and CLI fixtures for agy → claude, agy → grok and claude → claude-code. Treat missing `roles.supervisor.agent` as effective stored `agy` for `--agent` comparison. Cover absent → claude (drop stored client fields) and absent → agy (retain them) in both builder and CLI fixtures. Verify explicit replacements, target defaults, alias inheritance, full document validation and independent zero-touch precedence.
- Run `tests/delivery-operations-briefs-intake.test.mjs` in the first Node test gate to verify the updated runtimeNames and version assertions in `tests/wiki-oss-pr-lifecycle.mjs`.
- Update `skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md` and `skills/delivery-operations/wiki-delivery-sync/templates/vault-local.md` to document optional `roles:`, `downstream_wikis:` and `hub_wiki:`. Require upgrading all readers before adding these sections. Record the 1.43.0 local-config helper in `skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md`.

Phase 1 leaves this outcome unchecked. Reserve both current specs for separately authorized archive promotion. Publication and integration require separate authority.
