---
metadata_version: 1
artifact: tasks
change: wave-drift-514ccca1ad47228c4b3b-01maqtbb00wzsqsckqk5a17nep
---

# Tasks

## 1. Align wiki shipment evidence and package guidance

- [x] 1.1 Align the closeout guide with the delivery-wiki delta. Verify in existing shipment test blocks that operator-owned shipment can omit the receipt and records `receipt_sha256: none`, external shipment requires and records a verified digest, and refused inputs preserve the active brief and destination. Preserve integration, archive and replay verification. Make a narrow CLI correction only if a regression assertion exposes a gap. Synchronize wiki skill and CLI 1.39.9 and delivery-operations bundle 1.49.9 across the scoped release surfaces. Run the Goal Contract gates and confirm the current specs, Supervisor package and delivery-operations contributor contract are unchanged.

## Workflow follow-up

- Advance to local implementation only after Supervisor charter-v1 review, exact plan approval and a separate bounded execution grant. Obtain protected finish authority before publication, integration or archive.
