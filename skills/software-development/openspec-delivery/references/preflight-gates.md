# Local candidate self-gate

In the AI Coding Agent Skills repository, run `npm run check:candidate` from
the candidate worktree before reserving paid cross-family candidate review or
opening a pull request. Run it again after changing the candidate.

Use `npm run --silent check:candidate -- --json --base <integrated-ref>` for a
machine-readable report against a specific local base. The default base is
`origin/main` and the command does not fetch. Use `--repo <directory>` to
select another checkout of this repository.

Fix hard failures before proceeding. Warnings identify remaining headroom.
The gate checks working-tree changes and the test inventory against review
export host-path policy, including a pass with a generic Linux temp root.
It runs strict OpenSpec validation when the CLI is available, validates
metadata, and builds the distribution in temporary storage that it removes.
Setting `HERMES_SOURCE` to an approved local checkout enables scanner parity
against the selected base. A skipped check is visible in the report.

`--skip-build`, `--skip-openspec` and `--skip-hermes` are available for
focused local iteration. Run the default checks for the candidate handoff.
This command supplies local verification and grants no review or publication
authority.
