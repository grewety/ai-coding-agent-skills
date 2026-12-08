---
metadata_version: 1
artifact: design
change: supervisor-rotation-pane-cleanup-and-pr-watch-hardening-01m99txgk2efqcccvqn63xfw8r
---

## Context

Wave 17 exposed avoidable waiting during pane turnover, sequential PR
publication and local verification, as well as intermittent PR readback races.

## Decisions

- Keep the Supervisor entrypoint below 6,500 characters and the package within
  50 files by moving detailed lifecycle instructions into the existing CLI
  playbook. Put adapter-specific rotation checks in the Orca and Herdr guides.
- Carry the verified predecessor handle in the private successor prompt.
  The successor may close it after verifying live turn startup, exact prompt
  ingestion and focus. Recheck pane ownership inside the verified wiki workspace
  before closing any stale Supervisor pane. Ambiguity preserves the pane.
- Update unpublished second and later sibling candidates from the verified
  default branch after the preceding merge. Rerun the required exact-head gates
  and independent review before an authorized first push. The phase brief lists
  targeted local gates, and CI runs the full three-OS matrix.
- Retry the whole PR observation once after a 1.5-second delay for the two
  identified transition errors. Use the same transport and overall deadline.
  Success still requires the final head and merge-state readback. Other errors
  exit immediately. Tests inject a delay callback to exercise this offline.
