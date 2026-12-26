---
metadata_version: 1
artifact: design
change: codex-sandbox-git-and-agy-stream-json-guidance-01marta3eyfextb2cy1harqe0f
---

# Design

## Context

The Driver checklist expects a clean candidate for Supervisor verification. A writable linked checkout can still have read-only Git metadata. The AgY reference already requires tool denial and ordered text checks but leaves the stdin shape implicit. Herdr rotation and Driver retirement use different ownership checks.

## Goals / Non-Goals

Put recovery instructions at the point of failure and keep each portable skill usable alone. Keep the existing review parser, dispatch adapters, wiki commands and retirement helpers unchanged. Examples convey no authority to run them.

## Decisions

### Preserve the candidate across the sandbox boundary

In `driver-safeguards.md` and `dispatch.md`, describe Codex `workspace-write` with the parent repository's `.git/worktrees/<name>` mounted read-only. When `git add` or `git commit` cannot create `index.lock`, leave the verified edits in place. Record the base, changed paths including new files, diff and gate evidence. Never remove the lock or broaden access.

Where expressly permitted, a writable scratch repository can hold one commit directly above the agreed base. Verify the bundle prerequisite, single tip, parent and resulting tree against the edited files. A bundle of the original HEAD alone omits uncommitted edits. Reject drift.

In the same edit, qualify the opening ownership rule in `skills/delivery-operations/release-train-supervisor/references/dispatch.md` (line 3). The isolated Driver owns implementation and Git by default. Only where adopting-project policy and an explicit grant both permit Supervisor Git writes may the Supervisor stage and commit verified worktree edits on the host or import a verified single-commit bundle. This repository retains Driver-only Git ownership. Require exact-candidate review, E2E and all applicable gates on the clean HEAD before `finish-ready`. Integrate only under separate authority.

### Frame and verify AgY messages

In `cli-efficiency.md`, send one newline-terminated JSON object to `agy --input-format stream-json --output-format stream-json`. Serialize prompt text with a JSON encoder.

```json
{"event":"user","message":{"content":"<prompt>"}}
```

The Go decoder `printmode.StreamInputUserMessage` needs `event` (`"type":"user"` alone omits it) and an object under `message` (a string fails decoding). Read the terminal line with `event === "result"`. Surface `result.error` on failure and require nonempty `result.response` consistent with ordered deltas on success. Keep command denial and conversation checks. Near `print_timeout`, a manual fallback may include the full diffstat plus code, tests and config patches. List omitted paths and flag incomplete coverage. Required independent review still applies.

### Check closeout examples against command parsers

This repository provides `worktree-lifecycle.mjs`, `archive-change.mjs`, `check-candidate.mjs` and `verify-pages-parity.mjs` in its root `scripts/` directory. Neither packaged skill (`wiki-delivery-sync` or `release-train-supervisor`) ships these helpers. Use each example only where the adopting checkout provides the corresponding root script. Standalone installations need no changes.

Use `closeout.md` for shipment and carry matching examples in `cli-efficiency.md`. Show the following synthetic preview.

```sh
node scripts/wiki.mjs brief-ship --project demo --change-id "$CHANGE" --summary "Updated guide" --shipped-commit "$SHA" --date 2026-12-26 --dry-run
```

Adopters enforcing `pre_plan` or `pre_finish` review gates must also pass `--records-root <dir>` or set `RECORDS_ROOT`.

Avoid `--shipped-date` and `--commit-sha`. Reserve `--commit` for the authorized write. Quote YAML scalars containing whitespace before a hash, as in `next_action: "Review #42"`.

- Use `worktree-lifecycle.mjs create --no-link-node-modules` before `archive-change.mjs` so an untracked dependency link cannot fail the scope check.
- For a verified untracked dependency copy and a verified squash merge with branch deletion authorized, show `worktree-lifecycle.mjs retire --remove-copied-node-modules --force-branch`. Apply each flag only for its own condition.
- Capture banner-free JSON with `node scripts/check-candidate.mjs --json`. Show positional `verify-pages-parity.mjs <dir> <url> [retries] [delayMs]`.
- Repeat `delivery-wiki upgrade --replace-runtime` on both `--dry-run` and matching `--preview-id <id> --confirm`. Use `pnpm run deploy` for an authorized workspace script named `deploy`.

### Retire only the owned Driver

In `herdr.md` and `cli-efficiency.md`, retain a finished hc, Herdr or Orca session for warm follow-up only during active review, E2E or pending fixes. Once integrated on `main`, pushed and verified, with the worktree deleted, the Supervisor MUST immediately retire any remaining finished Driver. Verify the exact grant and terminal identity before cleanup. Use `hc kill <t> && hc rm <t>` for a running process, remove only the record for an exited process, or use the qualified adapter equivalent. Respect Orca's earlier stop and check for absence before acting again. Verify removal and report blocked cleanup immediately. Keep Supervisor rotation separate.

## Risks / Trade-offs

- Partial review can hide documentation errors. Check examples directly against CLI options and use synthetic success and failure fixtures. Avoid live deployment or destructive tests.
- Version drift can break installers. Bump Supervisor 1.31.1 → 1.31.2, wiki skill, scaffold and CLI 1.39.2 → 1.39.3 and bundle 1.49.1 → 1.49.2 together. Check guides, changelog, packaged files and version assertions. The wiki skill starts at 23,823 bytes. Keep both skill edits version-only and leave current specs untouched.
