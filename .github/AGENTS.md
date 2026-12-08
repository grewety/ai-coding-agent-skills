# GitHub automation

## Purpose

Verify skill packages and publish the tested static distribution site to GitHub Pages.

## Ownership

- `workflows/ci.yml` owns credential-free pull-request and branch verification.
- `workflows/publish-skills.yml` owns tested builds and Pages deployment on main or manual dispatch.
- `workflows/release.yml` owns numeric version-tag release verification, GitHub Release publication and optional npm publishing.

## Local Contracts

- Native verification runs one `ubuntu-latest` job, two `macos-latest` shards and eight `windows-latest` shards. The Ubuntu job runs `npm test`. On macOS and Windows, disjoint `npm run test:shard` assignments together cover the full `npm test` inventory on each OS. Matrix checks use labels such as `Verify skills (ubuntu-latest)`, `Verify skills (macos-latest (1/2))` and `Verify skills (windows-latest (1/8))`. The required aggregate check remains `verify`.
- Each native job runs `npm ci` and `npm run build` on Node 22 and configures Git for LF checkouts and long paths before checkout. Platform-specific fixtures run where their native prerequisites are available. New or revised platform skip guards state the reason.
- Focused Ubuntu verification requires a nonempty diff confined to `openspec/**`, `docs/**`, `README.md`, `AGENTS.md` and `.github/AGENTS.md`. Classify the complete NUL-delimited diff from the verified event merge base to the pull-request head, or from the verified previous SHA to the checked-out event SHA on a non-force push to `refs/heads/main`. Fetch full history and verify push ancestry. Match paths case-sensitively and check deletions and both sides of renames. Empty diffs, paths outside the allowlist and classification or checkout errors route to the native matrix. Cancelled runs do not start native verification.
- Verify unfiltered pull-request events and pushes to `main`. Group verification runs by workflow and Git ref. Cancel superseded pending or running verification for the same pull request. Main pushes wait for active main verification, and newer pushes can replace pending runs.
- The aggregate `verify` check requires successful classification, a successful selected route and a skipped inactive route. Fast-path success certifies strict OpenSpec and metadata validation, eight focused offline suites and the distribution build. The fast route runs the OpenSpec metadata, OpenSpec references, documentation, CI supply-chain, skills, Claude packaging, OpenSpec Delivery and change guard suites. The native route runs the full three-OS test inventory, including other suites that read allowlisted files, such as `tests/openspec-orchestration-core.test.mjs`, `tests/operator-workflow.test.mjs`, `tests/low-touch-review.test.mjs`, `tests/native-installation.test.mjs` and `tests/terminal-adapters.test.mjs`. The opt-in OpenSpec CLI compatibility probe exercises additional assertions on allowlisted files in `tests/openspec-cli-lifecycle.mjs`.
- The test runner gives fixtures private home and temporary paths and neutral Git configuration. The default Linux run uses weighted shards and batches small suites. Within each macOS and Windows job, the runner splits long suites into weighted fixture shards, bounded by the available CPU count and capped at four concurrent processes on macOS and eight on Windows. `AI_SKILLS_TEST_CONCURRENCY` overrides that concurrency between one and thirty-two processes for bounded same-runner experiments on sharded macOS and Windows runs and never overrides `--serial` or unsharded paths. Any candidate that raises the default bound needs baseline and candidate timings on the same runner class before it is credited. Add `--serial` to run the selected inventory one file at a time. Direct `node --test` invocations can run individual suites.
- The approximately 8–12 second target is unproved on the Item 5.5 worker host. A sharded run reported 560 individual native cases in 38.0 seconds with one compactness failure, subsequently addressed in the skill. Under comparable load one full-coverage fixture alone took 25.78 seconds. Keep the full assertion inventory and the serial path. Compare exact baseline and candidate timings on the same runner before crediting the target.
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
