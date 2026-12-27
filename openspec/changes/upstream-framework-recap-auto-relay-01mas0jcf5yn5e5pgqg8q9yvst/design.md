---
metadata_version: 1
artifact: design
change: upstream-framework-recap-auto-relay-01mas0jcf5yn5e5pgqg8q9yvst
---

# Framework feedback at wave closeout

## Context

The self-improvement loop already turns actionable findings into local work. Wave-Train requires evidence coverage before a successor. A project may also want to report a reusable defect to the skills project while its Supervisor rotates between Herdr panes.

## Goals / Non-Goals

Provide a repeatable, optional route from a verified recap to a sanitized Later brief and one informational message. Keep existing local evidence, governance, lease and dispatch gates intact. Exclude new automation, wiki schema changes, live integration tests, upstream publication and cross-project execution.

## Decisions

### Bind privately and check each action

Keep a short pointer in Supervisor SKILL.md. Document the following synthetic template in the Wave-Train reference for the current vault's gitignored `_meta/local.md`.

```markdown
## Upstream Framework Feedback Binding (Private)

skills_wiki_root: <private-vault-root>
skills_project_key: <upstream-project-key>
skills_herdr_match: <upstream-space-marker>
skills_lane: later
```

Verify the file is ignored and untracked, the root and project match the intended trusted vault, the marker is specific and the lane is exactly Later. Treat values as data. Check explicit Wave-Train authority separately for target intake and messaging. A local wiki grant or binding alone grants neither. Omission disables relay without migration.

### Filter before minting

In self-improvement-loop.md, classify actionable findings after the mandatory recap preview and coverage checks. A local deployment setting stays local. A repeatable skill defect with synthetic reproduction steps can travel. Keep uncertain classifications local. Strip private context before deriving titles, slugs or evidence. Never copy raw logs, usernames, machine paths, credentials or private project identifiers.

Check the bound project's `briefs/{now,next,later,shipped}/` immediately before each mint. Compare the slug without its minted suffix and any available normalized friction ID or hash (trim, lowercase, collapse whitespace). A match on any key, including within this batch, suppresses creation. Preserve a safe stable key in the brief body for future renamed matches. Defer on incomplete inventory or uncertain writes. Reconcile from the vault before any later attempt.

Use the trusted target CLI with separate arguments and complete the resulting brief with sanitized impact, reproduction, acceptance and applicable scope. Preserve the allocated identity.

```text
node <skills_wiki_root>/scripts/wiki.mjs brief-new --project <skills_project_key> --lane later --root <skills_wiki_root> --slug <safe-slug> --title <safe-title>
node <skills_wiki_root>/scripts/wiki-check.mjs --strict --root <skills_wiki_root>
```

Validate once after a nonempty batch, including partial creation. Record relative paths and check status. On failure retain unnotified paths for reconciliation and withhold the handoff. Never commit, push, promote, edit external product code or exercise upstream authority.

### Resolve the recipient at send time

In herdr.md, restrict `hc ls --json` to live matching upstream panes using the private marker and verified space. Discard finished, unrelated and unverified rows. Prefer a unique live `sup-*` Supervisor. Consider a unique Driver only if no Supervisor qualifies and the grant covers that recipient. Recheck identity with `hc get <handle> --json` before sending. Never cache or hardcode addresses.

For a validated nonempty batch, send one concise `hc send` with new vault-relative paths and the strict result. Leave review, promotion and execution to the upstream Supervisor under its own grants. Resume immediately. For missing permission, ambiguity, offline or rotating panes, or uncertain delivery, record unnotified paths and reason in the local wave record. Avoid retries and acknowledgement waits.

## Risks / Trade-offs

Concurrent writers can race a preflight scan. Use existing custody checks and reconcile conflicts without destructive cleanup. A missed notification costs visibility but leaves the Later brief discoverable. Removing the binding disables future relay while preserving evidence.

Extend the existing Supervisor documentation assertions with synthetic cases for grant separation, sanitization, cross-lane replay, strict validation, recipient choice and nonblocking failure. Preserve fixture isolation. Check version pins and distribution gates. Keep SKILL.md under 20,400 bytes and at most 500 lines. Leave the 24,568-byte AGENTS.md chain untouched.
