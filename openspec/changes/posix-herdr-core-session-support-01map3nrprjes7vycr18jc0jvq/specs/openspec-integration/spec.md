## MODIFIED Requirements

### Requirement: Explicit external AI role configuration
Roles SHALL retain validated external bindings, non-review tuples/version policy and Direct-CLI client/model/optional effort/timeout/concurrency/accounting trust.
#### Scenario: Resolve a supported explicit binding
- WHEN enabled
- THEN verify approved CLI/OpenSpec opener deterministically. Non-AI harnesses own settings only
#### Scenario: Reject missing or unsupported role settings
- WHEN missing/ambiguous/overridden/unsupported or POSIX Core identity drifts
- THEN name failure and stop without fallback
