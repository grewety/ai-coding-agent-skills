# Contributing

## Preserve quality under size limits

Reliability, deterministic procedures across platforms and coding agents, and a stable brief-processing workflow take strict priority over self-defined caps.

Refactoring or removing superseded or outdated rules, limits, and guidance is the default unless an external compatibility contract or archive immutability requires retention.

Best-practice checks belong in daily tools as readable guardrails and iteration markers.

Never meet byte or file-count caps by dropping invariants, making prose ambiguous, choosing unclear identifiers, packing lines, using ad hoc whitespace or indentation, or combining unrelated logic in one file. Split by domain, extract helpers or revise the cap mechanism.

If a limit blocks a clear design or a clean extraction, explain the constraint in the change proposal. Keep every requirement and its verification intact. Update the gate, guidance and boundary tests together when changing a limit.

## Repository checks

[Repository limits](scripts/limits.json) govern candidate checks, archive projections and review summaries. Measure the README quickstart in physical lines and UTF-8 bytes (at most 300 lines and 16,000 UTF-8 bytes). For each AGENTS.md include every ancestor from the root. Keep sibling compatibility files to a short pointer. Exact copies and oversized siblings fail the gate. Count skill frontmatter, include a final unterminated line and keep the independent reviewer character check. Distribution tests retain their tighter reviewer allowance.

