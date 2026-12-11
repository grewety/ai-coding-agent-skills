---
metadata_version: 1
artifact: design
change: check-candidate-cleanup-guard-extraction-and-budget-hardening-01m9j9en0dep0e60r10m5gmqc8
---

## Decisions

- The scanner owns source discovery, retry analysis, and timing. The candidate
  gate supplies the file reader, retains its existing scanner export, and
  includes the timing warning in its headroom alerts.
- Walk regular `.mjs` files in `scripts/` and `tests/` in deterministic order.
  Directory entries identify links and special files before reads. Report
  directory and file read failures with their repository-relative paths.
- Use the shared script tokenizer for calls that the fast filter cannot
  resolve. Validate numeric retry literals and accept expressions whose value
  depends on runtime evaluation. Preserve the existing exemption for the
  single outer retry loop in `tests/agent-setup.test.mjs`.
- Use fixture inputs and a controlled clock to test the scanner contract.
  Measure the real scan in the local candidate gate with a target below 50 ms.
