## ADDED Requirements

### Requirement: Publish human and machine documentation alongside packages

The distribution SHALL build a linked 21-page documentation collection covering environment setup, installation, all nine skills across four bundles, independent review, wiki supervision and repository storage choices. It SHALL preserve package and installer bytes and support minimal fixtures without documentation.

#### Scenario: Reader follows a nested guide

- **WHEN** a reader opens the documentation from the project landing page
- **THEN** collapsible navigation identifies the current page and links resolve below the project prefix to valid pages and heading IDs
- **AND** the guide offers a table of contents, a raw Markdown copy, theme controls and code copying with readable content without JavaScript

#### Scenario: Contributor selects a foreign fork

- **WHEN** a reader follows the zero-footprint guide
- **THEN** the instructions keep planning and wiki metadata outside the fork, select the external store explicitly and verify both repository revisions during recap

#### Scenario: Repeatable safe output

- **WHEN** the same source is built twice with markup and fenced code in Markdown
- **THEN** output bytes match, raw HTML and unsafe destinations cannot execute and scripts and styles are local
- **AND** llms.txt lists each title, summary and project-prefixed HTML and Markdown URL

#### Scenario: Invalid documentation source

- **WHEN** a documentation source contains a symlink, an unsafe path or an unresolved internal page or fragment
- **THEN** the build rejects it before replacing the previous distribution

#### Scenario: Distribution compatibility and parity

- **WHEN** equivalent package inputs are built with and without documentation
- **THEN** endpoint files, download archives, installers and checksum inventories match byte for byte
- **AND** parity verification detects missing or changed documentation files and an incomplete documentation entry point and index pair
