---
metadata_version: 1
artifact: design
change: openspec-delivery-foreign-upstream-contribution-custody-01m9qx5s2sd9zjtj9r0a2egkpq
---

## Context

The external guard currently hashes the original code parent into planDigest. Its integrated phase walks from reviewed head to target, checks scope and requires the same whole tree. That is correct for operator custody. A foreign maintainer can instead integrate the same work in different commits and unrelated upstream files can advance. Git alone cannot identify the PR or prove independent review.

## Goals / Non-Goals

Support portable evidence from initial submission through renewal and verified store closeout. Keep GitHub observation, authorization, publication and wiki writes with their existing owners. No automatic rebase, polling, merge, issue creation, closure PR or release.

## Decisions

### Select once and check on every route

Use `delivery-cli.mjs COMMAND --input FILE --integration-mode external-upstream --openspec-store STORE --store-target REF` and add `--store-plan SHA` after planning. Support the same mode flag in change-guard planning-worktree, planning, candidate, review and receipt parsing. Map to integrationMode in JSON and APIs. Reject duplicate flags, conflicting aliases, unknown values, unsupported operations, mixed evidence schemas and foreign-only fields on operator inputs before dispatch. Omission selects operator even during replay. Do not infer mode from a PR, a missing issue or a receipt.

Keep existing two-root topology, clean checkout, store policy, committed storeId, single-parent plan, canonical inventory, task and promotion checks. Add the foreign branch beside the current externalSnapshot and externalFinish paths. Preserve existing in-repo and operator verification, including checkCodeRange, mandatory issueUrl, head ancestry and exactTree checks. Never expose allowIssueAbsent as a caller-controlled bypass.

Use the existing proposal, preflight and freeze commands with repo, change, storeParentSha, base, upstreamRepository, upstreamBranch and issue in the input. Verify the distinct fork and configured upstream identities against retained project observations. Require proposal github_issue to exist and equal issue, a canonical HTTPS GitHub issue URL or explicit JSON null in this mode alone. Map issue to issueUrl for internal evidence checks after validating mode and roots. Keep this distribution's metadata checker and --require-issue policy unchanged. Downstream stores admitting null use the mode-aware delivery metadata check. No prospective PR metadata in the plan.

Define H as lowercase SHA-256 of UTF-8 stableJson for objects and of exact bytes for retained files. Recompute the existing external digest D with the original base, store parent, change, storeId, storePlanSha, goal digest and inventory digest. Foreign planDigest = H({schemaVersion:1,integrationMode,upstreamRepository,upstreamBranch,issue,originalCodeParentSha,externalDigest:D}). Retain the approved tuple independently. Reconstruct D only from the original base on renewal and replay. Use the current submission pair for scope, review and gates. A changed plan, policy, scope, upstream identity or issue requires refreeze and approval.

### Portable records and trust

All records below have closed key sets. Reject duplicate JSON keys, missing or extra fields, invalid UTF-8, unbounded inputs and unknown versions. Use full lowercase 40-hex commit and tree IDs, 64-hex SHA-256 pins, positive decimal PR numbers without leading zeroes, validated Git branch names and owner/repo slugs. Require literal https://github.com/OWNER/REPO/pull/N for upstreamPrUrl, exact configured spelling and byte equality with integrationReference. Reject credentials, ports, escapes, dot segments, suffixes, query and fragment. Never normalize a different PR into a match.

The following notation lists required fields. A Ref is {sha256,bytes} with a positive integer byte length. Resolve it from a separately supplied bounded evidence directory by digest only. Verify regular files, containment, length and hash before parsing. Portable JSON contains no host paths in keys, values, arguments or nested evidence. Reject absolute POSIX, drive, UNC and file URI paths on every host. Keep private raw captures outside portable JSON. Use existing lossless path-free representations and retain their original byte hashes. Reject unverifiable redactions. Use strict canonical JSON plus one LF for stored records, capped at 1 MiB per record. Hash the stored bytes for Refs.

- Submission = {schemaVersion:1,stage:"contributed",integrationMode:"external-upstream",change,originalCodeParentSha,codeParentSha,codeHeadSha,codeTreeSha,storeId,storeParentSha,storePlanSha,planDigest,upstreamRepository,upstreamBranch,upstreamPrUrl,issue,observation,gateEvidence,reviewEvidence,lineage}.
- observation is a Ref to {upstreamPrUrl,baseBranch,baseSha,headSha,state:"OPEN",draft:false,requiredChecks,observedAt}. Use UTC timestamps and ordered unique {name,headSha,status} check rows with status PASS, PENDING, ACTION_REQUIRED or FAIL. Require fresh independently retained readback for the operation, complete required-check inventory and matching PR head, branch and upstream tip. Reject FAIL and unknown evidence. Pending maintainer action alone permits handoff.
- gateEvidence is an ordered nonempty array of {argv,commit,tree,exitCode:0,run} with run a Ref to retained gate capture proof. Match every approved argv exactly once in order, validate the original capture and outputs against change, goal-first, store plan, digest, commit and tree. Require clean detached execution evidence for integrated gates. Never trust exitCode alone.
- reviewEvidence is {base,head,tree,planDigest,verdict:"pass",handoff} with handoff a Ref to independently accepted read-only worktree review evidence. Replay the pinned verifier result, reviewer independence, exact range, session and zero unresolved findings. Reject self-review, reused sessions and stale verdicts.
- lineage is null initially, otherwise {previous,reason} with previous a Ref to the preceding submission and reason upstream-advance or feedback. Resolve the entire acyclic chain to its original seal. Require an independently retained latest Ref and original approval from the authorized writer. Hash equality alone authenticates neither GitHub nor a reviewer.

### Submission and renewal

