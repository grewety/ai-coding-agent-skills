---
metadata_version: 1
artifact: proposal
change: openspec-delivery-top5-33kb-pure-helper-split-01m9njnzb1z2bq4e53bmw0gqfa
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/863
---

## Why

Five OpenSpec Delivery scripts exceed 33,000 bytes. Reduce their size while preserving the 45-file package and existing behavior.

## What Changes

Move pure checks into existing delivery modules, test their inputs and outputs, and update the skill and plugin to 1.24.24.

## Impact

Only delivery internals and distribution references change. No capability or specification changes are required.
