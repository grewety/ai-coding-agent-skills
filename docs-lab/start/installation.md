# Install the skills

Select the bundles your project needs, then check discovery in a fresh session on the execution host.

Follow the [acme-notes quickstart](quickstart.md) in order. Verify Node, Git and OpenSpec first, install the selected bundles next, then initialize the product from its root. Personal installation changes your agent profile. Project initialization writes `openspec/config.yaml` and project workflow files.

## Choose the packages

Start with `openspec-development`. Add `autonomous-orchestration` for qualified review, `delivery-operations` for a Supervisor and wiki, or `intent-driven-testing` for executable scenarios and TDD. Check the [bundle membership](overview.md#four-bundles-and-nine-skills) and [marketplace manifest](https://github.com/grewety/ai-coding-agent-skills/blob/main/.claude-plugin/marketplace.json) before updating.

## Claude

In Claude Desktop open **Customize → Plugins → Add → Add marketplace**. Choose **Add from a repository**, enter `grewety/ai-coding-agent-skills` and add each selected plugin. Review [Anthropic’s marketplace reference](https://code.claude.com/docs/en/plugins/marketplace-reference) and respect organization restrictions.

For [ready-made ZIPs](https://grewety.github.io/ai-coding-agent-skills/downloads/index.html), keep the archive intact. Choose **Customize → Plugins → Add → Upload plugin** for a reviewed `.plugin.zip` bundle. For an individual skill, check that code execution and file creation are allowed, then use **Customize → Skills → + → Create skill → Upload a skill** and enable it. Avoid activating duplicate copies.

Review the source before enabling automatic marketplace sync. Uploaded ZIPs require manual replacement. Back up changes before updating. Disable or remove a plugin through its menu and manage individual uploads under Skills.

Verify the skill picker in a new conversation. Check account sync separately. Run the [environment checks](environment-preparation.md) in the actual execution host before applying changes.

## Native directories

For each chosen skill use a reviewed complete package from the release or the [native copy procedure](https://github.com/grewety/ai-coding-agent-skills/blob/main/docs/package-installation.md#advanced-native-directory-installation). Check all destinations first. Stop on duplicates, symlinks or existing names. Place each package under its own name with `SKILL.md` and every support directory together. Choose a single scope. Project paths are relative to the repository root and require permission to change it.

| Agent | Personal or project destination |
| --- | --- |
| Claude Code | `~/.claude/skills` or `.claude/skills` |
| Codex | `~/.agents/skills` or `.agents/skills` |
| Antigravity | For verified 1.5.20+ reuse `~/.agents/skills`. Otherwise use `~/.gemini/config/skills`. |
| [Cursor](https://cursor.com/docs/skills) | Project `.cursor/skills` |
| Windsurf / [Devin Local](https://docs.devin.ai/desktop/devin-local/customizations) | Use `~/.config/devin/skills` or `.devin/skills`. Shared `.agents/skills` and legacy project `.windsurf/skills` are also read. |
| [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills) | `~/.copilot/skills` or `.github/skills` |
| Kilo | `~/.kilo/skills` or `.kilo/skills`. Legacy Kilo Code uses `.kilocode/skills` at either scope. |
| Pi | Reuse `~/.agents/skills` or choose `~/.pi/agent/skills` or `.pi/skills`. Honor `PI_CODING_AGENT_DIR` for custom homes. |

Reload the client, ask it to identify the selected skill and compare the loaded path with your chosen scope. Back up managed packages outside discovery before an authorized replacement. Remove only the installed package you own and check shared users first.

## Hermes

The following example installs one community package into the selected Hermes profile after its normal scan. Repeat with the correct category and name from the [catalog](https://github.com/grewety/ai-coding-agent-skills#choose-a-skill--bundle). Enable the selected skills in that profile.

```sh
hermes skills install well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-delivery --category software-development
```

> [!WARNING]
> Stop on scanner findings. Native copying carries no Hermes scan approval.

## Choose local or published updates

From a reviewed checkout, preview `npm run install:local -- --client codex --dry-run` for a detected personal Codex installation. Check the destination and inventory before authorizing a copy. Without selectors the installer can affect all recognized profiles and detected clients. Keep the checkout and your installed packages separate.

An authorized local refresh uses checkout bytes. For a registered Hermes copy, `hermes -p PROFILE skills update SKILL` uses published sources. Review changes and resolve collisions first. Keep backups outside discovery. Follow the [installer reference](https://github.com/grewety/ai-coding-agent-skills/blob/main/docs/package-installation.md#copy-every-local-package-to-global-agent-profiles) for migration and retirement checks.

## Add upstream workflows

For OpenSpec 2.4.2 the default Core profile produces six workflows and the router. To include verification, review the [upstream installation guide](https://github.com/grewety/ai-coding-agent-skills/blob/main/docs/openspec-installation.md) and select a custom profile with `explore`, `propose`, `update`, `apply`, `sync`, `archive` and `verify` before initialization. With separate approval, `openspec config profile` from the product root changes the user’s OpenSpec settings.

For a new adopting project with permission to write project configuration, run `openspec init --scope project --tools codex` from its root. Substitute your CLI’s tool ID from `openspec init --help`. Skip initialization on a [foreign fork](../multi-repo/zero-footprint-fork-contributions.md).

Check the [seven upstream workflows](https://github.com/grewety/ai-coding-agent-skills/blob/main/docs/openspec-installation.md) in the chosen profile. They cover explore, propose, update-change, apply-change, verify-change, sync-specs and archive-change. Preview repairs with `openspec update --dry-run --json` and inspect `asks` before authorizing an update.

## Bootstrap a delivery wiki

For the [hosted installer route](https://github.com/grewety/ai-coding-agent-skills#start-a-delivery-wiki), download and inspect `install.sh` or `install.ps1`. Preview with `--dir ./delivery-wiki --dry-run` or `-Dir ./delivery-wiki -DryRun` respectively. The installer must verify the starter ZIP checksum before extraction or execution. Stop on mismatch.

From the parent of a new vault, `npx @grewety/delivery-wiki init ./delivery-wiki` downloads and runs the CLI. Review the preview before confirming the new files. Continue with [vault registration](../multi-repo/delivery-wiki-and-skills.md).

## Check the executable and roles

Run `openspec --version` on the execution host. The upstream `openspec install 2.4.2` command installs the standalone executable. Omitting the version selects the latest release. This changes the host and requires separate permission. Keep Node 22.20.0+ available for the distribution scripts even with a standalone CLI.

Use [client detection and role setup](../customize/reviewer-and-worker-backends.md#choose-roles) for `detect-agents.mjs` and `setup.mjs`. Verify required capabilities separately before enabling a role.
