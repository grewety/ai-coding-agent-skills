---
metadata_version: 1
artifact: design
change: root-script-sast-added-lines-and-w109-contract-polish-01m9n18bdjckwq6ymscj4dr4cg
---
# Design

## Decisions

Scan new and non-exempt root scripts in full. Only exempt root scripts present in the base tree use changed tokens from the filesystem call through the first argument, including nested expressions. Keep callback checks, manifest and descriptor exemptions, and packaged script warnings separate.

Capture the entire numeric token before checking grouping and rejecting redundant leading zeros. Scale valid values to bytes and allow an absolute tolerance of 0.000001 bytes for floating-point rounding. Use one reviewer character limit for matching and diagnostics.

Route optional and required metadata reads through one helper that preserves the original error code and adds missing path context.

## Risks and verification

The sink check resolves direct imports lexically. Exercise Git postimages, unchanged calls, multiline paths and guarded reads in fixtures. Test malformed groups, fractional byte units and oversized configuration and Markdown files.
