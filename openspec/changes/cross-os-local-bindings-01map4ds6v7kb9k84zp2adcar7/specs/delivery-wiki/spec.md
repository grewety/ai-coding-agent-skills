## MODIFIED Requirements

### Requirement: Preserve private bindings across platforms
Wiki SHALL keep roots private
#### Scenario: Local paths and hygiene
- WHEN reading
- THEN prefer win32/linux/darwin roots over defaults, require repo, allow drive/UNC, bar unsafe/ambiguous/wrong bindings and tracked personal paths
- WHEN writing
- THEN verify _meta/local.md ignored/untracked
#### Scenario: Transient rename failure
- WHEN EPERM/EBUSY
- THEN bound retries, report exhaustion
