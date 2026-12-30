---
metadata_version: 1
artifact: design
change: supervisor-stage-context-compiler-01mb33xj0nya4gry5gmpxapdz0
---
# Design

## Context

`renderRecap` caps Markdown and `renderView` formats records for people. Neither output preserves section boundaries reliably. Existing reconciliation inventories projects before filtering by owner or change. Reusing the final messages could expose unrelated work. The runtime has separate script and ownership lists that feed scaffold and upgrade.

## Goals / Non-Goals

Provide a compact first read that tells a Supervisor what still needs inspection. Existing mandatory reads, live provider verification, pause checks and independent approvals remain in force. The wiki can document this entry point. Changing the separate Supervisor's startup instructions falls outside this scope.

## Decisions

### Select before rendering

Register context in lib.mjs, wiki.mjs and wiki-help.mjs. Require `--project` with no implicit default, one supported `--stage` and `--json`. Show `--project <name|all>` in every usage guide. Reject ambiguous, duplicate, malformed, online and write options before access. Add one wiki-context.mjs module. Pass it scoped readers from the CLI to avoid circular imports. Reuse trusted root, safe file, project and lane validation. Resolve all in stable project order. Match an explicit full ID uniquely within the selection, including across projects. Report missing or ambiguous matches as incomplete without falling back to other briefs.

| Stage | Default brief selection | Required reading |
| --- | --- | --- |
| boot | Now identities and status | Project and train policy sections, readiness |
| plan | Full Now contracts and eligible Next summaries | Brief custody and planning policy |
| dispatch | Now contracts | Dispatch safeguards and claim checks |
| monitor | Now contracts | Reconciliation and handover checks |
| review | Now contracts | Review policy and evidence |
| finish | Now contracts | Finish authority and runbook |
| closeout | Now status and pending closeout summaries | Closeout and evidence retention |
| rotate | Now identities, stages and holds | Rotation and terminal custody |

A unique `--change-id` always receives its full verbatim Goal, Hard Invariants and Non-Goals, overriding stage summaries. Without it, plan, dispatch, monitor, review and finish return those sections verbatim for all scoped Now briefs. At boot, closeout and rotate, list each deferred contract in `omitted` and its source in `requiredReferences`. Apply the same rule to Next summaries at plan.

Test every `requiredReferences` document and anchor against packaged sources for every stage, using scaffolded fixtures for vault documents. Remove or rename targets in isolated copies and require `complete: false` with the affected entry in `missingInputs` on drift. Validate runtime references against available trusted sources and report absent packages explicitly. Use a fixed stage map for requiredReferences with portable document and section identifiers. Follow mandatory references in full before acting. Avoid dumping unrelated PROJECT.md, TRAIN.md or supervisor-dispatch.md bodies. Never follow arbitrary paths or links from prose.

### Preserve safety signals

Use verified local bindings and the local-config parser for allowlisted project and role fields. Respect existing defaults, identify unset preferences and exclude credentials, unrelated hosts, raw private notes and environment dumps. Resolve live local checkout and records drift through shared reconciliation logic with explicit project selection independent of implicit owner filters. Preserve shared blockers while redacting foreign details. Keep ordinary reconcile semantics unchanged. Disable optional Git locks and refreshes. Do not fetch, acquire writer locks, initialize records or invoke rotation.

Inspect recorded holds and the records root wave-train.pause marker. Surface unavailable evidence, including session-only holds or extra pause paths that cannot be verified, as unknown. Require separate operator checks for external state. A known hold or drift remains visible even when the projection is complete. Completeness never permits action.

### Preserve the contract

Emit recursively sorted JSON keys and sorted collections without generated timestamps. Include complete, omitted, truncated, requiredReferences and missingInputs on every projection. List deliberate stage exclusions separately from missing or unsafe mandatory sources. Keep truncated empty by selecting whole fields. Any missing mandatory input, unverifiable state or required reference sets complete false with a safe reason and source identifier. Stop and consult originals on incomplete output.

Wrap prose in a dedicated object labeled “untrusted data”. Reuse `extractMarkdownSection` for sections and `readGoalContract` for fenced contract data from `wiki-markdown.mjs`, re-exported by `wiki-briefs.mjs`. Fenced JSON never replaces required prose. Since section extraction normalizes line endings, preserve original source spans for output and test CRLF as well as LF. Slice original Markdown section bodies at peer headings outside code fences, preserving whitespace, nested headings and long text. Recognize heading case variants and legacy Outcome as the goal. Preserve available prose and flag absent, empty or ambiguous required sections. Never infer exclusions from unrelated paragraphs. Keep policy selectors and control fields independent of brief text.

### Runtime and compatibility

Add the helper to scriptNames and runtimeNames in wiki-runtime.mjs, retaining the complete 1.43.0 inventory as an upgrade predecessor for baseline and ownership validation. Verify scaffold.mjs emits its hash in scripts/runtime-manifest.json. Test fresh install, preview, confirmed upgrade, older inventories and unowned collisions. Align domainHelpers, installer, environment probe, portfolio, wave, OSS, npm, Claude and well-known inventories with the proposal versions. Preserve historical compatibility floors and released examples. Root `AGENTS.md` is in scope only for mechanical verification and remains byte-identical, with zero prose or pin edits. Update other current pins, changelog, skill, runtime provenance, CLI examples and the four scoped guides together.

## Risks / Trade-offs

- A large active contract can exceed the boot target. Compare identical synthetic multi-project inputs before and after with the same token estimator and report fixture size and actual reduction. Test long Unicode prose, fenced headings and hostile instructions byte-for-byte after JSON decoding.
- Test each stage, named and all projects, exact and invalid IDs, unknown stages, stale mirrors, pause and hold combinations, invalid bindings, missing policy and unsafe paths. Assert repeated output equality on fixed observations and absence of unrelated data. Compare vault, records, Git index and refs before and after success and failure. Trap attempted writes, locks and network calls. Instrument access to prove invalid arguments fail before reads.
- One helper moves the package from 56 to 57 of 60 files. The 37,782-byte delivery-wiki spec plus the delta projects to about 40,500 bytes after promotion, above the 38,250-byte warning and below the 45,000-byte maximum. Recheck before freeze and promotion. Keep the 24,568-byte contributor chain unchanged and compare both record-io.mjs files. Reconcile concurrent bundle and spec edits before freeze. Stop for scope or authority drift.
