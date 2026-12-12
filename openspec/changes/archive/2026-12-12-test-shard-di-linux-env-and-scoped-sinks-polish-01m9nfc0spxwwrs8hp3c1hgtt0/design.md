---
metadata_version: 1
artifact: design
change: test-shard-di-linux-env-and-scoped-sinks-polish-01m9nfc0spxwwrs8hp3c1hgtt0
---

## Context

The Linux parallel path requires private scratch space and Linux tools. A host-dependent smoke test can fall back to native execution.

## Decisions

Both schedulers supply their files and concurrency inputs to one launcher. Tests inject a parent environment and capture the runner call to verify isolation before transformation and propagation of the returned object. Real runner smoke tests remain in place.

Suite discovery compares a complete backtick token with the known relative helper path only in dynamic import position. The tokenizer splits interpolated templates, so expressions need no evaluation.

The packaged script checker indexes brace scopes and function parameters before resolving destructuring sources. A local declaration shadows its parent throughout the block and acquires its filesystem identity only after declaration. Function-scoped var bindings use the nearest function. Sink aliases use the same lookup as namespaces.

## Risks and verification

The checker remains lexical and does not infer arbitrary assignments or wrapper behavior. Paired fixtures cover inherited and shadowed names, declaration order, unrelated siblings and added-line filtering. Run both affected suites, strict OpenSpec and metadata validation, the distribution build and the candidate gate against origin/main.
