---
metadata_version: 1
artifact: tasks
change: shared-agents-skills-single-install-01m95hkf38m7mrt910702mp5rx
---
# Tasks

## 1. Goal-First outcome

- [ ] 1.1 Deliver and document one physical install per eligible canonical destination, with portable and explicitly dedicated routing, preview diagnostics, and safe update behavior. Verify the delta scenarios, existing installer guarantees, package compatibility, and every local gate below before exact-candidate review.

## Goal Contract

**Outcome.** An operator can select Codex, Antigravity, Claude Code, and Grok together, inspect the deduplicated plan, and install each of the nine portable packages once in the shared directory and once in each required dedicated directory. Client-specific exceptions and known discovery conflicts are explicit.

**Scope.** `scripts/install-local-skills.mjs`, `scripts/AGENTS.md`, `docs/openspec-installation.md`, `tests/local-profile-installation.test.mjs`, `tests/native-installation.test.mjs`, the local-installation sections of `README.md` and `docs/claude-installation.md`, the local-installation block of `tests/documentation.test.mjs`, and the local-installation Unreleased entry of `CHANGELOG.md` if needed. The OpenSpec delta affects only `local-skill-installation`, with a 45,000-byte promoted-spec ceiling.

**Hard invariants.** Shared support requires evidence. Keep existing selectors, user-home isolation, and required dedicated destinations. Permit dedicated routing of a shared-capable client only for an explicitly declared package. Preflight every selected target, refuse symlink and source overlap, stage complete copies before activation, keep the checkout free of installation writes, and report partial failure and preserved backups. A dry-run writes nothing. Existing copies need explicit update before replacement, with full backups. Report off-route copies and leave them intact. Leave unrelated skills, Hermes provenance, and explicit historical purge safeguards intact. Track no machine-local paths.

**Exclusions.** Do not edit sibling #260 paths, package contents, marketplaces, published discovery, version pins, starter inventory, client runtime settings, or real profiles. OpenCode, Pi, and Kilo gain no first-class selector. This phase excludes production edits, publication, integration, and archive.

**Adaptable assumptions.** The internal list of plan entries, attribution shape, and path normalization may adapt to existing callers and filesystem tests while preserving the observable plan, counts, and boundaries. Scope advisory detection to known standard paths under the chosen home.

**Gates.** Phase 1 requires strict validation of this change, `npm run validate:openspec -- --require-issue`, and `node --test tests/openspec-metadata.test.mjs tests/openspec-references.test.mjs`. Later local implementation repeats those gates and runs the local-profile, native recipe, and documentation tests, `npm test`, `npm run build`, and the repository's packaged wiki checker. Exercise the clean mixed-client case, same-destination update and backup, valid and invalid exception, stale and secondary conflicts, symlink and source protections, selector and home boundaries, historical purge, and partial failure in scratch homes. Check package and index parity, complete the assigned security/packaging verification without touching real profiles, and require independent exact-candidate review.

**Authority and stops.** The planning commit is a candidate for Supervisor-led charter-v1 review. Later local execution requires matching Goal-First approval and a separate bounded grant. Stop on unresolved safety, missing evidence, budget exhaustion, or changes to covered scope, invariants, or authority. Keep protected finish and any live profile migration separately authorized.
