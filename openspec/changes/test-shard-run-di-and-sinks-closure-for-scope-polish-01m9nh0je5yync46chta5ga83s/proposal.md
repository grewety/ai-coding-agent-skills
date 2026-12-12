---
metadata_version: 1
artifact: proposal
change: test-shard-run-di-and-sinks-closure-for-scope-polish-01m9nh0je5yync46chta5ga83s
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/857
---

## Why

The sink check misses closures that capture later filesystem declarations and can mistake a loop or catch binding for an outer namespace. Worker tests also leave the Linux branch of runTestFiles unverified on other hosts.

## What Changes

- Resolve captured namespaces across function boundaries and limit lexical loop and catch bindings to their statements.
- Test Linux worker dispatch, environment isolation and fallback routing on every host.

## Capabilities

This tooling correction requires no capability delta.

## Impact

Only the candidate sink analyzer, fixture runner and their focused tests change. Published packages and CI scheduling stay unchanged.
