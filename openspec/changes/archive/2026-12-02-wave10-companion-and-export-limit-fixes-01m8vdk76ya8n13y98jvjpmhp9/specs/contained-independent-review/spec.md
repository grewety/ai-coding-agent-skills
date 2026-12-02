## ADDED Requirements

### Requirement: Bounded whole-file review export

Direct-CLI preparation and offline readback SHALL support whole files up to and including 131,072 bytes. Preparation SHALL seal the complete bytes and preserve path and secret scanning and exact-candidate custody. The aggregate export, diff packet, packet feasibility and reviewer reply bounds SHALL continue to apply independently.

#### Scenario: Prepare changed project files above 64 KiB

- **WHEN** an otherwise admissible Direct-CLI candidate changes the workflow guide and the Direct-CLI review tests, and their exact postimages exceed 65,536 bytes but are within 131,072 bytes
- **THEN** preparation succeeds and offline readback verifies the sealed bytes and hashes against both complete postimages.

#### Scenario: Seal a file at the inclusive boundary

- **WHEN** preparation encounters an otherwise admissible whole file of 131,072 bytes
- **THEN** it can seal the complete file.

#### Scenario: Reject the first byte above the boundary

- **WHEN** a whole file is 131,073 bytes
- **THEN** preparation fails before reviewer exposure.

#### Scenario: Enforce the independent guards for larger files

- **WHEN** a whole file within the new bound fails path, secret, aggregate, packet feasibility or custody checks
- **THEN** preparation rejects the affected export before reviewer exposure.
