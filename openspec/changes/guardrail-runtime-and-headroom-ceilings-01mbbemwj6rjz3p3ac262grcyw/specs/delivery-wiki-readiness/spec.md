## MODIFIED Requirements

### Requirement: Keep hardening portable and verifiable
CLI hardening SHALL preserve platform and security checks and apply the shared script policy in `scripts/limits.json`.
#### Scenario: Verify hardened package
- WHEN changed
- THEN require scripts of at most 120,000 bytes, focused deterministic tests, native Linux/macOS/Windows parity, zero changed-code OpenGrep findings and no new OpenGrep or skills-guard findings against verified main. Synchronize package and bundle pins and inventory checks.

#### Scenario: Advise on script growth
- **WHEN** a packaged script reaches 50,000 bytes or exceeds 900 physical lines
- **THEN** warn about domain separation and accept sizes through 120,000 bytes. Reject 120,001 bytes.

#### Scenario: Preserve the discovery read bound
- **WHEN** discovery checks otherwise eligible regular files inside a verified canonical home (`HOME` on POSIX, `USERPROFILE` and any distinct resolved `HOME` on Windows)
- **THEN** discovery SHALL allow a 65,536-byte file through the size check and refuse to read a 65,537-byte file. The packaged script ceiling does not apply to home inspection.

#### Scenario: Refuse unsafe or unverified homes
- **WHEN** a home is unsafe or cannot be verified, even if the requested regular file is smaller than 65,536 bytes
- **THEN** discovery SHALL refuse to read the file regardless of its size.
