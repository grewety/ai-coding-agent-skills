---
metadata_version: 1
artifact: tasks
change: reduce-spec-and-readme-headroom-alerts-01mb0rhavrwvkj3kc0fc782ydz
---
# Tasks

## 1. Headroom outcome

- [ ] 1.1 Under separate local implementation authority, edit only `README.md`: trim the redundant historical foreign-fork version paragraph and repetitive bundle release and operational paragraph identified in the proposal. Preserve all strings, headings and links asserted by `tests/documentation.test.mjs`, including `Security disclosures`, `openspec store setup` and `--openspec-store`, and preserve current security and installation guidance. Require README at most 14,700 UTF-8 bytes. Do not edit the frozen deltas during Phase 2.
- [ ] 1.2 Run `node --test tests/documentation.test.mjs`, `npm run build`, `openspec validate --all --strict`, `node scripts/validate-openspec-metadata.mjs --require-issue`, `npm run validate:openspec -- --require-issue`, and `node scripts/check-candidate.mjs --base origin/main --json`. Before archive, require zero `archive_projection` alerts and at most 35,000 bytes for each affected projected spec; expect `byte_caps` to continue reporting the existing unarchived source specs. Complete required exact-candidate independent review under the applicable approval, grant and review policy.

## Workflow follow-up

After separately authorized integration and a fresh preimage check, the separate closure/archive grant covers archive promotion and relocation to `openspec/changes/archive/YYYY-MM-DD-reduce-spec-and-readme-headroom-alerts-01mb0rhavrwvkj3kc0fc782ydz/**`. Verify actual promoted spec bytes and validation, with zero `byte_caps` and `headroomAlerts` across README and all promoted specs. Planning drafts do not authorize this step.
