---
metadata_version: 1
artifact: tasks
change: fix-readme-multiline-pin-check-test-01mb1an2arn482q98f0w5twact
---

# Tasks

## 1. README headroom and wrapped version pins

- [ ] 1.1 Replace single-line extraction in `tests/check-candidate.test.mjs` with synthetic pins from fixture metadata and add a named multiline case within the existing runs. Verify with `node --test tests/check-candidate.test.mjs tests/documentation.test.mjs` that a later intent-driven-testing pin passes, 15,199 bytes stays quiet, 15,200, 15,500 and 16,000 bytes warn, and 16,001 bytes produces only the exact cap failure. Preserve missing-file and directory assertions, run the repository gates below and check comparable Windows timing evidence for regressions.

Run `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue` and `npm run check:candidate -- --base origin/main --json` during authorized implementation. Record any unavailable timing evidence separately. Local verification excludes publication and integration.
