# Supported tools

Check discovery, command execution and role qualification separately for each host.

## Agent surfaces

| Surface | What to check |
| --- | --- |
| Claude Desktop and Claude Code | Plugin or ZIP visibility, then local CLI access and authentication |
| Codex CLI | Package path, workspace sandbox and actual write scope |
| Antigravity CLI | `agy` version, selected profile and explicit worker assignment |
| Cursor, Windsurf / Devin and Copilot | IDE discovery and command permissions in the selected workspace |
| Hermes | Profile selection, community scan and skill enablement |
| Kilo and Pi | Correct directory, fresh session and selected package path |

See [installation](../start/installation.md) for directory choices. A visible package alone cannot prove the host can execute a workflow.

## Direct-CLI reviewers

| Client | Qualification boundary |
| --- | --- |
| `claude` | Approved host authentication and selected receipt or structured whole-file proof |
| `codex` and `pi` | Isolated receipt-only execution with supported host authentication |
| `grok` | Receipt-only with approved native login or disposable API key profile |
| `opencode` and `kilo` | Receipt-only, supported provider credentials and restricted tools |
| `agy` | Receipt-only, native strict permissions and model readback |
| `hermes` | Current gateway delegation prevents supervised reviewer dispatch |

Match the [reviewer contract](https://github.com/grewety/ai-coding-agent-skills/blob/main/docs/claude-reviewer.md) to the specific version and proof requirement. Refuse an incompatible role.

## Multiplexers

Orca requires an explicitly qualified adapter, monitor and native interaction route. For Herdr choose Core or standalone explicitly. Verify the exact attachment, terminal and worktree before dispatch. On Windows keep standalone interaction read-only without pinned proof. See [supervision](../guides/release-train-supervision.md).

## Check manifest selection

The Claude marketplace separates four bundles. The portable `plugin.json`, Codex and Cursor manifests select only `openspec-development`. Install optional packages or bundle ZIPs explicitly. Cursor rules, Windsurf routes and Copilot agents point to canonical skills. Inspect the resolved path before granting any tools. A pointer or host delegation cannot qualify an independent reviewer.

## Find a package

For Kilo check both modern and legacy discovery roots. For Pi check the shared agent directory and any custom home before copying. Use the [destination table](../start/installation.md#native-directories) and remove conflicts only after identifying who owns each copy.

- [skills.sh](https://skills.sh/docs/faq) uses anonymous installation telemetry. Run `npx skills add grewety/ai-coding-agent-skills --list` to inspect available packages without installing. Listing candidates does not prove indexing. Use `DISABLE_TELEMETRY=1` or `DO_NOT_TRACK=1` to opt out. Never manufacture installs.
- [SkillsLLM](https://skillsllm.com/submit) uses GitHub OAuth for submission. Before authorizing submission, confirm the star threshold and support for nested collections with the catalog. Check the listing directly before reporting success. Keep the nine packages in their original locations.

For skills.sh installations, choose explicit skill names. Avoid `--all` and `--skill '*'` because they select the entire collection.

For an authorized project installation, `npx skills add grewety/ai-coding-agent-skills --skill openspec-delivery --agent claude-code` selects one package. Add `--global` only for a personal installation. Review replacement prompts and preserve local edits. Public availability and catalog acceptance carry no Hermes scanner approval.
