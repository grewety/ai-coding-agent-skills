# Plan and resume a change

Turn a request into an outcome the Driver can verify and resume after an interruption.

## Define the boundary

Write a short brief with the desired result, allowed files, invariants, exclusions, evidence and stop conditions. For a documentation link, name the destination and preserve all current links. Check the existing change inventory before creating anything. Keep the full name including any minted suffix throughout the change.

Use **openspec-delivery** to coordinate native planning. Choose Goal-First for a reversible outcome with freedom to adapt the method. Put acceptance checks, budget and local authority in the Goal Contract and use one native outcome checkbox. Choose Task-Guided when order, ownership or staged authority matters. Use the fewest tasks that preserve those boundaries.

For a [foreign fork](../multi-repo/zero-footprint-fork-contributions.md), select `--integration-mode external-upstream` with a separate store before freezing. Keep the approved digest through feedback. A new head requires new gates and full independent review.

## Review a screen before building it

For a primary user-facing change, give **capability-wireframes** the stable capability and screen keys, existing navigation and the states to compare. For example, show a guide sidebar expanded on desktop and collapsed on mobile. Review the static sketch with the Operator. Keep observable keyboard behavior in the spec and tests.

## Recognize the approval boundary

Freeze the plan at the project’s specified checkpoint. For a verified approval card use `approve` to accept only the plan or `approve and run` to accept both the exact plan and the displayed local terms. To revise a boundary, reply with a specific change such as `changes: preserve keyboard access` and wait for a new identity.

Check the policy adopted by the integrated parent before interpreting a short proposal request.

- **propose-to-freeze** can stop with one validated plan commit and an exact approval card. Record plan approval and bounded local execution authority separately.
- **propose-to-finish-ready** starts with a sealed authorized brief. Only after strict validation and accepted charter review can the matching frozen Goal Contract and remaining ceilings support local approval and execution. A narrower draft or no-commit instruction still applies.

Match the approval to the plan identity and the execution grant to its paths, time and spend limits. If a timeout intervenes, follow [recovery](../help/troubleshooting.md#recover-a-timed-out-attempt).

## Start or resume

- Ask `/openspec-next inspect FULL_NAME` for the current plan, revision, blockers and next safe action. This reads state only.
- After required planning review, exact approval and a bounded execution grant, `/openspec-next FULL_NAME` can advance the authorized outcome or eligible task group under project policy. Preserve tighter limits from an earlier session.
- Compare HEAD, planning identity and remaining budget with retained evidence. Stop on material drift. Keep implementation notes separate from the sole task list in `tasks.md`.

## Prepare a commit

Ask **git-commit-message** to draft a message from the staged diff. Preview the paths and the message together, for example `docs(start): link the installation guide`. Check unrelated edits stay out. Only an authorized Driver stages and commits the approved batch. Send the resulting revision through [independent review](independent-review.md).

## Merge and archive

After exact-candidate checks and independent acceptance, a separate authorized `/openspec-delivery finish FULL_NAME` can publish the branch and open the protected implementation PR. Verify the integrated revision and gates before the receipt and archive closure PR. Confirm closure and issue acceptance before retiring a clean owned workspace. No release or next change is implied.
