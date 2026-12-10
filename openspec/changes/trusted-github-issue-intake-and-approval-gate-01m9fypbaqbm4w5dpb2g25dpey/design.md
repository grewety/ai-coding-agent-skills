---
metadata_version: 1
artifact: design
change: trusted-github-issue-intake-and-approval-gate-01m9fypbaqbm4w5dpb2g25dpey
---

## Context

Wiki lanes route operator work. GitHub issue and comment text comes from an
external system. Existing wiki claim and planning authorities still apply.

## Goals / Non-Goals

Require current, content-bound maintainer approval for live intake into
Next. Quarantine sparse and unapproved issues, surface holds and external
closure, and preserve the original brief and its name across rechecks.
This change covers GitHub.com public repositories and local wiki writes.

## Decisions

- Use the numeric account and association on the approval evidence. A label
  event without association must identify the pinned account and login.
  Honor only the latest active label application. A slash-command comment
  must be unedited and at least as recent as the latest issue edit.
- Use REST for issue lists, label history and comments and a read-only
  GraphQL query for the last edit and revision readback. Compare revisions
  across the reads and refuse ambiguous evidence.
- Hash the canonical original title and body. Strip hidden controls and
  comments from display excerpts. Briefs use fixed text and carry trusted
  command options only. Replay can classify evidence and stage Later briefs.
- Serialize intake writes and publish each brief exclusively. Require live
  approval again when moving a pinned brief into Next or Now and when
  selecting a pinned brief in wave planning.

## Risks / Trade-offs

Actionability is a conservative textual check. Maintainers can declare
relative scope explicitly and operators still define the approved plan.
Later or Next briefs with a changed pin require an authorized local review
and re-pin after renewed maintainer approval.
