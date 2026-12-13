# Run independent review

Give a fresh reviewer a precise question, an immutable revision and a way to report findings without writing to the checkout.

## Review a candidate

1. Select **autonomous-implementation-review** alongside the development bundle. Verify the [external binding](../customize/reviewer-and-worker-backends.md) and choose a different model family from the implementer. Keep authorship and review sessions separate.
2. Record the base, candidate, scope, changed paths and gate evidence. Prepare sealed packets with the required source and contract context. Verify the export offline before launching Direct-CLI review.
3. Check phase authority, budget reservation, concurrency and timeout. Each authorized packet runs in a fresh session with its own disposable inputs. Preserve the client identity and integrity checks.
4. Replay the result offline. Compare every receipt with the expected packet and revision. Resolve coverage gaps or missing telemetry before crediting acceptance. Correct findings in scope, rerun affected checks and review the new revision under the selected policy.

## Choose the proof

An integrated parent selecting `receipt-only` allows evidence of packet delivery and a valid verdict without proving every file was read in full. Without a matching marker, retain the required whole-file evidence. Keep older plans on their original verifier. A planning verdict covers the charter. The candidate still needs its own review.

## Inspect a product diff

For an authorized Windows or Linux worktree review, point `worktree_review_cli` to the installed reviewer’s `scripts/review-direct-worktree.mjs`. The following template launches an external reviewer and may incur costs. Substitute a clean checkout, full revisions, approved model and a private prompt file. This example assumes an OpenAI implementer.

```sh
node "$worktree_review_cli" --repo WORKTREE --base BASE_SHA --head HEAD_SHA --implementer-family openai --client claude --model MODEL --prompt-file PROMPT
```

Capture the JSON receipt from stdout in a new private record file outside the reviewed worktree, other checkouts and Git metadata. Check the exit status, verdict, findings and coverage limitations. Verify the base and head revisions and confirm the worktree is unchanged. For [fork contributions](../multi-repo/zero-footprint-fork-contributions.md), inspect the product diff separately from the external plan.
