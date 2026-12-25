---
metadata_version: 1
artifact: design
change: headroom-domain-splits-01mapn3ckpmca6619f1qs95ags
---

## Context

The environment probe, checker and contribution intake measure 45,871, 45,719 and 45,698 bytes. The wiki package uses 40 of 60 files. Three new modules leave room for later changes without mixing responsibilities.

## Goals and non-goals

Keep each resulting module below 35,000 bytes. Preserve exports, CLI output, discovery, security decisions and private storage. Scope this phase to local work on #1019. Leave the five current specs and Supervisor implementation untouched.

## Decisions

- Separate host discovery and readiness from vault observation, document hygiene and link checks from doctor orchestration, and evidence validation from private persistence and operator decisions. Keep `wiki_sha256` on the intake entry point and verify the existing `scripts_sha256` directory pin at admission to cover the extracted verifier.
- Use the existing canonical package discovery for ZIPs and npm. Add the three scripts together to the starter and ownership inventories. Keep the exact pre-split inventory valid. Reject partial inventories and unowned collisions.
- Check Python sources under skills and scripts for the Python 3.10 realpath keyword. Embedded Linux container code in JavaScript is outside this check. Retain the #982 and #1012 security invariants verbatim.
- Count physical lines in direct .mjs children of repository and skill script directories. Above 900 lines, suggest a domain split through headroomAlerts. Only scaffold-paths.mjs at 904 lines should remain above the threshold after this work. Keep the 55,000-byte inspection limit and all instruction checks independent.

## Dec 8–13 Restoration Audit

Each row names proposed follow-up work. Compare the indicated Git revisions with current behavior, retain later requirements and verify scenario coverage before restoring prose. Avoid a combined 2,400-line rewrite.

| Scope | Comparison points | Follow-up change |
| --- | --- | --- |
| release-train-supervision | `4a7f28e1^`, `dbab3268^` (516 → 455 lines, 33,866 → 29,986 B), `f3670e82^` | Restore dispatch, custody and retrospective scenarios by phase. |
| delivery-wiki | `4a7f28e1^`, `8f162d02^`, `dbab3268^` (531 → 467 lines, 35,356 → 31,499 B), `f3670e82^` | Restore vault ownership, intake and migration examples. |
| openspec-integration | `4a7f28e1^`, `f013c8a8^` | Separate planning, review and protected finish requirements. |
| contained-independent-review | `4a7f28e1^`, `e0d7bcb6^`, `62a11ce8^` | Restore containment and proof checks by trust boundary. |
| native-test-scheduling | `8f162d02^`, `aafa9015^` (37,707 → 34,986 B), `9bcc48b8^` (673 → 550 lines, 35,037 → 31,967 B) | Restore scheduling and coverage scenarios by platform. |
| `+0 file` cramming refactors | `e7f43931`, `14a2ee5d`, `a95061f0`, `b35b02a4` | Revisit Delivery and reviewer helper placement by domain, with separate package and import checks. |

`wiki-delivery-sync` keeps 100% of `wave-recap`, the 7-question retrospective, Friction Miner, spec drift audit, and speed/critical-path rules verbatim.

## Risks and verification

An omitted helper breaks isolated imports. Exercise each entry point and compare package, starter and upgraded runtime contents. Verify refusal of ambiguous ownership. Test Python calls and compatible controls, script length boundaries and unchanged byte checks. Run every matching suite and the build, strict OpenSpec, metadata and candidate gates. No live upgrade or remote verification is authorized.
