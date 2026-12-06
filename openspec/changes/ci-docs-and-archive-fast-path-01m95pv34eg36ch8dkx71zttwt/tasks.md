---
metadata_version: 1
artifact: tasks
change: ci-docs-and-archive-fast-path-01m95pv34eg36ch8dkx71zttwt
---
# Tasks

Implementation starts after Supervisor approval following charter-v1 review. The Driver owns checkbox updates and Git writes. Local verification does not establish hosted timing, integration or publication.

## 1. Deliver the verification routing

- [ ] 1.1 Implement the exact-event classifier, Ubuntu fast job, native fallback and required aggregate in `.github/workflows/ci.yml`. Preserve the native matrix, event/concurrency behavior and supply-chain controls. In `.github/AGENTS.md`, document that fast-path `verify` certifies the focused allowlist checks, and that every push to `main` runs the full three-OS suite, including documentation assertions in the Claude packaging, operator workflow and low-touch review suites. Add offline regression coverage in `tests/ci-supply-chain.test.mjs` for the classifier, aggregate gate, job graph and action settings, including the exact `verify-native` condition with `!cancelled()`.

## 2. Verify the implementation candidate

- [ ] 2.1 Run the Ubuntu fast-path command sequence, strict OpenSpec validation and the repository metadata checker, then run the full `npm test` and `npm run build` gates. Record commands and results against the candidate and check the allowed diff. Leave hosted timing and publication for separately authorized verification.