`contribute` takes the freeze selectors, planDigest, codeParentSha, codeHeadSha, upstreamPrUrl, observation, gateEvidence, reviewEvidence and local evidence directory. Require the initial pair to start at originalCodeParentSha. Verify the product is clean at the head, compute its tree and inspect every commit in the nonempty parent..head range. Use safe NUL-delimited paths, no rename folding, all relevant parent edges and case-insensitive component checks for openspec, .openspec.yaml, AGENTS.md and _meta. Reject additions, deletions, edits, mode changes, either rename endpoint and transient violations outside scope or touching forbidden paths. Inherited untouched files are allowed. Validate Git topology without replacements, grafts, lazy fetch or missing objects.

Return the canonical checkpoint and its digest for atomic create-only retention by the authorized writer. Stop at contributed. This does not imply publish-ready, release.state published or shipped. The wiki writer separately checks lane policy.

`renew-contribution` also requires previous and reason. Verify the pinned predecessor chain, same store, plan, issue and PR, refreshed observed upstream base descending from or equal to the prior base and new head descended from that tip. Feedback may keep the base. Reject unchanged heads, rewritten upstream history without reassessment and stale captures. Re-run scope and require fresh full gates and independent review. Append only after successful verification and compare the latest pin before advancing it. Preserve the predecessor on failure. Historical replay uses the retained observation at each handoff, never today's branch tip.

### Foreign finish and receipt replay

Use `archive-change` for pre-archive verification and authorized store promotion, then `finish` with storeArchiveSha for receipt creation. Require target = verified, submission (latest Ref), integrationStrategy, integrated, verified, integrationReference, upstreamPrUrl, mergeEvidence and integratedGates alongside the frozen selectors and issue. Replay via finish with receipt and receiptSha256 or change-guard receipt with the committed receipt path and same pins. Reject conflicting caller and retained values.

- mergeEvidence is a Ref to a separately trusted observation {upstreamPrUrl,baseBranch,headSha,state:"MERGED",integrationStrategy,integrationBase,integrated,verified,observedAt}. Require matching reviewed head, upstream branch and strategy. Verify integrated is an ancestor of verified, including equality. A supplied URL and an arbitrary reachable SHA are insufficient.
- For merge require integrated parents [integrationBase,codeHeadSha]. For squash require one parent integrationBase. For rebase walk a nonempty single-parent series back to integrationBase. Require the submitted base to precede or equal integrationBase. Inspect the first-parent landing diff for merge and each landed commit for squash or rebase. Reject forbidden paths throughout. Check net changed paths, modes and postimage blobs including deletions against the submitted delta, ignoring unrelated upstream files outside that delta. Stop on ambiguous boundaries or maintainer edits for renewed review. Do not require head ancestry for squash or rebase or whole-tree equality in this route.
- Require the complete approved gate list as integratedGates in the gateEvidence format at verified and its actual tree. Check detached HEAD and cleanliness before and after execution. Replay retained proof without executing commands. Recheck completed native tasks, task-only child, single archive edge, exact relocation, approved promotions and store target ancestry.
- Receipt = {schemaVersion:2,integrationMode:"external-upstream",change,issue,upstreamPrUrl,integrationReference,integrationStrategy,codeParentSha,codeHeadSha,codeTreeSha,submission,mergeEvidence,integrated,verified,integratedGates,storeId,storeParentSha,storePlanSha,storeArchiveSha,planDigest}. Dispatch by explicit mode and schema together, separate from direct-edit schema 2. Require the existing receipt-only child of the archive at evidence/receipt.json inside the relocated change. Compare committed bytes, retained SHA, reconstructed fields and every referenced proof offline in relocated roots. No network fallback.

## Risks / Trade-offs

Full renewal costs another review but avoids ambiguous delta lineage. Exact postimages can reject legitimate conflict resolutions. Obtain a fresh reviewed submission instead of silently accepting differences. Missing historical objects or trusted observations block replay. Keep the product commits and portable proof bundle with the receipt.

| Synthetic mutation | Required result |
| --- | --- |
| Missing mode, single root, conflicting selector or issue substitution | Reject foreign operation before mutation |
| PR redirect, stale base or head, failed check, predecessor rollback or cycle | Preserve previous contributed pin |
| Hidden forbidden path, out-of-scope intermediate edit or altered task bytes | Reject candidate or renewal |
| Wrong strategy, unrelated landing, partial rebase or non-containing target | Block archive |
| Gate omission, altered output, dirty checkout, forged review or local path | Reject creation and replay |
| Swapped store, plan, archive, receipt child or recomputed untrusted seal | Fail offline verification |
| Legacy operator squash, target drift or null required issue | Retain existing rejection |

## Migration Plan

Ship additive opt-in behavior and synchronized tutorials with 1.29.0. Exercise both CLI and API boundaries using local synthetic repositories, moved offline bundles, fast-moving targets and historical operator fixtures. No conversion of old receipts. To roll back, stop new foreign submissions and retain the compatible verifier and all evidence for existing ones.

Prefer the existing 45 files. Allocate up to 2,500 added bytes in change-guard (42,923 baseline), 11,000 in external-verification (32,362), 8,000 in protected-finish (34,962), 7,000 in delivery-evaluation (32,296), 5,000 in delivery-cli (34,212) and 4,000 in records-maintenance (30,978). Check actual bytes after editing. If needed use one dedicated helper and update inventory tests, never exceed 46 files. Keep change-guard below 46,000 bytes, observe script warnings at 46,000 and fail above 50,000. Use two spaces without line packing. Move detail to existing references to offset SKILL.md additions within 30,154 bytes. Ratchet any shrink exactly in the root contract, checker and test. Preserve root byte budget and leave openspec-integration untouched.
