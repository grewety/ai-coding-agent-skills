# Spec Delta

## MODIFIED Requirements

### Requirement: Bounded whole-file review export

Direct-CLI preparation and replay SHALL seal eligible whole files through 128 KiB. Targeted fixes, impacted files, attachments and plans SHALL retain that whole-file limit. Above it, only same-path text edits to regular top-level `tests/*.mjs` files with unchanged mode SHALL use bounded diff context. The notice SHALL give the source path, byte length and digest, describe omitted unchanged content and point to the patch. The packetized patch SHALL include every changed hunk across packets.

#### Scenario: Files above 64 KiB

- **WHEN** an eligible candidate edits the workflow guide and Direct-CLI review tests with postimages above 65,536 bytes through 131,072 bytes
- **THEN** preparation and replay seal both complete files

#### Scenario: Inclusive boundary

- **WHEN** an admissible test file reaches 131,072 bytes
- **THEN** seal all bytes

#### Scenario: First excess byte

- **WHEN** a required whole file outside the exception reaches 131,073 bytes
- **THEN** fail before exposure

#### Scenario: Large test edits

- **WHEN** eligible edits at 131,073 bytes or in the 169,404 and 164,461 byte test fixtures change distant lines within budgets
- **THEN** standard preparation and execution expose all changes with context in raw or annotated mode and replay reproduces the same assignments and seals
- **AND** the notice identifies omitted unchanged content without claiming a complete source read

#### Scenario: Assigned evidence

- **WHEN** a candidate uses whole files or bounded diff context
- **THEN** preserve exact candidate custody and require whole-file reads of assigned artifacts

#### Scenario: Independent guards

- **WHEN** path, regular-file, containment, custody, full-source UTF-8, binary or secret checks fail even outside visible context
- **THEN** reject before exposure

#### Scenario: Incomplete evidence

- **WHEN** any hunk cannot fit, evidence changes on replay or independent source, aggregate export, packet, feasibility or reply limits fail
- **THEN** reject the candidate without truncating, skipping or accepting partial coverage
