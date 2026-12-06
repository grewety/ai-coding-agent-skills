---
metadata_version: 1
artifact: design
change: publish-roundtrip-and-batched-archive-reduction-01m95xdwkxcrrwmwv7e7cb0k30
---
# Design

## Context

The existing two-PR finish route for one change uses `finish-readiness.mjs`, `change-guard.mjs`, `protected-finish.mjs` and the `review-candidate.mjs` `relocatedPlan` route. Each continues to enforce its existing single-change checks and replay its historical evidence. The Supervisor workflow uses a separately governed procedure for a wave of two or more merged implementation PRs. It does not submit a wave as a single-change finish request or claim that a single-change guard accepted a batch.

Under #242, a nonempty PR diff containing only `openspec/**` can take the fast route if the live classifier proves its base, head, merge parents and eligible paths. The implementation and closure PRs still need the successful aggregate `verify` and applicable Aikido and review evidence. Main-push CI and other event triggers follow their own existing routes. Measure PR feedback independently from those events. The 1–2 minute estimate for archive feedback is a target, pending live measurement.

## Goals / Non-Goals

Target one first push per implementation and one closure PR per eligible complete wave. Keep the Driver's Git and native task custody, fresh independent review, exact-head protection, factual receipts, and acceptance-bound issue closure. Preserve single-change finish, previously pinned policies, grants and receipts, qualified hosted checks, and existing CI routing. Publish no branch, open no PR, close no issue and change no project or profile configuration during planning.

## Decisions

### Complete local review before publication

The Driver commits a clean candidate, runs all approved local gates and obtains a fresh independent read-only review against that SHA. Fix code, spec or guide findings in the local branch and renew gates and review for the resulting head. Settle all findings before a normal first `git push` or `gh pr create`. The single-change route retains its finish-readiness gate. The separately authorized wave implementation route records its exact reviewed and gated candidate, complete native tasks and committed deltas for deferred promotion. Use the ordinary exact-candidate review route for the actual implementation head when promotion is deferred. Native task completion admission retains its promotion prerequisite. Exact PR-head review, required status readback and verified protected integration apply at merge. Base changes invalidate revision-bound evidence even if approved planning content can be rebound under existing policy.

Push-suppression checklist before every implementation publication:

1. Check whether the candidate is unpublished, or whether the proposed follow-up only changes style, phrasing, or equivalent documentation or spec wording. Complete required pre-publication edits locally. Hold a cosmetic-only post-push edit for later authorized work when it adds no runtime signal and has no bearing on acceptance.
2. Recheck exact diff, base and head, including semantic changes to requirements, user instructions, contract paths, package generation and verifiers. A factual correction or an acceptance, security or scope issue follows the existing bounded finding disposition, with renewed gates and review. If authority or classification is uncertain, stop.
3. Recheck protection, trigger inventory, cost admission and exact publication authority before writing. A hosted-only runner measurement must name the reason it cannot run locally, approved experiment head, events, spend and deadline. Evidence gathered on that experiment cannot qualify a different candidate, and the final candidate still requires independent review and all protection.

### Serialize implementation publication

The Supervisor records the bounded wave's members, dependency order, allowed companion overlaps and separate phase grants. Drivers can prepare and review concurrently. One authorized Driver at a time publishes against a freshly verified `origin/main` after the predecessor lands. Fetch and rebase unpublished dependent and companion branches locally. Reconcile literal version pins and semantic spec overlap from every predecessor, verify that frozen planning and authority still match, and run exact-candidate gates and independent review again after a head change. Publish the exact candidate once and use `Refs #<issue>` on its implementation PR.

Before moving to the next member, reconcile the protected implementation merge, resulting target and applicable gates. Recheck target immediately before publication and protected merge. If the target advances unexpectedly or a published PR becomes behind, stop or resume under the existing exact-head recovery and separate authority. A rerun remains possible when protection or a real finding requires it. A fast-path archive must wait until all implementation merges settle.

### Close one authorized wave

1. Select the Supervisor procedure only with explicit adoption under the verified integrated parent, an admitted wave of at least two members and protected implementation authority naming the allowed deferral. Implementation PRs use `Refs #<issue>` and defer native archive, spec promotion and issue closure. After the last protected implementation merge to `main`, pin the fresh common integrated base. Reconcile each merged PR and exact reviewed head, approved plan and committed delta, integrated gate runs and distinct issue. A separate bounded closure grant names the repository, base, ordered member inventory, promotion scope, publication and issue effects, required gates and trigger limits. Missing or unsettled evidence stops closure. Any change in batch membership requires a new decision.
2. In the isolated closure worktree, use `openspec archive <id> --yes` for each verified member in dependency order, applying the merged deltas and moving their native records to the canonical dated archive paths. Confirm completed native tasks before running the command. Reconcile overlapping requirements against the pinned base and authorized deltas before applying them. Verify already correct content and stop on incompatibility, identity drift or an unrelated change. Keep the shared base at `HEAD` while applying and stamping each member, so the existing `stamp-promoted-specs` guard can read that member's committed active deltas and stamp new current-spec identities before strict metadata validation. Retain the original bytes and modes of every moved record and add one independently pinned factual integration receipt per member. Seal evidence in existing approved custody. On partial failure, reconcile the scratch tree and build the complete candidate again before any publication.
3. Confirm that the complete closure diff and history are strictly within `openspec/**` and limited to the exact approved promotions, archive moves and receipt additions. On the exact committed closure SHA run `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue`, `npm test`, `npm run build` and any other required closure gates. Obtain fresh independent read-only Direct-CLI worktree review of that exact SHA. Bind the approved read-only session to the pinned base and head and require factual coverage of every member's archived records, receipt and promotion against the original integrated evidence. Record the session, custody, scope, findings and readback. The wave review uses the worktree and whole batch, with the single-change `relocatedPlan` shortcut reserved for its existing route. If a qualified worktree review cannot cover the full batch, stop. A changed base or head requires new gates and review.
4. Open one authorized protected PR with a factual `Refs #<issue>` line per verified issue. Verify the PR body and closure commits contain no closing keywords. Reconcile the complete live trigger inventory before publication and merge and require passing `verify`, applicable Aikido and review checks on the exact head. Read back the default-branch merge, containing target and every member's promoted spec result, archive and receipt before any issue write. Then use `gh issue close` for each verified issue in the repository named by the closure grant and read back its closed disposition. If acceptance evidence or an issue result is ambiguous or incomplete, retain pending acceptance and reconcile the original batch before retrying any write. Retire only eligible owned workspaces after acceptance and retain the evidence in the wave recap before any successor.

