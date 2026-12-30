# Set up a Wave-Train runner

Prepare one project, verify the runner by hand and schedule a watchdog that checks it once a minute. The runner follows a reviewed pipeline. The watchdog checks enrolled projects and may resume authorized work.

Start with a [registered wiki and approved wave](release-train-supervision.md), Git, Node 22.20.0 or newer and the installed release-train-supervisor and wiki-delivery-sync packages side by side. Run commands from the Supervisor package's `scripts` directory as the account that will own the timer. Use a POSIX shell on Linux and macOS or PowerShell on Windows. Commands beginning with `node` below work in either shell.

## 1. Keep each checkout on its native OS

Use `node -p "process.platform + ' ' + process.execPath"` to check which Node you started. Keep Git, Node, both skills, vault, product, stores and worktrees on the same OS. Set `$PROJECT` to your registered key and `$VAULT` to the canonical absolute vault path.

- On Windows use native executables and NTFS paths such as `$env:USERPROFILE\src\vault`.
- On Linux and macOS clone under `~/src`. Use the actual absolute paths returned by `pwd -P`.
- On WSL2 use Linux Node and Git in the distro's native ext4 home. Check with `findmnt -T "$HOME"`. Never point Linux Node at a vault or private state on `/mnt/c`. Keep Windows and WSL2 roots separate.

Moving an existing train? Finish authorized closeout first, stop timers and confirm there are no live leases, unresolved operations or worktrees in use. Check `git status --short --branch` and `git worktree list` in every checkout. Complete any authorized push and verify the remote revisions before moving. Stop if anything is dirty, unpushed or uncertain.

On the destination use `git clone` for each repository. Compare `git rev-parse HEAD` with the recorded revisions. Copy only the vault's ignored `_meta/local.md` after checking `git check-ignore _meta/local.md`. Update local paths, reinstall dependencies from lockfiles and rebuild private bindings. Never rsync `.git` or `node_modules` or copy live grants. Keep the old checkouts read-only until revision checks, wiki doctor and the manual patrol succeed.

## 2. Create three private directories

Use fresh absolute paths outside Git with no symlinks or junctions. Records belong to one project. State holds the registry. Configuration holds optional shared policy. Honor an existing approved configuration root and stop if a conflicting override is set.

On Linux, WSL2 or macOS choose a fresh example project and use the XDG configuration default.

```sh
PROJECT=alpha
VAULT="$HOME/src/vault"
RECORDS_ROOT="$HOME/.local/state/openspec-delivery/$PROJECT"
STATE_ROOT="$HOME/.local/state/openspec-delivery/patrol"
REGISTRY="$STATE_ROOT/registry.json"
CONFIG_ROOT="${XDG_CONFIG_HOME:-$HOME/.config}/openspec-delivery"
umask 077
mkdir -p "$RECORDS_ROOT" "$STATE_ROOT" "$CONFIG_ROOT"
ls -ld "$RECORDS_ROOT" "$STATE_ROOT" "$CONFIG_ROOT"
```

Verify your ownership and mode 0700 on each directory and 0600 on private files. On native Windows use non-roaming local storage. Run this only for new directories. Stop on any error and inspect each NTFS ACL before proceeding.

```powershell
$PROJECT = 'alpha'
$VAULT = Join-Path $env:USERPROFILE 'src\vault'
$base = Join-Path $env:LOCALAPPDATA 'openspec-delivery'
$RECORDS_ROOT = Join-Path $base $PROJECT
$STATE_ROOT = Join-Path $base 'patrol'
$CONFIG_ROOT = Join-Path $base 'config'
$REGISTRY = Join-Path $STATE_ROOT 'registry.json'
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
foreach ($dir in @($RECORDS_ROOT, $STATE_ROOT, $CONFIG_ROOT)) {
  New-Item -ItemType Directory -Path $dir -ErrorAction Stop
  icacls $dir /inheritance:r /grant:r "${user}:(OI)(CI)F"
  if ($LASTEXITCODE) { throw 'Check private directory permissions' }
  icacls $dir
}
```

Check that files inherit user-private access. Keep credentials in the host credential store. Never commit bindings or pins.

