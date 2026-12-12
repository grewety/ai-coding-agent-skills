---
metadata_version: 1
artifact: design
change: upgrade-openspec-2-4-prerequisites-01m9mk8vm1rgmmx2xr2yj2t9vy
---
# OpenSpec 2.4.0 adoption

## Context

The distribution ships companion skills separately from the upstream CLI. Version checks alone cannot detect changed workflow instructions.

## Goals / Non-Goals

Align CI and installation guidance while preserving explicit approval, Driver ownership and separate finish authority. Leave presets and dedicated stores disabled by default.

## Decisions

Check the npm tarball integrity and upstream tag commit before comparing generated skill and router bytes in isolated Linux fixtures. Inspect preset and store help without invoking mutations. Check structured update previews against a snapshot before repairing damaged packages. Keep network qualification separate from offline CI.

## Risks / Trade-offs

An ignored preset or unresolved store could hide required work. Stop on a version mismatch or broken binding and reconcile the native task file before resuming. A preview cannot approve an update.

## Migration Plan

Review the pin and refresh only authorized packages with collision checks and backups. On failure retain the existing installation and revert the prerequisite and companion changes together.
