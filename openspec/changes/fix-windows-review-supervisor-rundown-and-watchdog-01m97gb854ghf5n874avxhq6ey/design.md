---
metadata_version: 1
artifact: design
change: fix-windows-review-supervisor-rundown-and-watchdog-01m97gb854ghf5n874avxhq6ey
---

# Design

When the Job still lists a descendant and OpenProcess returns error 5, treat the Job as active. A fresh enumeration can establish that the PID has left. The existing descendant grace and settlement deadlines bound polling and preserve Job termination for a persistent descendant. Retain the handling for error 87 and propagate other errors.

Set the Node watchdog to the review timeout plus 15 seconds to accommodate Python startup and up to three two-second settlement waits. Reserve 15.1 seconds when deriving an invocation timeout from the standalone probe deadline. Use the same Python source and watchdog margin in the Windows shim discovery embedded in the reviewer and delivery packages. Exercise the real Windows supervisor control flow with simulated kernel calls and a deterministic clock.
