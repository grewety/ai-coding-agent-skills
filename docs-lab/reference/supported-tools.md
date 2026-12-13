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
