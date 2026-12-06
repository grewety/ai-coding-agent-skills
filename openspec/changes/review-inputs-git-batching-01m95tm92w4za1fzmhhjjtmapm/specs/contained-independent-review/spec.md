## ADDED Requirements

### Requirement: Verified bounded Git object reads for review exports

Direct-CLI preparation and offline replay SHALL use bounded, verified Git object reads and preserve export bytes, revision and lineage checks, and custody. Batch readers SHALL verify object identity, type, size, content and framing. Immutable reuse SHALL bind the current invocation, verified repository, object store, object format and exact revision or tree. Mutable repository and filesystem checks SHALL remain live.

#### Scenario: Equivalent exports across supported hosts

- **WHEN** preparation and offline replay read an admissible pinned candidate, including its plan, patch, preimages, postimages and fix evidence
- **THEN** batching and immutable reuse preserve the same bytes, packet membership, hashes and replay result as individually verified reads.

#### Scenario: Refuse malformed or contradictory Git output

- **WHEN** a batch reports a missing, wrong-type or oversized object, or supplies mismatched, reordered, truncated, corrupt or trailing data
- **THEN** the affected verification fails before reviewer exposure and no alternative object read admits the failed result.

#### Scenario: Recheck mutable state on repeated reads

- **WHEN** a repeated prepare or replay encounters changed repository topology, replace refs, grafts, alternates, attributes, index or sealed files
- **THEN** fresh checks apply the current safety and custody requirements, including refusing prohibited topology and recomputing attribute-sensitive diff bytes when reuse cannot be proved.
