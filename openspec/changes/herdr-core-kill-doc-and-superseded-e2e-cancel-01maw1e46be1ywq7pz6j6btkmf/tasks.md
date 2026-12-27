---
metadata_version: 1
artifact: tasks
change: herdr-core-kill-doc-and-superseded-e2e-cancel-01maw1e46be1ywq7pz6j6btkmf
---

## 1. Task-Guided delivery of Supervisor guidance

- [ ] 1.1 Clarify authorized, identity-verified Core retirement in `herdr.md:332`. Replace the `hc kill <t> && hc rm <t>` assertion at `tests/documentation.test.mjs:33` with an ordered check for `hc kill <addr>`, confirmed exit and `hc rm <addr>`. Verify the exited-process path skips kill.
- [ ] 1.2 Update `dispatch.md` and `cli-efficiency.md`. Test both references for matching review, revision and host task identity on `REQUEST_CHANGES`, confirmed cancellation before dispatching or awaiting fixes, a hold on uncertainty and fresh E2E on the updated candidate.
- [ ] 1.3 Audit `skills/`, `docs/` and `tests/` for `hc stop`. Verify zero command suggestions and allow only the explicit warning that it does not exist and its regression coverage.
- [ ] 1.4 Synchronize version pins, changelog, guides and packaging tests. Update current pins at `tests/release-notes.test.mjs:45–46` while preserving the historical #1094 assertion at line 28. Run the documentation, release notes, Claude packaging and well-known skills suites and all remaining proposal gates.

Implementation awaits Supervisor charter review and explicit bounded approval. Publication, integration and archive remain separate.
