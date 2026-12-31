## ADDED Requirements

### Requirement: Static AgY home inspection

Inspection SHALL read only regular files of at most 65,536 bytes inside the applicable canonical home. Inspect HOME on POSIX and USERPROFILE plus distinct resolved HOME on Windows. Reject linked ancestors, linked leaves, escapes and uncertain file identity, using O_NOFOLLOW where supported. Never execute commands, evaluate scripts, start a shell or mutate host files. Combine findings across all homes and entries.

#### Scenario: Positive proof of a harmless hook
- **WHEN** .gemini/config/hooks.json is absent or every named definition is valid and every active PreToolUse handler is proven harmless
- **AND** only an explicit boolean `enabled: false` on a definition disables inspection of its commands
- **THEN** hooks contribute ready
- **AND** proof requires the complete invocation to be one sh, bash, node or pwsh interpreter with one in-home script path, allowing only literal home prefixes ~/ or $HOME/ for expansion and applicable non-inline -NoProfile and -File flags
- **AND** the entire script consists only of whitespace, comments and optional simple exit 0 or unconditional literal stdout of `{"decision":"allow"}` or `{"continue":true}`

#### Scenario: Named hook schema
- **WHEN** the hook file exists
- **THEN** validate a map of names to objects containing only optional boolean enabled and optional event arrays, including disabled definitions
- **AND** PreToolUse and PostToolUse contain groups with only an optional string matcher and a required hooks array of handlers
- **AND** SessionStart, PreInvocation, PostInvocation and Stop contain handlers directly
- **AND** each handler requires a string command and permits only optional type "command" and a finite positive numeric timeout
- **AND** top-level inherits, entries, exclude, flat event arrays or malformed definitions contribute unverified_agy_config without hiding known blockers

#### Scenario: Prompt and unknown behavior coexist
- **WHEN** an enabled entry or safely inspected script explicitly returns ask or force_ask and another entry is unverifiable
- **THEN** both modes are blocked with blocking_pretooluse_hook and retain the uncertainty reason

#### Scenario: No proof from silence or a safe suffix
- **WHEN** an entry uses a wrapper, chaining, redirection, substitution, inline or encoded code, unknown flags, variables, conditions, functions, delegation, sourcing, eval, exec, pipes, network operations or other unrecognized content
- **THEN** absent a known blocker the result is indeterminate even with a final exit 0
- **AND** malformed documents or entries, missing referenced scripts, external paths, links, FIFOs, oversized or unreadable files also contribute indeterminate without unsafe reads

### Requirement: Mode-specific AgY readiness and advisory doctor

The wiki SHALL validate .gemini/antigravity-cli/settings.json and .gemini/config/config.json before any exemption. Missing files, directories or optional keys contribute ready. Independently reduce interactive and zeroTouch findings by blocked over indeterminate over ready. Aggregate by the same worst status. Only passive discovery with tools.agy.status missing SHALL skip.

#### Scenario: Invalid settings survive mode selection
- **WHEN** either document is malformed, a field has the wrong type including null toolPermission, permissions.allow, ask or deny is not an array of strings when present, or a rule cannot be interpreted
- **THEN** both modes retain an indeterminate finding even with --dangerously-skip-permissions

#### Scenario: Permissions override permissive settings
- **WHEN** command, write_file, read_file or mcp matches tool(*), tool(scope) or bare * under always-proceed
- **THEN** apply deny above ask above allow per tool in both modes and block with permissions_deny_supervisor_tool or permissions_ask_supervisor_tool for the winning restriction
- **AND** valid unrelated rules have no effect and strict independently blocks both with tool_permission_strict

#### Scenario: Interactive-only restriction
- **WHEN** otherwise valid settings specify request-review or another valid non-strict value other than always-proceed, explicitly omit the wiki root from trustedWorkspaces or disable allowNonWorkspaceAccess for a sibling repository wiki
- **THEN** interactive is blocked, zeroTouch is ready, aggregate is blocked and doctor warns
- **AND** the permission setting contributes tool_permission_not_always_proceed

#### Scenario: Preserve independent severities
- **WHEN** an interactive-only blocker coexists with an unverifiable hook
- **THEN** interactive is blocked and zeroTouch indeterminate, aggregate is blocked and doctor warns

#### Scenario: Passive severity never vetoes other clients
- **WHEN** doctor observes skipped, ready, blocked or indeterminate AgY readiness
- **THEN** the AgY check respectively reports skip, ok, warn or warn, never fail, preserving unrelated failures and never itself making ok false
