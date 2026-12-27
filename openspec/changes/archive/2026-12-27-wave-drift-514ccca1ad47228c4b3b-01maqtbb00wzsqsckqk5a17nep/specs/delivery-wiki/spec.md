## MODIFIED Requirements

### Requirement: Distil verified closeout

The wiki SHALL preserve brief identity, verify integration and archive evidence, and apply the receipt requirements of the project's merge authority before recording shipment. OpenSpec owns tasks, specs and proof. Only lasting decisions are promoted to `decisions/`.

#### Scenario: Verified release

- **WHEN** an authorized closeout has a verified brief ID, integration commit and archive, and satisfies the applicable receipt rule
- **THEN** record shipped status, date, integration commit and `receipt_sha256`, move the brief to `briefs/shipped/YYYY-MM/<change_id>.md`, and refresh the dashboards

#### Scenario: Operator-owned shipment omits a receipt

- **WHEN** `merge_authority` is omitted or is `operator`, the project permits omission, and shipment is requested without a receipt
- **THEN** accept the shipment with the other closeout evidence verified and record `receipt_sha256: none`

#### Scenario: Operator-owned shipment supplies a receipt

- **WHEN** an operator-owned shipment includes a receipt digest
- **THEN** verify the supplied receipt against the integration and archive evidence before shipping and record its 64-character hexadecimal SHA-256 digest

#### Scenario: External-authority shipment requires a receipt

- **WHEN** `merge_authority` is `external` and an authorized shipment is requested from the Contributed lane
- **THEN** require a verified 64-character hexadecimal SHA-256 receipt digest and the full verified integration commit before shipping
- **AND** reject an omitted receipt or the `none` sentinel

#### Scenario: Repeated or interrupted closeout

- **WHEN** closeout resumes after a repeat or interruption
- **THEN** verify the same immutable evidence, placement and header before treating a matching shipment as complete
- **AND** resolve duplicate briefs, shipments or logs only after proving one logical identity

#### Scenario: Stale or conflicting closeout evidence

- **WHEN** a required receipt is missing, a supplied digest is empty, malformed or no longer matches the verified receipt, the integration commit is missing, invalid or changed, or the archive evidence clashes
- **THEN** flag the failure before reporting shipment success and preserve the active brief and existing history
