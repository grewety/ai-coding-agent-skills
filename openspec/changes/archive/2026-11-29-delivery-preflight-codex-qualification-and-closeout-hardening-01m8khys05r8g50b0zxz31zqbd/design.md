---
metadata_version: 1
artifact: design
change: delivery-preflight-codex-qualification-and-closeout-hardening-01m8khys05r8g50b0zxz31zqbd
---
# Design

## Context

The integrated baseline has 50 delivery and 63 orchestration package files; the builder includes all regular files in supported package directories. Delivery's CLI is 57,869 bytes. The existing review runner seals exports and performs offline replay, and PR watch currently owns polling. See the proposal and deltas for the intended behavior.

## Goals / Non-Goals

**Goals:** Preserve exact custody and portable package behavior while reducing avoidable failed runs and giving each new result deterministic evidence.

**Non-Goals:** Treat preflight as qualification, authorize external actions, reinterpret old receipts, or bypass protected finish.

## Decisions

1. Correct the schema-4 Codex version/identity handling in the orchestration implementer adapter, retaining all existing offline and separately authorized live qualification checks. Merely accepting a version string would falsely qualify a route.
2. Add an explicitly versioned direct-edit disposition to delivery receipt and guard verification. Bind actual candidate and merge ancestry, review report/status and integrated-gate hashes to independently retained evidence and explicit authority. Refuse unknown, incomplete or inconsistent custody instead of synthesizing protected-finish records; retain existing routes unchanged.
3. Define one canonical JSON encoding and hash the correction in new terminal receipts; retain the complete object in sealed request/export and compare their exact canonical bytes before checking before/amended inputs. Dispatch old and new receipt readers by explicit schema, refusing mixed forms. Dropping the object entirely would prevent offline replay.
4. Extend the existing CLI via a small imported preflight module rather than expanding its near-limit entrypoint. Count the actual builder inventory, measure bytes, derive packet estimates from existing review preflight, and resolve Hermes environment without running a scan or spending. Use a documented local benchmark and deterministic fixtures; unavailable prerequisites are unknown/failure, not a pass.
5. Consolidate at least 13 orchestration package files and reserve room for any new modules, by combining related small reference documents and compatible helper modules, updating every import/link and preserving shared module byte parity and public CLI entrypoints. Consolidate delivery modules or references before adding its preflight module, keeping both complete packages at most 50 files and every .mjs/.js/.py script at most 65,536 bytes. Verify the actual generated inventories and all links; never omit required files merely to satisfy the count. Root `scripts/verify-pages-parity.mjs` stays outside skill packages.
6. Add opt-in bounded all-check settlement to the existing PR watcher, preserving its default behavior, exact-head checks and timeout. The Pages CLI enumerates the built tree in stable order, encodes paths safely, compares bytes, retries within a finite bound and reports every failure in JSON. Fixture HTTP servers test failures without live deployment.

## Risks / Trade-offs

- Consolidation can break portable links or shared pins → validate complete package inventories, imports, links, byte parity and scanner results on the exact candidate.
- A compact hash can hide changed custody → retain and replay full sealed inputs and reject schema ambiguity.
- A live endpoint or Codex host may be unavailable → report pending separately authorized probes without treating local fixtures as live evidence.

## Migration Plan

Introduce new versioned evidence alongside legacy readers; do not rewrite historical receipts. Synchronize docs, marketplace and affected skill versions in the same candidate. Roll back by reverting the candidate while retaining original evidence and pins; any published deployment or profile update remains separately authorized.
