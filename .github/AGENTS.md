# GitHub automation

## Purpose

Verify skill packages and publish the tested static distribution site to GitHub Pages.

## Ownership

- `workflows/ci.yml` owns credential-free pull-request and branch verification.
- `workflows/ci-runner-benchmark.yml` owns manual GitHub, Avrea, and Blacksmith runner comparisons.
- `workflows/publish-skills.yml` owns tested builds and Pages deployment on main or manual dispatch.
- `workflows/release.yml` owns numeric version-tag release verification, GitHub Release publication and optional npm publishing.

## Local Contracts

- Native verification uses Blacksmith only for verified `main` pushes and same-repository pull requests in `grewety/ai-coding-agent-skills`. The fifteen-job matrix runs one `blacksmith-4vcpu-ubuntu-2404` job, two `blacksmith-6vcpu-macos-latest` shards and twelve `blacksmith-4vcpu-windows-2025` shards. External fork pull requests, other repositories and recoverable classification errors use one `ubuntu-latest` job, one unsharded `macos-latest` job and eight `windows-latest` shards. The fixed matrices cover the complete inventory once per OS. Both macOS runner labels enable per-file timing. The required aggregate check remains `verify`.
- All locked dependency installs in workflows use `npm ci --ignore-scripts`, including both benchmark shells. Each native job runs `npm run build` on Node 22 and configures Git for LF checkouts and long paths before checkout. Platform-specific fixtures run where their native prerequisites are available. New or revised platform skip guards state the reason.
- The runner benchmark triggers only on `workflow_dispatch`. Its matrix uses the approved provider labels, an optional OS filter, one or two macOS shards and one, four or eight Windows shards. Benchmark checks are optional. The job summary records UTC start and install, test, and build durations. Windows jobs log fixture-tool discovery and ACL setup results and run the timed workload in PowerShell.
- Focused Ubuntu verification requires a nonempty diff confined to `openspec/**`, `docs/**`, `README.md`, `AGENTS.md` and `.github/AGENTS.md`. Classify the complete NUL-delimited diff from the verified event merge base to the pull-request head, or from the verified previous SHA to the checked-out event SHA on a non-force push to `refs/heads/main`. Fetch full history and verify push ancestry. Match paths case-sensitively and check deletions and both sides of renames. Empty diffs, paths outside the allowlist and recoverable classification or checkout errors route to native verification. A cancelled run or a classifier with no matrix output cannot start the native jobs.
- Verify unfiltered pull-request events and pushes to `main`. Group pull-request runs by workflow and Git ref and cancel superseded pending or running verification for the same pull request. Group main-push runs by workflow, Git ref and head SHA so pushes at distinct SHAs have independent pending and running slots.
- The aggregate `verify` check requires successful classification, a successful selected route and a skipped inactive route. Fast-path success certifies strict OpenSpec and metadata validation, twenty-two focused offline suites and the distribution build. The fast route runs the OpenSpec metadata, OpenSpec references, documentation, docs site, OpenSpec policy context, Wave-Train watchdog, Wave-Train runner derivation, Wave-Train runner tick, runner tick custody, runner tick closeout, runner tick recovery, runner tick guards, runner tick settlement, CI supply-chain, skills, Claude packaging, OpenSpec Delivery, change guard, OpenSpec orchestration core, low-touch review, native installation and terminal adapter suites. The native route runs the full three-OS test inventory, including `tests/operator-workflow.test.mjs`, which also reads allowlisted files. The opt-in OpenSpec CLI compatibility probe exercises additional assertions on allowlisted files in `tests/openspec-cli-lifecycle.mjs`.
- Keep the six tick suites standalone on Linux and separate on Windows 12-way runs. The guards suite covers concurrent first ticks on a fresh root (Supervisor 1.36.1). For #1276 require all 15 live Blacksmith PR jobs green within 270 seconds each before merge.
- The test runner gives fixtures private home and temporary paths and neutral Git configuration. The default Linux run uses weighted shards and batches small suites. Within each macOS and Windows job, the runner splits long suites into weighted fixture shards, bounded by the available CPU count and capped at six concurrent processes on macOS and eight on Windows. `AI_SKILLS_TEST_CONCURRENCY` overrides that concurrency between one and thirty-two processes for bounded same-runner experiments on sharded macOS and Windows runs and never overrides `--serial` or unsharded paths. Any candidate that raises the default bound needs baseline and candidate timings on the same runner class before it is credited. Add `--serial` to run the selected inventory one file at a time. Direct `node --test` invocations can run individual suites.
- The approximately 8–12 second target is unproved on the Item 5.5 worker host. A sharded run reported 560 individual native cases in 38.0 seconds with one compactness failure, subsequently addressed in the skill. Under comparable load one full-coverage fixture alone took 25.78 seconds. Keep the full assertion inventory and the serial path. Compare exact baseline and candidate timings on the same runner before crediting the target.
- Pin each third-party action to a verified full 40-character lowercase hexadecimal commit SHA. Keep its corresponding major-version comment on the `uses` field and verify each new SHA against the upstream action before updating it.
- Set `persist-credentials: false` explicitly on each `actions/checkout` step.
- Set `package-manager-cache: false` explicitly on each `actions/setup-node` step.
- Only CI's two-minute `verify` job overrides the workflow default with `actions: read`. On successful classification of native Blacksmith PRs it checks all 15 jobs across attempts. Select the latest attempt per job and retry incomplete timestamps up to five times at three-second intervals. Reject invalid evidence. Write the peak and all offenders to the job summary and fail if any job exceeds 300 seconds, with no grace. Native jobs time out after 15 minutes on Blacksmith or 40 on hosted fallback. Candidate replay warns above 200 seconds and escalates the advisory above 240 seconds.
- Workflow-level permissions are `contents: read`. In CI and Pages, only the Pages deploy job receives `pages: write` and `id-token: write`.
- For version tags, only the GitHub Release writer receives `contents: write`. Only the optional OIDC npm job receives `id-token: write`. Only `DELIVERY_WIKI_NPM_MODE=oidc` enables npm Trusted Publishing. Unconfigured forks skip npm publication. Keep stored npm tokens out of all workflows.
- Deploy only dist/ via the Pages artifact; include `.well-known/` dot-directory explicitly and retain `downloads/` ZIPs, HTML, and checksum inventory. The source marketplace is versioned in Git, not deployed as a Pages registry.
- Pull requests do not deploy. Serialize Pages deployments; retain the previous successful deployment if build checks fail.
- Pages builds use Blacksmith Ubuntu only for `refs/heads/main` in `grewety/ai-coding-agent-skills`. Other repositories use GitHub-hosted Ubuntu. Manual dispatches check the exact ref on GitHub-hosted Ubuntu before build runner allocation. Pages deployment always runs on GitHub-hosted Ubuntu.

## Work Guidance

Keep local commands, root verification, and workflows aligned. No personal tokens or stored deployment secrets are needed.

## Verification

Run `npm test` for offline checks of action pins, version comments, checkout settings, and the contents of the Pages archive. Verify the deployment run and public endpoint before declaring publishing complete.

## Child DOX Index

No child DOX documents. Parent: `../AGENTS.md`.
