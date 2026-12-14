---
metadata_version: 1
artifact: design
change: fix-companion-preflight-scaffold-mismatch-01m9ttge313gmakag77v70fk79
---

## Context

At `a95955d0`, `companionDeclaration` validates the entire integrated marker before selecting overlapping scopes. Removing the wiki entry would discard the repository's declared ownership. Changing approval or freeze policy would leave the parser mismatch in place. The existing Mechanical companion preflight requirement owns this behavior.

## Goals / Non-Goals

Restore discovery for the wiki and other packages. Preserve explicit scope and all proof requirements. Keep scaffold behavior, assertion matching, review policy and the declaration format unchanged.

## Decisions

1. In `delivery-preflight.mjs`, keep validating every entry. Require a safe repository-relative path with forward slashes and no empty, dot or parent segments. Reject backslash aliases and the reserved change tree. For paths under `skills/`, require the exact declaring package followed by a slash and a descendant. This excludes sibling names sharing a prefix. Preserve declaration bounds, uniqueness, scope selection and literal Git reads of mode 100644 blobs.
2. Keep declaration discovery separate from verification. The wiki starter can run without `SKILL.md` and embeds `skillVersion`. Because `scaffold.mjs` lacks the term `wiki-delivery-sync`, `discoverMechanicalCompanions` includes the script in the package path list without generating an exact assertion. Without that proof, `verifyMechanicalCompanions` continues to reject any mechanical edit to `scaffold.mjs`. Test both outcomes. Preserve parent hashes, exact changed lines, owner-specific version and count substitutions and catalog checks.
3. Guard against circular proof. Verification reads the old and new versions from the owner's `SKILL.md`. A version line near the skill name could therefore supply its own allowed substitution. At discovery, `companionDeclaration` rejects the owner's canonical `${skill}/SKILL.md` as a companion before scope filtering. Test this with a synthetic declaration outside the requested scope. Explicitly scoped version updates remain available. No scaffold or installed-profile write is required.
4. In `tests/delivery-preflight.test.mjs`, read the real tracked marker and selected files from Git, exercising both wiki and unrelated scopes. Use isolated commits for valid internal mechanical substitutions, script logic edits, self-authorization, sibling and prefix collisions, change paths, traversal, missing files, trees and symlink modes. Use Git index fixtures for links on Windows. Retain the existing external companion tests.
5. Update current pins and add release notes for 1.29.1. Check escaped test patterns and manifest parity as well as literal versions. Preserve historical notes, package counts and optional versions. Change documentation and delivery integration tests only where affected. Run the complete Goal Contract gates after final edits.

## Risks / Trade-offs

A successful path lookup alone cannot prove a safe edit. Verify a positive substitution and negative edits against the same parent. Compare byte counts with the parent after version substitutions. Stop if parity requires wider scope or relaxed safeguards. A local rollback reverts the parser, tests and synchronized pins together and restores the original discovery limitation.
