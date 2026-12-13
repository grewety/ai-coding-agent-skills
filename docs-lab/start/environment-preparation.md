# Prepare your environment

Run these checks inside the shell and sandbox your agent will actually use.

## Set up the host

1. Install Git, Node.js 22.20.0 or newer with npm, and your coding agent CLI. Add Python 3 for Direct-CLI review. Use a standard user account.
2. Choose one execution environment from the table. Give it a local checkout, a separate worktree location and a private directory outside Git for configuration and evidence.
3. Check executable discovery before you let an agent write files.

| Host | Setup and checks |
| --- | --- |
| macOS | Install Command Line Tools with `xcode-select --install` if missing. Check `/usr/bin/git --version` and `python3 --version` as an unprivileged user. |
| Linux | Use native Git and a supported Node installation. For review check procfs and Python support with `python3 -c "import os; print(hasattr(os, 'pidfd_open'))"`. |
| WSL2 | Install the Linux tools inside the distribution. Keep the checkout in the Linux home directory and verify `command -v node git` resolves Linux binaries. Qualify this environment separately. |
| Windows | Open native `pwsh` and run `Get-Command node,npm,git,python,openspec` after installation. Review needs native launchers, Windows PowerShell, NTFS evidence storage and nested Job Object support. |

## Check OpenSpec

At Supervisor startup and before each claim or dispatch, require passing wiki `doctor` and `wave-plan --readiness-lint` for the bound project. Verify the effective npm or standalone OpenSpec CLI meets both 2.4.1 and the project minimum. Hold on missing, outdated or unverified versions and skill drift. Personal worksets must respect approved `worksetRoots`. Verify the linked worktree and store independently and keep member paths private.

Use the adopting project’s exact OpenSpec 2.4.1+ release. This distribution pins 2.4.1. If installation is authorized, the npm command below writes to your global prefix. The other lines only report versions.

```sh
node --version
git --version
npm install --global --ignore-scripts @fission-ai/openspec@2.4.1
openspec --version
```

Run `codex --version` or `claude --version` for the installed client. In a disposable checkout, confirm the Driver can run tests and write only the assigned workspace. Verify `git worktree list` and `git status --short` before selecting a branch.

## Host setup prompt

Copy this into a private agent session. Substitute the host and roots you actually use. A package download or live check requires its own permission.

```text
Start read-only in /work. Check Node, npm, Git, OpenSpec 2.4.1 and Codex versions. Inspect installed skills and duplicates. Verify /work/acme-notes and the proposed sibling /work/delivery-wiki are disjoint. Do not fetch, install or write yet.
Show each root, file list and effect separately. Plan missing host tools, then complete personal skill packages, then project initialization. Use --dry-run where supported, otherwise show a proposed diff. For updates inspect openspec update --dry-run --json and stop on asks, failures or unknown files.
After download approval preview npx @grewety/delivery-wiki init ./delivery-wiki --dry-run from /work. For an existing vault inspect its local runtime and preview project-add --dry-run instead. Require explicit approval for each write, including creation of _meta/local.md. Keep vault and product permissions separate.
Before editing a private note in either checkout verify .gitignore with git check-ignore --quiet -- _meta/local.md and require git ls-files --stage -- _meta/local.md to succeed with no output. Stop on links or drift. Preserve existing bindings and show the private diff without secrets. Recheck after setup. Do not commit or dispatch.
```

Continue with the [private vault example](../multi-repo/delivery-wiki-and-skills.md#private-vault-example) or [terminal qualification](../customize/reviewer-and-worker-backends.md#orca-setup-prompt).

## Prepare optional roles

Sign in through the selected client’s supported flow. Windows Claude can use host OAuth. Some disposable reviewer profiles require provider API keys in the authorized process environment. Keep secrets out of the checkout, prompts and logs. Treat the approved external `host.json` as read-only during runs.

Use [backend setup](../customize/reviewer-and-worker-backends.md) for private worker homes. Add Orca or Herdr only for supervised terminals. Verify attachment, native interaction and monitoring independently before dispatch.

> [!TIP]
> Check the [tool matrix](../reference/supported-tools.md) before assuming an IDE session can run the same jobs as its CLI.
