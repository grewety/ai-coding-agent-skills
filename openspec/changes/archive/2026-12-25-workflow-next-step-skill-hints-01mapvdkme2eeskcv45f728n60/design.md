---
metadata_version: 1
artifact: design
change: workflow-next-step-skill-hints-01mapvdkme2eeskcv45f728n60
---

## Context

The Supervisor already parses short train requests in the decision gate and exposes them through the wave CLI. Wiki brief commands print a bare ID or status. The planner calls a one-brief selection `sequential`, including fallbacks with incomplete metadata.

## Goals / Non-Goals

Provide a safe way to orient a returning operator and concise advice at handoffs. Preserve independent package installation, existing CLI consumers and phase boundaries. Do not select or launch work, introduce another state store or change approval rules.

## Decisions

- Validate literal inspection requests alongside the train parser. Return only inspection intent and project scope. The skill reads live evidence and stops before manual startup.
- Use the validated destination and change identity after successful writes. Keep previews and no-ops separate from milestones. Produce wave hints from the existing result, treating a clean sequential selection as a single change and giving blockers priority. Preserve the wire format of the recommendation.
- Keep command examples and guardrails close to each stage. Put the full map in onboarding and leave the generic commit skill alone.

## Risks / Trade-offs

A suggestion can go stale. Recheck evidence and authority separately before acting. Avoid extra filesystem reads or scheduling during formatting. Verify CLI output in isolated starter vaults and check packaged versions and instruction headroom.
