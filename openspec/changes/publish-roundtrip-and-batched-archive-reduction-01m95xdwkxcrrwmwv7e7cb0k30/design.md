---
metadata_version: 1
artifact: design
change: publish-roundtrip-and-batched-archive-reduction-01m95xdwkxcrrwmwv7e7cb0k30
---
# Design

## Context

The current finish route is per-change. `finish-readiness.mjs` requires committed current-spec promotion and its schema-2 proof admits one byte-preserving move and one pinned receipt. `change-guard.mjs` checks each closure history edge against one change. `protected-finish.mjs` binds a single change and its grant to one closure and replays its receipts. Changing commands or documentation alone cannot make these verifiers accept a multi-change promotion and archive. Preserve their existing default and historical semantics.

Under #242, a nonempty PR diff containing only `openspec/**` can take the fast route if the live classifier proves its base, head, merge parents and eligible paths. The implementation and closure PRs still need the successful aggregate `verify` and applicable Aikido and review evidence. Main-push CI and other event triggers follow their own existing routes. Measure PR feedback independently from those events. The 1–2 minute estimate for archive feedback is a target, pending live measurement.

## Goals / Non-Goals

Target one first push per implementation and one closure PR per eligible complete wave. Keep the Driver's Git and native task custody, fresh independent review, exact-head protection, factual receipts, and acceptance-bound issue closure. Preserve single-change finish, previously pinned policies, grants and receipts, qualified hosted checks, and existing CI routing. Publish no branch, open no PR, close no issue and change no project or profile configuration during planning.

## Decisions

### Complete local review before publication

The Driver commits a clean candidate, runs all approved local gates and obtains a fresh independent read-only review against that SHA. Fix code, spec or guide findings in the local branch and renew gates and review for the resulting head. Settle all findings and verify finish readiness before a normal first `git push` or `gh pr create`. Exact PR-head review, required status readback and verified protected integration apply at merge. Base changes invalidate revision-bound evidence even if approved planning content can be rebound under existing policy.

Push-suppression checklist before every implementation publication:

1. Check whether the candidate is unpublished, or whether the proposed follow-up only changes style, phrasing, or equivalent documentation or spec wording. Complete required pre-publication edits locally. Hold a cosmetic-only post-push edit for later authorized work when it adds no runtime signal and has no bearing on acceptance.
2. Recheck exact diff, base and head, including semantic changes to requirements, user instructions, contract paths, package generation and verifiers. A factual correction or an acceptance, security or scope issue follows the existing bounded finding disposition, with renewed gates and review. If authority or classification is uncertain, stop.
3. Recheck protection, trigger inventory, cost admission and exact publication authority before writing. A hosted-only runner measurement must name the reason it cannot run locally, approved experiment head, events, spend and deadline. Evidence gathered on that experiment cannot qualify a different candidate, and the final candidate still requires independent review and all protection.

### Serialize implementation publication

The Supervisor records the bounded wave's members, dependency order, allowed companion overlaps and separate phase grants. Drivers can prepare and review concurrently. One authorized Driver at a time publishes against a freshly verified `origin/main` after the predecessor lands. Fetch and rebase unpublished dependent and companion branches locally. Reconcile literal version pins and semantic spec overlap from every predecessor, verify that frozen planning and authority still match, and run exact-candidate gates and independent review again after a head change. Publish the exact candidate once and use `Refs #<issue>` on its implementation PR.

Before moving to the next member, reconcile the protected implementation merge, resulting target and applicable gates. Recheck target immediately before publication and protected merge. If the target advances unexpectedly or a published PR becomes behind, stop or resume under the existing exact-head recovery and separate authority. A rerun remains possible when protection or a real finding requires it. A fast-path archive must wait until all implementation merges settle.

### Close one authorized wave

1. After the last implementation merge, pin the fresh common integrated target. Verify each member's exact implementation PR, merged candidate mapping, independent review, gates and stable distinct issue identity. Run and retain each member's required integrated verification at the pinned common target. Verify each merged delta against its committed plan. Previous individual finish authority does not admit a shared closure. One selected closure Driver needs a separate bounded grant naming the repository, base, complete member set, allowable promotion paths and operations, publication and issue effects, required checks and gates, and existing trigger limits. Missing or unsettled member evidence stops closure. Any re-scope takes a new decision.
2. Before implementation publication, preview the native promotion from committed deltas and verify the proposed current-spec result in isolation, using the existing readiness semantics on the preview. For the explicitly adopted wave route, commit the deltas in implementation and reconcile outstanding promotions on the shared closure base in authorized dependency order. Verify already applied requirements without reapplying them. Reconstruct the expected result from the pinned base and merged deltas, preserving unrelated current-spec bytes and approved metadata. Abort on overlapping incompatible requirements, stale or mismatched identities, or out-of-scope paths. Stamp only newly created current specs from committed delta provenance before strict metadata validation. The ordinary route requires completed promotion in the implementation candidate.
3. Use the existing native archive operation in an isolated closure worktree. Once promotions match, use the installed CLI's confirmed no-spec-update archive option for every member, with canonical `openspec/changes/archive/YYYY-MM-DD-<change_id>/` movement. Require exact preexisting file bytes and modes, one independently pinned committed receipt per member and a closed inventory for the whole diff under `openspec/**`. Keep gate/review/checkpoint readbacks in existing authorized evidence custody. Receipts attest to actual per-change integrated evidence and do not claim their own future publication. If the native CLI cannot achieve the exact result, stop.
4. Verify the complete committed closure tree and bounded history edges, including each member's receipt, archive and approved promotion, and the absence of all other edits. Run strict OpenSpec and metadata checks, required exact closure gates including full `npm test` on the actual archived tree, and fresh independent factual review on the exact closure SHA with coverage for every member. A changed base or head requires new evidence. The schema-2 single-change deterministic shortcut does not apply.
5. Under authorized protected publication, open one PR with exactly one `Closes #<issue>` per verified member. Reconcile the complete trigger inventory before publication and merge. Require current exact-head gate and review evidence, passing protected `verify` and applicable Aikido checks, and default-branch targeting so GitHub closes issues on merge. Read back the protected merge, containing target and archive/receipt/spec state for every member and confirm each issue closed through the authorized PR. A failed or ambiguous close leaves acceptance pending. Explicit manual repair requires actual archive acceptance and separate issue-write authority. Resume from the existing batch and authority after readback. Retire only each member's eligible owned workspace after confirmed acceptance, and use that readback in the existing wave recap before any successor.

