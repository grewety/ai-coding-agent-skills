# Spec Delta

## ADDED Requirements

### Requirement: One explicitly authorized charter amendment after exhaustion

After the ordinary stop at three authorized and consumed corrections, verified integrated policy MAY allow the Supervisor one amended draft for fresh charter-v1 review. Delivery SHALL verify separate operator authority against independent custody, current usage and sealed evidence. The reviewer SHALL preserve all prior entries, ledger dispositions, counts, reviewer bindings and spend records.

#### Scenario: Previously retained exhausted history

- **WHEN** a verified legacy history with exactly three charged corrections, the original goal, charter, pass rule, reviewer and full reviewed input inventory matches separate authority for this change, policy and exact successor
- **THEN** require successful strict and metadata validation, recomputed input hashes and a fresh independent read-only session under the same binding
- **AND** bind the amendment through the sealed request, exported context, packet identity and receipt, then record four cumulative corrections with the original budget unchanged even if the review reports blockers

#### Scenario: Independent Git policy verification

- **WHEN** the policy parent is the Git base commit of the replacement draft and the policy target is the independently verified tip commit of the integration branch at admission
- **THEN** require full lowercase 40-hex Git commit IDs in `parent` and `target` matching the private grant, sealed request and independently resolved commits
- **AND** reject a moved tip for live admission and acceptance, a parent outside the target history, a noncanonical ID or a rule missing from the verified integrated parent and its committed policy
- **AND** preserve the original approval against its own policy revision and inputs

#### Scenario: Current decision and historical proof

- **WHEN** a signed or sealed snapshot still matches the draft but the authoritative current private decision has expired, been revoked or been superseded
- **THEN** refuse live admission, retry and acceptance even with identical inputs and policy
- **AND** require the active decision reference and digest and matching live workspace, policy, predecessor, successor, binding, usage and reservation under serialized custody, holding if current evidence is unavailable
- **AND** allow verification of a previously valid receipt against its sealed historical state without granting current authority

#### Scenario: Authority or policy changes after dispatch

- **WHEN** the decision expires, is revoked or is superseded, or the policy target moves after authorized dispatch but before the first successor receipt verifies against its sealed admission state
- **THEN** record the receipt and ledger changes once, consume the reservation and advance from three to four even for a clean receipt
- **AND** deny live acceptance, readiness and reuse while retaining the historical charge
- **AND** on duplicate delivery, resume or offline replay, reproduce that transition without another entry, correction, reservation or debit

#### Scenario: No implicit increase

- **WHEN** an earlier or narrower stop, a larger numeric budget, an implementation grant, a worker assertion or a copied decision is offered in place of verified amendment authority
- **THEN** refuse the extension and preserve the original stop and remaining limits

#### Scenario: Evidence drift or missing custody

- **WHEN** evidence is absent, forged, stale or differs in change, policy parent or policy target, grant, retained history, ledger, reviewer binding, original inputs, authorized successor, packet or receipt
- **THEN** refuse live admission or acceptance on current drift and reject historical proof that fails to match the sealed admission state, even if the submitted evidence is internally consistent

#### Scenario: Repeated verification and competing use

- **WHEN** the same sealed review is verified offline or resumed after consumption
- **THEN** reproduce its decision without a new authorization, debit or appended correction
- **AND** refuse reuse from an older snapshot, concurrent duplicate admission, replacement authority for the same exhausted history and any fifth correction

#### Scenario: Definite and uncertain launch failures

- **WHEN** a launch definitively fails after reservation and before a verified successor receipt
- **THEN** retain attempt costs, count three and the exclusive reservation for the same grant, successor and reviewer binding
- **AND** allow only the existing separately authorized bounded retry after verifying the prior attempt and current authority, refusing competing claims even after retry exhaustion
- **AND** if the outcome is uncertain, hold the reservation without retry or reassignment until reconciled

#### Scenario: First successor receipt reports a packet gap

- **WHEN** the first verified receipt for the changed successor reports a packet gap
- **THEN** consume the amendment and advance from three to four while withholding readiness
- **AND** require current authority for the existing single packet repair on unchanged inputs at count four, charging no further correction and stopping at four if the gap persists

#### Scenario: Other review attempts

- **WHEN** an ordinary record is replayed or an ordinary unchanged snapshot has a packet gap
- **THEN** preserve existing replay, launch limits and the single packet repair per unchanged snapshot without charging a planning correction or restoring a consumed amendment

#### Scenario: Independent downstream decisions

- **WHEN** the amended review meets the existing charter pass rule and current authority and policy checks pass
- **THEN** report readiness only and require separate freeze, exact approval of changed planning bytes, bounded execution authority and protected publication checks
- **AND** grant no time, tokens, spend, implementation corrections, Git writes or remote actions and preserve prior approvals only against their original policy and inputs
