## MODIFIED Requirements

### Requirement: Portable scanner and static reviewer configuration

Security verification SHALL resolve an explicitly trusted Hermes source across native platforms and compare baseline and candidate with equivalent inputs. Direct-CLI setup SHALL support pinned Windows Claude host OAuth and qualified static-only AgY transport.

#### Scenario: Verify successful offline configuration
- **WHEN** Windows Claude host OAuth omits explicit authentication and an independently qualified AgY static route is configured
- **THEN** the helpers use their pinned settings and AgY receives the read-only, command-denying `--settings` path in argv with `stream-json` input and output
- **AND** AgY receives the approved prompt only through stdin, never in argv, without gaining broader permissions

#### Scenario: Refuse unsafe or unqualified reviewer configuration
- **WHEN** an explicit Claude native home fails private-path verification, or an AgY static route lacks independent qualification or requests broader lifecycle or tool capability
- **THEN** the helper rejects that configuration before launch

#### Scenario: Refuse oversized literal AgY argv
- **WHEN** the executable and arguments, measured with platform quoting or byte accounting and excluding stdin, exceed the qualified platform command-line bound
- **THEN** offline preparation reports the limit and stops before spawn

#### Scenario: Compare equivalent scans
- **WHEN** Windows, macOS or Linux verification receives a trusted Hermes source and equivalent baseline and candidate scan settings
- **THEN** it reports candidate additions and treats missing source or new findings as a failed gate
