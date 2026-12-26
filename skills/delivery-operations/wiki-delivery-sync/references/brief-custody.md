# Brief custody and publication

## Review gates

When `PROJECT.md` sets `brief_review_gate: required`, review the brief against any `brief_review_rubric` before Next or Now.
Use read-only `brief-review-hash` and record approval separately per `docs/delivery-operations.md` (Optional brief review).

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
