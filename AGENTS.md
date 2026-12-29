# AI Coding Agent Skills

<!-- openspec-delivery-mode: goal-first -->
<!-- openspec-proposal: propose-to-finish-ready -->
<!-- openspec-low-touch: {"maxReviews":12,"budget":{"schemaVersion":2,"mode":"tokens","maxInvocationTokens":1000000,"maxRunTokens":10000000,"maxChangeTokens":20000000,"maxPackets":20,"maxRounds":4},"publicZeroCost":true} -->
<!-- openspec-reviewer: direct-cli-v1 -->
<!-- openspec-review-proof: receipt-only -->
<!-- openspec-review-protocol: incremental-v1 -->
<!-- openspec-intent-adr: staged-v1 -->
<!-- openspec-mechanical-companions: {"packages":{"skills/software-development/openspec-delivery":["README.md","AGENTS.md","docs/environment-preparation.md",".claude-plugin/marketplace.json","docs/claude-installation.md","docs/openspec-installation.md","docs/openspec-workflow.md","docs/worker-runtime.md","docs/openspec-operator-runbook.md","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs"],"skills/autonomous-ai-agents/autonomous-implementation-review":["README.md","AGENTS.md","docs/environment-preparation.md",".claude-plugin/marketplace.json","docs/claude-installation.md","docs/claude-reviewer.md","docs/openspec-installation.md","docs/openspec-workflow.md","docs/worker-runtime.md","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs"],"skills/delivery-operations/release-train-supervisor":["README.md","AGENTS.md","docs/environment-preparation.md",".claude-plugin/marketplace.json","docs/claude-installation.md","docs/delivery-operations.md","docs/openspec-workflow.md","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs"],"skills/delivery-operations/wiki-delivery-sync":["README.md","AGENTS.md","docs/environment-preparation.md",".claude-plugin/marketplace.json","docs/claude-installation.md","docs/delivery-operations.md","docs/openspec-workflow.md","packages/delivery-wiki-cli/package.json","skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs","tests/wiki-bootstrap-installers.test.mjs","tests/delivery-operations.test.mjs","tests/delivery-operations-env-probe.test.mjs","tests/delivery-operations-portfolio.test.mjs","tests/delivery-operations-wave-train.mjs","tests/release-notes.test.mjs","tests/documentation.test.mjs"]}} -->

## Verification

Run these gates with affected suites in the linked worktree.

```sh
node --test tests/documentation.test.mjs
npm run build
openspec validate --all --strict
npm run validate:openspec -- --require-issue
npm run check:candidate -- --base origin/main --json
```

