---
metadata_version: 1
artifact: tasks
change: windows-defender-process-exclusions-01m95cdb2me0nt916edxptjkr5
---

# Tasks

## 1. Prepare and verify the scoped candidate

- [ ] 1.1 Under separate local implementation authority, implement the guarded Windows setup and owned cleanup around `npm test` in `.github/workflows/ci.yml`. Export the selected hosted Python executable from the existing setup step via `GITHUB_ENV` as `AI_SKILLS_CI_PYTHON_EXE` and verify the Defender step matches it to the resolved `python` binary. Preserve the path exclusions, other matrix legs and supply-chain controls.
- [ ] 1.2 Extend `tests/ci-supply-chain.test.mjs` with offline checks for the Python path handoff, the four exact executable paths, Windows guards, step placement and cleanup. Prove rejection with the synthetic mutations in the design. Run the focused suite, full `npm test`, build, strict OpenSpec validation and issue metadata validation on the exact candidate.

## 2. Measure and decide retention

- [ ] 2.1 Under separate hosted-run authority, compare at least two ordinary candidate PR runs on fresh `windows-latest` VMs with the retained default-bound Windows series. Keep `timeout-minutes: 40` and use the existing workflow without a temporary harness. Record job and npm test wall times, the five slowest suites per run, test parity and Defender preference restoration. Apply the design's keep-or-drop thresholds and obtain the required security review before retaining the candidate. If retained, add one runner-contract sentence to `.github/AGENTS.md`. If the evidence fails or remains inconclusive, drop the candidate, withhold delta promotion and leave `.github/AGENTS.md` unchanged. Keep publication and finish subject to their own authority.
