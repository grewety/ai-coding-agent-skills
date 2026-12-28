# Offline skill-doctor

From the wiki package or a managed vault, run the following with a local repository directory.

```sh
node scripts/wiki.mjs skill-doctor --repo /work/example --since 14 --json
node scripts/wiki.mjs skill-doctor --repo /work/example --project example --dry-run --report /scratch/reports
```

The command runs without vault selection, subprocesses, network requests or installation changes. It never edits skills, agent instructions or pitfalls. Use trusted local filesystems and private scratch parents. Keep the trees stable during collection. Filesystem checks cannot ensure isolation from a concurrent hostile writer or detect remote mounts.

## Inputs and coverage

- `--repo` defaults to the current directory. Use canonical paths without symlinks or parent traversal. Events need an exact absolute repo or cwd match, or a project matching the repo basename when no path is present. With `--project`, require that exact project and reject conflicting paths. Codex session metadata can supply context.
- `--since` takes positive whole days, default 14. Before reading, count logs with mtime before the window as filtered. This assumes mtime is at least as recent as the last event. Restored or backdated files may hide recent activity. Read remaining logs newest first by mtime, breaking ties by path in ascending order. Use ISO timestamps with time zone. Missing timestamps use file mtime and increment mtimeFallbacks. Invalid, stale and future events are skipped.
- `--claude-dir`, `--codex-dir` and `--agy-dir` replace the respective home-relative roots `.claude/projects`, `.codex/sessions` and `.gemini/antigravity-cli/brain`. Select all three and `--skills-dir` for fixture isolation.
- Inventory reads SKILL.md under repository skills, .agents/skills, .claude/skills, .codex/skills and .gemini/skills, in that order. `--include-global-skills` adds the four hidden locations under home. `--skills-dir` replaces the entire inventory. Trim skill labels. Equal frontmatter names (directory name if absent or blank) share usage and retain separate file measurements.
- A leading UTF-8 BOM is stripped from inventory, limits and transcript files. Supported UTF-8 logs include Claude JSONL message content with Skill and Bash tool_use and tool_result, Codex session_meta and response_item function calls and outputs, and agy JSON arrays, objects, events wrappers, JSONL or text (.txt or .log) with whitespace-separated key=value fields. An example text record is `project=example type=skill skill=review`. Other event types include turn, command, retry, rework, error, revert, procedure_step and verification. Use skill fields or explicit Skill call inputs. Link command results by call ID in the same session or file. Unattributed activity stays unassigned. Unrecognized or binary formats cannot establish success.
- Each root allows 10,000 entries, depth 12, 8 MiB per file, 64 MiB total and 50,000 log records. Blank lines cost no records. Each additional message part costs one record. File, byte, entry and record limits increment both skipped and budgetExhausted and make coverage partial. Skip deeper branches and count unreadable branches as errors while continuing with siblings. Skip symbolic links and reject redirected roots. Missing or unsupported evidence is unavailable, read failures are unreadable and mixed coverage is partial. Check skipped, errors and unassigned counts before interpreting results.

## Reading the report

The default Markdown report contains the same advisory data as `--json`. Skill ordinals follow sorted inventory traversal then first attributed use. Inventory evidence identifies root and file by ordinal. Transcript IDs give harness, session, file and one-based record. No transcript excerpts, source labels, usernames, paths or exception details are copied. This minimizes exposure without claiming universal secret detection. Counts and activity patterns may still be sensitive.

- **efficiency** counts invocations and reports turns, steps and retry or rework markers per invocation. At least 0.5 retries per invocation suggests a prerequisite and retry rule.
- **quality** counts error and revert markers and divides failed commands by observed commands. At least 25% suggests documenting prerequisites and recovery. Missing results do not prove success.
- **procedureCompliance** divides verification and procedure-step counts separately by the same set of applicable observable markers. Count each attributed command, explicit verification and procedure step once in the denominator. Commands containing test, validate, verify, lint or check count as inferred verification. Ratios range from zero to one and are unavailable with no applicable markers. Expected steps remain unknown. A session with unassigned commands or verification makes verification coverage unknown for each skill invoked there and suppresses missing-check advice. Otherwise an invocation without observable verification suggests adding a check. These signals cannot prove compliance or semantic quality.
- **verbosityBloat** measures UTF-8 bytes, Unicode code points, physical lines and ATX heading lines. Exceeding any limit suggests extracting examples. Positive integer skillMdMaxBytes, skillMdMaxCharacters, skillMdMaxLines and skillMdMaxHeadings in repository scripts/limits.json override defaults of 24,000, 20,000, 500 and 60 respectively.

## Private outputs

Without output flags only stdout receives the report. `--report <dir>` and `--emit-observations <dir>` each create a fresh private subdirectory with a Markdown report or draft suggestions for manual review. Use separate scratch space outside Git worktrees and unrelated by ancestry to the repository and input roots. No overwrite. POSIX modes are 0700 and 0600. On Windows choose a parent with private inherited permissions. `--dry-run` validates destinations without creating anything. Drafts grant no authority to edit or publish.
