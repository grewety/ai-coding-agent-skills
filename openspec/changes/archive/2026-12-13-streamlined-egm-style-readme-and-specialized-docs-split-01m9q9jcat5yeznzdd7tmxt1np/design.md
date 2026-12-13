---
metadata_version: 1
artifact: design
change: streamlined-egm-style-readme-and-specialized-docs-split-01m9q9jcat5yeznzdd7tmxt1np
---

## Context

The public Claude anchor and executable native examples have downstream consumers.

## Goals / Non-Goals

Make first use scannable while preserving precise installation, review and publication boundaries. Leave packages, manifests, versions and the candidate entry point unchanged.

## Decisions

Keep the four pins read directly by the candidate entry point in a short compatibility note. Move companion checks to environment preparation and exercise canonical installation recipes in scratch homes. Count physical lines and UTF-8 bytes separately to prevent dense single-line growth.

## Risks / Trade-offs

Moving examples can break fragment links. Audit inbound links and verify the download anchor and guide contracts offline. Revert the documentation and checks together if needed.

## Goal Contract

Deliver the quickstart and technical guides with intact contracts and all nine skills. Scope is limited to this documentation split, existing tests, static checks and these artifacts. Adapt obsolete README paths only. Run the seven requested suites, native installation checks, build, strict OpenSpec and issue validation and candidate checks against origin/main with zero headroom alerts. Stop after a clean local commit and private handover. Supervisor owns review and publication.
