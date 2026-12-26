---
metadata_version: 1
artifact: tasks
change: session-rotation-and-delivery-test-split-01marv2n5vyxz97b9ey3z1mecp
---

## 1. Restore reviewable rotation delivery

- [ ] 1.1 Deliver the portable rotation adapter and independently sharded delivery operations suites as one compatible change, including the version, packaging and documentation updates in the design. Demonstrate unchanged public behavior and fail-closed custody, safe fresh installs and upgrades, exact fixture coverage without lost assertions or aggregate coverage regression, both module and suite size margins, zero headroomAlerts for session-rotation.mjs and session-rotation-adapters.mjs and passing local gates and review preparation under unchanged caps.

  Before candidate readiness, verify exact five-suite discovery in `tests/workflow-hardening.test.mjs` and four-worker parity for both new suites in `tests/check-candidate.test.mjs`. Require the full unsharded `npm test` on Linux, `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue` and `npm run check:candidate -- --base origin/main --json` to pass.

Only the Driver records progress after approval and a bounded local grant. Local verification leaves integration, publication and acceptance pending.
