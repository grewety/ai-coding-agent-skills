---
metadata_version: 1
artifact: design
change: wiki-delivery-sync-script-headroom-and-delivery-specs-trim-01m9ardkjk1g4yyhttvh0dks05
---

## Decisions

Keep filesystem and process operations in their existing scripts. Move GitHub identity parsing and lease validation and timing to the existing publication evidence module. Move starter document rendering to the wiki guidance module. Preserve the existing exports, CLI entrypoints, starter documents and runtime inventory.

Edit both specifications through modified requirements. Preserve every requirement and scenario, including refusals and authority conditions. Keep the current specs untouched in this phase and project each effective post-archive spec at 34,000 bytes or less.

Keep the wiki package at 32 files or fewer and each script at 41,500 bytes or less. Synchronize the canonical skill, npm CLI, bundle, documentation and tests in the same commit.

## Verification

Run the phase brief's isolated imports and package size assertions, eight targeted test suites, distribution build, both OpenSpec validators and candidate gate. Confirm a clean local commit, then write the atomic checkpoint for Supervisor review.