Run [the scoped checks](AGENTS.md#verification). Inspect `headroomAlerts` for early warnings. The packaged feasibility probe carries its inventory limit locally so installed skills work offline. Test its boundary against the repository registry whenever it changes.

- A direct `.mjs` child of the repository or a skill's `scripts/` directory above `scriptMaxLines` triggers an advisory. Look for a cohesive responsibility to extract. Line count alone never fails the gate.
- Keep Python sources under `skills/` and `scripts/` compatible with macOS Python 3.9. The candidate gate rejects the `strict` keyword on `realpath`. Verify existence and identity separately when a path must already exist.
- The local candidate gate projects active delta spec sizes after archive and checks native CI shard expectations and Windows/macOS calibration inventories without running either test suite or changing workflow files.

### Promoting a new capability

Use OpenSpec archive for edits to an existing current spec alongside its active delta.
An unchanged active sibling for the same capability can remain when the gate
verifies that one base delta moved intact to its matching dated archive and
that applying it to the base spec produces the exact current file. A copy,
changed sibling or unrelated spec edit fails this check.

The candidate gate accepts early promotion only when the current spec is absent
from the comparison base and exactly one active delta defines that capability.
Unchanged active changes count too. Keep files and ancestors free of links
in the working tree, Git index and HEAD, even on systems that check out
symbolic links as ordinary files.

Use the [repository identity header](docs/openspec-metadata.md) for the new
current spec and the capability path for its title. The simple promotion form
starts with `# Spec Delta`, a meaningful `## Purpose` paragraph and only
`## ADDED Requirements`. Give each requirement a normative statement and
scenarios with WHEN and THEN bullets followed by optional nonempty AND
bullets. Preserve the purpose, requirements,
scenarios, spacing and final newline byte for byte. Only the identity header,
the title `# <capability> Specification` and the heading `## Requirements`
differ. Use archive for other forms. Run the candidate gate against the
integrated base before publication.

## Documentation and distribution ownership

- Root owns the `README.md` quickstart (at most 300 lines and 16,000 UTF-8 bytes) and specialized `docs/*.md` contracts. Keep package pins and handoff requirements in [environment preparation](docs/environment-preparation.md), executable installation recipes in [package installation](docs/package-installation.md) and launch controls in [standalone orchestration](docs/standalone-orchestration.md).
- `docs-lab/` owns the documentation site sources. `scripts/build-docs-site.mjs` builds the published site from those sources.
- Root owns this contract, README, package manifest, license, ignore rules, `.claude-plugin/marketplace.json`, the distribution and installation guides, the selectable workflow in `docs/openspec-workflow.md`, the optional operations guide in `docs/delivery-operations.md`, and project-local `openspec/` change artifacts.
- `skills/` owns categorized skill source and its local DOX contracts.
- `scripts/` owns deterministic endpoint/ZIP generation, the opt-in release security scan and the repository read-only review runner. `tests/` owns executable packaging and guard evidence.
- `.github/` owns credential-free verification and GitHub Pages deployment with narrowly scoped deployment permissions.
- Root also owns `plugin.json`, `.agents/plugins/marketplace.json`, `.codex-plugin/`, `.cursor-plugin/`, `.windsurf/`, `com.github.copilot/` and the [host installation and isolation guide](docs/harnesses.md).

- A change to required OpenSpec skills or their prerequisite relationships, CLI/runtime versions, companion dependencies, or supported installation routes must update all affected current documentation in the same change before completion, not a follow-up. The author owns the impact assessment and synchronized inventories, required/optional distinctions, commands, version/source pins, host prerequisites, installation/enablement/update/removal guidance, verification steps, counts and cross-links in the README and installation/SDLC guides. The reviewer compares these with the resulting prerequisites/dependencies and actual gate/probe evidence; stale, missing or contradictory affected instructions block completion before integration/publication. Rerun affected verification after the final edit. This is a contributor/reviewer obligation, not new automated enforcement. Preserve archived plans/evidence as history; prerequisite removal grants no uninstall or installed-profile modification authority, and existing backup/collision/scanner boundaries remain in force.
- Operator-facing launch examples state their exact side-effect authority; displaying a template neither executes it nor grants permission. Keep canonical examples synchronized by tests.

## Portable package publication

- `skills/<category>/<name>/SKILL.md` is canonical. Generated `.well-known/skills/` packages contain only SKILL.md and explicitly supported package directories, never repository-control documents, credentials, or profile state.
- Preserve portable workflows and synthetic examples; project DOX and product policy always outrank a skill.
- Publish via GitHub Pages at `https://grewety.github.io/ai-coding-agent-skills/`. Support discovery under the project URL, not an assumed origin-root endpoint.
- Community installation uses Hermes security scanning. Do not recommend bypassing scan failures with --force or claim built-in trust.
- Document Claude Code, Codex, Kilo (modern and legacy), and Pi native user/project installation from their current upstream skill-discovery documentation. Native copying preserves complete packages, preflights collisions, and does not claim Hermes scanner approval or cross-host tool equivalence.
- Lead Claude installation with the native marketplace GUI and ready-made ZIP uploads, citing Anthropic primary sources; keep directory copies as advanced alternatives. Separate installation, account sync, and host execution verification. No official catalog listing or Desktop acceptance is implied by local packaging tests.
- The Claude marketplace selects canonical source via explicit root-relative skill lists: `openspec-development` contains delivery, next-step execution, commits and wireframes; `autonomous-orchestration` contains only the reviewer/orchestration package. `delivery-operations` is a separate opt-in containing only Supervisor and wiki sync. The existing bundles do not select either operations skill. Duplicates within a bundle and unselected canonical packages fail. Do not add a root `.claude-plugin/plugin.json` manifest because it overrides Claude marketplace bundle isolation. Keep automatic orchestration dependencies, hooks, agents and connectors out of the Claude bundles. Bump every affected plugin version on bundled-content changes. Generated plugin wrappers and ZIPs stay untracked and preserve complete canonical package bytes.
- Keep portable `plugin.json` free of `$schema`. It and the Codex and Cursor manifests and catalogs select only `openspec-development` with the exact Claude core version and paths. Never alias optional bundles to the same root. Use selected packages or bundle ZIPs for explicit opt-in. Keep `.cursor-plugin/` rules, `.windsurf/` routes and `com.github.copilot/agents/*.agent.md` as thin canonical-file pointers without copied instructions or implied authority. Verify structural parity through `tests/harness-manifests.mjs` in the documentation suite.
- Directory-discovery documentation distinguishes public package availability from actual indexing/submission. Preserve literal domains, confirm catalog policies, and do not invent listings, dummy root skills, telemetry installs, or authentication/submission success.
- Publish all nine complete packages: `openspec-delivery`, `openspec-next`, `git-commit-message`, `capability-wireframes`, `autonomous-implementation-review`, `release-train-supervisor`, `wiki-delivery-sync`, `openspec-spec-as-source`, and `test-driven-development`. The latter two form the optional `intent-driven-testing` bundle. The scanner-blocked blueprint initializer is migration-local to AI Software Blueprint and is not part of this distribution.
- Source migration preserves complete packages and provenance; generated output is disposable and untracked.
- Use Agent Skills frontmatter with name, description, and version. Keep related skill names resolvable and support files portable.
- Keep the build dependency-light; reject malformed metadata, unsafe paths, duplicate names, and symlinks rather than publishing incomplete packages.
- Document SDLC boundaries and companion skills. Installation implies no adoption.

## Native verification and release checks

- Tests use synthetic fixtures and local output; live endpoint and installer probes are release checks, not ordinary CI dependencies.
- Exercise documented native copy commands in isolated scratch homes; do not modify real agent installations while testing documentation or claim client discovery was verified if that client is unavailable.
- For scoped changes, linked-worktree Drivers run the affected `node --test` suites, `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue`, and `npm run check:candidate -- --base origin/main --json` locally. Native CI covers the full inventory in a fifteen-job Blacksmith matrix for verified `main` pushes and same-repository PRs in `grewety/ai-coding-agent-skills`, and a ten-job GitHub-hosted matrix for external fork PRs, other repositories and recoverable classification errors. Run full unsharded `npm test` locally on Windows only on explicit operator request.
- With Node 22+ and Git available, `npm test` proves package metadata, workflow boundaries, read-only evidence guards against isolated Git fixtures, and endpoint artifacts.
- The test runner isolates fixture home, temp and Git configuration. Both native matrices use one Ubuntu job. Blacksmith uses two macOS shards and twelve Windows shards. GitHub-hosted verification uses one unsharded macOS job and eight Windows shards. Unsharded jobs run `npm test` and disjoint `npm run test:shard` jobs together cover the complete inventory on each sharded OS. Every native job runs `npm run build`. Ubuntu uses weighted fixture shards and exercises the Linux kernel containment fixtures, which skip with an explicit reason on macOS and Windows. Add `--serial` to run the selected test inventory one file at a time. Equivalent refactoring must preserve behavioral and security checks and aggregate V8 line, branch and function coverage, with comparable-runner baseline and candidate timing evidence before crediting the performance target.
- `npm run build` generates the distributable static site, complete skill/plugin ZIPs, download page, and checksum inventory. It also refreshes and verifies `packages/delivery-wiki-cli/dist/wiki-delivery-sync/`. Test native Claude validation/installation in a scratch home. Desktop upload and published-download checks are separate release probes.
- `HERMES_SOURCE=<trusted-checkout> npm run test:security` additionally requires Python compatible with that Hermes scanner. It rebuilds, proves `.mjs` negative controls, and requires safe community verdicts for every complete package. This local release gate does not replace the normal installer scan or grant installation authority.
- Before publishing, verify clean diffs and the full package inventory. After publishing, fetch the index and every advertised file and exercise Hermes discovery and installation in an isolated scratch home.

## Distribution build contract

- The default build checks the canonical wiki skill, npm version and CLI output paths before replacing either output. After building the site, it runs the same packer as npm prepack to replace the CLI skill tree and verify its complete file list and bytes against canonical sources. Use `--out <directory>` for isolated site builds that leave the checkout's CLI package alone.

- The full build validates catalog metadata, exact per-bundle skill selections, and opt-in isolation before replacing output. The workflow bundle names delivery, next-step execution, commits and wireframes. The orchestration bundle names only its one package. Delivery operations names only `release-train-supervisor` and `wiki-delivery-sync`. Intent-driven testing names only `openspec-spec-as-source` and `test-driven-development`. Preserve existing bundle contents and versions when only the new bundle changes. Duplicates within a bundle and canonical packages selected by no bundle fail; every canonical package must be covered. It reuses canonical package discovery and never edits source or installs profiles. Reject unknown catalog components, source/output symlinks, a conflicting root plugin manifest, and source overlap. Use explicit skill lists for the Git marketplace; export only validated package files into ZIPs, plus generated metadata/README and the root license for plugin wrappers. Fixed ZIP timestamps and ordered input give repeatable bytes; the inventory records SHA-256 hashes. Rebuilds remove stale downloads.
- The release scan uses the real Hermes community policy without force, checks exact advertised inventories, and extends content coverage to all UTF-8 package files (including `.mjs`/`.cjs`) in-process only. Missing scanner, invalid inventory, symlinks, undecodable content, and non-safe verdicts fail closed. Never duplicate threat regexes or hide required package files to pass.
