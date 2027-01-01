# AI Coding Agent Skills

<!-- openspec-delivery-mode: goal-first -->
<!-- openspec-operator-recovery: v1 -->
<!-- openspec-proposal: propose-to-finish-ready -->
<!-- openspec-low-touch: {"maxReviews":12,"budget":{"schemaVersion":2,"mode":"tokens","maxInvocationTokens":1000000,"maxRunTokens":10000000,"maxChangeTokens":20000000,"maxPackets":20,"maxRounds":4},"publicZeroCost":true} -->
<!-- openspec-reviewer: direct-cli-v1 -->
<!-- openspec-charter-amendment: v1 31b5fb7759ae0086dda1fe6a444655b07f052bb09459be0f2a5d9be8c63171fc -->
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

Use [environment prerequisites](docs/environment-preparation.md) and the [approved OpenSpec CLI](docs/openspec-installation.md).
Run full unsharded `npm test` on Windows only on explicit operator request.
Follow [native verification and release checks](CONTRIBUTING.md#native-verification-and-release-checks).
Isolate fixtures and AgY homes. Keep duration parity, behavioral, security and aggregate coverage evidence.

## Always

- Read parent and child AGENTS.md before edits. Update contracts and child indexes for lasting ownership or workflow changes.
- Per [CONTRIBUTING.md](CONTRIBUTING.md#documentation-and-distribution-ownership), sync README and affected installation and SDLC guides. Block stale or conflicting guidance. Rerun checks.
- Use [marketplace](.claude-plugin/marketplace.json) bundle versions, canonical `SKILL.md` frontmatter skill versions and [repository limits](scripts/limits.json) for headroom. Keep shared helpers byte-identical. Indent skill scripts with two spaces.
- Follow [portable publication](CONTRIBUTING.md#portable-package-publication). Bump affected plugins, isolate bundles and ship complete canonical packages with synthetic examples. Project policy outranks skills.
- Document current design. Git retains history.

### Standing rules

8. Reliable, deterministic procedures across platforms and agents and stable brief processing outrank caps we set ourselves. Never meet byte or file-count caps by dropping invariants, obscuring prose or names, packing lines, manipulating whitespace or combining unrelated logic. Split by domain, extract helpers or revise the cap mechanism.
9. Refactor or remove superseded rules, limits and guidance unless external compatibility or immutable archives require them.
10. Put best-practice checks in daily tools as readable guardrails and iteration markers.

## Ask First

- Commit or push on request only. Other repos need separate authority.
- Get separate grants for external runs, retries, tunnels, deploy previews and protected finish unless verified integrated low-touch policy permits them. Stop on material drift, missing custody or unclear authority.
- Confirm external setup files and qualify pilots separately per [configurable backends](docs/configurable-backends.md). Keep legacy pins. Read [worker runtime](docs/worker-runtime.md#repository-role-selection) before selecting exclusive implementation.

## Never

- A skill installed in a shared agent profile must not remove or modify its installed package while operating on a target project.
- Never bypass Hermes scanning, expose secrets or credentials, edit a real installation in tests or claim unverified discovery, approval, shipment or acceptance.
- Lifecycle text, presets, installed skills, launch examples, templates, handovers and issues authorize no writes, direct target push, force, bypass, branch deletion, release or next change.

## Local Contracts

Skill specialization is advisory and repo-local. Merge risk grants no finish authority.

Read the [OpenSpec workflow](docs/openspec-workflow.md#repository-planning-and-approval) before delivery. Only the Driver writes Git and native `tasks.md`. Issues and PRs document and review. Use `spec-driven`.

- Apply [naming rules](skills/software-development/openspec-delivery/references/workspace.md#change-names-and-branches) before `openspec new change`. Run `change-name.mjs` once for a short slug. Verify pre-minted names and check for collisions. Reuse full names. Isolate before scaffolding.
- Short `/openspec-next` or `/openspec-delivery <name>` invocations need verified policy, matching approval and a separate bounded grant for scoped local work, gates, independent exact-candidate review and previewed autonomous commits. Honor tighter limits. `/openspec-next inspect` is read-only. Only `/openspec-delivery finish <name>` permits protected publication and closure after exact readiness and trigger checks.
- When the verified integrated plan parent contains this contract, use Goal-First for eligible reversible local work and Task-Guided for prescribed methods, ordered dependencies and staged authority. Follow workflow gates pre-execution-review, charter-v1 and continuous-goal. Existing frozen approvals and authority stay bound to their integrated parent.
- Bind one verified proposal-time `github_issue` before approval per [identity metadata](docs/openspec-metadata.md). Offline drafts stay pending. Keep full names, frozen plans and post-merge receipts.
- Preserve optional annotated diff replay and legacy review evidence.
- Follow [Direct-CLI review](docs/claude-reviewer.md). Test Linux mounts and key-free offline Claude failover replay. `review-dispatch.mjs` advises only. Supervisor owns `scripts/run-readonly-review.mjs --host-auth` for authorized read-only Claude host OAuth. `review-candidate.mjs` in `budget.mode: "tokens"` requires the exact `tokenQualification` runtime digest.
- Follow [review policy](docs/openspec-review-configuration.md#repository-review-and-spend-policy), the [runbook](docs/openspec-operator-runbook.md#repository-custody-and-closeout) and [retention rules](docs/openspec-operator-runbook.md#records-and-scratch-retention). Read `policy-context` limits. Verify exact evidence before advancing, including recovery writers. Hold unverified usage.

## Work Guidance

- Test Linux metadata probe settlement.
- Test rotation under umasks 002, 022 and 077.
- Run all six tick suites. Cap Blacksmith PR jobs at 300s.

- Save verified edits for the authorized Driver if [worktree metadata is read-only](skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md#read-only-worktree-metadata).

- Wiki readiness timeouts block admission. Verify command and budget before retrying.

- On OpenSpec 2.4.2+ keep `skillsScope` and `githubCopilot` in checkout, shared `context`, artifact-ID `rules` and `operations` in the effective store. Inspect `openspec config path`, `list` or `get`. Check `openspec update --dry-run --json`. Stop on failure, invalid output, edited or unverifiable global files or `asks: true`. A sole `legacy-artifacts` note passes 2.4.2 read-only readiness only with empty changes and failures, global changes absent or empty and all legacy artifacts verified tracked `.windsurf/workflows/openspec-*.md` routes per [Supervisor readiness](docs/delivery-operations.md#supervisor-readiness). Keep routes intact. Setup stops on prompts. `openspec init --force` and `openspec update --force` require explicit Operator Decision Card approval.
- Check boolean `asks` in `openspec update --dry-run --json` before unattended updates.
- Use [direct interactive Herdr Core](skills/delivery-operations/release-train-supervisor/references/herdr.md) for Driver dispatch and Supervisor rotation. Verify space and successor startup evidence. Keep the caller through readback. Recover stalls after full exit.
- Follow [delivery operations](docs/delivery-operations.md#repository-custody-and-wiki-setup) for intake, leases, evidence and dispatch. Reconcile all open PRs online. Verify custody before moves and selection before dispatch. Next advice, `inbox/` and legacy `feedback/` grant no authority. Before supervision check [wave authority](docs/delivery-operations.md#wave-authorization-and-retrospective), [terminal custody](docs/delivery-operations.md#supervisor-terminal-custody), and [pipeline policy, claim, recovery and update custody](docs/delivery-operations.md#bounded-project-pipelines).
- In the private [Supervisor retrospective](skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md), answer all seven questions after every wave, including manual waves. Audit hosted CI timings in Q1. Keep each Wave-Train exit's Friction Miner recap and verify it before the next claim.
- Preview `wave-recap` without write flags. Pin shadow findings to the same clean vault HEAD per the [spec drift audit](skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md#spec-drift-audit).
- Retain candidate-bound recap headroom evidence. Display with [pitfall selectors](skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md#active-pitfall-rules) and audit the full runbook.
- `wave-recap --scaffold-record` is synthetic. Replace `scope_specs: none` for capability changes. [Wave-Train preflight](skills/delivery-operations/release-train-supervisor/references/wave-train.md#bootstrap-preflight) checks stores and grants no authority.

## Child DOX Index

| Child | Owns | Read when editing |
| --- | --- | --- |
| `skills/AGENTS.md` | Portable skills and category ownership | Any skill or support file |
| `scripts/AGENTS.md` | Candidate limits, distribution, scanning and review | Gates, builds, reviews, scanners |
| `.github/AGENTS.md` | Verification and deployment | CI or GitHub Pages publishing |
