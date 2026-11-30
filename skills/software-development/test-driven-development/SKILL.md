---
name: test-driven-development
description: Implement observable behavior in focused red-green-refactor slices with reliable tests.
version: 1.0.0
license: MIT
---

# Test-driven development

Use the target project's test tools and adopted delivery rules. In either Goal-First or Task-Guided delivery, select one observable behavior, write a focused test, and run it to verify a meaningful failure. Add the smallest change that makes it pass, run the relevant suite, then refactor while green. Repeat vertically rather than batching all tests and all implementation separately.

Read [best practices](references/best-practices.md) and [collaborators](references/collaborators.md). The orchestrator retains Git and task-progress ownership where the target project requires it. This opt-in skill grants no execution or publication authority.

Adapted from `intent-driven-dev/intent-driven-template` at revision `1d57f2c292459767df95516733700b0c29f94c2b`; see [MIT notice](references/LICENSE.md).
