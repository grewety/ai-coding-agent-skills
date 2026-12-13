# Install the skills

Select the bundles your project needs, then check discovery in a fresh session on the execution host.

Follow the [acme-notes quickstart](quickstart.md) in order. Verify Node, Git and OpenSpec first, install the selected bundles next, then initialize the product from its root. Personal installation changes your agent profile. Project initialization writes `openspec/config.yaml` and project workflow files.

## Choose the packages

Start with `openspec-development`. Add `autonomous-orchestration` for qualified review, `delivery-operations` for a Supervisor and wiki, or `intent-driven-testing` for executable scenarios and TDD. Check the [bundle membership](overview.md#four-bundles-and-nine-skills) and [marketplace manifest](https://github.com/grewety/ai-coding-agent-skills/blob/main/.claude-plugin/marketplace.json) before updating.

## Claude

In Claude Desktop open **Customize → Plugins → Add → Add marketplace**. Choose **Add from a repository**, enter `grewety/ai-coding-agent-skills` and add each selected plugin. Alternatively use [ready-made ZIPs](https://grewety.github.io/ai-coding-agent-skills/downloads/index.html) with Upload plugin or Upload a skill. Keep the ZIP intact. See [Anthropic’s marketplace reference](https://code.claude.com/docs/en/plugins/marketplace-reference).

Verify the skill picker in a new conversation. Check account sync separately. Run the [environment checks](environment-preparation.md) in the actual execution host before applying changes.

## Native directories

For each chosen skill use a reviewed complete package from the release or the [native copy procedure](https://github.com/grewety/ai-coding-agent-skills#advanced-native-directory-installation). Check all destinations first. Stop on duplicates, symlinks or existing names. Place each package under its own name with `SKILL.md` and every support directory together. Choose a single scope. Project paths are relative to the repository root and require permission to change it.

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

The following example installs one community package into the selected Hermes profile after its normal scan. Repeat with the correct category and name from the [catalog](https://github.com/grewety/ai-coding-agent-skills#catalog). Enable the selected skills in that profile.

```sh
hermes skills install well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-delivery --category software-development
```

> [!WARNING]
> Stop on scanner findings. Native copying carries no Hermes scan approval.

## Add upstream workflows

For OpenSpec 2.4.1 the default Core profile produces six workflows and the router. To include verification, review the [upstream installation guide](https://github.com/grewety/ai-coding-agent-skills/blob/main/docs/openspec-installation.md) and select a custom profile with `explore`, `propose`, `update`, `apply`, `sync`, `archive` and `verify` before initialization. With separate approval, `openspec config profile` from the product root changes the user’s OpenSpec settings.

For a new adopting project with permission to write project configuration, run `openspec init --scope project --tools codex` from its root. Substitute your CLI’s tool ID from `openspec init --help`. Skip initialization on a [foreign fork](../multi-repo/zero-footprint-fork-contributions.md).

Check the [seven upstream workflows](https://github.com/grewety/ai-coding-agent-skills/blob/main/docs/openspec-installation.md) in the chosen profile. They cover explore, propose, update-change, apply-change, verify-change, sync-specs and archive-change. Preview repairs with `openspec update --dry-run --json` and inspect `asks` before authorizing an update.

## Bootstrap a delivery wiki

From the parent of a new vault, `npx @grewety/delivery-wiki init ./delivery-wiki` downloads and runs the CLI. Review the preview before confirming the new files. Continue with [vault registration](../multi-repo/delivery-wiki-and-skills.md).
