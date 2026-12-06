---
metadata_version: 1
artifact: tasks
change: windows-defender-process-exclusions-01m95cdb2me0nt916edxptjkr5
---

# Tasks

## 1. Prepare and verify the scoped candidate

- [ ] 1.1 Under separate local implementation authority, implement the guarded Windows setup and owned cleanup around `npm test` in `.github/workflows/ci.yml`. Preserve the path exclusions, other matrix legs and supply-chain controls.
- [ ] 1.2 Extend `tests/ci-supply-chain.test.mjs` with offline checks for the exact executable-path scope, Windows guards, step placement and cleanup. Prove rejection with the synthetic mutations in the design. Run the focused suite, full `npm test`, build, strict OpenSpec validation and issue metadata validation on the exact candidate.

## 2. Measure and decide retention

- [ ] 2.1 Under separate hosted-run authority, record the two counterbalanced same-runner comparisons, including overall and npm test wall times, five slowest suites per arm, test parity and Defender preference restoration. Apply the design's keep-or-drop thresholds and obtain the required security review before retaining the candidate. Drop the candidate and withhold delta promotion if the evidence fails or remains inconclusive. Keep publication and finish subject to their own authority.
