---
metadata_version: 1
artifact: design
change: cli-help-dash-edge-cases-and-readonly-review-json-diagnostic-01m9c5cc51yqp404g0n646b0fx
---
## Decisions

- After the existing BOM check, inspect the start of the report payload inside the existing raw or fenced JSON format. Require a JSON object and identify the input path and direct command when the payload starts with other text. Pass the entire payload to the existing strict parser so duplicate keys, malformed objects and trailing text still fail.
- Keep the first literal `--` as the help scan boundary for both CLIs. Strict parsing rejects it as an ambiguous string option value when it follows `--branch` or `--concurrency`.
- Verify the three affected test suites, both OpenSpec validators and the candidate check against the pinned base. Define the review behavior in the change delta for promotion after integration.
