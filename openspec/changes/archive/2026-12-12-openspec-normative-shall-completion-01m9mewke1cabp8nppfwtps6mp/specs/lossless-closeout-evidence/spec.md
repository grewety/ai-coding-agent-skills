## MODIFIED Requirements

### Requirement: Runnable lossless evidence commands

The delivery package SHALL expose runnable commands to capture actual command outcomes, seal and verify the existing lossless representations, and produce structured results. Commands SHALL preserve evidence boundaries and SHALL NOT infer authorization from execution instructions.

#### Scenario: Capture successful or failed command
- **WHEN** an already authorized command is captured in a named checkout
- **THEN** the command record preserves its argument vector, stdout, stderr, exit status and observation time with byte-faithful hashes and source revision when applicable
- **AND** a nonzero exit remains observable and cannot become passing gate evidence

#### Scenario: Verify a sealed representation
- **WHEN** a caller verifies retained evidence offline
- **THEN** verification reports its exact identity and rejects modified, truncated, misplaced or incomplete evidence
- **AND** sensitive payloads remain subject to the original retention and export restrictions
