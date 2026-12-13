---
metadata_version: 1
artifact: design
change: external-store-env-probe-parity-01m9r623c4ns708h4q282fwhqq
---

# Design

## Context

The probe already receives both verified roots. Its adoption check sees both configurations, but its policy read and dry run always use the product. A legacy note reports a category without identifying files.

## Goals / Non-Goals

Keep readiness offline and read-only. Preserve single-checkout behavior except for proven pointer prompts. Leave interactive setup, Driver prompt handling and ownership checks unchanged.

## Decisions

1. Read product AGENTS.md first. Only absence permits the same bounded, link-safe read in a distinct store. Existing empty policy retains precedence. Preserve the adoption check and enforce the greater of 2.4.1 and the selected valid minimum. Fail on unsafe paths, read errors and malformed or repeated pins.
2. Select the store as runtime cwd only for a distinct store and missing product openspec directory. Treat ambiguous filesystem errors as blockers. Test both mixed cases because policy presence and directory presence are independent.
3. Validate process success, JSON shape and empty drift arrays before considering prompts. Require boolean asks. For true, require the sole legacy-artifacts note (allow its CLI message). Inspect the preview checkout using the CLI's legacy inventory, including markers and other integration locations. Require at least one tracked, clean openspec-*.md Windsurf workflow matching the repository route format and corresponding in-tree skill. Verify regular files, bounded reads, canonical containment and link-free components for routes and targets. Reject extra instructions, path escapes, unknown artifacts and incomplete inventory. A filename or note alone cannot establish provenance.
4. Exercise synthetic clean and mixed checkouts, higher store pins, precedence, unsafe policy, invalid pointers, genuine legacy files alongside valid routes, other prompts, malformed previews and local/global drift. Synchronize version references and current guidance within the approved paths.

## Risks / Trade-offs

CLI inventory changes could hide other artifacts. Block the exception when inventory coverage cannot be established. Reuse probe helpers and simplify existing code within the script budget. Stop for review if safe verification cannot fit.

The freeze grants no implementation. Require Supervisor charter-v1 review and separate approval and local grant. Respect the remaining 90-minute window, Wave 134 expiry and cumulative review ceilings. Stop on drift or exhausted authority.
