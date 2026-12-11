---
metadata_version: 1
artifact: design
change: publish-skills-blacksmith-ubuntu-and-ci-spec-alignment-01m9hnzffyzgrhxfx642m4rbky
---

## Context

Pages currently executes the full build and test workload on GitHub-hosted Ubuntu. The workflow already checks the exact main ref in Bash before checkout and binds deployment to the successful build's named artifact.

## Goals / Non-Goals

- Reserve Blacksmith Ubuntu for Pages builds on the canonical repository's exact main ref.
- Preserve the GitHub-hosted deployment and its scoped permissions, the event SHA checkout, and the archive and artifact guards.
- Reflect the existing managed benchmark policy without changing benchmark execution.

## Decisions

The build runner expression requires the canonical repository and `refs/heads/main`, with `ubuntu-latest` as its fallback. GitHub Actions compares strings case-insensitively and manual dispatch accepts arbitrary refs. A dispatch-only GitHub-hosted job therefore checks `GITHUB_REF` in Bash before Actions can schedule the build. Pushes use the exact `main` trigger filter and bypass the dispatch job. The build rechecks the exact ref before checkout.

The deployment still uses `ubuntu-latest` and consumes the successful build's attempt-specific artifact name. The benchmark delta changes only the workload scenario's eligibility; GitHub-hosted benchmarks keep their existing ref flexibility.

## Risks / Trade-offs

Manual dispatches incur one additional GitHub-hosted job startup. Main pushes skip that job. Offline assertions cover dispatch admission, fallback and privilege boundaries. Hosted timing remains to be measured after integration.

On a main push, `check_dispatch` is a skipped indirect dependency of `deploy`. GitHub Actions' implicit `success()` can skip deployment even when `build` succeeds. The `deploy` condition uses `!cancelled() && needs.build.result == 'success'` alongside the main-ref check to admit successful builds in active runs.
