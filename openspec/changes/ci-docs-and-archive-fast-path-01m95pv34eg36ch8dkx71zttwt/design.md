---
metadata_version: 1
artifact: design
change: ci-docs-and-archive-fast-path-01m95pv34eg36ch8dkx71zttwt
---
# Design

## Context

`Verify skills` runs the full inventory on Ubuntu, macOS and Windows. The required `verify` job currently reduces that matrix to a single status. The repository has an offline metadata validator and four focused suites. Its npm manifest installs no OpenSpec CLI.

## Goals / Non-Goals

Reduce verification time for explicitly allowlisted pull requests while keeping full coverage on every main push and every other pull request. Preserve the existing branch protection check, workflow permissions, concurrency, native matrix and publishing workflows.

## Decisions

### Job graph

| Job | Dependencies | Condition and work |
| --- | --- | --- |
| `classify` | None | Ubuntu. Always run. Checkout only for pull requests. Output the literal string `true` or `false`. |
| `verify-fast` | `classify` | Ubuntu. Require `github.event_name == 'pull_request'`, `needs.classify.result == 'success'` and `needs.classify.outputs.fast_path == 'true'`. |
| `verify-native` | `classify` | Use `if: ${{ !cancelled() && (github.event_name != 'pull_request' \|\| needs.classify.result != 'success' \|\| needs.classify.outputs.fast_path != 'true') }}`. Preserve the existing Ubuntu, macOS and Windows jobs, including complete `npm test` and `npm run build` on all three. |
| `verify` | `classify`, `verify-fast`, `verify-native` | Ubuntu. Keep job ID and check name `verify`, with `if: ${{ always() }}`. Pass dependency results and output as environment values to the aggregate step. |

Preserve the exact triggers and workflow concurrency. Reuse the existing pinned checkout and setup-node actions with their major-version comments. Every checkout explicitly disables credential persistence. Every setup-node explicitly disables package manager caching. CI retains workflow-level `contents: read` and defines no job permission overrides.

### Compare the exact pull-request commits

1. Use the normal `pull_request` event and check out its exact merge SHA with `fetch-depth: 0` and `persist-credentials: false`. Use event base SHA, head SHA and merge SHA through environment values. Validate them as full 40-character lowercase hex SHAs before passing them as Git arguments. Verify checkout HEAD matches the event merge SHA and its two parents match the event base and head, in order. Never substitute live branch tips, a local shallow boundary or a truncated files API.
2. Resolve `git merge-base --all <base> <head>` and require exactly one valid merge base. Run `git diff --no-ext-diff --no-renames --name-only -z <merge-base> <head> --`. This yields the PR diff and represents a rename as deletion plus addition, so moving a path across the allowlist boundary is ineligible in either direction. Deletions are checked against the removed path.
3. Use a built-in Node script in the YAML with shell-free Git argument arrays and byte-preserving stdout. Require successful exit and complete NUL framing before evaluating records. An empty diff, missing terminal NUL, empty record, Git error, unavailable object, ambiguous ancestry or exceeded capture limit yields `false`. For path matching, treat slash as the only separator. Reject backslashes and empty, `.` or `..` components. Match case-sensitively against the three exact literals `README.md`, `AGENTS.md`, `.github/AGENTS.md`, or a nonempty descendant of the exact prefixes `openspec/` or `docs/`. A root dotfile is ineligible. A nested dotfile such as `openspec/changes/<change>/.openspec.yaml` is covered by its allowlisted subtree. Preserve whitespace, newline, tabs and non-ASCII bytes in names.
4. On push, skip checkout and the diff and emit `false`. On checkout failure, have the checkout step continue with its original outcome available. Use `!cancelled()` on the final classifier step so earlier step failures still permit fallback. For a failed or skipped PR checkout or any recoverable classifier error, write `false` once. Emit `true` only at the end of a complete successful classification. If a non-cancelled run has a failed classifier or missing output, select native verification and reject the aggregate. If a superseded PR run is cancelled during classification, neither validation route starts. Reserve `always()` for the required aggregate job.

