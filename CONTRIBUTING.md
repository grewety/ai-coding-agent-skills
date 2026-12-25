# Contributing

## Preserve quality under size limits

Never meet byte or file-count caps by dropping invariants, making prose ambiguous, choosing unclear identifiers, packing lines, using ad hoc whitespace or indentation, or combining unrelated logic in one file. Split by domain, extract helpers or revise the cap mechanism.

If a limit blocks a clear design or a clean extraction, explain the constraint in the change proposal. Keep every requirement and its verification intact. Update the gate, guidance and boundary tests together when changing a limit.

## Repository checks

Current and projected specs warn at 38,250 bytes and fail above 45,000 bytes. The candidate gate measures UTF-8 bytes, including the result of applying active OpenSpec deltas.

The repository allows up to 60 packaged files each for `openspec-delivery`, `autonomous-implementation-review` and `wiki-delivery-sync`. The inventory warning at 46 files gives contributors time to review package structure. The separate delivery CLI preflight still checks its own 50-file limit.

Follow the [verification instructions](AGENTS.md#verification) for scoped changes.
