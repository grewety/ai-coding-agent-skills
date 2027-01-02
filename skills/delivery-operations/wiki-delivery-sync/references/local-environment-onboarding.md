# Onboard a local delivery environment

## Fleet paths

After [upgrading all readers](bootstrap-and-migration.md#fleet-records), use
`records_root_win32`, `records_root_linux` (including WSL2) or `records_root_darwin`
in the private project entry. The local variant takes precedence over `records_root`.
Use native absolute paths. An unavailable or foreign selection leaves only that
project’s records observations unknown. Without any records keys the snapshot
uses ADR 005 per-project defaults with a scoped wiki key and ignores both `RECORDS_ROOT` and `OPENSPEC_DELIVERY_RECORDS_ROOT` to
avoid attributing a shared override to multiple projects.

### Wiki records

Inspect the single wiki row in private `env-probe --json` output. Provision its absolute `recordsRoot` outside Git with owner-only permissions. The default state key is `wiki-` plus 12 lowercase SHA-256 hex digits from the canonical native vault path. A move changes that key. For stable identity, set a unique top-level `vault_id` in ignored `_meta/local.md` before provisioning. Use 1–64 lowercase letters, digits or hyphens starting with a letter or digit. The hash input then uses UTF-8 `wiki-vault-id`, one NUL byte and the ID.

To pin a verified store, add a row with `project_key: wiki` and `records_root` under `projects`. Alternatively set top-level `wiki_records_root`. Each tier prefers the native platform suffix, then the plain key. The row wins over settings. Invalid or foreign-only selections block fallback. Keep all explicit paths consistent. The unscoped config, cache, intake runtime pin and vault bus retain their locations.

For an adopted project, declare a higher minimum on one line in root AGENTS.md, for example `<!-- openspec-minimum: 2.5.0 -->`. Verify PATH with `openspec version --json`. The first npm or standalone executable must satisfy both the pin and 2.4.2. Use `env-probe --online` only for authorized registry lookup. Rerun doctor and wave-plan --readiness-lint after operator remediation.

## AgY readiness

Run `node scripts/wiki.mjs env-probe --report` or use `--json` for `agyReadiness`. Doctor skips missing AgY and warns if either mode is blocked or indeterminate. Read the shared and mode-specific reason codes privately. A missing binary skips passive checks only. Launch preparation evaluates the selected mode again.

The probe checks PATH without starting AgY. It leaves `tools.agy.version` at `null` even when the executable is present.

Inspect `.gemini/config/hooks.json`, `.gemini/antigravity-cli/settings.json` and `.gemini/config/config.json` under HOME and, on Windows, USERPROFILE. Do not paste paths, rules or scripts into a brief. A global PreToolUse prompt can stall even zero-touch sessions. Only named hooks with `enabled: false` and proven simple local scripts pass. The whole file must still match the documented schema. The reader rejects linked files, inputs over 64 KiB, inline commands and delegated or computed decisions. It never runs hooks or repairs profiles.

Strict permissions and matching deny or ask rules block both modes. Invalid settings prevent launch. Check explicit workspace trust, sibling repository access and request-review when only interactive mode is blocked. Only an emitted `--dangerously-skip-permissions` exempts these interactive checks. Resolve the cause with the profile owner before retrying. No launch or permission change is authorized by a report.

## Private role settings

Upgrade **all readers** to 1.43.0 or later before adding optional top-level sections. Older readers reject them. Keep `projects:` in either supported format. In the primary vault, keep `_meta/local.md` ignored and untracked. Rotation still reads projects-only notes at mode 0644.

Before adding settings, run `chmod 600 _meta/local.md` on POSIX or use private file and directory ACLs on Windows. Keep `/_meta/.local-tmp-*` ignored for atomic edits. Keep credentials out of the note. Add only the sections you use, with two-space indentation and plain scalars.

```yaml
roles:
  supervisor:
    agent: codex
    model: example-model
    effort: high
    zero_touch: false
  driver:
    agent: claude
    effort: medium
  reviewer:
    second_opinion:
      client: claude
      model: example-review
downstream_wikis:
  - sample-docs
hub_wiki: sample-hub
```

Use `node scripts/wiki.mjs local-config show` to inspect settings without printing bindings or prose. Run `node scripts/wiki.mjs local-config set roles.driver.model example-model` to update one field atomically. Check doctor and env-probe. Remove optional sections before reverting to older readers.

Driver, planning and mechanical presets accept agent, model and effort. Reviewer second_opinion accepts client, model and effort. Only supervisor also accepts profile and boolean zero_touch. Use 1–128 ASCII letters, digits, dots, underscores or hyphens, starting with a letter or digit. Avoid double dots and YAML literals. Claude and agy accept low, medium, high, xhigh and max. Codex accepts minimal, low, medium, high and xhigh. Edit agent and effort separately if needed. Doctor reports incompatible pairs and rotation checks the effective selection. Wiki hints use unique project-style identifiers. They never trigger propagation.

For authorized rotation, `--model` and `--effort` override individual fields for agy, claude or codex. Changing `--agent` drops stored client fields including profile. A missing agent means agy. Aliases claude-code and grok-build retain the same client. Grok and Hermes reject model and effort flags. Hermes uses a verified profile with `-p`. Switching to Hermes requires explicit `--profile`. Rotation preferences cannot replace product or wiki dispatch bindings.

Explicit `--zero-touch` takes precedence over the stored boolean, then the legacy default true. False narrows the launch even across agent changes. True grants no authority. Only the Supervisor section affects rotation.

## Hermes supervision

Keep the ignored, untracked `_meta/local.md` private. Upgrade all readers before adding the optional `hermes_profile: widget-lead` field to one product under `projects:` (or its canonical JSON equivalent). Older readers reject unknown fields. For the repository-free wiki, optionally add one exact line `- wiki: vault-lead` under `## Async Decision Gate & Orchestrator` in the Markdown body. Use only lowercase letters, digits, hyphens and underscores, starting with a letter or digit, up to 64 characters. Never select `default`. Use a valid override when the repository basename cannot form a safe profile name.

After separate provisioning and live qualification, check `hermes profile describe <profile>` privately. Use a single operator-authored description, either alone or in exactly one `Description:` field among metadata, with literal spaces between fields and the exact native canonical vault path (including any spaces). Substitute the private values in these patterns.

- Product — `vault=<canonical-root> project=<key> repo=<owner/repository>`
- Wiki — `vault=<canonical-root> project=wiki`

From the vault run `node scripts/wiki.mjs env-probe --json` for read-only inventory. Each project's `hermesSupervisor` reports `pass`, `fail` or `skip`. Without configuration the version probe remains independent and no profile is queried. An unverified private note still blocks wiki readiness. It skips implicit profile checks and fails explicit verification. Only a pass supplies a profile. Resolve missing profiles, ambiguous declarations or mismatched identities privately and repeat the check.

Before dispatch, explicitly check one project with `node scripts/scaffold-paths.mjs verify-hermes --root "<vault>" --project "<key>" --json`. This read-only command also verifies conventions without an override, using `<repo-slug>-supervisor` from the exact repository basename or `wiki-supervisor` for key `wiki`. Require exit zero and a matching pass. Neither check grants dispatch or changes a profile.

## Optional Hindsight

Leave external memory off unless the operator opts in for a specific role and root. Keep autonomous Drivers and Independent Reviewers in separate clean sessions with no memory plugins or mounts. Exclude all reviewer memory, dialectic Honcho and global agy flat memory mounts. Verify the effective tools and mounts before dispatch. Stop on inherited access, unknown roles or uncertain isolation.

1. Use the approved vault runtime after init or upgrade. Preserve existing private notes. The starter ignores `/.agents/plugins/local-memory/`. If the upgrade preview shows `hindsightNotice`, the vault's `.gitignore` lacks that starter rule. Review it separately in each checkout. With separate authority add the rule to local Git excludes or merge it into the vault ignore file. Upgrade leaves that file alone. Verify the directory and candidate files are ignored and untracked. Do not write to zero-footprint products.
2. From the vault root, run **one** read-only example in the authorized role. Substitute a registered project key for `sample-widget` when pairing. The helper verifies the private binding, project identity and Git remote. It derives the lowercase repository basename and rejects unsafe slugs, duplicate bank names and the reserved shared bank. Never pass an origin or credential.

```sh
node --input-type=module -e "const { hindsightSnippet } = await import(new URL('scripts/scaffold.mjs', import.meta.url)); console.log(JSON.stringify(hindsightSnippet(process.cwd(), 'pairing', 'sample-widget'), null, 2))"
node --input-type=module -e "const { hindsightSnippet } = await import(new URL('scripts/scaffold.mjs', import.meta.url)); console.log(JSON.stringify(hindsightSnippet(process.cwd(), 'supervisor'), null, 2))"
```

3. Use only the selected entry under `hosts` in a separately isolated client profile. Keep draft files in the ignored plugin directory. The outer object lists policy and routing for review. These examples neither install plugins nor configure discovery. Verify the isolation and controls before use or leave memory disabled.
   - For [Claude Code](https://code.claude.com/docs/en/mcp), use `hosts.claudeCode` as private `.mcp.json` JSON with HTTP transport.
   - For an [Antigravity (agy) plugin](https://antigravity.google/docs/migration/codex/), use `hosts.antigravity` as `mcp_config.json` JSON with `url` and `headers`.
   - For [Codex](https://developers.openai.com/codex/mcp/), print `hosts.codex` directly as TOML for private `config.toml`. It references the bearer token by environment variable name.
   - For [Hermes](https://hermesagent.com/docs/user-guide/features/mcp), use the `hosts.hermes` mapping under the root of private `config.yaml`. Merge by server name to preserve other entries.
4. Keep the actual origin in ignored `_meta/local.md` or private workspace config. Leave `"Authorization": "Bearer ${HINDSIGHT_API_KEY}"` as a variable reference in JSON. Supply the value only to the isolated client through its secret store at use. For Antigravity declare the plugin variable privately. If the client cannot resolve the reference safely, leave access disabled. Never paste raw tokens into config, commands, output or prompts. Require `memory_mode: "tools"`, `auto_recall: false`, `auto_retain: false`. Invoke tools explicitly.
5. Pairing uses only `<hindsight-origin>/mcp/<repo-slug>/` with no bank header. Wiki Supervisors use `<hindsight-origin>/mcp/` with `X-Bank-Id: wiki-shared`. Require bank-scoped credentials and verify the service denies cross-bank access. A header alone cannot guarantee isolation. Check for collisions beyond this vault before enabling a bank.

Run `node scripts/wiki-check.mjs --strict` before committing. The checker scans staged content and working files including `.toml`, `.ini`, `.conf`, `.jsonc` and `.env`. Resolve redacted findings privately. To disable access, disconnect the role-local server and remove only its approved local settings. Recheck the session inventory.

## OpenSpec 2.4.2 project settings

Use OpenSpec 2.4.2 on Node 22.20.0+. Commit
`skillsScope: project` in `openspec/config.yaml` for repository skills
or select `skillsScope: global` for user skills. Authorized
`openspec init --scope project` records the project choice. In a config-only
`store:` checkout, keep placement and the optional boolean
`githubCopilot.cloudAgent` local. Put shared constraints in `context`,
artifact-specific `rules` keyed by artifact ID and execution guidance in
`operations.apply.guidance` and `operations.archive.guidance` (string lists)
in the effective store. For quick global configuration reads use
`openspec config path`, `openspec config list` and `openspec config get <key>`.
Check the project file separately.

For skill freshness, run `openspec update --dry-run --json`. Stop on invalid output, failures, `asks: true` or edited or unverifiable global files. Drivers and Supervisors must never use `openspec init --force` or `openspec update --force` without explicit Operator Decision Card approval.

Non-interactive 2.4.2 init and update halt before discarding global edits.
Inspect `globalSkills.changes` when present. An `edit` of `edited` or
`unknown` requires review even with `asks: false`. Preserve the files and
show the affected paths and overwrite risk. A preview grants no writes.

Doctor includes `skillsScope` (project, global or unset) and `operations`
in the lifecycle check. The environment probe also shows them per project.
These offline checks do not run updates or disclose guidance.

## OpenSpec planning roots

Run `env-probe --report` and check the detected npm or standalone OpenSpec version.
Version 2.4.2 or newer indicates support for store, doctor and context. Verify the
selected root with `openspec context --json` before routing work.

In `openspec/config.yaml` (or `config.yml` if absent), use `store: <id>` for a
registered shared checkout or `store: { id: plans, checkout: dedicated }`.
Keep vault IDs consistent. Local `specs/` or `changes/` directories take precedence
over a pointer. Move inert `references`, `presets` and `lifecycle` declarations to
the governing store config under separate write authority. Doctor and reconcile
check references locally. Register unavailable stores separately after review.

Inspect `env-probe --json` or the project's lifecycle check in `doctor --json`.
Review action instructions and trigger order in the governing config and any
local collections at `<path>/presets/<name>.yaml`. Resolve relative collection
paths from the config directory. Offline inspection never fetches a remote
collection or runs an action. Review remote presets separately before use.

For automatic triggers, copy the reviewed `lifecycle_sha256` into
`trusted_lifecycle_sha256` in the project's `PROJECT.md` frontmatter or its
gitignored `_meta/local.md` entry. Recheck after edits. Every supplied pin must
match. The digest includes preset paths, repositories, revisions and selected names.
With fully inspected presets, `lifecycle_policy: trusted` accepts changes without a pin.
Remote or unreadable presets require both that policy and a matching pin after
offline review. Local files outside the checkout or active store stay flagged.
`lifecycle_policy: hold` keeps the warning active even with a matching pin.
These settings affect readiness reporting only. They grant no execution authority.

For each linked worktree, check whether the project's `worktree-lifecycle.mjs`
propagates dedicated bindings. Verify the store ID, absolute checkout path and
exact canonical project directory in `openspec/.local/store-checkout.yaml`.
If missing or stale, stop and request a separately authorized `openspec store bind`
in that worktree. Never copy a sibling's binding. When using `--store <id>`,
confirm the resolved root matches the intended checkout.

For external stores, skip reciprocal onboarding throughout this procedure.
Use `env-probe --project <slug> --openspec-store <id> --openspec-store-root <dir> --json`
to preview a binding without writes. The root is optional for a registered ID.
Keep reports private. Expect `not-applicable` for the product pointer and verify
the resolved store. Persist the reviewed values through vault `project-add`.

1. Preview and confirm `init` and `project-add` using the [bootstrap runbook](bootstrap-and-migration.md). Those commands own tracked scaffold files and the vault's validated `projects:` bindings. Handle reciprocal repository onboarding under its separate authorization.
2. Run `node scripts/wiki.mjs env-probe --root <vault> --json` or `delivery-wiki env-probe --root <vault> --json`. Use the observed host inventory and vault checks as evidence. Retain the output in the private operator conversation because it contains local paths.
3. Use the [vault note template](../templates/vault-local.md) to draft a body for `_meta/local.md`. Copy the existing frontmatter verbatim. It accepts a single canonical `projects: [...]` JSON line or the strict block YAML format shown in the template. When `project-add` changes the bindings, it normalizes only the projects section to canonical JSON and preserves optional sections and the body. Leave an existing binding alone during a body edit.
4. Propose routing for implementation, review and supervision using only CLIs marked `found`. Record missing tools and unknown versions as pending. An installed CLI gives no evidence of model access, authenticated service, reachability or qualification. Ask the operator to refine role, model, directory and optional workspace preferences. Show a private diff and get explicit approval for the final content before writing.
5. Immediately before applying, check `git -C <vault> check-ignore --quiet -- _meta/local.md` and confirm `git -C <vault> ls-files --stage -- _meta/local.md` succeeds with empty output. Confirm the note and its ancestors are free of links, the note is a regular file, and its content matches the approved diff's input. Stop and refresh the preview on any discrepancy. Write the approved body while preserving the frontmatter bytes. Keep credential values in the host's credential store.
6. Read back the note and run `doctor --root <vault>`, `node scripts/wiki-check.mjs --root <vault> --strict` and `reconcile --root <vault>` offline. Present the final Configuration Overview Report with `env-probe --root <vault> --report`, including pending actions. Keep the report out of tracked files.

If Orca or Herdr is detected, offer the [optional workspace setup playbook](workspace-multiplexer-onboarding.md)
after the private note review. Inspect Workspace & Multiplexer Setup together
before seeking approval for changes to a workspace, product or host.

The probe uses local filesystem observations and bounded, read-only CLI version
and runtime status and list queries. Shell wrappers can be detected with an
unknown version. SSH and multiplexer observations are local presence or
reachability signals. The probe applies nonempty `OPENSPEC_DELIVERY_CONFIG_ROOT`,
`OPENSPEC_DELIVERY_RECORDS_ROOT` and `OPENSPEC_DELIVERY_CACHE_ROOT` overrides to
the ADR 005 defaults. The `host.json` digest covers the reported schema, client
and model projection. The report populates `multiplexers.workspaces` when a
supported runtime is detected and includes `worktreePolicy` for the vault and
each registered product.

## Register a foreign upstream

Verify that origin names the writable fork and upstream names the intended base. In the vault, preview `project-add` with the fork as `--repository`, plus `--merge-authority external --upstream-repository owner/name`. Set `--upstream-branch BRANCH` only for an explicit target. Otherwise verify the upstream default online before dispatch. Confirm only the reviewed vault registration. Reconcile existing PROJECT.md settings separately. Keep the external OpenSpec store in a disjoint sibling checkout. Store selection alone leaves operator authority unchanged.
