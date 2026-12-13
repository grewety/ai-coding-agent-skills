# Deliver a first change

Add a link from a project’s README to its existing installation guide and prove that the link works.

> [!IMPORTANT]
> Installing the skills alone does not adopt this repository’s delivery workflow. Automatic worktree and issue creation during a proposal and protected publication and closure through `/openspec-delivery finish` apply only when the project has selected that delivery policy. Check the project’s own rules before you start.

## Propose

Use an adopting sandbox with the [skills installed](installation.md). Check that `docs/install.md` exists and the README lacks the link. Ask for `/openspec-propose link-install-guide` with a goal of reaching the guide in one click and preserving existing links. In this repository’s workflow a short proposal can create a worktree and issue, prepare a reviewed plan and continue under bounded authority. Request a draft explicitly if you want to stop at planning.

Record the returned full change name once. Read the proposal, delta, design and `tasks.md`. Require a test for a missing destination and review the allowed files and cost limits. Resolve findings before approval.

## Apply and verify

1. Use `/openspec-next inspect FULL_NAME` to read state. If execution is already underway, keep the same Driver. Otherwise confirm the exact plan approval and local grant.
2. For authorized local work use `/openspec-delivery FULL_NAME`. The Driver coordinates the upstream `openspec-apply-change` workflow. Add a link assertion, demonstrate its failure, add the README link and rerun the documentation suite.
3. Run the agreed build and `openspec validate FULL_NAME --strict`. Open the rendered README link. Have the Driver inspect the diff and retain the commit ID and gate results.
4. Obtain [independent review](../guides/independent-review.md) of the exact candidate. A changed link after review requires fresh evidence for the changed revision. Let the Driver update the native task under the project’s completion rules.

## Finish and archive

Stop at local readiness unless publication is authorized. In this workflow `/openspec-delivery finish FULL_NAME` authorizes protected publication, integration checks and record closure for that candidate. Verify the integrated link and checks, promote the accepted delta, archive the completed change and retain the receipt. Confirm the full change name resolves in the archive and the issue reflects acceptance.

> [!NOTE]
> These are agent requests. Replace `FULL_NAME` with the recorded identity. Printing a request grants no authority.
