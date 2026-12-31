---
metadata_version: 1
artifact: design
change: handover-and-decision-schemas-from-code-01mb33xj5k4twy556bbp6fc0w4
---
# Design

## Context

The integrated parent includes the archived P3 cutover. The Supervisor ships 50 files. Its 398-line, 22,628-byte writer checks Driver records in `handover`, checks decision shape in `validDecision` and compares context in `readDecision`. The current parser requires a records root and treats `--json` as a payload. The existing recovery suite exercises atomic writes, stale decisions, duplicate keys and Herdr reporting.

## Goals / Non-Goals

Expose those checks offline in the existing module. Keep version 1 formats, filesystem confinement, Windows recovery and post-publication reporting intact. Leave downstream wiki runbooks and other capabilities alone.

## Decisions

1. **Share the rules.** Group required and optional keys, nested constraints, patterns, enums, bounds and conditional checks by kind. Give each conditional check a serializable condition and consequence that the validator evaluates. Export immutable descriptors or detached snapshots. Derive templates from the same fields and synthetic defaults. A second hand-maintained schema could silently diverge.
2. **Separate shape from context.** Keep duplicate detection and the 64 KiB limit at the JSON boundary. Factor the decision comparison into a pure check accepting expected identities, time and age. Preserve invalid, mismatch and stale precedence and the missing-file path. Only the live reader supplies a default clock. Driver timestamps have a format check and no age window. Preserve completion normalization without inferring a stage sequence.
3. **Dispatch by exact mode.** Recognize the leading describe command with its own strict parser and boolean JSON switch. Parse top-level schema and template switches alongside legacy options, rejecting any extra tokens in query mode before root checks. Preserve string payload parsing for writes, including payloads containing query names. Reject duplicate switches and unsupported kinds. Emit a single JSON value on success and a nonzero diagnostic on misuse.
4. **Keep examples inert.** Use a valid synthetic change name, fixed UTC literals, clearly labeled text, a working checkpoint and a stop decision without grants. Emit bare records so strict validators need no extra keys or substitutions. In isolated tests, fill a freeze-ready checkpoint and approval with matching synthetic commit, digest and head. Check finish separately with a candidate. Never publish examples to real records.
5. **Keep guidance executable.** Link from the skill to the reference. Exercise the documented queries and retain live write and read examples using the absolute parent root. Explain the existing private child directory, independent authority checks and reporting order. Bump the canonical Supervisor and affected marketplace bundle versions together and align scoped companion pins and tests.

## Risks / Trade-offs

- A permissive parser could accidentally write a payload. Test each query against write, read and reporting arguments in both orders, checking exit status, unchanged files and zero adapter calls.
- Identical output can hide environmental reads. Run isolated Node fixtures with clock, credential, record access, write and subprocess traps, including during module loading. Repeat without a records root or Git checkout.
- Keep the single module readable with two-space indentation. Check physical lines, bytes and inventory directly even when candidate warnings are advisory. If limits or shared companion ownership cannot be preserved, stop for scope review.
