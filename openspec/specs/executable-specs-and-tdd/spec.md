---
metadata_version: 1
artifact: spec
capability: executable-specs-and-tdd
---
# Executable specifications and TDD

## Purpose

Provide opt-in portable guidance and tools for executable OpenSpec scenarios and test-driven implementation in downstream projects.

## Requirements

### Requirement: Line-preserving executable specification extraction
Both supported helper implementations SHALL synthesize executable features from OpenSpec Markdown with exactly one output line per input line and matching line numbers, while reporting malformed input instead of silently omitting executable scenarios.

#### Scenario: Fenced scenario extraction
- **WHEN** a valid source or active delta spec contains Markdown headings and fenced Gherkin steps
- **THEN** each generated feature maps headings to Gherkin structure, preserves step text and source line locations, and comments non-Gherkin lines
- **AND** JavaScript and Python produce byte-identical output

#### Scenario: Invalid structure
- **WHEN** a source contains an unclosed fence, invalid feature structure, missing or duplicate title, or a scenario whose steps would be silently omitted
- **THEN** both implementations report the affected source and line and fail

### Requirement: Delta-aware effective specifications
Both implementations SHALL compose an effective run from current specs and active change deltas while keeping superseded current requirements out of runner discovery and keeping the source Markdown unchanged.

#### Scenario: Active changes alter requirements
- **WHEN** active deltas add, modify or remove named requirements
- **THEN** added and modified scenarios execute, modified and removed current requirements do not execute or appear as skipped, and untouched requirements remain
- **AND** conflicting supersession by multiple active changes fails and missing current requirements are reported

#### Scenario: Archived changes
- **WHEN** historical deltas exist below `openspec/changes/archive/`
- **THEN** extraction and composition each independently exclude them

### Requirement: Optional and complete distribution
The distribution SHALL publish both complete versioned skill packages and their supported files, including upstream MIT attribution, in the static endpoint and a separate `intent-driven-testing` Claude marketplace bundle, without changing existing bundle selections or activating the skills.

#### Scenario: Install optional skills
- **WHEN** a user selects either package through a supported distribution route
- **THEN** its full supported content and license are present and it remains opt-in
- **AND** existing required workflow skills and bundle selections retain their meanings

#### Scenario: Unsafe or incomplete package
- **WHEN** package content contains a symlink, unsafe path, duplicate name, or unsupported hidden content
- **THEN** distribution fails rather than silently publishing an incomplete package

### Requirement: Test-driven development guidance
The test-driven-development skill SHALL describe a vertical red-green-refactor cycle, observable assertions, system-boundary collaborator substitutes, and stepwise replay of formal-model counterexamples in both delivery modes.

#### Scenario: An implementer follows a model counterexample
- **WHEN** a bounded model reports a counterexample
- **THEN** the guidance directs the implementer to replay the sequence against real code as a deterministic failing test and investigate model correspondence if behavior diverges

### Requirement: Security and synchronized guidance
The two packages SHALL pass the unmodified community security gate with the existing negative controls, and installation documentation SHALL distinguish optional packages from required workflow prerequisites.

#### Scenario: Candidate distribution is verified
- **WHEN** the complete candidate packages are scanned against the trusted baseline scanner
- **THEN** all three negative controls pass, both new packages have safe verdicts, zero findings and no community-install refusal, and no findings, severity or occurrences are added relative to baseline
- **AND** existing baseline-matching community refusals remain visible and are not represented as scanner approval
