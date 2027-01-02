# `@grewety/delivery-wiki`

Doctor checks the vault offline by default. Run `delivery-wiki doctor --online`
to include GitHub CLI authentication.

Preview, initialize, and operate a portable Markdown delivery wiki from the canonical [`wiki-delivery-sync`](https://github.com/grewety/ai-coding-agent-skills/tree/main/skills/delivery-operations/wiki-delivery-sync) skill runtime.

## Requirements

- **Node.js 22+** (`>=22`)
- **Git** on `PATH`

## Quick Start

```sh
# Preview without writing anything
npx @grewety/delivery-wiki init ~/delivery-wiki --dry-run

# Interactive bootstrap (displays preview before confirming writes)
npx @grewety/delivery-wiki init ~/delivery-wiki

# Bootstrap and register your first project in one flow
npx @grewety/delivery-wiki init ~/delivery-wiki \
  --project my-app \
  --repository owner/my-app \
  --repository-root ~/src/my-app
```

## Plan and upgrade

People can start at `concepts/delivery.md`. The vault's AGENTS.md routes agents to the dispatch contract and local runbooks. Use `delivery-wiki wave-plan --project <name> --emit-prompt` for a read-only decision card. Copy a verified request into a Supervisor session for review. It grants no launch or writes. Vaults without the local runbook use release-train-supervisor directly.

For upgrades from 1.8.0 to 1.32.0+, back up the vault and use the updated CLI. Inspect `doctor` and `upgrade --dry-run` first. With verified ownership, review `delivery-wiki upgrade --replace-runtime --root <vault> --dry-run`. Only after approval run `delivery-wiki upgrade --replace-runtime --root <vault> --confirm --preview-id <id>` to replace managed files. Stop on drift and preview again. Never copy scripts or hooks by hand. Keep local overrides and human guides. Review and add missing starter documents separately.

## Commands

| Command | Purpose |
| :--- | :--- |
| `init <dir>` | Preview or initialize a new delivery wiki vault and baseline provenance |
| `project-add` | Register a repository project inside an existing vault (vault-only writes) |
| `upgrade` | Preview or refresh an unmodified managed vault runtime |
| `env-probe` | Inspect local host and vault configuration offline, as a report or JSON |
| `fleet-status --root <dir> --json` | Read local lane, inbox, train and budget observations without running discovered code. Repeat `--vault <dir>` for explicit paths. |
| `doctor` | Run local preflight checks (`--online` to verify GitHub auth) |
| `reconcile` | Compare active `briefs/now/` against live Git (and GitHub with `--online`) |
| `view` | Render a terminal summary of release-train lanes |
| `brief-claim` | Verify or update protected roster-backed custody of a wiki brief |
| `brief-audit` | Inspect backlog age, dependencies, scope, review problems and wave order offline |
| `brief-review-hash --project <name> --change-id <id>` | Print the active brief's review digest without modifying it. Use `--json` for structured output. |
| `brief-drop`, `brief-reprioritize` | Preview approved ownerless backlog edits with `--dry-run` and `--expected-sha`. Applying stages a Git deletion or updates priority and dependencies. Use `--commit` only with separate authority. |
| `brief-new`, `brief-move`, `brief-ship`, `log-new` | Record durable transitions with optional path-scoped `--commit` |
| `runtime-state` | Store a complete observation from JSON on standard input in the selected private `RECORDS_ROOT` |
| `wave-plan` | Recommend a wave from Next or plan across repositories with `--all-projects --portfolio` |
| `heartbeat` | Emit offline advisory dispatch or improvement signals. Use `--propose-later` for bounded Later writes |
| `portfolio-digest` | Print a daily or weekly ledger. Use `--write` for the dated vault log |
| `budget-status` | Inspect rolling spend and run usage or explicitly update project limits, usage and dispatch history |
| `circuit-record`, `circuit-reset` | Record failures and passes, adjust thresholds or reset a quarantine |
| `--version` / `--help` | Print CLI version or command usage |

Example day-2 commands:

```sh
npx @grewety/delivery-wiki doctor --root ~/delivery-wiki --json
npx @grewety/delivery-wiki reconcile --root ~/delivery-wiki
npx @grewety/delivery-wiki upgrade --root ~/delivery-wiki --dry-run
npx @grewety/delivery-wiki env-probe --root ~/delivery-wiki --report
npx @grewety/delivery-wiki view --root ~/delivery-wiki
```

## Safety Guarantees

Use `train-pause` or `train-resume` with `--vault <dir> --project <name> [--records-root <dir>] [--json]` on the runner host.
Use canonical absolute paths without trailing separators for `--vault` and `--records-root`.
Pause creates `wave-train.pause` even with a broken grant. Resume clears the verified grant marker first, then the standard marker.
Check fleet again after errors. Resume leaves an absent default uninitialized and preserves expiry, budgets, locks and governance.
An unbound `--records-root` override applies only to the named directory for that invocation. `fleet-status` does not observe the override.
Configure the same root in `_meta/local.md` for persistent fleet visibility.

Fleet snapshots are private and advisory. The default search matches `*-delivery-wiki` through depth three. Inspect `diagnostics` for unavailable observations. Upgrade all readers before adding `project-add --records-root <absolute-dir>` to registration.

`reconcile --change-id <id>` and `reconcile --owner <handle>` scope local Git
custody for shared vaults. `reconcile --online` and `overlap-check --online`
opt into read-only GitHub evidence. Use `doctor --readiness-lint` to check
next-brief scope and dependencies before dispatch.

- **Preview-first & fail-closed:** `init --dry-run` performs zero writes to the target directory; interactive `init` previews planned changes and requires confirmation unless `--yes` is explicitly passed.
- **No silent overwrites or symlink escapes:** Rejects symlinked roots, path collisions, nested vault/project roots, and conflicting `core.hooksPath` settings.
- **Private local bindings stay gitignored:** Machine-local paths live only in gitignored `_meta/local.md` and are never written into tracked vault files.
- **Canonical single source:** Bundles the exact verified `wiki-delivery-sync` scaffold and runtime from [`grewety/ai-coding-agent-skills`](https://github.com/grewety/ai-coding-agent-skills) with zero forked logic.

## Documentation & Alternatives

- Full CLI flags, upgrade, and migration runbook: [bootstrap-and-migration.md](https://github.com/grewety/ai-coding-agent-skills/blob/main/skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md)
- Delivery operations overview: [delivery-operations.md](https://github.com/grewety/ai-coding-agent-skills/blob/main/docs/delivery-operations.md)
- Shell (`curl`) & PowerShell (`irm`) hosted installers (no npm required): [ai-coding-agent-skills README](https://github.com/grewety/ai-coding-agent-skills#quick-start-delivery-wiki-bootstrap)

## License

MIT — see [LICENSE](https://github.com/grewety/ai-coding-agent-skills/blob/main/LICENSE).
