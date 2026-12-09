---
metadata_version: 1
artifact: design
change: cli-help-guard-and-review-parity-coverage-01m9c031p2bezdr4pfnr8mwpgb
---
## Decisions

- Look for an explicit help flag after recognizing the action and stop scanning at `--`. Keep strict option parsing for create and retire invocations that do not request help.
- Use a local shallow fetch in a disposable Git fixture to change ancestry while keeping the candidate SHA and checkout intact. Assert the post-review ancestry diagnostic and verify that the runner withholds its verdict file.
- Use an existing tracked fixture with an in-memory reader and fetcher to check the default parity limit without creating a temporary file.
- Record the lifecycle help behavior in the worktree review delta. Run the three affected suites, both OpenSpec validators and the candidate check against the pinned base.
