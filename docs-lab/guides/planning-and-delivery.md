# Plan and resume a change

Turn a request into an outcome the Driver can verify and resume after an interruption.

## Define the boundary

Write a short brief with the desired result, allowed files, invariants, exclusions, evidence and stop conditions. For a documentation link, name the destination and preserve all current links. Check the existing change inventory before creating anything. Keep the full name including any minted suffix throughout the change.

Use **openspec-delivery** to coordinate native planning. Choose Goal-First for a reversible outcome with freedom to adapt the method. Put acceptance checks, budget and local authority in the Goal Contract and use one native outcome checkbox. Choose Task-Guided when order, ownership or staged authority matters. Use the fewest tasks that preserve those boundaries.

## Review a screen before building it

For a primary user-facing change, give **capability-wireframes** the stable capability and screen keys, existing navigation and the states to compare. For example, show a guide sidebar expanded on desktop and collapsed on mobile. Review the static sketch with the Operator. Keep observable keyboard behavior in the spec and tests.

## Start or resume

- Ask `/openspec-next inspect FULL_NAME` for the current plan, revision, blockers and next safe action. This reads state only.
- After required planning review, exact approval and a bounded execution grant, `/openspec-next FULL_NAME` can advance the authorized outcome or eligible task group under project policy. Preserve tighter limits from an earlier session.
- Compare HEAD, planning identity and remaining budget with retained evidence. Stop on material drift. Keep implementation notes separate from the sole task list in `tasks.md`.

## Prepare a commit

Ask **git-commit-message** to draft a message from the staged diff. Preview the paths and the message together, for example `docs(start): link the installation guide`. Check unrelated edits stay out. Only an authorized Driver stages and commits the approved batch. Send the resulting revision through [independent review](independent-review.md).
