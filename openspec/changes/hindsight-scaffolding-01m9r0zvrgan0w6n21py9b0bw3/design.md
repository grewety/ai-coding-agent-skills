---
metadata_version: 1
artifact: design
change: hindsight-scaffolding-01m9r0zvrgan0w6n21py9b0bw3
---

# Design

## Context

The scaffold builds starter documents through wiki-help, records managed runtime hashes and treats local notes separately. The checker already distinguishes tracked local paths from line-based hygiene findings. A Markdown-only rule would miss a committed MCP JSON file.

## Goals / Non-Goals

Provide a repeatable, offline setup recipe on init, project onboarding and approved upgrades. No dependency, service management, client installation, automatic memory access or change to dispatch authority.

## Decisions

- Export an opt-in snippet helper from scaffold.mjs. Document invocation and host-specific placement for agy, Hermes, Codex and Claude Code in onboarding and help. Return inert examples for mcp_config.json or .mcp.json with placeholders only. Keep real origins and credentials out of arguments, output, tracked templates and baseline data. Use a host-local secret reference. Never activate global settings.
- Allow only explicit interactive product pairing or wiki supervision. Derive a single safe slug from a verified binding. Reject ambiguity, collisions, traversal, encoded separators and reserved wiki-shared. Lock products by URL path with no override header. Only the Supervisor example uses the multi-bank root and fixed wiki-shared header. A routing header alone cannot enforce server authorization. Require appropriately scoped credentials and disable setup if isolation cannot be guaranteed.
- Show memory_mode: "tools", auto_recall: false and auto_retain: false. Exclude Honcho and flat global agy mounts. Require separate clean Driver and sealed Reviewer sessions with no memory plugin or mount, even when a human opted in. Deny missing or unsupported roles. Do not rely on prompt instructions to disable inherited plugins.
- Add the plugin directory to starter ignore coverage. For existing roots show the required ignore entry and verify effective ignore and untracked status before local use. Never edit tracked product files from the helper. Keep private placeholders in local templates and portable role guidance in AGENTS templates. Preserve existing notes and offer manual merge instructions on upgrades.
- Check tracked paths and text including JSON for memory key identifiers, private endpoints and raw credentials. Use redacted rule and location findings. Keep runtime detector source and inert placeholders clean without broad file exemptions.

## Risks / Trade-offs

Use disposable Git fixtures to test forced tracking, ignored files, redaction, clean starters, two product bindings, rejected roles, invalid slugs and upgrade preservation. Verify package parity and pin changes in the approved companions. Tighten store and relationship wording while retaining every scenario to fit the projected spec ceiling. Rollback removes the optional local setup under its owner's authority. No remote data migration occurs.