### Ubuntu fast-path commands

Use the event checkout and Node 22 with the existing action pins. Run the following in order. Install the exact OpenSpec version into a runner-temporary npm prefix with lifecycle scripts disabled, leaving the repository dependency manifests and lockfile untouched. Verify the isolated binary reports `2.3.0` before using it. The CLI install uses npm registry access. Tests and validation run locally.

```bash
npm ci
npm install --prefix "$RUNNER_TEMP/ci-openspec" --no-save --ignore-scripts @fission-ai/openspec@2.3.0
test "$("$RUNNER_TEMP/ci-openspec/node_modules/.bin/openspec" --version)" = 2.3.0
"$RUNNER_TEMP/ci-openspec/node_modules/.bin/openspec" validate --all --strict
npm run validate:openspec -- --require-issue
node --test tests/openspec-metadata.test.mjs tests/openspec-references.test.mjs tests/documentation.test.mjs tests/ci-supply-chain.test.mjs
npm run build
```

### Aggregate truth table

The aggregate step compares exact strings.

| Classifier result | `fast_path` | Fast result | Native result | `verify` |
| --- | --- | --- | --- | --- |
| success | true | success | skipped | pass |
| success | false | skipped | success | pass |
| any other combination | | | | fail |

The final row includes both skipped, both successful, missing or malformed output, an unsuccessful classifier, any failed or cancelled applicable job, and an inactive job that reports any status other than skipped.

### Offline verification

- Parse the committed YAML with the existing test helper. Pin the exact `verify-native` condition, including `!cancelled()`, and check that a cancelled PR run with a cancelled classifier cannot start the native matrix. Verify job IDs, dependencies, remaining routing conditions and command inventory, trigger and concurrency preservation, all action SHA pins and comments, checkout and setup-node security settings, permissions and native matrix.
- Execute the workflow classifier source extracted from YAML using Node and a temporary Git repository. Cover each allowlisted location, archive moves with `.openspec.yaml`, mixed diffs, docs deletions, code deletions, renames in both directions across the boundary, refs with a diverged base, empty diffs, unavailable or mismatched SHAs and Git failure. Exercise whitespace, newlines and non-ASCII names without splitting records. Use synthetic byte input where a filesystem or Git cannot represent a malformed path, including traversal and malformed framing. Test main push and checkout failure with inputs that would otherwise qualify and prove that Git is not needed for those branches.
- Execute the aggregate step source extracted from YAML over the full cross product of dependency statuses and valid, missing and invalid classifier output. Check exactly the two passing tuples. Keep the existing workflow pin and permission negative controls and add a setup-node cache regression fixture.

## Risks / Trade-offs

Full-history checkout and isolated CLI installation add overhead to the fast path. Use actual GitHub Actions timings on representative archive and docs pull requests to assess the 1–2 minute target after separately authorized publication. Main pushes and PRs with any disallowed path still use the full matrix. Offline tests verify the decision logic and workflow contract. Hosted timing and scheduler behavior require live evidence.

The fast path accepts deferred detection of regressions in assertions that inspect allowlisted files. Every push to `main` runs the full three-OS test inventory, including other suites that read allowlisted files, such as `tests/claude-packaging.test.mjs`, `tests/openspec-delivery.test.mjs`, `tests/openspec-orchestration-core.test.mjs`, `tests/operator-workflow.test.mjs`, `tests/low-touch-review.test.mjs`, `tests/native-installation.test.mjs`, `tests/skills.test.mjs`, `tests/change-guard.test.mjs` and `tests/terminal-adapters.test.mjs`. The opt-in OpenSpec CLI compatibility probe exercises additional assertions on allowlisted files in `tests/openspec-cli-lifecycle.mjs`. Fast-path `verify` certifies the focused allowlist checks.
