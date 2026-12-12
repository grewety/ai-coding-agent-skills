---
metadata_version: 1
artifact: proposal
change: script-cap-recalibration-and-tab-cleanup-01m9mkp42mx634cgz6c4725xbc
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/793
---

## Why

Separate script budgets have led to indentation changes just to recover bytes. Contributors need room to keep review code readable and an early signal before a script reaches its limit.

## What Changes

- Warn at 46,000 bytes and reject scripts above 50,000 bytes in OpenSpec Delivery, Autonomous Implementation Review and Wiki Delivery Sync.
- Allow 46 delivery files and 45 reviewer files. Keep the shipped inventories unchanged.
- Restore two-space indentation in four reviewer scripts, share strict JSON parsing and remove an unused argument.

## Impact

The candidate gate, package tests and contributor guidance change together. Ship Autonomous Implementation Review 0.38.16 in autonomous-orchestration 1.28.16. Runtime limits and Hermes checks remain unchanged.
