---
metadata_version: 1
artifact: design
change: w110-r3-sast-append-write-and-contract-precision-polish-01m9n36fzafpnw470wbejv67dt
---

## Context

Root scripts with historical exceptions use Git line information. Packaged scripts have a narrower callback policy.

## Decisions

Use the existing root method filter before checking changed lines. Retain the literal, descriptor and release manifest exceptions. Check untouched legacy writes alongside new calls in the same fixture.

Scale validated decimal digits and the expected byte count to a common denominator with BigInt. This preserves exact decimal and binary unit conversions even when a near miss would round to the same floating-point value.

Wrap read and UTF-8 failures with a repository-relative message and the original cause. Copy available codes and propagate ENOENT unchanged so optional files remain optional.

## Risks

Stricter checks may expose inaccurate limits or newly introduced dynamic paths. The focused tests cover valid alternatives and unchanged legacy lines.
