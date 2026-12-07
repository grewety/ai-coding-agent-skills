# Local candidate self-gate

When the adopting project configures a local candidate self-gate, run its
command from the candidate worktree before reserving paid cross-family
candidate review or opening a pull request. Run it again after changing the
candidate. A project can expose the gate as `npm run check:candidate`.

For the implementation exposed by that npm script, use
`npm run --silent check:candidate -- --json --base <integrated-ref>` for a
machine-readable report against a specific local base. The default base is
`origin/main` and the command does not fetch. Use `--repo <directory>` to
select another checkout and `--timeout-ms <milliseconds>` to override the
subprocess timeout for a slower host.

Fix hard failures before proceeding. Warnings identify remaining headroom.
The gate checks working-tree changes and the test inventory against review
export host-path policy, including a pass with a generic Linux temp root.
It runs strict OpenSpec validation when the CLI is available, validates
metadata, and builds the distribution in temporary storage that it removes.
Setting `HERMES_SOURCE` to an approved local checkout enables parity against
the selected base. The gate executes the candidate repository's scanner
entry point with that trusted Hermes source. Relative `HERMES_SOURCE` paths
resolve from the calling directory, including when using `--repo`. A skipped
check is visible in the report.

`--skip-build`, `--skip-openspec` and `--skip-hermes` are available for
focused local iteration. Run the default checks for the candidate handoff.
This command supplies local verification and grants no review or publication
authority.
