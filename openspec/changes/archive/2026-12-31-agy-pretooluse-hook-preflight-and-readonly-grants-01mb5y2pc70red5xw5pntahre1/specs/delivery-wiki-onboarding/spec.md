## ADDED Requirements

### Requirement: Private AgY readiness in offline onboarding

env-probe --json and --report SHALL expose equivalent agyReadiness findings with doctor. Include aggregate status, interactiveStatus, zeroTouchStatus, interactiveReady, zeroTouchReady, counts, a sorted unique reasons list and sorted shared, interactive and zeroTouch reason partitions. Only fixed enums, codes, booleans, counts, valid action names and project keys may appear in readiness diagnostics.

#### Scenario: Explain a mode difference
- **WHEN** request-review is the sole finding
- **THEN** both outputs show blocked overall, interactiveReady false and zeroTouchReady true with tool_permission_not_always_proceed only in the interactive partition
- **AND** doctor gives the same findings and onboarding guidance distinguishes an advisory warning from refusal of a selected launch

#### Scenario: Stable private results
- **WHEN** both Windows homes contribute findings in different enumeration orders or errors include private paths and rule text
- **THEN** repeated reports give identical codes and counts with no raw paths, commands, rules, exception text or script contents
- **AND** guidance directs the operator to inspect settings and global hooks privately without automated repair

#### Scenario: Missing executable
- **WHEN** passive discovery reports AgY missing
- **THEN** readiness is skipped without reading AgY configuration or claiming either mode ready
