---
trigger: model_decision
description: Route OpenSpec requests including /openspec-delivery, /openspec-next and /release-train-supervisor
---

Use only the requested route. Require explicit adoption of each optional bundle and check project policy and phase authority before acting. Stop if the canonical file is unavailable.

| Bundle | File relative to the repository root |
| --- | --- |
| Core `openspec-development` | `skills/software-development/openspec-delivery/SKILL.md` |
| Core `openspec-development` | `skills/software-development/openspec-next/SKILL.md` |
| Core `openspec-development` | `skills/software-development/git-commit-message/SKILL.md` |
| Core `openspec-development` | `skills/software-development/capability-wireframes/SKILL.md` |
| Opt-in `autonomous-orchestration` | `skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md` |
| Opt-in `delivery-operations` | `skills/delivery-operations/release-train-supervisor/SKILL.md` |
| Opt-in `delivery-operations` | `skills/delivery-operations/wiki-delivery-sync/SKILL.md` |
| Opt-in `intent-driven-testing` | `skills/software-development/openspec-spec-as-source/SKILL.md` |
| Opt-in `intent-driven-testing` | `skills/software-development/test-driven-development/SKILL.md` |
