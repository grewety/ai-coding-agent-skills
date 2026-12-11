---
metadata_version: 1
artifact: tasks
change: retry-tempdir-cleanup-on-enotempty-ebusy-in-delivery-fixtures-01m9hv03degrjhgj0wmvr8dv9m
---

## 1. Local outcome

- [x] 1.1 Make shared delivery operations scratch cleanup and all six Supervisor
  teardown hooks resilient to transient filesystem errors, cover real removal
  and the retry options in the existing suite, and pass the required local gates.
