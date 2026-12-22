---
metadata_version: 1
artifact: design
change: wiki-delivery-sync-yaml-frontmatter-hardening-01m9w5v2p6yjxmqgpyz7r7abdr
---

## Context

The four templates interpolate raw values. Issue intake already calls formatYamlScalar, but parseFrontmatter only removes surrounding quotes. Project and brief checks cannot catch a broken summary in a monthly log or a free-standing note.

## Goals / Non-Goals

Preserve text as read by Obsidian and the wiki CLI. Support the existing portable YAML subset without adding a runtime dependency, rewriting user notes or changing write authority.

## Decisions

Use formatYamlScalar on complete scalar fields in logNew, briefTemplate, claimLog and laterBrief, including composed titles. Pass actual null for a pending issue. Keep structural lists distinct from string values. Quote strings with YAML indicators, colon followed by space, whitespace before a hash, escapes, boundary whitespace or implicit YAML 1.1 types such as yes, on, numbers and null. Preserve ISO date fields and existing typed nulls. Decode JSON double-quoted escapes once and doubled single quotes literally. Reject malformed quotes and trailing tokens. Test upsertField and issue intake for repeated escaping.

Validate headers in the common wiki-check Markdown pass before role-specific checks. Include tracked and non-ignored untracked notes across all directories. Keep symlink, size and private-file safeguards. Fail malformed header bytes before binary skips. Recognize an initial standalone delimiter, LF or CRLF and closing delimiter at EOF. Ignore later body rules and fenced content. Recognize collection syntax before applying plain scalar rules. Preserve valid flow mappings, including the unquoted JSON object that laterText in wiki-heartbeat.mjs emits for roi_metric, and block lists such as tags and aliases in ordinary notes. Reject missing closure, malformed mappings and duplicate keys. Within plain scalars, including list items, reject unsafe leading indicators, mapping separators and comment truncation. Preserve safe URLs and fragments, tags and prs flow lists, trusted_approvers block and flow forms and dates. Report file and reason without raw values, continue collecting findings and exit unsuccessfully even without --strict.

## Risks / Trade-offs

Overbroad patterns reject valid quoted data. Use quote-aware validation and synthetic positive and negative fixtures in delivery-operations, briefs, Supervisor and wave tests. Require positive wiki-check fixtures for a heartbeat Later brief with its original roi_metric mapping and an ordinary note with block lists for tags and aliases. Assert both pass ordinary and strict checks and the metric still parses as the original JSON object. Compare emitted bytes and decoded values for all writers. Exercise ordinary notes, logs, project files and briefs, multiple errors, unchanged bodies and starter checks. Verify installer, npm and ZIP parity via the existing build and packaging tests. The packer reads canonical versions. Keep the existing module inventory and update only affected pins, guidance, changelog and assertions.

The current spec has five spare bytes. Condense existing wording without dropping obligations and check the projected archive against 36,000 bytes. Stop if preserving compatibility, security checks or package limits requires wider scope. Roll back by reverting the local implementation before publication.