## 3. Preview the starter and review each pin

```sh
node wave-train-pipeline.mjs scaffold --records-root "$RECORDS_ROOT" --dry-run
```

The default is the same offline preview. Inspect `files`, `instructions` and `commands`. The JSON strings contain the exact file bytes. With local creation permission, replace PREVIEW_SHA256 with `preview_sha256` from that output.

```sh
node wave-train-pipeline.mjs scaffold --records-root "$RECORDS_ROOT" --apply PREVIEW_SHA256
```

Apply creates only three absent files. A conflict means stop and inspect the destination. Never delete working files to force setup. The preview digest approves no runtime action.

- In `pipeline.json` replace `replace-project` with your key. Review every gate, model, timeout, prompt and review limit. Have the host operator qualify each step ID.
- In `grant.json` the timestamps 1 and 2 deliberately expired in 1970. Only an authorized operator may supply the real project, unique grant ID, issue and expiry times in epoch milliseconds, wave count and wall-hour limits. Run the printed `commands.grant` to compute the validated grant digest. Compare it with the approved grant and set `$GRANT_PIN` manually. A raw file hash is different.
- Treat `runner-host.mjs` as disabled reference code. Have a qualified operator supply a reviewed, self-contained binding following **Operator binding** in the installed `references/handover.md`. Verify canonical vault, installed wiki CLI, adapter, grant digest, live authority checks, isolated gate bindings, cancellation and reconciliation. Never substitute unconditional success for a hold. Stop here without a qualified host.

Run `commands.host` on the reviewed module. Compare its SHA-256 with the independent review and set `$HOST_PIN` manually. For example, use `HOST_PIN='reviewed-value'` in a POSIX shell or `$HOST_PIN = 'reviewed-value'` in PowerShell. Use the same convention for the other pin. Recheck after every byte change.

## 4. Check the runner in the timer environment

Run timer doctor before loading a host. It checks PATH, GitHub authentication, private native storage and Git credentials. Git needs either an SSH agent identity or a configured HTTPS credential helper for GitHub. Stop on failure. For an enrolled member, set `$CHANGE_ID` to its frozen ID and run `node wave-train-runner.mjs explain-slot "$CHANGE_ID" --records-root "$RECORDS_ROOT"`. Append `--json` for the same evidence. Legacy installations show only the status summary.

Dry-run loads the pinned host with your privileges. Inspect its code first. Use the same account, working directory, absolute tools, configuration root, credentials and minimal PATH as the timer. Set `$WIKI` to the absolute installed wiki-delivery-sync `scripts/wiki.mjs` path.

```sh
node wave-train-runner.mjs doctor --timer-context --records-root "$RECORDS_ROOT" --json
node wave-train-runner.mjs dry-run --records-root "$RECORDS_ROOT" --host-sha256 "$HOST_PIN" --global-config-root "$CONFIG_ROOT" --json
node wave-train-runner.mjs status --records-root "$RECORDS_ROOT" --json
node wave-train.mjs --preflight --project "$PROJECT" --root "$VAULT" --records-root "$RECORDS_ROOT" --global-config-root "$CONFIG_ROOT" --json
node "$WIKI" doctor --root "$VAULT" --json
```

Check the project, resolved root, warnings, stage and pending effects. Require preflight to pass and doctor to report `ready: true`. In standalone mode independently approve the returned `pipeline_sha256` before adding it to the host's `pipelines` array. Re-review and rehash the final host, update `$HOST_PIN` and repeat the checks. With global policy use the packaged pipeline `explain` and separate `approve` procedure in `references/wave-train.md`. Keep required-policy legacy pins empty and resolve migration conflicts first. Never auto-approve a preview hash.

## 5. Enroll and verify one pass before scheduling

Enrollment writes `registry.json`. With separate authority compare the printed `commands.enroll` with this command. A manual pass can launch work for **every** enrolled project, spend budget and perform granted effects. Inspect the registry and verify live grants first.

```sh
node wave-train-watchdog.mjs --registry "$REGISTRY" --enroll --project "$PROJECT" --records-root "$RECORDS_ROOT" --vault "$VAULT" --host-sha256 "$HOST_PIN" --grant-sha256 "$GRANT_PIN" --global-config-root "$CONFIG_ROOT"
node wave-train-watchdog.mjs --registry "$REGISTRY" --once --json
node wave-train-watchdog.mjs --registry "$REGISTRY" --install-service
```

