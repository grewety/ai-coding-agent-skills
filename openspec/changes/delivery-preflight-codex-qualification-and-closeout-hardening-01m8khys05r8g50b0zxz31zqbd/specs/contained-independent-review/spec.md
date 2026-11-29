## ADDED Requirements

### Requirement: Hash-bound correction receipt
New compact review receipts SHALL bind the full correction in the sealed request and export by SHA-256 of canonical JSON rather than echoing the object in terminal receipt identity.

#### Scenario: Replay matching correction
- **WHEN** a compact receipt has the exact canonical correction hash and the sealed request and export agree
- **THEN** offline replay verifies the full before and amended input inventories and accepts only if all other receipt and coverage controls pass.

#### Scenario: Tampering or incompatible schema
- **WHEN** correction bytes, hash, request, export or required inventories differ, or an unknown or mixed schema is presented
- **THEN** offline replay refuses acceptance; retained legacy receipts remain verifiable under their original schema and rules.
