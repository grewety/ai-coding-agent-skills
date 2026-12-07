---
metadata_version: 1
artifact: design
change: pr-watch-single-call-snapshot-01m993ak4p359ebfw99d770tq8
---

## Context

The Supervisor needs one observation to decide what evidence to investigate during a PR wait. The existing settlement command serves protected closeout. This snapshot supplies advisory evidence on demand.

## Goals / Non-Goals

- Return a bounded JSON result for the open PR's exact head.
- Make the seven classifications and transport failures reproducible offline.
- Keep GitHub and status-page operations read-only. Take no recovery or publication action.

## Decisions

- Query the PR's head, GitHub-required checks and review threads with GraphQL. Read Actions runs for that SHA and their latest jobs via REST. Recheck open state and head before returning. Query the public Actions component when no workflow runs are present and an outage or missed trigger is plausible.
- A confirmed failed CI step takes precedence over review threads, which take precedence over running checks. Offer a rerun command only when the failed jobs have empty step lists and GitHub runner-acquisition annotations. Incomplete inventories and unclassified terminal failures produce a nonzero exit.
- Bound requests and output. Pass only validated identifiers to a fixed GitHub CLI argument vector, and strip control and formatting characters from display text. Aikido Deep Review uses GitHub's required flag like other checks. Its skipped conclusion is acceptable when optional.
- Keep the requirements in their own capability so promotion stays within the existing release-train-supervision spec's byte limit.
