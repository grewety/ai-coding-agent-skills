# Deliver a first change

Help readers of acme-notes reach the installation guide in one click, starting with a clean Git checkout and ending with a verified README link.

Use an existing sample repository at `/work/acme-notes` with `README.md`, `docs/install.md` and a documentation test suite in `tests/documentation.test.mjs`. Substitute your own absolute paths. The optional wiki lives beside the product in `/work/delivery-wiki`. Each `cd` only changes your shell’s working directory.

```mermaid
flowchart TD
  A[Check host tools] --> B[Install skills]
  B --> C[Initialize acme-notes]
  C --> D{Coordinate with a wiki?}
  D -->|Yes| E[Create sibling vault and register product]
  E --> F[Propose in a linked worktree]
  D -->|No| F
  F --> G[Verify the link and request review]
```

Use the [stage-to-skill guide](overview.md#stage-to-skill) to find the next step when resuming work.

## Check the host

From the workspace parent, check versions without changing project files. Use Node 22.20.0 or newer, Git and OpenSpec 2.4.2. If a tool is missing, follow [environment preparation](environment-preparation.md) first. Installing `@fission-ai/openspec@2.4.2` globally changes the npm prefix and executable links.

```sh
cd /work
node --version
git --version
openspec --version
```

## Install skills now

Stay in `/work`. Follow [installation](installation.md#native-directories) for Codex. Copy each complete skill in `openspec-development` into its own personal directory under `~/.agents/skills/`, including `SKILL.md` and support files. Check for collisions first. This leaves acme-notes untouched.

Select optional bundles now too. Use `autonomous-orchestration` for independent review, `delivery-operations` for the wiki and Supervisor, and `intent-driven-testing` for executable scenarios. In a fresh session check the loaded paths before proceeding.

## Initialize the product

The default Core profile omits verification. For all seven workflows, first select a reviewed custom profile including `verify` as described in [installation](installation.md#add-upstream-workflows). Profile changes affect the user’s OpenSpec settings and require separate permission.

With permission to set up a new project, run this once from the product root. It creates `openspec/config.yaml`, change and spec directories and project workflows under `.agents/skills/`. If already initialized, inspect existing configuration instead.

```sh
cd /work/acme-notes
openspec init --scope project --tools codex
```

Verify the [upstream workflows](installation.md#add-upstream-workflows) and review the generated files. Have the project owner adopt the desired policy in `AGENTS.md` and commit the approved setup before starting a change. The following delivery steps assume adoption.

## Optional sibling wiki

From the parent, preview a new vault. npm may populate its cache. The preview leaves the destination unchanged.

```sh
cd /work
npx @grewety/delivery-wiki init ./delivery-wiki --dry-run
```

Only after approving the destination and file list, run the interactive command from the same parent. Confirmation initializes Git, installs the starter including `.gitignore`, `scripts/wiki.mjs` and private `_meta/local.md`, and configures local hooks by default.

```sh
cd /work
npx @grewety/delivery-wiki init ./delivery-wiki
```

From the vault root, preview registration without writing either repository. Replace `example/acme-notes` with the verified remote owner and name.

```sh
cd /work/delivery-wiki
node scripts/wiki.mjs project-add --root . --project acme-notes --repository example/acme-notes --repository-root /work/acme-notes --dry-run
```

Follow [registration and private setup](../multi-repo/delivery-wiki-and-skills.md#register-a-product) here. Approved registration adds `projects/acme-notes/PROJECT.md`, `TRAIN.md` and `briefs/` lanes under that project and updates or proposes the private binding. A reciprocal product pointer needs separate approval.

> [!IMPORTANT]
> Installing the skills alone does not adopt this repository’s delivery workflow. Automatic worktree and issue creation during a proposal and protected publication and closure through `$openspec-delivery finish` apply only when the project has selected that delivery policy. Check the project’s own rules before you start.

## Propose

Codex uses `$openspec-...`. For direct skills in Claude Code, Antigravity and other slash-command clients, use `/openspec-propose`, `/openspec-next` and `/openspec-delivery` instead.

Return to `/work/acme-notes` in your agent. Check that `docs/install.md` exists and the README lacks the link. Ask Codex for `$openspec-propose link-install-guide` with a goal of reaching the guide in one click and preserving existing links. In this repository’s workflow a short proposal can create a worktree and issue, prepare a reviewed plan and continue under bounded authority. Request a draft explicitly if you want to stop at planning.

Record the returned full change name once. In the linked worktree reported by the Driver, find `openspec/changes/<change_id>/` with `.openspec.yaml`, `proposal.md`, `design.md`, `tasks.md` and the project’s `specs/<capability>/spec.md` delta. Read the proposal, delta, design and `tasks.md`. Require a test for a missing destination and review the allowed files and cost limits. Resolve findings before approval.

## Apply and verify

Open the reported linked worktree root for every step below. Replace `FULL_NAME` with the recorded identity.

1. Use `$openspec-next inspect FULL_NAME` to read state. If execution is already underway, keep the same Driver. Otherwise confirm the exact plan approval and local grant.
2. For authorized local work use `$openspec-delivery FULL_NAME`. The Driver coordinates the upstream `openspec-apply-change` workflow. In `tests/documentation.test.mjs` add a link assertion, demonstrate its failure, link the word **Install** to `docs/install.md` in `README.md` and rerun the documentation suite.
3. Run the agreed build and `openspec validate FULL_NAME --strict`. Validation reads the plan. The build writes the project’s configured output directory. Open the rendered README link. Have the Driver inspect the diff and retain the commit ID and gate results.
4. Obtain [independent review](../guides/independent-review.md) of the exact candidate. A changed link after review requires fresh evidence for the changed revision. Let the Driver update the native task under the project’s completion rules.

## Finish and archive

Stay in the linked worktree. Stop at local readiness unless publication is authorized. In this workflow `$openspec-delivery finish FULL_NAME` authorizes protected publication, integration checks and record closure for that candidate. Verify the integrated link and checks, promote the accepted delta, check `openspec/specs/`, the moved plan under `openspec/changes/archive/` and the tracked receipt. Confirm the full change name resolves in the archive and the issue reflects acceptance.

> [!NOTE]
> These are agent requests. Replace `FULL_NAME` with the recorded identity. Printing a request grants no authority.
