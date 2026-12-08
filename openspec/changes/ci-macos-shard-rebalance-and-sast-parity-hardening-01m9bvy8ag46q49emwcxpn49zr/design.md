---
metadata_version: 1
artifact: design
change: ci-macos-shard-rebalance-and-sast-parity-hardening-01m9bvy8ag46q49emwcxpn49zr
---

## Decisions

- Use every per-file duration from Wave 31 PR #378 run 48170911092, rounded to the nearest 100 ms. The two longest suites, low-touch delivery and Task-Guided PR-fix lineage, now need distinct shards. Keep the two lineage suites and the two Direct-CLI review suites separated. Update three older pairings that conflict with the new weights and retain deterministic least-loaded placement.
- Gate the macOS estimates at a 1% load spread and below 460 seconds in the two-lane whole-file model. The projected totals are 906,900 ms and 906,800 ms across 37 and 38 files. The corresponding two-lane estimates are 453,500 ms and 453,400 ms. Hosted job speed requires comparable runner measurements.
- Resolve the built root once and pass an explicit 100 MiB maximum to the default guarded reader. Keep the Pages script in the changed-script sink audit and verify both its clean source and a synthetic dynamic read.
- Strip one BOM only at the start of raw candidate report input. Reject any remaining raw BOM before trimming or parsing an optional JSON fence. JSON-escaped values remain valid.

## Verification

Run the four targeted Node suites, strict OpenSpec validation, issue-required metadata validation and the candidate gate against origin/main. Require zero headroom alerts and passing matrix parity and script sink checks.