### Single-PR closeout audit

Archiving inside each implementation PR was considered and rejected for parallel waves. Concurrent edits under `openspec/specs/**` can conflict, and implementation PRs with runtime changes still take the full three-OS verification path, typically estimated at 20–30 minutes. Creating the archive after merge preserves `propose-to-finish-ready` provenance and lets factual receipts name actual integrated verification. One batch archive for at least two merged PRs targets #242's estimated 1–2 minute fast path while retaining protected checks. A wave of one uses the existing two-PR route.

## Scope and budgets

| Area | Exact Phase 2 inventory |
| --- | --- |
| Delivery | `skills/software-development/openspec-delivery/SKILL.md` and existing `references/{integration,operator-workflow,delivery-policy,continuation}.md`. Version `1.23.5` to `1.23.6`. |
| Supervisor | `skills/delivery-operations/release-train-supervisor/SKILL.md` and existing `references/{wave-train,cli-efficiency,driver-safeguards}.md`. Version `1.8.0` to `1.8.1`. |
| Distribution | `.claude-plugin/marketplace.json` bumps `openspec-development` `1.23.5` to `1.23.6` and `delivery-operations` `1.12.0` to `1.12.1`. Reconcile union companion edits with Wave 9A before freeze or re-review any resulting head. |
| Workflow guides | `docs/delivery-operations.md` and `docs/openspec-workflow.md`. |
| Tests | `tests/documentation.test.mjs` and `tests/delivery-operations.test.mjs` for procedure coverage. `tests/claude-packaging.test.mjs` and `tests/well-known-skills.test.mjs` for mechanical version and inventory pins. |
| Other version companions | `README.md`, `docs/claude-installation.md`, `docs/openspec-installation.md` and `docs/worker-runtime.md`. Root `AGENTS.md` and `docs/openspec-operator-runbook.md` are companion preflight inputs, with edits conditional on a required change in a packaging assertion or actual version pin. The current pin check requires no edits to either. |
| OpenSpec | Both change-local deltas and their current specs through the authorized promotion route. Keep native metadata and immutable archival evidence. |

- Keep Delivery at exactly 49 files and Supervisor at its existing 19 files under the 50-file ceiling. The package inventory test must continue to pass without allowing new files.
- Keep scripts at or below 55,000 bytes and `change-guard.mjs` at or below 50,000. The existing `protected-finish.mjs` has 653 bytes of headroom and `change-guard.mjs` has 1,681. The wave route is procedural and preserves all script bytes, including `finish-readiness.mjs`, `protected-finish.mjs`, `change-guard.mjs` and `review-inputs.mjs`.
- `tests/delivery-preflight.test.mjs` caps current Markdown specs at 45,000 bytes. Supervisor is already at 44,972 bytes. Compact the existing Operator wave decision wording in the delta while retaining every choice, overlap and authority behavior. Keep the wave requirement short and check the actual native promotion result under the cap, preserving all other requirements. Protected finish starts at 11,894 bytes.
- Keep `skills/autonomous-ai-agents/`, `.github/workflows/ci.yml`, `tests/delivery-preflight.test.mjs`, `tests/implementer-runtime.test.mjs`, `tests/ci-supply-chain.test.mjs`, `docs/claude-reviewer.md` and `openspec/specs/openspec-integration/spec.md` outside edit scope.

## Verification and rollout

Use local fixtures and documentation checks for a two-member wave with an existing and a new capability. Exercise per-member receipt and archive coverage and stops on broken paths, duplicate members, stale heads, unrelated history, partial receipts, unverified triggers and missing authority. Cover a rebase before first push, a suppressed cosmetic push, a separately authorized hosted-only measurement, a post-publication target advance and uncertain writes. Run existing legacy replay tests as regression evidence. The full local closure suite applies even when the hosted PR qualifies for the fast path.

Use strict OpenSpec, metadata and references, targeted procedure and guard tests, full `npm test`, `npm run build` and package size/inventory checks. Run trusted Hermes parity with the repository's `test:security` gate and require `verdict: safe` and `addedFindings: 0`. Preserve the existing native CI inventory on all three platforms. Treat hosted verification, actual PR publication, merge, issue closeout and runtime timing as separately authorized evidence. Phase 1 stops at the validated local planning commit for charter-v1 review.
