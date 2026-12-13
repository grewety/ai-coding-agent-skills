# Delivery wiki CLI

Choose a command to set up or check a delivery wiki.

## Invocation

From any directory, `npx @grewety/delivery-wiki <command> ...` downloads the published package if needed and runs it without a global install. Relative paths still start in your current directory. Inside an initialized or cloned vault, use `node scripts/wiki.mjs <command> ...` from its root for runtime commands. Use bare `delivery-wiki` only if you separately installed the npm package globally.

Use `npx @grewety/delivery-wiki --version` and `npx @grewety/delivery-wiki --help` to check the installed surface. For runtime operations run inside the vault or pass `--root VAULT` where supported. Uppercase words are placeholders. Review command-specific help before any write.

| Command after `npx @grewety/delivery-wiki` | Purpose and effects |
| --- | --- |
| `init PATH` | Preview a new vault and prompt before creation |
| `project-add --root VAULT --project KEY --repository OWNER/REPO --repository-root DIR --dry-run` | Preview registration. Replace the last flag with `--confirm` for an authorized vault write |
| `env-probe --report` | Inspect local tooling and environment |
| `doctor --json` | Check local setup. Add `--readiness-lint` for scope warnings |
| `reconcile --change-id ID` | Compare one active brief with local Git. Use `--owner HANDLE` instead for one operator |
| `wave-plan --project KEY --max-drivers 2 --json` | Recommend eligible next briefs |
| `wave-plan --all-projects --portfolio --json` | Inspect portfolio candidates offline |
| `wave-recap --project KEY --evidence-root DIR --wave-record FILE` | Read a relative record beneath an absolute evidence root. Separate `--write-recap` and `--write-briefs` flags persist results |
| `upgrade --root VAULT --dry-run` | Preview a managed upgrade. Check the [replacement procedure](../multi-repo/delivery-wiki-and-skills.md#upgrade-an-owned-runtime) for owned scripts |

## Special cases

For [external registration](../multi-repo/zero-footprint-fork-contributions.md#register-the-fork-in-the-vault) add `--openspec-store ID` and optionally `--openspec-store-root DIR`. Use `--online` on doctor or reconcile only when remote inspection is authorized. Offline checks cannot establish fresh provider state.

Use the vault runtime for `node scripts/wiki.mjs overlap-check --project KEY ID --json`. For rotation review `wave-plan --emit-rotation --dry-run` with your project and grant parameters before authorizing any handover writes.
