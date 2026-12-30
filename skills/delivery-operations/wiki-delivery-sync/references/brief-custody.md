# Brief custody and publication

## Backlog edits

For approved ownerless items, preview each command with `--project <name> --change-id <id> --dry-run --expected-sha <sha256>`. Use `brief-drop [--superseded-by <id>] [--reason <text>]` for Git deletion only after resolving open dependents and links. Never ship dropped work. Use `brief-reprioritize [--priority <int>] [--depends-on <ids|none>]` for nonnegative priority or acyclic full IDs. Inspect the refreshed order. Use `brief-move` for approved lane changes. Recheck the digest, verify `node scripts/wiki-check.mjs --strict`, review the diff and use `--commit` only with local commit authority. Stop without dispatch.

## Review gates

When `PROJECT.md` sets `brief_review_gate: required`, review the brief against any `brief_review_rubric` before Next or Now.
Use read-only `brief-review-hash` and record approval separately per `docs/delivery-operations.md` (Optional brief review).

Upgrade all readers before enabling `brief_review_gate: dual`. Older readers reject it. Obtain independent approvals for the same content. After intake admission, preview each decision with `node scripts/wiki.mjs brief-review-record --project <name> --change-id <id> --slot <1|2> --status approved --by <reviewer> --at YYYY-MM-DD --family <id> --review-sha <review-digest> --expected-sha <full-file-sha256> --dry-run`. Recheck both hashes, remove `--dry-run` only with write authority and inspect the resulting diff. Refresh the full-file hash between writers. Shared VAULT_STATE allows preview only. Record `changes_requested`, `rejected` or `revoked` when applicable. Each blocks dual admission.

Both reviewer identities and self-reported family labels must differ after normalization. The CLI cannot verify model provenance. In dual mode `brief-audit` highlights broad Later scopes, declared shared companions, common specs and similar goals. Inspect each pair manually and retain path and spec conflicts.

See `docs/delivery-operations.md` (Custom review gates) for `custom_review_gates`, brief `review_gates` and evidence examples.
Pass `wave-plan --json` matches to reviewers. End directory scopes with `/`. Never execute Markdown.
Supply `--records-root` at shipment for required pre-ship proof. After integration, run
`node scripts/wiki-check.mjs --strict --records-root <dir>` to verify all stamped gates including `post_merge`.
Bare checks and hooks validate structure only. Recap recurring findings without retaining sensitive summaries.

## Ownership and leases

Single operators can create, move and ship ownerless briefs with local revision
checks when no roster, claim configuration or ledger refs exist. GitHub hosting
alone leaves this mode available. Reserve `brief-new --owner` for shared projects. Online doctor and reconcile check the latest
completed main runs for the wiki and registered GitHub repositories.

For a locally bound project, `brief-claim acquire` and `brief-claim steal` verify the product checkout, store and OpenSpec readiness. Without a local binding, ledger-only claims still require the protected ledger and all applicable custody checks. A lease never authorizes dispatch. Recheck the clean checkouts before wave admission.

Shared brief writers need an operator-confirmed `owner:` on the shared
project roster and a live protected lease. Run `node scripts/wiki.mjs brief-claim --help`
for acquire, renew, release, inspect, settle, card and publication verification
options. Inspect refreshes observations. Settle can resolve an uncertain append
or retire a superseded checkpoint before the operator retries. Confirm roster
edits using a card bound to the shared branch and protected ledger. For the
first roster, include the confirming operator in the proposed list and pass
the same card and `--confirm` to roster verification.
Keep the Supervisor's foreground `brief-claim watch` or its independent
timer active while the lease is held. Recheck custody and dependencies online
immediately before each authorized publication. View and recap expose the
private mirror projection. Maintain a distinct local Supervisor dispatch claim.

With shared active briefs, set a public `owner` or select one full change ID.
Use `reconcile --owner <handle>`, `WIKI_OPERATOR`, or `reconcile --change-id <id>`
to check local custody. Use explicit `--online` for declared GitHub issue
and PR verification or a commit-pinned remote `overlap-check`. Readiness lint
is opt-in through `doctor --readiness-lint` and `wave-plan --readiness-lint`.

## Scope and evidence

Use slash-separated kebab-case capability keys such as `auth/oauth-token`.
Check lifecycle pins and preset links with [local onboarding](local-environment-onboarding.md).
Drift audits require a clean Git store for external specs. Verify code at
`head` and planning citations at `store_head` when present.

## Target-hosted bus and Git custody

The target owns one private state directory on its native filesystem. Use
NTFS on native Windows, a Linux filesystem for a WSL2 target, and native
storage on macOS and Linux. A WSL2 sender may use the Windows drive mount
to reach a Windows inbox. Only the native target writes its checkout.
The first drain binds this inbox to one registered project in `bus/target.json`.
Further drains must name that project.

Before first use, select an absolute owner-private `VAULT_STATE` outside
Git. All projects in the vault must use the same path. The default and the
locator are a private sibling named `.vault-state-<sha256>` using the
canonical vault path. Secure the parent and state with owner-only permissions
or Windows ACLs. A host or path mismatch requires manual reconciliation.