Read the pass result and runner status. Resolve held, suspect or unexpected results before proceeding. The last command prints JSON only. Review absolute paths and save decoded strings without JSON quotes. Regenerate on the target OS and replace any REPLACE paths. Obtain timer authority separately and enable just one patrol schedule.

### Linux and WSL2

Save `systemdUser.service` and `systemdUser.timer` under `~/.config/systemd/user/` as `wave-train.service` and `wave-train.timer`. Keep `KillMode=process` so detached work survives service exit. Check the unit environment with the same doctor command.

```sh
systemctl --user daemon-reload
systemctl --user enable --now wave-train.timer
systemctl --user list-timers wave-train.timer
journalctl --user -u wave-train.service
```

For logout persistence obtain administrator agreement before `loginctl enable-linger "$USER"`. On WSL2 verify user systemd is running. Linger cannot start a stopped distro. If needed, use Windows Task Scheduler under the distro owner to wake it with `wsl.exe -d DISTRO --exec /bin/true` on a recurring trigger. Verify an actual timer tick after wake. If the distro shuts down too quickly, disable the Linux timer and schedule a single Linux patrol directly through `wsl.exe` with the absolute Linux Node, script and registry arguments. Skip overlapping runs.

### macOS

Write `launchd.plist` to `~/Library/LaunchAgents/com.openspec-delivery.wave-train-watchdog.plist` in the logged-in user's account. Check with `plutil -lint`. Keep `AbandonProcessGroup` true for detached work. RunAtLoad causes an immediate pass and StartInterval requests another every 60 seconds.

```sh
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/com.openspec-delivery.wave-train-watchdog.plist"
launchctl print "gui/$(id -u)/com.openspec-delivery.wave-train-watchdog"
```

### Native Windows

In Task Scheduler create a task under the enrolled user. Copy `taskScheduler.program` into Program/script and `taskScheduler.arguments` into Add arguments. Repeat every minute indefinitely. Select **Do not start a new instance** for overlap. Check task history and runner status after the first tick. Keep the Windows process tree intact for custody checks.

## 6. Pause, edit and recover

Run the status command from step 4 and review private receipts. Create an empty `wave-train.pause` in RECORDS_ROOT to hold new work. Wait for idle status and reconcile pending effects before edits. A pause does not prove a running child has exited.

Disable the task in Task Scheduler, use `systemctl --user disable --now wave-train.timer` or run `launchctl bootout "gui/$(id -u)" "$HOME/Library/LaunchAgents/com.openspec-delivery.wave-train-watchdog.plist"`. Stop any WSL wake task too. Coordinate other enrolled projects before disabling a shared timer.

For a standalone pipeline preview an edit or a rollback from a successful apply. Replace SNAPSHOT_SHA256 with that apply's `snapshot` value.

```sh
node wave-train-pipeline.mjs --records-root "$RECORDS_ROOT" --prompt "move review before verify" --json
node wave-train-pipeline.mjs --records-root "$RECORDS_ROOT" --rollback SNAPSHOT_SHA256 --json
```

Check the diff and budget. Repeat only the chosen request with `--apply PREVIEW_SHA256` after review, adding `--confirm` only for separately authorized expansion. Keep `pipeline.history` private. For global configuration use the interactive bound `edit` procedure. Revalidate and renew affected approvals and pins even after rollback.

After a hang or crash preserve the lock, checkpoint and receipts. Check the lease machine, PID, start identity, process group, last progress and deadline. Verify the whole tree exited and reconcile each pending effect against live evidence before replacement. Never clear a lock on age alone or replay an uncertain write. Keep ambiguous cases paused for an operator.

For retirement use `node wave-train-watchdog.mjs --registry "$REGISTRY" --unenroll --project "$PROJECT" --records-root "$RECORDS_ROOT"` before moving roots. To resume, repeat the checks, remove only your own pause under fresh authority, re-enroll changed pins and verify one pass before restoring the timer.
