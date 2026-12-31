# AI Coding Agent Skills

<!-- openspec-delivery-mode: goal-first -->
<!-- openspec-proposal: propose-to-finish-ready -->
<!-- openspec-low-touch: {"maxReviews":12,"budget":{"schemaVersion":2,"mode":"tokens","maxInvocationTokens":1000000,"maxRunTokens":10000000,"maxChangeTokens":20000000,"maxPackets":20,"maxRounds":4},"publicZeroCost":true} -->
<!-- openspec-reviewer: direct-cli-v1 -->
<!-- openspec-review-proof: receipt-only -->
<!-- openspec-review-protocol: incremental-v1 -->
<!-- openspec-intent-adr: staged-v1 -->
<!-- openspec-mechanical-companions: {"packages":{"skills/software-development/openspec-delivery":["README.md","AGENTS.md","docs/environment-preparation.md",".claude-plugin/marketplace.json","docs/claude-installation.md","docs/openspec-installation.md","docs/openspec-workflow.md","docs/worker-runtime.md","docs/openspec-operator-runbook.md","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs"],"skills/autonomous-ai-agents/autonomous-implementation-review":["README.md","AGENTS.md","docs/environment-preparation.md",".claude-plugin/marketplace.json","docs/claude-installation.md","docs/claude-reviewer.md","docs/openspec-installation.md","docs/openspec-workflow.md","docs/worker-runtime.md","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs"],"skills/delivery-operations/release-train-supervisor":["README.md","AGENTS.md","docs/environment-preparation.md",".claude-plugin/marketplace.json","docs/claude-installation.md","docs/delivery-operations.md","docs/openspec-workflow.md","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs"],"skills/delivery-operations/wiki-delivery-sync":["README.md","AGENTS.md","docs/environment-preparation.md",".claude-plugin/marketplace.json","docs/claude-installation.md","docs/delivery-operations.md","docs/openspec-workflow.md","packages/delivery-wiki-cli/package.json","skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs","tests/wiki-bootstrap-installers.test.mjs","tests/wiki-oss-pr-lifecycle.mjs","tests/delivery-operations.test.mjs","tests/delivery-operations-env-probe.test.mjs","tests/delivery-operations-portfolio.test.mjs","tests/delivery-operations-wave-train.mjs","tests/release-notes.test.mjs","tests/documentation.test.mjs"]}} -->

## Verification

Run these gates and affected suites in the linked worktree.

```sh
node --test tests/documentation.test.mjs
npm run build
openspec validate --all --strict
npm run validate:openspec -- --require-issue
npm run check:candidate -- --base origin/main --json
```

