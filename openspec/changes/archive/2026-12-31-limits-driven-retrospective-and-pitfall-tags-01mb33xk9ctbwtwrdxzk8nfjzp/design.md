---
metadata_version: 1
artifact: design
change: limits-driven-retrospective-and-pitfall-tags-01mb33xk9ctbwtwrdxzk8nfjzp
---
# Design

## Context

Heartbeat's `headroomSignals` applies a single warning threshold to every script. The candidate gate classifies files by package and metric. Wave recap authenticates the friction log by digest and counts `headroom_near_miss` events, but the event code carries no candidate measurement. Compact recap currently reads numbered lines through `readPromotedPitfalls`, while the wave audit has a more complete Markdown parser with source ranges and shipped-fix checks. Supervisor context keeps a reference to the runbook in stage policy.

## Goals / Non-Goals

Implement the [Goal Contract](proposal.md#goal-contract) with a single policy evaluator and active-rule parser inside the portable wiki runtime. Preserve existing entry points, evidence schemas, scope guards and explicit write paths. The current candidate gate and policy remain the authority for repository size policy.

## Decisions

### Resolve policy where the measurements originate

Keep the headroom resolver and metric evaluator in `wiki-heartbeat.mjs`, which recap already imports. Use `scripts/limits.json` as data from the verified bound product checkout. Confirm that it is a bounded regular tracked file inside the checkout and validate the used keys and threshold relationships before consuming them. Use the same package identity, supported files, byte counts, physical line counting and JavaScript string character counting as the candidate gate. Resolve specs through the existing verified store binding and keep external traversal limits, link refusal and exact-once counting. Root-level scripts retain the candidate gate's warning-only behavior where it has no maximum.

| Metric | Warning | Maximum |
| --- | ---: | ---: |
| Expanded package script bytes | 46,000 | 50,000 |
| Default package script bytes | 49,500 | 54,999 |
| Expanded package files | 46 | 60 |
| Default package files | 46 | 50 |
| Skill document bytes | 20,400 | 24,000 |
| Skill document physical lines | 500 | 500 |
| Reviewer characters | 5,800 | 6,499 |
| Current and projected spec bytes | 38,250 | 45,000 |

Read the policy values and expanded package list dynamically. The table records the current contract for parity fixtures. Count the entire reviewer `SKILL.md` cumulatively and mirror the candidate gate's separate bounded Herdr section check. Expanded packages include all files below `scripts/` for the byte cap. Default package script byte checks cover `.mjs` there. Use the candidate gate's portable package inventory rules, including nested support files. Classify `value > max` before `value >= warn`.

When `scripts/limits.json` is absent, keep the built-in warning defaults of 46 files, 49,500 B per script and 38,250 B per spec, as documented in `docs/delivery-operations.md` and exercised in `tests/delivery-operations-portfolio.test.mjs`. These fallback measurements keep the existing warning-only behavior. Confirm genuine absence within the safe checkout path. A present file that is unreadable, symlinked or otherwise unsafe, oversized, malformed JSON or schema-invalid makes the affected policy metrics `unavailable`. Preserve warning precedence for valid positive safe-integer `headroom_thresholds` overrides, including independently supported warnings when the policy is unavailable. Invalid overrides block the project. Preserve canonical maxima where available, the 13-entry default pitfall warning, and the integer target `ceil(warn × 0.85) - 1`.

### Replay the wave's candidate evidence

Ship the `wave-recap` reader and document the optional v1 `candidate_headroom` evidence schema and example in `wave-friction.md`. The adopting workflow supplies evidence under `--evidence-root` using measurements captured at candidate verification time. The adopting workflow reuses the existing exact-candidate gate evidence and owns preparing the record. Pin a bounded private JSON record by relative source alias and digest alongside the friction log, with the expected change and full candidate object ID in the wave's reference. The observation binds the same project, wave, change and candidate, the actual candidate check's source and digest, the recorded limits snapshot and digest, validated override values used for the observation, and structured measurement rows. Reuse the verified gate capture for candidate identity and observed result.

Use the same bounded, link-free evidence reader for the candidate check and policy bytes the observation pins. Cross-check exact digests and identity before classification. Verify that measurement rows have candidate-gate provenance, a recognized metric, category and unit, bounded relative subject, safe integer value and unique identity. Compare the rows and thresholds to the pinned gate output or measurements retained by its candidate-bound capture. Include projected spec values only when the capture proves the archive projection. Report classified headroom as `unavailable` when `candidate_headroom` is absent or evidence validation fails. Replay uses retained evidence only.

Keep hash-verified legacy `headroom_near_miss` event counts in the recap's friction summary, labeled as reported events. The log digest proves the recorded event code. Actionable signals, provisional hints, heartbeat recurrence that can stage Later work, and `--write-briefs` candidates require verified candidate measurements. Classify each verified warning once, without increasing its count from legacy events, and keep over-limit results distinguishable. Use stable ordering and opaque evidence aliases and hashes in outputs. Preserve other friction events, Q1–Q7 validation, causal reasoning, hosted CI timings, drift and governance handling.

### Parse once and apply filters only to display

Move the recap audit's source-range parser and pitfall audit and prune logic into `wiki-pitfalls.mjs`. Reuse safe vault reads and Markdown masking, including frontmatter, fenced examples, inline code, legacy numbered lists, multiline continuations and the existing inline `[external]` form. Preserve the existing `auditPitfalls`, `preparePitfallsPrune` and `readPromotedPitfalls` entry points as needed by callers. Preserve source line ranges and newline bytes for pruning. The full rule model retains rule order, tracking IDs, external protection and shipped-fix eligibility. Parse applicability separately from those fields so a malformed tag still participates in every existing audit and prune decision.

An optional single indented line in a numbered rule uses an inline JSON object. For example, `applies_to: {"platform":["linux","win32"],"client":["codex"],"stage":["review"]}`. Accept only the three known keys and nonempty lists of distinct values. Use the shared vocabulary in [the context delta](specs/delivery-wiki-context/spec.md). Normalize platform and client tokens with ASCII case folding and the documented aliases before comparing or rejecting duplicate values. Use the existing lowercase stage tokens. Omitted selectors leave their dimensions unrestricted, absent rule dimensions match any supplied value, values within one dimension are alternatives and constrained dimensions intersect. Missing tags are universal. Reject unknown keys, duplicate keys and values, invalid tokens, empty metadata and malformed JSON as rule-level diagnostics. Reject invalid or repeated selectors before any vault read. A malformed rule is unavailable for display and its diagnostic identifies the rule without echoing its text or tag values. It remains in counts and audits.

Use the matcher for `pitfalls` and for context at `boot`, `plan`, `dispatch`, `review` and `finish`, which already require `runbooks/pitfalls.md#active-rules`. Context uses its required `--stage` and optional `--platform` and `--client`. Surface deliberate exclusions in `omitted` and malformed metadata in `missingInputs`. A missing or unreadable runbook or missing active-rules anchor leaves its reference required, contributes to `missingInputs`, sets `complete: false` and yields no pitfall rules. At `monitor`, `closeout` and `rotate`, validate selectors and leave pitfall projection and its reference out of the report. Use explicit selectors so identical requests are stable across hosts. The compact recap in `wiki-wave.mjs` delegates to the shared display projection with unrestricted selectors and preserves the untrusted-data framing and output budget on full and truncated output. Heartbeat counts the full parse when measuring tracked pitfall runbooks. Wave recap and pruning consume the unfiltered audit.

Use the existing untrusted-data framing conventions, with labeled JSON data for CLI and context and safely quoted or fenced Markdown for recap. Encode or neutralize control characters and delimiter sequences so rule text cannot end its own framing. Keep audit diagnostics structural. Keep CLI registration and help concise in `wiki.mjs` and `wiki-help.mjs`.

### Ship one helper and preserve upgrade ownership

Register `wiki-pitfalls.mjs` in the current inventory in `wiki-runtime.mjs`, retain the prior complete generation for verified upgrades, and use the existing scaffold and upgrade path for baseline hashes and ownership. Cover packaged and installed entry points from the same canonical bytes. Keep shared scripts byte-identical wherever repository policy requires it.

Bump `wiki-delivery-sync` frontmatter, the `skillVersion` pin in `scaffold.mjs`, and `@grewety/delivery-wiki` from 1.49.0 to 1.50.0. Use the next sequential `delivery-operations` bundle version. The baseline from #1292 is 1.67.0, so use 1.68.0 if #1296 lands first or 1.69.0 if #1288 has already landed at 1.68.0. Verify the integrated baseline and reconcile sequence and companion version tables against it before Stage 2. Verify alignment across marketplace, package and scaffold pins, guides, changelog and fixture expectations.

| Limit | Worktree baseline | Planned constraint |
| --- | ---: | --- |
| Wiki package files | 57 | 58 expected with one new helper, 60 maximum |
| `wiki-wave-recap.mjs` | 882 lines, 44,832 B | At most 900 lines and 50,000 B by moving the parser and audit domain out |
| `wiki.mjs` | 45,399 B | At most 50,000 B with minimal dispatch |
| `wiki-help.mjs` | 46,589 B | At most 50,000 B with concise usage and scaffold text |
| Current `delivery-wiki` and `delivery-wiki-context` specs | 35,521 B and 2,974 B | At most 45,000 B each after semantic promotion |

Measure the semantic archive projection on the plan and again on the candidate. A warning at 38,250 B is visible headroom evidence. Keep the 45,000 B cap without trimming requirements or packing prose.

## Risks / Trade-offs

- Candidate classification can diverge when repository limits or supported file types change. Compare supported boundaries with the candidate gate and exercise a policy fixture that changes the thresholds and expanded membership.
- Imported Markdown can contain counterfeit headings, framing delimiters and forged tracking tags. Test fenced and inline examples, malformed tags, CRLF and real shipped-fix links under each selector. Verify audit parity and unchanged pruning ranges.
- A release that omits the helper can fail only after install. Exercise complete distribution and upgrade inventories, failed replacement with an unowned destination, and preserved unmanaged bytes in synthetic vaults.

## Migration Plan

Existing runbooks and v1 evidence stay readable. Adopters can add tags to individual rules and begin retaining candidate measurements independently. Use the installed runtime's verified preview and ownership-aware upgrade sequence. Recover through the same preview with the previously verified package version if an upgrade fails.
