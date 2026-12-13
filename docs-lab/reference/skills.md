# Skill inventory

Use the installed skill name in your agent’s picker and supply the inputs listed below.

| Bundle | Entrypoint and inputs | Result | Boundary |
| --- | --- | --- | --- |
| openspec-development | `openspec-delivery FULL_NAME` or `finish FULL_NAME` | Plan, local candidate or authorized closure | Separate finish grant |
| openspec-development | `openspec-next inspect FULL_NAME` or `openspec-next FULL_NAME` | Readback or eligible local progress | Inspect is read-only |
| openspec-development | `git-commit-message` with staged diff and optional `--tier 1`, `2` or `3` | Message or previewed batches | Commit only under grant |
| openspec-development | `capability-wireframes` with capability and screen keys | Static interaction sketch | Behavior still needs tests |
| autonomous-orchestration | `autonomous-implementation-review` with candidate, packets and host pin | Verdict and review receipts | Independent, fresh and read-only |
| delivery-operations | `release-train-supervisor` with selected project and wave limits | Driver assignments and Decision Cards | Separate grants per phase |
| delivery-operations | `wiki-delivery-sync` with vault and full change ID | Brief, lane and evidence checkpoint | One writer per brief |
| intent-driven-testing | `openspec-spec-as-source` with input and empty output directories | Line-preserving feature files | Requires adoption and separate runner |
| intent-driven-testing | `test-driven-development` with one behavior and test command | Passing regression test and implementation | Project owns Git policy |

## Pick an example

Use [planning](../guides/planning-and-delivery.md), [review](../guides/independent-review.md), [supervision](../guides/release-train-supervision.md) or [testing](../guides/tdd-and-executable-specs.md) to turn an entry into a working session.
