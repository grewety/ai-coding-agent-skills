---
metadata_version: 1
artifact: design
change: cli-speed-pages-parity-concurrency-and-review-ergonomics-01m9bpe5d13d2187nq8594fxpq
---
## Decisions

- Give each Pages worker one file at a time, including its retries. After a fatal error, stop assigning files and wait for active workers to settle before reporting it. Report failures in path order and default to eight workers. Keep the existing positional arguments and accept either a fifth positional value or `--concurrency`.
- Stage candidate JSON beside the requested destination and rename it atomically. Use the same JSON for the file and JSON stdout, and preserve human-readable stdout by default.
- Strip at most one leading UTF-8 BOM before parsing raw or fenced candidate JSON. Keep strict JSON validation for both forms. Update the `worktree-readonly-review` OAuth scenario to point users to the two-turn Claude command or login.
- Preserve `openspec-integration` requirement prose and scenario titles while shortening scenario text. Record the `ci-supply-chain` heading rename with OpenSpec's rename and modify operations.

## Verification

Run the three targeted Node suites, strict OpenSpec validation, issue-required metadata validation, and the local candidate gate against `origin/main`. Verify zero headroom alerts, a passing script sink check and an integration projection of at most 32,200 bytes.
