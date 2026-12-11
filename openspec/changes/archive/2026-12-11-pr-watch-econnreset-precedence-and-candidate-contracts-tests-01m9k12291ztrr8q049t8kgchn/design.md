---
metadata_version: 1
artifact: design
change: pr-watch-econnreset-precedence-and-candidate-contracts-tests-01m9k12291ztrr8q049t8kgchn
---

## PR watch retry

Pair each stderr transport diagnostic with echoed HTTP 403 and HTTP 404 in
the command error message. Use a numeric exit code so the fixture exercises
stderr classification. Assert that the watcher waits once and completes on
the second observation.

## Candidate contract helpers

Import the helpers from their defining module. Check containment for the root,
a descendant, and a sibling with a shared name prefix. Verify that safe paths
join under the root and paths with traversal, backslashes, or control
characters throw. Use the existing directory fixture to verify recursive,
sorted, slash-separated file listings.
