## ADDED Requirements

### Requirement: Independent second-opinion admission

Direct-CLI candidate review SHALL accept an optional pinned `secondOpinionReviewer` only when both reviewers are qualified read-only direct adapters and the verified implementer, primary and second reviewer have pairwise distinct model families. The eligible clients are `claude`, `codex`, `agy`, `grok`, `opencode` and `kilo`.

#### Scenario: Distinct families behind routed clients
- **WHEN** an OpenAI implementer has a qualified Anthropic primary and a qualified Google second reviewer with matching runtime and host pins
- **THEN** admit both stages subject to the existing policy and spend checks

#### Scenario: Ambiguous or conflicting identity
- **WHEN** any family is missing, unrecognized or shared, including the same model family routed through different clients, or a stage lacks a qualified read-only binding
- **THEN** reject before launching either reviewer or exposing the candidate

#### Scenario: Independently approved implementer family
- **WHEN** preparing a two-stage candidate request
- **THEN** the Supervisor verifies the implementing model for the retained implementer or author session and pins the request containing its canonical top-level `implementerFamily` in `requestSha256`
- **AND** admission and offline replay verify that hash, bind the family and both ordered runtimes into `scopeSha256` and reject any mismatch or pairwise family collision

#### Scenario: Role binding and estimate
- **WHEN** either package reads a pinned host with a valid second reviewer
- **THEN** `readRoleBindings` preserves the primary role and validates the additional reviewer
- **AND** `reviewEstimate` counts two invocations per packet and rejects a budget sufficient for only one

#### Scenario: Invalid host extension
- **WHEN** the second tuple is malformed or the host also selects fallback
- **THEN** reject the role read, estimate and admission without silently discarding either selection

#### Scenario: Separate reviewer authentication
- **WHEN** a receipt-only Claude primary and Google-family AgY second reviewer each pin a private native home
- **THEN** validate each authentication binding independently, apply the common proof level, timeout and packet concurrency, and never pass primary credentials to Stage 2

#### Scenario: Claude primary with AgY second opinion
- **WHEN** a Claude primary and AgY second reviewer submit ordered `nativeQualifications` with valid stage-specific runtime, authentication, account, host and proof bindings
- **THEN** call `verifyAgyCommandDenial` against the second reviewer's exact settings and require verified denial with no command started before admission

#### Scenario: Missing or mismatched second qualification
- **WHEN** Stage 2 lacks required native or AgY denial evidence, uses the primary binding or supplies mismatched runtime or settings proof
- **THEN** reject before reservation or either launch, even when Stage 1 qualifies

#### Scenario: Unsupported mode
- **WHEN** a host with `secondOpinionReviewer` selects `approach`, `packetRetry`, `localFix`, `prFix`, `citationPrior`, `--probe` or `--probe-check`
- **THEN** reject before reservation or exposure and refuse replay of such combinations
- **AND** neither probe command performs runtime discovery or reports primary-only compatibility

#### Scenario: Existing host
- **WHEN** the host omits the second reviewer
- **THEN** retain the existing singular `nativeQualification`, single-stage receipt, replay and bounded fallback rules without requesting a second opinion

### Requirement: Two-stage packet evidence

Stage 2 SHALL receive the same sealed packet and validated Stage 1 findings as data via stdin or a private file. The merged receipt SHALL bind both ordered results, candidate, packet, client/model pins, verdicts and findings and preserve every blocker. Derive each finding key as `(packet, stage, ordinal)` using its one-based position in the stage's findings array. Keep candidate finding objects unchanged.

#### Scenario: Primary identifies a blocker
- **WHEN** Stage 1 returns a valid blocking finding and Stage 2 returns clean
- **THEN** Stage 2 has reviewed that finding alongside the exact packet and the merged result remains blocked with the Stage 1 finding intact

#### Scenario: Second reviewer adds a blocker
- **WHEN** Stage 2 reports a blocker after Stage 1 passed or repeats a blocker at the same ordinal as Stage 1
- **THEN** retain every finding under its own packet, stage and ordinal even when the content is identical, and withhold acceptance

#### Scenario: Both stages pass
- **WHEN** both reviews pass for every packet and all existing checks succeed
- **THEN** offline replay verifies both stage records and reconstructs the same passing result

#### Scenario: Incomplete or altered chain
- **WHEN** a result is absent, malformed, reordered or bound to different packet bytes, findings or runtime pins
- **THEN** refuse acceptance and never substitute a single-stage pass

#### Scenario: Reconstructed stage fingerprints
- **WHEN** offline verification reads a completed pair
- **THEN** rebuild the second prompt from the verified first receipt digest, ordered findings and sealed packet and compare both invocation fingerprints including stdin and attachment digests
- **AND** reject a modified prompt or substituted capture even if the merged verdict is unchanged