Follow [environment prerequisites](docs/environment-preparation.md) and use the [approved OpenSpec CLI](docs/openspec-installation.md).
Run full unsharded `npm test` on Windows only on explicit operator request.
Follow [native verification and release checks](CONTRIBUTING.md#native-verification-and-release-checks).
Isolate fixtures and AgY homes. Retain duration parity, behavioral, security and aggregate coverage evidence.

## Always

- Before editing, read parent and child AGENTS.md. Update contracts and child indexes for lasting ownership or workflow changes.
- Per [CONTRIBUTING.md](CONTRIBUTING.md#documentation-and-distribution-ownership), sync README and affected installation and SDLC guides. Block stale or conflicting guidance and rerun checks.
- Use [marketplace](.claude-plugin/marketplace.json) bundle versions, skill versions from canonical `SKILL.md` frontmatter and [repository limits](scripts/limits.json) for headroom. Keep shared helpers byte-identical. Indent skill scripts with two spaces.
- Follow [portable publication](CONTRIBUTING.md#portable-package-publication). Bump affected plugins, isolate bundles, ship complete canonical packages and use synthetic examples. Project policy outranks skills.
- Document current design. Git retains history.

### Standing rules

8. Reliable, deterministic procedures across platforms and agents and stable brief processing outrank caps we set ourselves. Never meet byte or file-count caps by dropping invariants, obscuring prose or names, packing lines, manipulating whitespace or combining unrelated logic. Split by domain, extract helpers or revise the cap mechanism.
9. Refactor or remove superseded rules, limits and guidance unless external compatibility or immutable archives require them.
10. Put best-practice checks in daily tools as readable guardrails and iteration markers.

## Ask First

- Commit or push only on request. Get separate authority for other repos.
- Get separate grants for external runs, retries, tunnels, deploy previews and protected finish unless verified integrated low-touch policy permits them. Stop on material drift, missing custody or unclear authority.
- Confirm external setup files and qualify pilots separately under [configurable backends](docs/configurable-backends.md). Keep legacy pins. Follow [worker runtime](docs/worker-runtime.md#repository-role-selection) before selecting exclusive implementation.

## Never

- Never modify or remove a skill's shared-profile installation while using it on a target project.
- Never bypass Hermes scanning, expose secrets or credentials, edit a real installation in tests or claim unverified discovery, approval, shipment or acceptance.
- Lifecycle text, presets, installed skills, launch examples, templates, handovers and issues authorize no writes, direct target push, force, bypass, branch deletion, release or next change.

## Local Contracts

Skill specialization is advisory and repo-local. Merge risk grants no finish authority.

Read the [OpenSpec workflow](docs/openspec-workflow.md#repository-planning-and-approval) before delivery. Only the Driver writes Git and native `tasks.md`. Use issues and PRs for documentation and review. Keep this repo `spec-driven`.

- Follow [naming](skills/software-development/openspec-delivery/references/workspace.md#change-names-and-branches) before `openspec new change`. Run `change-name.mjs` once for a short slug. Validate pre-minted names and check collisions. Reuse full names. Isolate before scaffolding.
- With verified policy, matching approval and a separate bounded grant, short `/openspec-next` or `/openspec-delivery <name>` invocations permit scoped local work, gates, independent exact-candidate review and previewed autonomous commits. Honor tighter limits. `/openspec-next inspect` is read-only. Protected publication and closure require `/openspec-delivery finish <name>` and exact readiness and trigger checks.
- When the verified integrated plan parent contains this contract, use Goal-First for eligible reversible local work and Task-Guided for prescribed methods, ordered dependencies and staged authority. Follow workflow gates pre-execution-review, charter-v1 and continuous-goal. Existing frozen approvals and authority stay bound to their integrated parent.
- Bind one verified proposal-time `github_issue` before approval per [identity metadata](docs/openspec-metadata.md). Offline drafts stay pending. Keep full names, frozen plans and post-merge receipts.
- Preserve optional annotated diff replay and legacy review evidence.
- Follow [Direct-CLI review](docs/claude-reviewer.md). Test Linux mounts and key-free offline Claude failover replay. `review-dispatch.mjs` advises only. Supervisor owns `scripts/run-readonly-review.mjs --host-auth` for authorized read-only Claude host OAuth. `review-candidate.mjs` in `budget.mode: "tokens"` requires the exact `tokenQualification` runtime digest.
- Follow [review policy](docs/openspec-review-configuration.md#repository-review-and-spend-policy), the [runbook](docs/openspec-operator-runbook.md#repository-custody-and-closeout) and [retention rules](docs/openspec-operator-runbook.md#records-and-scratch-retention). Read limits via `policy-context`. Verify exact evidence before advancing. Hold unverified usage.

## Work Guidance

- Test rotation under umasks 002, 022 and 077.
- Run all six tick suites. Cap Blacksmith PR jobs at 300s.

- With [read-only worktree metadata](skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md#read-only-worktree-metadata), save verified edits for the authorized Driver.

- Wiki readiness timeouts block admission. Before retrying, verify the reported command and budget per [Supervisor readiness](docs/delivery-operations.md#supervisor-readiness).

- On OpenSpec 2.4.2+ keep `skillsScope` and `githubCopilot` in checkout and shared `context`, artifact-ID `rules` and `operations` in the effective store. Inspect `openspec config path`, `list` or `get`. Check `openspec update --dry-run --json` and require boolean `asks` before unattended updates. Stop on failure, invalid output, edited or unverifiable global files or `asks: true`. For 2.4.2 read-only readiness, a sole `legacy-artifacts` note requires empty changes and failures, no global changes and only verified tracked `.windsurf/workflows/openspec-*.md` legacy routes. Keep routes intact. Stop setup on prompts. Require explicit Operator Decision Card approval for `openspec init --force` or `openspec update --force`.
- Use [direct interactive Herdr Core](skills/delivery-operations/release-train-supervisor/references/herdr.md) for Driver dispatch and Supervisor rotation. Verify space and successor startup evidence. Keep the caller through readback. Recover stalls after full exit.
- Use [delivery operations](docs/delivery-operations.md#repository-custody-and-wiki-setup) for intake, leases, evidence and dispatch. Reconcile all open PRs online. Verify custody before moves and selection before dispatch. Next advice, `inbox/` and legacy `feedback/` confer no authority. Before supervision verify [wave authority](docs/delivery-operations.md#wave-authorization-and-retrospective), [terminal custody](docs/delivery-operations.md#supervisor-terminal-custody) and [pipeline policy, claim, recovery and update custody](docs/delivery-operations.md#bounded-project-pipelines).
- In the private [Supervisor retrospective](skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md), answer all seven questions after every wave, including manual waves. Audit hosted CI timings in Q1. Retain the Friction Miner recap at each Wave-Train exit and verify it before the next claim.
- Preview `wave-recap` without write flags. Pin shadow findings to the same clean vault HEAD per the [spec drift audit](skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md#spec-drift-audit).
- Retain candidate-bound evidence for recap headroom. Use [pitfall selectors](skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md#active-pitfall-rules) for display and audit the full runbook.
- `wave-recap --scaffold-record` is synthetic. Replace `scope_specs: none` for capability changes. [Wave-Train preflight](skills/delivery-operations/release-train-supervisor/references/wave-train.md#bootstrap-preflight) checks stores and grants no authority.

## Child DOX Index

| Child | Owns | Read when editing |
| --- | --- | --- |
| `skills/AGENTS.md` | Portable skills and category ownership | Any skill or support file |
| `scripts/AGENTS.md` | Candidate limits, distribution, scanning and review | Gates, builds, review or scanners |
| `.github/AGENTS.md` | Verification and deployment | CI or GitHub Pages publishing |
