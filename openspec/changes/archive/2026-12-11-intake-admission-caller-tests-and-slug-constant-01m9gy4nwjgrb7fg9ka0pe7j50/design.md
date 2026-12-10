---
metadata_version: 1
artifact: design
change: intake-admission-caller-tests-and-slug-constant-01m9gy4nwjgrb7fg9ka0pe7j50
---
# Design

Export the reserved slug pattern and `isIntakeBriefSlug` from
`wiki-issue-intake.mjs`. Admission and vault validation call the function at
runtime. The function is hoisted and reads the pattern after module evaluation,
which matters because the new import participates in an existing dependency
cycle. Verify both module entry orders in fresh Node processes and run the
direct intake suite and delivery operations suites.

Use temporary vaults to test `briefMove` and `planWave` in offline and online
modes. Check that the missing-pin blocker prevents promotion and recommendation,
and verify that manual briefs still promote and remain eligible. Inject
malformed first and second GraphQL label snapshots and missing REST labels
through the existing fake provider. Verify the rejected writes leave the brief
lanes unchanged.

Keep the tests in the existing intake test module. Verify the versioned package
and companion files with the affected suites, strict OpenSpec and metadata
checks, distribution build, and candidate gate.