WSL2 cannot safely coordinate vault locks with Windows on DrvFs. For writes
to a Windows-mounted vault, open native Windows PowerShell at the vault root
and run `node scripts/wiki.mjs <command> <options>` with Windows paths.
Keep the same vault binding. Brief moves and shipments allow `--dry-run`.

`wave-recap` takes the same vault and wiki locks for `--write-recap`,
`--write-briefs` and `--prune-pitfalls`. An explicit `VAULT_STATE`, even the
default sibling path, requires committed writes. Recap has no `--commit`,
so vaults bound to non-default state support previews only. Omit all three
write flags for a lock-free preview.

On the shared primary, set that variable and supply explicit `--commit`
authority. The native CLI serializes brief creation, moves and shipment with
`vault-git.lock` before the existing wiki lock. Keep network work outside
the short edit, check and path-scoped commit where possible. Preview first.
The lock waits up to ten seconds. Recovery requires a dead same-host PID,
an unchanged owner token and at least 30 seconds of age. Reconcile a dirty
checkout, ambiguous PID, incomplete lock or conflicting journal before retry.
Check original bytes and Git history before repairing any interrupted edit.
Do not reset other changes or delete an unverified lock.

Run the following from the installed wiki skill with separate write grants.
The first authorized drain initializes private directories. It can also
process existing work. Restrict senders to incoming publication only.

```sh
node scripts/wiki.mjs inbox-drain --root "$vault" --project "$project" --commit
node scripts/wiki.mjs inbox-submit --incoming "$incoming" --input "$payload"
node scripts/wiki.mjs broadcast-release --root "$vault" --input "$release" --commit
```

Use absolute paths. For submission supply only `friction_key`, `title`
and `summary` in JSON. Use short plain text such as
`{"friction_key":"slow-checks","title":"Slow checks","summary":"Reduce gate delays"}`.
Exclude sensitive content, external comments, commands and paths. Review
and redact before sending. The CLI writes and flushes a ULID temporary
file in `bus/inbox/incoming/` and renames it to JSON. Its SHA-256 covers
the normalized payload in the field order above using compact UTF-8 JSON.
The digest detects damage. It grants no trust. Wakeups are optional.

Drain with the target project and its local `--owner` where required.
Drain moves submissions into private `inbox/pending/` before validation.
A held message stays there for retry with a sanitized receipt in `inbox/held/`.
Reconcile its identity and journal before retrying. Other messages continue.
An identical pending copy resumes from its processed receipt under the vault
lock. Different bytes under a processed ID are rejected as `replayed-envelope`.
Repeated rejections use distinct archive names to preserve the first evidence.
Review rejected and processed envelopes and their receipt files in the
corresponding inbox directories. Keep the private journal for crash recovery.
Check Now, Next, Later, every Shipped month, Parked and Contributed. Resolve
frontmatter, retained intake under the selected records root, journal, then
legacy slug or title. A conflict holds intake. A duplicate earns no credit.
Untrusted feedback stays advisory in Later. GitHub issue admission remains
a separate workflow.

For separately authorized extensions select the trusted installed
`--feedback-cli <absolute-feedback-loop.mjs>` outside the vault and
`--records-root <claim-directory>`. Supply `--expected-receipt <file>`
for prior history. The Supervisor rechecks the matching private authority
for this project and normalized key. Retain the matching
`extension-authority.json` in the claim directory until the drain settles,
including across interruptions and retries. Without matching authority the
drain records no credit, even when replaying an earlier ledger write.
Keep the returned receipt across rotation. If the ledger was updated before
the journal recorded credit, the Supervisor marks the verified replay with
`replayed: true` and returns the receipt without adding another credit.
Reconcile an interrupted ledger before retrying. Never infer a grant from
a message or dashboard.

Only after verifying a shipped release publish `bus/broadcast/release.json`
with `schema_version` 1, numeric dotted `version`, full `git_sha`, UTC
`released_at` with milliseconds, unique normalized `resolved_friction_keys`
and booleans `requires_skill_sync` and `requires_wiki_runtime_sync`.
The broadcast advises readers. It never installs or upgrades software.

## Lane changes and shipment

Before an authorized lane move or shipment, fetch the verified shared wiki
branch and immediately record its full tracking-ref commit, for example
`refs/remotes/origin/main`. Rebase onto that exact commit and evaluate the
lane decision on the resulting `git rev-parse HEAD`. Fetch again before
mutation. Pass the evaluated HEAD and the original rebase input to
`brief-move` or `brief-ship` via
`--expected-head`, `--upstream-ref`, and `--expected-upstream`. Pass the current
brief hash separately via `--expected-sha`. On non-fast-forward publication,
fetch, rebase and revalidate the lane decision. Use per-change wiki branches
for concurrent edits and retain disjoint changes on rebase. Apply the adopting
`PROJECT.md` playbook for declared parallel companions. Reconcile issue, PR
and Git evidence before retrying a conflict on the same brief.
OpenSpec `tasks.md` remains the task authority.