#### Scenario: Shared reservation and settlement
- **WHEN** N packets are selected for two-stage review
- **THEN** reserve 2N invocations on the same ledger before launch, count N packets and verify both ordered runtime qualifications under token accounting
- **AND** reconcile distinct stage sessions and usage without double credit, retaining the upper bound for missing telemetry and holds for unsettled processes

#### Scenario: Insufficient remaining allowance
- **WHEN** the second invocation including the first findings would exceed an admitted limit or earlier usage remains unresolved
- **THEN** withhold that invocation, retain earlier evidence and spending holds, and report an incomplete review

## MODIFIED Requirements

### Requirement: Strict offline review receipt replay

Offline `--verify` SHALL match exactly one sealed receipt per assigned packet for single-stage review and exactly two ordered sealed stage receipts per assigned packet for opted-in two-stage review. Verify each receipt against independent identity/content/disposition/integrated-parent proof pins. Default whole-file.
#### Scenario: Complete receipt
- **WHEN** fresh settled session ends in one valid five-line `BEGIN_REVIEW_RECEIPT`/`END_REVIEW_RECEIPT` frame
- **THEN** allow prior prose. Verify exact candidate/raw plan, packet paths/digests, session/coverage/findings
- **AND** whole-file (mandatory standalone) pairs structured reads for every assigned byte. Receipt-only needs verified integrated policy and no open findings/waivers
#### Scenario: Adverse output
- **WHEN** absent/repeated/malformed/truncated/ambiguous/stale/nonfinal frame, unsafe paths, verdict/finding mismatch, drift, unproved settlement/coverage, dirty postflight or missing packets
- **THEN** reject offline without profile access. Versioned candidate replay leaves canonical unassigned citations unresolved

#### Scenario: Ordered stage receipts
- **WHEN** an opted-in packet has a missing, duplicated, reversed or extra stage receipt
- **THEN** reject offline even if the aggregate reports a pass

### Requirement: Static-only AgY delta review

Qualified static AgY delta review SHALL block command tools, enforce read-only containment and settle the original process. It SHALL use explicit tool-denied `--settings` and stream-json input and output. Prompt bytes SHALL travel only over stdin under independent packet and spend limits. Qualify every AgY stage using its approved base prompt digest and, for Stage 2, the approved derivation template.

#### Scenario: Command attempt
- **WHEN** a static-only reviewer attempts a shell probe or test
- **THEN** block before execution

#### Scenario: Unproved denial
- **WHEN** the client or effective settings cannot prove denial
- **THEN** withhold the route

#### Scenario: Qualify AgY in either position
- **WHEN** `--prepare --static-agy` selects a primary or second AgY reviewer
- **THEN** check each AgY runtime's denial and settings proof and pin each packet's base `promptSha256`
- **AND** for AgY Stage 2 pin `secondOpinionTemplate` with its exact delimiter and `jsonBytes` serializer before primary findings exist

#### Scenario: Derive the second prompt
- **WHEN** the verified primary receipt and ordered findings become available
- **THEN** verify the base digest and append only the approved delimiter and `jsonBytes({ primaryReceiptSha256, findings })` to the base packet content
- **AND** verify the derived digest against the outgoing user content and enforce complete input limits before launch, then reproduce the digest during replay

#### Scenario: Unapproved second input
- **WHEN** the base, template, primary receipt digest, findings or outgoing bytes differ from the approved derivation or the complete input exceeds its limits
- **THEN** withhold Stage 2 and preserve the primary evidence

#### Scenario: Fresh static conversation
- **WHEN** qualifying or launching a static AgY review with isolated or native-home authentication
- **THEN** require `--continue=false`, `--conversation=`, `--input-format stream-json`, `--output-format stream-json` and the configured `--effort` value when present
- **AND** apply the command-line bound to the executable and fixed arguments alone and independently verify the approved base or derived final digest before sending stdin

#### Scenario: Static audit and packet arguments
- **WHEN** constructing AgY arguments
- **THEN** include `--mode plan` only in `staticAgyArgv` for static-only audits and omit it from both packet launch versions
- **AND** preserve the AgY capability probe and historical capability digests

#### Scenario: Large approved packet
- **WHEN** a qualified prompt exceeds 131,072 UTF-8 bytes within the approved input budget
- **THEN** send one newline-terminated user event with the full prompt in `message.content` without placing prompt or findings in argv
- **AND** reconstruct the response from ordered `agent_response` text deltas in `step_update` events and verify it against the terminal result

#### Scenario: Historical AgY replay
- **WHEN** offline verification reads a sealed version 1 AgY packet launch
- **THEN** reconstruct its fingerprint without `--mode plan`, including both conversation flags only for native-home authentication
- **AND** reject a version or fingerprint mismatch without trying another argument list

#### Scenario: Invalid stream
- **WHEN** the response is truncated, contains forbidden tool activity or disagrees with the terminal result
- **THEN** reject the evidence without retrying through a command-line prompt
