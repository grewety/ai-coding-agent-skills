---
metadata_version: 1
artifact: design
change: readonly-review-default-host-oauth-refresh-and-scratch-retry-01m9j38x6wg4z8qkhhnhf48t8k
---

## Design

Resolve the native Claude executable with the review checkout and both Git directories excluded. Run the fixed refresh command from outside the checkout with a minimal host environment, closed stdio, and a ten-second cancellation deadline. Only a fresh credential read from the selected profile can authorize review after refresh. Report the existing platform-specific guidance on failure.

Keep refresh injectable for offline tests. Allow six Windows scratch cleanup retries at a base delay of 50 ms after process settlement.
