# GitHub automation

## Purpose

Verify skill packages and publish the tested static distribution site to GitHub Pages.

## Ownership

- `workflows/ci.yml` owns credential-free pull-request and branch verification.
- `workflows/publish-skills.yml` owns tested builds and Pages deployment on main or manual dispatch.
- `workflows/release.yml` owns numeric version-tag release verification, GitHub Release publication and optional npm publishing.

## Local Contracts

- Every push to `main` runs `npm ci`, the full `npm test` inventory and `npm run build` on Node 22 on Ubuntu, macOS and Windows. Each native runner configures Git for LF checkouts and long paths before checkout. Platform-specific fixtures run where their native prerequisites are available. New or revised platform skip guards state the reason.
- Only a nonempty pull-request diff confined to `openspec/**`, `docs/**`, `README.md`, `AGENTS.md` and `.github/AGENTS.md` uses focused Ubuntu verification. Classify the complete NUL-delimited diff from the verified event merge base to the head, matching case-sensitively and checking deletions and both sides of renames. Empty diffs, paths outside the allowlist and classification or checkout errors route to the native matrix. Cancelled runs do not start native verification.
- Verify unfiltered pull-request events and pushes to `main`. Cancel stale runs for the same pull request. Give each main push its own concurrency group to preserve both pending and running post-merge verification.
- The aggregate `verify` check requires successful classification, a successful selected route and a skipped inactive route. Fast-path success certifies strict OpenSpec and metadata validation, the four focused offline suites and the distribution build. Every push to `main` runs the full three-OS test inventory, including other suites that read allowlisted files, such as `tests/claude-packaging.test.mjs`, `tests/openspec-delivery.test.mjs`, `tests/openspec-orchestration-core.test.mjs`, `tests/operator-workflow.test.mjs`, `tests/low-touch-review.test.mjs`, `tests/native-installation.test.mjs`, `tests/skills.test.mjs`, `tests/change-guard.test.mjs` and `tests/terminal-adapters.test.mjs`. The opt-in OpenSpec CLI compatibility probe exercises additional assertions on allowlisted files in `tests/openspec-cli-lifecycle.mjs`.
- The test runner gives fixtures private home and temporary paths and neutral Git configuration. The default Linux run uses weighted shards and batches small suites. The full macOS and Windows runs also split long suites into weighted shards, bounded by the available CPU count and capped at four concurrent processes on macOS and eight on Windows. `AI_SKILLS_TEST_CONCURRENCY` overrides that concurrency between one and thirty-two processes for bounded same-runner experiments on full sharded macOS and Windows runs and never overrides `--serial` or unsharded paths; any candidate that raises the default bound needs baseline and candidate timings on the same runner class before it is credited. Add `--serial` to run the selected inventory one file at a time. Direct `node --test` invocations can run individual suites.
- The approximately 8–12 second target is unproved on the Item 5.5 worker host. A sharded run reported 560 individual native cases in 38.0 seconds with one compactness failure, subsequently addressed in the skill. Under comparable load one full-coverage fixture alone took 25.78 seconds. Keep the full assertion inventory and the serial path. Compare exact baseline and candidate timings on the same runner before crediting the target.
- The default sharded Windows and macOS fixture runs try `AI_SKILLS_TEST_SCRATCH_ROOT` before `RUNNER_TEMP`. Nominate an existing local directory on a distinct volume with at least 1 GiB available and trusted ancestry. On Windows the alternate must sit outside the host user profile. The runner creates and verifies a private child, cleans it up after the run, and uses the existing private temp allocator when no alternate qualifies. Single-store macOS runners normally use the fallback. The explicit override stays out of fixture child environments. `RUNNER_TEMP` retains its existing inheritance.
- Pin each third-party action to a verified full 40-character lowercase hexadecimal commit SHA. Keep its corresponding major-version comment on the `uses` field and verify each new SHA against the upstream action before updating it.
- Set `persist-credentials: false` explicitly on each `actions/checkout` step.
- Set `package-manager-cache: false` explicitly on each `actions/setup-node` step.
- Workflow-level permissions are `contents: read`. In CI and Pages, only the Pages deploy job receives `pages: write` and `id-token: write`.
- For version tags, only the GitHub Release writer receives `contents: write`. Only the optional OIDC npm job receives `id-token: write`. The mutually exclusive token npm job uses `contents: read`. An unconfigured fork skips both npm jobs.
- Deploy only dist/ via the Pages artifact; include `.well-known/` dot-directory explicitly and retain `downloads/` ZIPs, HTML, and checksum inventory. The source marketplace is versioned in Git, not deployed as a Pages registry.
- Pull requests do not deploy. Serialize Pages deployments; retain the previous successful deployment if build checks fail.

## Work Guidance

Keep local commands, root verification, and workflows aligned. No personal tokens or stored deployment secrets are needed.

## Verification

Run `npm test` for offline checks of action pins, version comments, checkout settings, and the contents of the Pages archive. Verify the deployment run and public endpoint before declaring publishing complete.

## Child DOX Index

No child DOX documents. Parent: `../AGENTS.md`.