Use [environment preparation](docs/environment-preparation.md) for prerequisites and [OpenSpec installation](docs/openspec-installation.md) for the approved CLI.
On Windows, full unsharded `npm test` requires explicit operator request.
Follow [native verification and release checks](CONTRIBUTING.md#native-verification-and-release-checks).
Isolate fixtures. Preserve duration parity, behavioral, security and aggregate coverage evidence.

## Always

- Read applicable parent and child AGENTS.md files before editing. Update owning contracts and child indexes after changing durable responsibilities or workflows.
- Follow [CONTRIBUTING.md](CONTRIBUTING.md) and its [documentation and distribution ownership](CONTRIBUTING.md#documentation-and-distribution-ownership) rules. Synchronize README and affected installation and SDLC guides in the same change. Block stale or contradictory guidance and rerun affected checks.
- Use the [marketplace](.claude-plugin/marketplace.json) for bundle versions, canonical `SKILL.md` frontmatter for skill versions and [repository limits](scripts/limits.json) for headroom. Keep shared delivery helpers byte-identical across packages. Use uniform two-space indentation across skill scripts.
- Preserve the [portable package publication contract](CONTRIBUTING.md#portable-package-publication). Bump every affected plugin, keep bundles isolated and ship complete canonical packages. Use synthetic examples. Project policy outranks skills.
- Document current design. Git retains history.

### Standing rules

8. Reliability, deterministic procedures across platforms and coding agents, and a stable brief-processing workflow take strict priority over self-defined caps. Never meet byte or file-count caps by dropping invariants, obscuring prose or names, packing lines, manipulating whitespace or combining unrelated logic. Split by domain, extract helpers or revise the cap mechanism.
9. Refactor or remove superseded rules, limits and guidance unless external compatibility or immutable archives require retention.
10. Put best-practice checks in daily tools as readable guardrails and iteration markers.

## Ask First

- Commit or push here only on request. Other repos require separate authority.
- Get separate grants for external runs, retries, tunnels, deploy previews and protected finish, subject to verified integrated low-touch exceptions. Stop on material drift, missing custody or ambiguous authority.
- Confirm external setup files and separately qualify pilots under [configurable backends](docs/configurable-backends.md). Preserve legacy pins. Follow [worker runtime](docs/worker-runtime.md#repository-role-selection) before selecting exclusive implementation.

## Never

- A skill installed in a shared agent profile must not remove or modify its installed package while operating on a target project.
- Never bypass Hermes scanning, expose secrets or credentials, edit a real installation in tests or claim unverified discovery, approval, shipment or acceptance.
- Never infer write permission from lifecycle text, presets, an installed skill, a displayed launch example, a handover or an issue. No direct target push, force, bypass, branch deletion, release or next change is implied.

## Local Contracts

Keep skill specialization advisory and repo-local. Merge risk never grants finish authority.

Read the [OpenSpec workflow](docs/openspec-workflow.md#repository-planning-and-approval) before delivery. Only the Driver writes Git and native `tasks.md`. GitHub issues and PRs document and review. Keep this repository `spec-driven`.

- Follow [naming](skills/software-development/openspec-delivery/references/workspace.md#change-names-and-branches) before `openspec new change`. Run `change-name.mjs` once for a short slug. Validate pre-minted names and collisions. Reuse full names. Isolate before scaffolding.
- This project selects the short-invocation contract in `openspec-delivery`. Under verified policy, matching approval and separate bounded grant, `/openspec-next` or `/openspec-delivery <name>` permits scoped local work through gates, exact-candidate independent review and previewed autonomous local commits. Retain narrower restrictions. `/openspec-next inspect` is read-only. Only `/openspec-delivery finish <name>` authorizes protected publication and closure after exact readiness and trigger checks.
- When the verified integrated plan parent contains this contract, use Goal-First for eligible reversible local work and Task-Guided for prescribed methods, ordered dependencies and staged authority. Apply pre-execution-review, charter-v1 and continuous-goal under the workflow. Existing frozen approvals and authority stay bound to their integrated parent.
- Follow [identity metadata](docs/openspec-metadata.md). Bind one verified proposal-time `github_issue` before approval. Offline drafts remain pending. Preserve full names, frozen plans and post-merge receipts.
- Preserve optional annotated diff replay and legacy review evidence.
- Follow [Direct-CLI review](docs/claude-reviewer.md). Test Linux mounts. Supervisor owns `scripts/run-readonly-review.mjs --host-auth` for authorized read-only Claude host OAuth. `review-candidate.mjs` with `budget.mode: "tokens"` requires the exact `tokenQualification` runtime digest.
- Apply the [review and spend policy](docs/openspec-review-configuration.md#repository-review-and-spend-policy), [operator runbook](docs/openspec-operator-runbook.md#repository-custody-and-closeout) and [records and scratch retention](docs/openspec-operator-runbook.md#records-and-scratch-retention). Verify exact evidence before advancing. Hold unverified usage.

## Work Guidance

- For read-only worktree metadata, follow [Driver handoff checks](skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md#read-only-worktree-metadata). Preserve verified edits for the authorized Driver, who owns Git.

- Keep [runner setup](docs-lab/guides/wave-train-runner-setup.md) aligned with the shipped scaffold and timer previews. Starter creation grants no enrollment or service authority.
- A wiki readiness timeout blocks admission. Check the reported command and budget under [Supervisor readiness](docs/delivery-operations.md#supervisor-readiness) before retrying.

- On OpenSpec 2.4.2+ keep `skillsScope` and `githubCopilot` in checkout, shared `context`, artifact-ID `rules` and `operations` in the effective store. Inspect `openspec config path`, `list` or `get`. Check `openspec update --dry-run --json`. Stop on failure, invalid output, edited or unverifiable global files or `asks: true`. A sole `legacy-artifacts` note passes 2.4.2 read-only readiness only with empty changes and failures, global changes absent or empty and all legacy artifacts verified tracked `.windsurf/workflows/openspec-*.md` routes per [Supervisor readiness](docs/delivery-operations.md#supervisor-readiness). Keep routes intact. Setup stops on prompts. `openspec init --force` and `openspec update --force` require explicit Operator Decision Card approval.
- Check boolean `asks` in `openspec update --dry-run --json` before unattended updates.
- For Herdr Core Driver dispatch and Supervisor rotation, use the direct interactive Core route, verify the resolved space and successor startup evidence, and retain the calling Supervisor until it receives the verified result. See the [Herdr runtime guide](skills/delivery-operations/release-train-supervisor/references/herdr.md).
- Use [delivery operations](docs/delivery-operations.md#repository-custody-and-wiki-setup) for intake, leases, evidence and dispatch. Reconcile online with all open PRs. Verify custody before moves and selection before dispatch. `inbox/` and legacy `feedback/` grant no authority. Check [wave authority](docs/delivery-operations.md#wave-authorization-and-retrospective) and [terminal custody](docs/delivery-operations.md#supervisor-terminal-custody) before supervision. Verify [pipeline policy, claim, recovery and update custody](docs/delivery-operations.md#bounded-project-pipelines).
- Follow the [Supervisor retrospective](skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md). Log Q1–Q7 privately. Answer all seven questions after every wave, including manual waves, and audit hosted CI timings in Q1. Retain the Friction Miner recap on every Wave-Train exit and verify it before the next claim.
- Preview `wave-recap` without write flags. Pin shadow findings to the same clean vault HEAD. Follow the [spec drift audit](skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md#spec-drift-audit).
- `wave-recap --scaffold-record` is synthetic. Replace `scope_specs: none` when capabilities change. [Wave-Train preflight](skills/delivery-operations/release-train-supervisor/references/wave-train.md#bootstrap-preflight) checks stores and grants no authority.

## Child DOX Index

| Child | Owns | Read when editing |
| --- | --- | --- |
| `skills/AGENTS.md` | Portable skill sources and category ownership. | Any skill or support file. |
| `scripts/AGENTS.md` | Candidate limits, distribution, scanning and review. | Gate, build, review or scanner changes. |
| `.github/AGENTS.md` | Verification and deployment workflows. | CI or GitHub Pages publishing. |
