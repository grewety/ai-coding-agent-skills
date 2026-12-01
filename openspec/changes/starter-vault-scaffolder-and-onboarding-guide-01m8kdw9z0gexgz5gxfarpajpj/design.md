---
metadata_version: 1
artifact: design
change: starter-vault-scaffolder-and-onboarding-guide-01m8kdw9z0gexgz5gxfarpajpj
---
# Design

## Context

The current skill ships templates and delegates CLI operation to an adopter; the live wiki prototype supplies a working CLI, checker, hook and existing link and rename handling. Its assumptions and local references must be adapted before it is portable. The integrated prerequisite provides Dataview lanes and handover templates. See the proposal and delta for the outcome.

## Goals / Non-Goals

Use one package as the runtime and starter source, keep existing vaults safe, and test observable behavior on isolated fixtures. Do not copy real wiki state, install profiles, make an optional review host mandatory, or introduce a second task tracker.

## Decisions

- Adapt the prototype into package-supported `scripts/` and portable assets, with provenance and no private data. The build invokes the same scaffolding logic in scratch for a deterministic ZIP; a second maintained template repository would drift. Package the hook in a supported directory and install it into `.githooks` during init because distribution rejects arbitrary hidden package paths.
- Separate planning from mutation: enumerate exact operations and conflicts, reject symlink traversal and unsafe identities, check ignored and untracked private notes, then require per-root confirmation for existing files. Dry-run has no side effects including Git config. Target repo onboarding is a separately approved preview. Offline optional checks report pending rather than blocking local creation or fabricating reconciliation.
- Keep upgrades scoped to generated runtime and adapter files with collision preview and explicit approval; never replace user project, decision, log or local binding data. Fail closed on ambiguous ownership or interrupted operations. Portable path parsing is explicit per platform; bounded rename retries do not mask other failures.
- Use standard relative Markdown links for static navigation, preserve identity wikilinks and validate both. Introductions stay under 250 words; simple diagrams link to deeper guides. Tier 1, 2 and 3 prompts explicitly describe side effects and independent authority.
- Preserve existing integration policies. Goal-First applies to this reversible local outcome; exact approval and a separate bounded local grant precede execution. The orchestrator owns Git and task state; an independent read-only reviewer evaluates the exact candidate. Existing contracts and shared documentation paths in the brief are declared contract paths where applicable. Exclude `tests/documentation.test.mjs` and the `openspec-delivery`, `autonomous-implementation-review`, and `release-train-supervisor` skill packages assigned to the parallel driver.

## Risks / Trade-offs

- Prototype coupling or unsupported paths → inventory imports, hooks, adapters and all package dependencies; exercise extracted artifacts in scratch.
- Existing vault loss or private path disclosure → preview, confirmation, no symlink traversal, ignore/tracked checks and negative fixtures; stop on ambiguity.
- Platform simulation cannot prove actual Windows/macOS filesystem behavior → include platform-specific unit cases and report actual host coverage honestly.
- Concurrent documentation changes → reconcile shared files and capability semantics before integration; preserve the other driver's exclusive files.

## Verification and authority

Capture `npm test`, `npm run build`, `openspec validate --all --strict`, and `npm run validate:openspec -- --require-issue` as repo-relative gates. Run opengrep and skills-guard baseline comparisons separately as retained sidecars. Add scratch init and two-project tests, dry-run/idempotency and conflict checks, platform hygiene and ZIP parity; check all affected installation inventories and version bumps. Local execution does not authorize push, PR, publication, profile installation or target-repository changes. Integrated and release probes require their own authority.

## Migration Plan

New users initialize a clean vault; existing users preview and explicitly approve a scoped upgrade after preserving their content. Roll back using their own verified backup; no automatic deletion or migration of live wiki data is authorized. The prototype remains a reference until separately migrated.
