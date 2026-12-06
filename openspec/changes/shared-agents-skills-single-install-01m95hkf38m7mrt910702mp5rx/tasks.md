---
metadata_version: 1
artifact: tasks
change: shared-agents-skills-single-install-01m95hkf38m7mrt910702mp5rx
---
# Tasks

## 1. Goal-First outcome

- [ ] 1.1 Deliver and document one physical install per eligible canonical destination, including Grok reuse of planned portable Claude Code copies, Antigravity's verified version gate and fallback, and Codex detection from its own configuration. Verify explicit package exceptions, preview diagnostics, safe update behavior, package compatibility, and every local gate below before exact-candidate review.

## Goal Contract

**Outcome.** An operator can select Codex, Antigravity, Claude Code, and Grok together and see two portable copies per package when Antigravity meets the 1.5.20 baseline. Codex and Antigravity use the shared directory, while Claude Code and Grok use the Claude directory. Grok keeps its dedicated route for independent installs, and Antigravity keeps its dedicated route on an unverified or older version.

**Scope.** `scripts/install-local-skills.mjs`, `scripts/AGENTS.md`, `docs/openspec-installation.md`, `tests/local-profile-installation.test.mjs`, `tests/native-installation.test.mjs`, the local-installation section of `docs/claude-installation.md`, the local-installation block of `tests/documentation.test.mjs`, and the local-installation Unreleased entry of `CHANGELOG.md` if needed. In `README.md`, update `### Copy every local package to global agent profiles` and the `### Codex`, `### Kilo`, and `### Pi` subsections of `## Advanced: native directory installation` as applicable to the native recipe tests. The OpenSpec delta affects only `local-skill-installation`, with a 45,000-byte promoted-spec ceiling.

**Hard invariants.** Shared support requires evidence, including Antigravity's verified installed version of at least 1.5.20. Preserve selectors and user-home isolation, and detect Codex only from `~/.codex`. Each eligible package has at most one discoverable copy per targeted agent on a clean verified plan. When shared support is verified, use a dedicated directory for that client only for an explicit package declaration. Preflight every selected target, refuse symlink and source overlap, stage complete copies before activation, keep the checkout free of installation writes, and report partial failure and preserved backups. A dry-run writes nothing. Existing copies need explicit update before replacement, with full backups. Report stale off-route copies, require update to proceed, and leave the off-route copies intact. Leave unrelated skills, Hermes provenance, and explicit historical purge safeguards intact. Track no machine-local paths.

**Exclusions.** Sibling #260 work, delivery-operations sections and version pins, package contents, marketplaces, published discovery, starter inventory, client runtime settings, and real profiles are outside scope. OpenCode, Pi, and Kilo gain no first-class selector. This phase excludes production edits, publication, integration, and archive.

**Adaptable assumptions.** The internal list of plan entries, attribution shape, and path normalization may adapt to existing callers and filesystem tests while preserving the observable plan, counts, and boundaries. Scope advisory detection to known standard paths under the chosen home.

**Gates.** Phase 1 requires strict validation of this change, `npm run validate:openspec -- --require-issue`, and `node --test tests/openspec-metadata.test.mjs tests/openspec-references.test.mjs`. Later local implementation repeats those gates and runs the local-profile, native recipe, and documentation tests, `npm test`, `npm run build`, and the repository's packaged wiki checker. In scratch homes, exercise clean combined routing in both client selection orders, Grok-only routing and the update-gated stale Grok copy, Claude Code-only and Grok-only declarations in the same selection, and invalid metadata. Inject Antigravity version results for 1.5.20 or newer, earlier releases, missing executables, and unreadable versions. Verify the reported route in dry-run and live output, plus the absence of Codex detection on an Antigravity-only home after shared installation. Keep coverage for same-destination updates and backups, secondary conflicts, path safety, selector and home boundaries, historical purge, and partial failure. Check package and index parity, complete the assigned security/packaging verification without touching real profiles, and require independent exact-candidate review.

**Authority and stops.** The planning commit is a candidate for Supervisor-led charter-v1 review. Later local execution requires matching Goal-First approval and a separate bounded grant. Stop on unresolved safety, missing evidence, budget exhaustion, or changes to covered scope, invariants, or authority. Keep protected finish and any live profile migration separately authorized.
