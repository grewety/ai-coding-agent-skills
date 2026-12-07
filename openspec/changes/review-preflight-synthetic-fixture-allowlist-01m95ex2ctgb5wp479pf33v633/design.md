---
metadata_version: 1
artifact: design
change: review-preflight-synthetic-fixture-allowlist-01m95ex2ctgb5wp479pf33v633
---

## Context

Review packets are built from verified Git objects. The path guard checks their individual preimages and postimages for host paths.

## Decisions

- Apply a bounded fixture path classification only to tracked test preimages and postimages.
- Check the current operator's roots and username before allowing fixture text. Preserve supplied protected roots and the existing packet provenance checks.
- Keep the implementation in the canonical autonomous reviewer package.