### Bounded verifier support

Use existing guard modules and authority records. Require explicit adoption in the verified integrated parent and an admitted wave membership before enabling preview-based readiness. This early selection authorizes preview checks only. Bind the closure input to the separately confirmed batch grant, the exact base and closure head, finite ordered member inventory, committed delta provenance, per-member issue/archive/receipt identities and fresh factual review. Derive the exact allowance from those inputs. Reject partial coverage, duplicates, unknown members, path-prefix allowances, unrelated intermediate edits, changed versions of moved records, mismatched base/head, replay under the wrong grant, and closure PRs with extra closing keywords. Review the complete closure, including all claimed promotion results, before issue closure can be authorized. Preserve replay of historical per-change receipts, including waiver and checkbox-child or PR-fix provenance.

Scope helper edits to existing `finish-readiness.mjs` for promotion comparison and wave tree verification, `change-guard.mjs` for explicitly bound multi-change edge/receipt verification, and `protected-finish.mjs` for batch observations and per-member disposition using those checks. Reuse existing receipt and protection primitives and keep the batch code out of the default single-change route. Retain the package's read-only tooling boundaries. If proof cannot be represented without broader custody, unsupported authority or package growth, stop before adoption and return to charter review.

## Scope and budgets

| Area | Exact Phase 2 inventory |
| --- | --- |
| Delivery | `skills/software-development/openspec-delivery/SKILL.md` and existing `references/{integration,operator-workflow,delivery-policy,continuation}.md`, plus the three bounded helper files above. Version `1.23.5` to `1.23.6`. |
| Supervisor | `skills/delivery-operations/release-train-supervisor/SKILL.md` and existing `references/{wave-train,cli-efficiency,driver-safeguards}.md`. Version `1.8.0` to `1.8.1`. |
| Distribution | `.claude-plugin/marketplace.json` bumps `openspec-development` `1.23.5` to `1.23.6` and `delivery-operations` `1.12.0` to `1.12.1`. Reconcile union companion edits with Wave 9A before freeze or re-review any resulting head. |
| Contracts and guides | `AGENTS.md`, `skills/software-development/AGENTS.md`, `skills/delivery-operations/AGENTS.md`, `README.md`, `docs/claude-installation.md`, `docs/openspec-installation.md`, `docs/openspec-workflow.md`, `docs/worker-runtime.md`, `docs/openspec-operator-runbook.md`, `docs/delivery-operations.md`. Preflight mechanical inventories and record literal version-pin or workflow impact per path. |
| Tests | `tests/documentation.test.mjs`, `tests/delivery-operations.test.mjs`, `tests/delivery-preflight.test.mjs` for bounded guard coverage, `tests/claude-packaging.test.mjs` and `tests/well-known-skills.test.mjs` for versions, bundle and exact inventory. Execute existing metadata/reference and CI classification tests. |
| OpenSpec | Both change-local deltas and their current specs through the authorized promotion route. Keep native metadata and immutable archival evidence. |

- Keep Delivery at exactly 49 files and Supervisor at its existing 19 files under the 50-file ceiling. The package inventory test must continue to pass without allowing new files.
- Keep scripts at or below 55,000 bytes and `change-guard.mjs` at or below 50,000. At the plan base, `finish-readiness.mjs` is 49,122 bytes, `protected-finish.mjs` is 54,347, and `change-guard.mjs` is 48,319. Keep orchestration changes small, prefer reusable checks in the existing module with headroom, and measure final files before freeze and on the final candidate.
- `tests/delivery-preflight.test.mjs` caps current Markdown specs at 45,000 bytes. Supervisor is already at 44,972 bytes. Compact the existing Operator wave decision wording in the delta while retaining every choice, overlap and authority behavior. Keep the wave requirement short and check the actual native promotion result under the cap, preserving all other requirements. Protected finish starts at 11,894 bytes.
- Keep `skills/autonomous-ai-agents/`, `.github/workflows/ci.yml`, `tests/implementer-runtime.test.mjs`, `tests/ci-supply-chain.test.mjs` and `docs/claude-reviewer.md` outside edit scope.

## Verification and rollout

Use local fixtures to show that a two-member wave with an existing and a new capability qualifies, that every member contributes its own receipt and archive, and that broken paths, duplicates, stale heads, unrelated history, partial receipts, unverified triggers and missing authority fail closed. Cover a rebase before first push, a suppressed cosmetic push, a separately authorized hosted-only measurement, a post-publication target advance, uncertain writes, and unchanged legacy replay. Distinguish the existing fast-path route from the required full local closure suite.

Use strict OpenSpec, metadata and references, targeted procedure and guard tests, full `npm test`, `npm run build` and package size/inventory checks. Run trusted Hermes parity with the repository's `test:security` gate and require `verdict: safe` and `addedFindings: 0`. Preserve the existing native CI inventory on all three platforms. Treat hosted verification, actual PR publication, merge, issue closeout and runtime timing as separately authorized evidence. Phase 1 stops at the validated local planning commit for charter-v1 review.
