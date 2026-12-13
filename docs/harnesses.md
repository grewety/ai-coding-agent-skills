# Agent installation and isolation

Choose a bundle before installing. The [Claude catalog](../.claude-plugin/marketplace.json) defines the versions and the exact directories. Every route uses the same canonical `skills/<domain>/<skill>/SKILL.md` and its supporting files.

| Selection | Expected skills |
| --- | --- |
| `openspec-development` (core) | openspec-delivery, openspec-next, git-commit-message, capability-wireframes |
| `autonomous-orchestration` (opt-in, requires core and role setup) | autonomous-implementation-review |
| `delivery-operations` (opt-in) | release-train-supervisor, wiki-delivery-sync |
| `intent-driven-testing` (opt-in) | openspec-spec-as-source, test-driven-development |

**Check the active skill list in a fresh session before use.** A client may copy the whole repository, ignore catalog skill lists or resolve every entry to the same root manifest. If the selection differs or cannot be inspected, leave the plugin disabled. Use a [bundle ZIP or individual skill ZIP](https://grewety.github.io/ai-coding-agent-skills/downloads/) where supported. For a directory loader, extract only the chosen individual packages into an empty staging directory. Check [SHA-256 sums](https://grewety.github.io/ai-coding-agent-skills/SHA256SUMS.txt), inspect the contents, preflight every destination for collisions and copy complete named folders into the host's skills directory. The [native helper](package-installation.md#advanced-native-directory-installation) copies **all nine** and is suitable only when all are wanted.

## Install and enable

Commands below register sources or install packages into the selected client after operator approval. Repository URLs require publication of the descriptors. Check each route in a scratch profile before enabling it in a working environment.

**Compatibility routes require operator verification.** The Antigravity plugin loader, omp, Muse, Devin and ZCode entries describe structural or reported compatibility only. Confirm discovery, selection and full instruction loading in that scratch profile. Stop if any check fails.

| Host | Route and enablement check |
| --- | --- |
| Antigravity CLI | Run `agy plugin install https://github.com/grewety/ai-coding-agent-skills`, then `agy plugin list --json`. Check the four core names and full-file access below. |
| Antigravity App and Antigravity for IDEs (VS Code) | Open `/plugin`, install the same repository URL and reload. Check the enabled core plugin separately in each client. Add optional packages individually only through a supported native loader. |
| Claude Code | Run `claude plugin marketplace add grewety/ai-coding-agent-skills` then `claude plugin install openspec-development@ai-coding-agent-skills`. Select each additional bundle separately. Inspect enabled plugins in `/plugin` using [Anthropic’s marketplace guide](https://code.claude.com/docs/en/plugins/install). |
| Claude Cowork / Claude Desktop | In Customize → Plugins add the repository marketplace or upload a selected plugin ZIP. Follow [Claude installation](claude-installation.md) for individual uploads, sync and verification. |
| Codex CLI | Run `codex plugin marketplace add grewety/ai-coding-agent-skills` then `codex plugin add openspec-development@ai-coding-agent-skills`. Check `/skills` against [OpenAI’s skills guide](https://developers.openai.com/codex/skills). Use selected packages in `~/.agents/skills/` or project `.agents/skills/` for optional bundles. |
| Codex Desktop | In the Plugins Directory choose the configured marketplace, enable core and inspect available skills in a new session. Use the [Codex directory route](package-installation.md#codex) if unavailable. |
| ChatGPT Desktop / ChatGPT Work | For workspace import an authorized admin can use Plugins → Add → Import marketplace with `https://github.com/grewety/ai-coding-agent-skills` and path `.agents/plugins`. Restrict availability to verified selections. Confirm visibility in a new chat. See [OpenAI packaging](https://developers.openai.com/plugins/build/plugins). |
| Cursor | Load the checkout through a supported local plugin source and inspect the core skills and [Cursor rule](https://cursor.com/docs/context/rules) in settings. If unsupported, reference the rule manually from the checkout. |
| Windsurf / Devin Desktop | Check [Windsurf rules](https://docs.windsurf.com/windsurf/cascade/memories) and [legacy workflows](https://docs.windsurf.com/windsurf/cascade/workflows) for your version. Open the checkout and verify rule discovery. If Workflows lists `/openspec-next`, request inspection only. Keep Supervisor disabled unless adopted. |
| Devin CLI | Open the checkout and request the route by name through the rule. Slash completion may omit workflows. Verify the resolved path before proceeding. |
| GitHub Copilot | In a trusted checkout, add the chosen descriptor to the client's [custom agent](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/create-custom-agents) search paths or copy it to an unused `.github/agents/` location there. Select the agent and verify its repository-relative target. |
| omp | Try `omp plugin marketplace add grewety/ai-coding-agent-skills` then `omp plugin install openspec-development@ai-coding-agent-skills`. Check the registered skill names and physical paths. |
| Muse | Extract a reviewed core **plugin** ZIP into a fresh `./openspec-development` folder containing its generated Claude manifest. Run `muse plugins install ./openspec-development --scope user`, inspect the result and only then run `muse plugins approve openspec-development`. Repeat separately for any approved bundle. |
| Hermes | Run `hermes skills search https://grewety.github.io/ai-coding-agent-skills/` and follow the [scanned well-known installation](package-installation.md#install-with-hermes) for each selected skill. Stop on scanner refusal. |
| Kilo | Copy selected packages to `~/.kilo/skills/` or project `.kilo/skills/`. Legacy Kilo Code uses `.kilocode/skills/` at the chosen scope. Reload and inspect the skill call. |
| Pi | Use the configured Pi agent directory's `skills/` (default `~/.pi/agent/skills/`) or project `.pi/skills/`. Reload and inspect the skill list. |
| ZCode | Reported Claude-compatible route only. Try Settings → Plugin Management → Discover → + with `grewety/ai-coding-agent-skills`. Verify bundle identity before Get. Repository syntax and execution remain unverified. |

For updates, review the new revision and selections before refreshing through the same manager. For removal, disable and uninstall the selected plugin in that scope. Back up local edits before replacing or removing any owned directory copies. Avoid duplicate routes. Installation grants no Git, spend, delegation or publication authority. Check [OpenSpec prerequisites](openspec-installation.md) and project adoption separately.

## What each file selects

| Files | Behavior |
| --- | --- |
| `plugin.json` | Portable Agent Plugins 1.0.0 layout with four explicit core paths. Omit `$schema` to avoid omp's strict schema routing. |
| `.claude-plugin/marketplace.json` | Four independent selections. No root Claude plugin manifest overrides them. |
| `.agents/plugins/marketplace.json`, `.codex-plugin/plugin.json` | One core entry resolves to the OpenAI interface and core skill list. |
| `.cursor-plugin/marketplace.json`, `.cursor-plugin/plugin.json`, `.cursor-plugin/rules/openspec-skills.mdc` | One core entry and an on-demand index. Optional entries in the index require explicit opt-in. |
| `.windsurf/rules/openspec-skills.md` | Workspace index of canonical files. |
| `.windsurf/workflows/openspec-delivery.md`, `.windsurf/workflows/openspec-next.md`, `.windsurf/workflows/release-train-supervisor.md` | Two core shortcuts and one opt-in operations shortcut. |
| `com.github.copilot/agents/openspec-delivery.agent.md`, `com.github.copilot/agents/release-train-supervisor.agent.md` | Separate core and optional Supervisor pointers. Keep access to the original checkout. |

**Selection and verification.** The Codex and Cursor catalogs advertise only `openspec-development`. Both clients can resolve every `./` entry to the same root manifest even when the entry lists different skills. For `autonomous-orchestration`, `delivery-operations` or `intent-driven-testing`, install only the selected package directories listed above through a supported native loader, or use the matching bundle ZIP where the client accepts Claude plugin archives. Never substitute a second alias for the root.

Parity tests compare manifest selectors and resolve file pointers. Verify the active names and paths in the client separately from cached files. On hosts that truncate skill bodies at 24,000 bytes or skip repository instructions, open the complete canonical `SKILL.md` and applicable `AGENTS.md` files separately. Confirm the full instructions are available before acting. Stop if the client cannot read them.

## Delegation and isolation

The optional `autonomous-implementation-review` package uses [Direct-CLI review](claude-reviewer.md) when selected by project policy. `review-candidate.mjs` coordinates candidate review and `review-direct-worktree.mjs` runs the qualified external client. Each sealed packet goes to a fresh process and session with zero inherited conversation history. Verify exact revision, packet integrity, read-only controls, settlement and offline evidence. A host subagent can help with authorized research but cannot supply that independent receipt.

| Host | Parent-turn boundary | Instruction and tool boundary |
| --- | --- | --- |
| Antigravity CLI, App and extension | Check native delegation separately per surface. Standalone Antigravity IDE lacks verified fresh-context delegation. | Do not infer CLI qualification or complete instruction loading from plugin discovery. |
| Claude Code and Cowork | A child session or synced plugin gives no proof of parent exclusion. | Check project instructions, profile and effective tools separately on the execution host. |
| Codex and ChatGPT | Even a fresh fork needs evidence of excluded parent turns. | Workspace access, AGENTS.md discovery and command execution vary by mode. |
| Cursor and GitHub Copilot | Rules and agent selection may reuse the current chat. | Repository instructions and enabled tools remain in scope. |
| Windsurf and Devin | A workflow routes the current request without proving a fresh reviewer. | Confirm rule loading and permissions on Desktop and CLI independently. |
| omp | A task agent may inherit host context. | `skill://` is confined to one package. Resolve other approved files by their actual paths, never via parent traversal. |
| Muse | Inspect the live subagent schema before delegation. | Claude tool projections may be unsupported. Approval does not enforce read-only tools. |
| Hermes, Kilo and Pi | Treat session inheritance as unknown until probed. | Scanner results and directory discovery provide no instruction isolation. |
| ZCode | Named agent and parent-turn behavior are unverified. | Claude marketplace compatibility gives no proof of instruction exclusion or tool restrictions. |

Test parent-turn isolation and automatic instruction loading independently with distinct harmless markers in a disposable environment. Keep required project policy in force. If isolation or tool restrictions cannot be established, stop independent review and use a separately qualified runner.
