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

Use the adopting project’s exact OpenSpec 2.4.1+ release. This distribution pins 2.4.1. If installation is authorized, the npm command below writes to your global prefix. The other lines only report versions.

```sh
node --version
git --version
npm install --global --ignore-scripts @fission-ai/openspec@2.4.1
openspec --version
```

Run `codex --version` or `claude --version` for the installed client. In a disposable checkout, confirm the Driver can run tests and write only the assigned workspace. Verify `git worktree list` and `git status --short` before selecting a branch.

## Prepare optional roles

Sign in through the selected client’s supported flow. Windows Claude can use host OAuth. Some disposable reviewer profiles require provider API keys in the authorized process environment. Keep secrets out of the checkout, prompts and logs. Treat the approved external `host.json` as read-only during runs.

Use [backend setup](../customize/reviewer-and-worker-backends.md) for private worker homes. Add Orca or Herdr only for supervised terminals. Verify attachment, native interaction and monitoring independently before dispatch.

> [!TIP]
> Check the [tool matrix](../reference/supported-tools.md) before assuming an IDE session can run the same jobs as its CLI.
