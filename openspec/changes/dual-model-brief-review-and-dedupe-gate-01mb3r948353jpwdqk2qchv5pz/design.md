---
metadata_version: 1
artifact: design
change: dual-model-brief-review-and-dedupe-gate-01mb3r948353jpwdqk2qchv5pz
---
# Design

## Context

The current policy exposes a required flag. Promotion calls briefReviewProblem directly, while wave-plan looks for brief_review_missing or brief_review_stale in overlap conflicts. Grooming uses the same predicate for audit and detects stale Next dependency edits. The intake tuple currently excludes four operator fields. The five content fields deliberately omit review metadata, so a review hash cannot detect a concurrent review write.

## Goals / Non-Goals

Make two independent decisions observable and enforceable across all readers. Retain the single-review format and rubric validation. Keep duplicate detection offline and advisory. The wiki does not authenticate a model provider, run models or grant scheduling authority.

## Decisions

### Share policy and diagnostics

Keep required true for both enforcing modes and add an explicit dual discriminator in wiki-review-gates.mjs. Reject unknown values. Use a single evaluator returning a compatibility code and field-specific reason. Keep briefReviewProblem as the code adapter for unchanged callers. Give reviewHint dual guidance naming both mandatory family fields, the hash command and rubric. Surface detailed reasons in wiki-check, audit and record output. Preserve stale for valid records with digest drift and missing for incomplete, malformed or conflicting evidence. Recheck Next dependency changes before writing.

Read the two fixed prefixes and five suffixes described by the delta. Extend brief-scalar checks across all lanes. Reject repeated review keys before parsing can collapse them, including inline collections disguised as text. Retain the existing reviewer and calendar checks. In dual mode reject composite reviewer lists and require a single family identifier per slot using letters, digits and internal dot, underscore or hyphen separators. Reject control, format and line separator characters before comparison. Compare each dimension separately after NFKC, trim, whitespace collapse and locale-independent lowercase. A combined legacy signature never supplies a second slot.

### Bind decisions to content and writes to bytes

Register brief-review-record in lib.mjs wikiSubcommands and document options and examples in wiki-help.mjs. Dispatch beside brief-review-hash in wiki.mjs. Pass validated lookup and lock helpers into the recorder to avoid a reverse import into wiki-briefs.mjs. Reject extra positionals, repeated or unknown flags. Proposed inputs are --project, --change-id, --slot 1 or 2, --status, --by, --at, --family, --review-sha and --expected-sha with optional --root, --json and --dry-run. Require family under dual. Accept approved, changes_requested, rejected and revoked. Permit recording a first slot while the other is incomplete or stale. Report remaining failures without moving the brief.

Resolve one active brief within the selected vault. Validate project, filename, lane and ID against the snapshot, rejecting unsafe links, ambiguous claims and nonregular files. Compare --review-sha to briefReviewDigest and --expected-sha to SHA-256 of every source byte. Never infer the reviewed digest from a newer file. Patch only the selected keys with escaped scalars, retain comments, line endings and body, then reparse and verify the resulting fields and unchanged digest. Preview returns the proposed changes and eligibility without a lock or filesystem writes.

For apply, serialize cooperating writers with withBriefLock, repeat lookup and validation inside the lock and use atomicWrite with snapshot and path rechecks before every replacement attempt. Abort on identity or byte drift and clean owned temporary files on failure. Return the resulting full-file hash for the next writer. A rename alone cannot serialize simultaneous writers. External editors ignoring the lock can still race the final filesystem operation.

### Keep contributor evidence separate

Share the reserved field set between wiki-contribution-intake.mjs and wiki-check.mjs. Reject supplied review keys at the untrusted source boundary before projection, including partial and empty records. Distinguish original contributor evidence from operator-maintained metadata on an admitted brief. Exclude exactly the ten operator fields from the stable admission tuple, keeping the body, scope, evidence, decision and revocation checks intact. Test both forged source metadata and a legitimate two-slot refresh followed by substantive drift.

### Explain Later pairs

Extend wiki-brief-grooming.mjs signals for dual projects. Keep advisory findings separate from ranked row problems. Warn on explicit directory prefixes and ancestor scopes observed across briefs. Annotate only exact shared paths declared in the project parallel_companions playbook. Preserve every overlap and intersect explicit scope_specs separately, ignoring the none sentinel. Never treat a companion as permission to discard a descendant conflict.

For each verified Later pair, tokenize normalized titles and Goal prose, remove template boilerplate and compare unique terms. Start with at least three shared terms and Jaccard similarity of 0.6 or higher. Emit ordered IDs, score and shared terms in text and JSON. Test repeated runs, similar goals with disjoint paths and unrelated goals sharing only companions. Keep shipped supersession signals and existing audit ordering intact.

## Risks / Trade-offs

- Labels can be misreported and lexical similarity can miss paraphrases. Explain these limits in brief-custody.md and CLI help. Human reviewers decide whether to consolidate.
- Upgrade readers before opting in. Re-review legacy combined signatures independently. Retain fail-closed behavior on older readers. Any policy rollback requires an explicit project decision.
- Keep wiki-briefs.mjs at its existing 899 lines. Check both byte and line limits especially for wiki.mjs and wiki-help.mjs. Use existing modules and verify the 60-file ceiling.
- Bump wiki-delivery-sync, its CLI, scaffold version and delivery-operations plugin together. Add tests/wiki-oss-pr-lifecycle.mjs to the root wiki mechanical companion list and update its line 231 upgrade assertion from 1.45.0 with bootstrap and other current pins. Preserve historical fixture inputs. Synchronize release notes, README, install and workflow guides and rerun packaging and documentation checks.
