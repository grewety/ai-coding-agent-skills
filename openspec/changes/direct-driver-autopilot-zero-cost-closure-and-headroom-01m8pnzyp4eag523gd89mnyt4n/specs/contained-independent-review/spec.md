## ADDED Requirements

### Requirement: AgY native-home review authentication
The Direct-CLI reviewer SHALL accept an approved private `native-home` authentication binding for `agy` at receipt-only proof level and support its offline and authorized live probes.

#### Scenario: Native home
- **WHEN** an `agy` host pins `authentication.mode` to `native-home` with an approved private home
- **THEN** the reviewer uses that home without requiring `GEMINI_API_KEY` or `modelProvider: gemini`, and keeps the home out of exported packets.

#### Scenario: API key compatibility
- **WHEN** a disposable API-key binding is selected
- **THEN** its existing Gemini provider and key requirements remain enforced.

### Requirement: Pinned bounded reviewer fallback
The reviewer SHALL allow an optional pinned fallback tuple and verify each receipt against the pinned model that actually ran the packet, while enforcing the original grant and spend ledger.

#### Scenario: Eligible upstream failure
- **WHEN** the pinned `agy` primary `claude-opus-5-5-medium` fails with verified upstream overload, rate limiting or model unavailability
- **THEN** the run may retry that packet on the pinned `gemini-4-carbon-medium` fallback within its original reservation and packet bounds.

#### Scenario: Unapproved model or failure
- **WHEN** a receipt names neither pinned model, or a failure is not an eligible upstream failure
- **THEN** fallback or receipt acceptance is refused.

### Requirement: Approach containment limitation classification
The charter review SHALL treat the read-only reviewer's inability to execute shell commands or rehash external files as a declared containment boundary, rather than a packet gap.

#### Scenario: Read-only sandbox
- **WHEN** a reviewer cannot execute a shell or access an external file due to its declared read-only sandbox
- **THEN** the receipt records the matching containment boundary without requesting packet repair.

#### Scenario: Missing packet input
- **WHEN** a required exported input is actually absent
- **THEN** the existing packet-gap procedure still applies.
