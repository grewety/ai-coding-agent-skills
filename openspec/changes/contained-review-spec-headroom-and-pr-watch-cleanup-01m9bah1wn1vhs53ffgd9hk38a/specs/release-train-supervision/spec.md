## MODIFIED Requirements

### Requirement: Record a real stop
Supervisor SHALL relay exact decisions and use numbered Decision Cards for material scope/authority/budget/safety and unresolved evidence conflicts. One authorized wiki writer SHALL record and read back the selected brief's checkpoint.
#### Scenario: Authority pending
- **WHEN** Driver needs phase authority
- **THEN** show exact identity/evidence and numbered choices, recommendation first
- **AND** keep unused grant. Log stage, observed HEAD and next action
#### Scenario: Completion
- **WHEN** delivery authority matches applicable cleanup readback
- **THEN** stop timer. Log completion/next action in dashboard source brief
#### Scenario: Interrupted checkpoint
- **WHEN** interrupted write conflicts with authoritative phase/evidence
- **THEN** reconcile selected brief before dispatch; preserve unrelated briefs/dashboards

### Requirement: Fresh Supervisor rotation
After independent adapter qualification and live reconciliation, each successor SHALL use a fresh Supervisor session with only a compact, structured, verified handover. Support documented Herdr/Orca/Antigravity routes with separate proof.
#### Scenario: Adapter rotation
- **WHEN** authorized successor uses documented, separately proved Herdr/Orca/Antigravity
- **THEN** send verified handover to fresh session. Do not reuse prior session
#### Scenario: Adapter unavailable
- **WHEN** adapter or handover lacks proof
- **THEN** record stop; no launch

### Requirement: Explicit native Windows Herdr binding
Supervisor SHALL explicitly select Herdr Core/standalone and verify executable/runtime/attachment before terminal launch/interaction. Existing terminals SHALL require exact Driver/worktree binding. Windows discovery SHALL honor native paths/extensions and supported standalone override. Env only aids discovery.
#### Scenario: Authorized launch
- **WHEN** launch grant, runtime, attachment/scope and worktree cwd are verified and prior launch reconciled
- **THEN** allow one terminal creation. Verify exact terminal/worktree binding before prompt
- **AND** reconcile uncertain creation read-only before retry
#### Scenario: Explicit Core on PowerShell
- **WHEN** selected Core client, named pipe, scope and terminal match exact Driver/worktree
- **THEN** use session's qualified Core commands
- **AND** leave phase acceptance to verified Driver checkpoint
#### Scenario: Standalone failure
- **WHEN** standalone lacks verified attachment, including `server_not_running` in Core-only session
- **THEN** report missing standalone attachment and supported explicit recovery
- **AND** forbid automatic Core selection, Driver launch or prompt
#### Scenario: Uncertain handover/output
- **WHEN** terminal identity, delivery or handover evidence is ambiguous, mismatched or unavailable
- **THEN** retain checkpoint and reconcile read-only
- **AND** stop before duplicate launch or prompt delivery

### Requirement: Qualify Windows PowerShell Herdr supervision
Windows PowerShell Herdr SHALL prove exact versions live, preserve literal input and live sessions, bound waits and isolate profile diagnostics from structured output.
#### Scenario: Disposable Core pilot
- **WHEN** separately authorized on pinned Windows, PowerShell and Herdr Core
- **THEN** retain private status/discovery, disposable launch/exact cwd, literal dollar/USD receipt, bounded wait/readback, authoritative handover reconciliation and owned terminal cleanup
- **AND** preserve live Core and unrelated terminals
#### Scenario: Unverified capability
- **WHEN** exact standalone/Core capability is untestable or unproved
- **THEN** report observed limits. Offer only verified fallback or read-only inspection
- **AND** retain qualified Linux/macOS Herdr and Orca routes

### Requirement: Bind regular Windows Herdr agent runs to approved worktrees
The Supervisor SHALL expose explicit regular/test profiles on native Windows Core, bind regular Drivers/implementers to approved linked worktrees and exact owned terminals, and isolate tests.
#### Scenario: Authorized regular run
- **WHEN** regular Driver/implementer has approved registered linked worktree and role/launch/input grants
- **THEN** verify canonical cwd/worktree. Create one unique owned background terminal. Log Core ID/address/creation time/PID and directory device/file ID
- **AND** keep approved records/cache/agent state/worktree. Run Core Codex no-daemon. Reverify before input, bounded observation or cleanup
- **AND** send long prompts via verified attempt-bound private file outside native argv
#### Scenario: Replaced regular resources
- **WHEN** registered worktree/runtime/terminal changes before input/teardown
- **THEN** fail closed. Keep replacement/unrelated terminals

### Requirement: Isolate native Windows Herdr test-agent runs
The opt-in PowerShell 7+ harness SHALL require an explicit Herdr runtime, verified attachment and a run-owned session, terminal, checkout, records/cache roots and agent profiles before launch.
#### Scenario: Attached Core test
- **WHEN** authorized test uses supported Windows Herdr Core/client
- **THEN** preflight exact executable/version, named pipe and test-session identity
- **AND** use private session/config, isolated checkout/agent state and a unique background terminal
- **AND** launch Core Codex no-daemon
#### Scenario: Unproved transport/isolation
- **WHEN** attachment is missing, standalone reports `server_not_running`, transport is ambiguous or agent can access personal profile
- **THEN** report failed prerequisite before launch/input
- **AND** keep sessions and forbid implicit adapter substitution

### Requirement: Guard Codex Driver startup
Qualified argv-capable Codex launches SHALL default to `check_for_update_on_startup=false` with supported explicit overrides. Windows launches SHALL reject private config/records attachments. Supervisor SHALL report missing argv passthrough in Orca 1.4.251 and use host config or separately qualified argv launcher.
#### Scenario: Private attachment
- **WHEN** Codex would attach owner-private root or overlapping path
- **THEN** reject before spawn or custody mutation
#### Scenario: Startup default
- **WHEN** launching via qualified argv adapter on Windows/macOS/Linux
- **THEN** default to `-c check_for_update_on_startup=false`
- **AND** retain explicit supported override
#### Scenario: Orca without argv passthrough
- **WHEN** Driver launches Codex via qualified Orca 1.4.251
- **THEN** omit native Codex startup args
- **AND** report argv limit and identify host Codex config or separately qualified argv launcher

### Requirement: Bound iterative verification output
Guidance SHALL require targeted iteration checks, all final-candidate gates and full evidence with bounded output.
#### Scenario: Noisy check
- **WHEN** output is verbose
- **THEN** keep output/status. Report excerpts/log path
- **AND** require all exact-head gates and independent review
