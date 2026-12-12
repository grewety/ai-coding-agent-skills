---
metadata_version: 1
artifact: design
change: spec-semantic-lint-w104-r1-and-win-bash-ci-fix-01m9mqtb737dj1jrg17f4bfae6
---

## Decisions

Keep exact scenario matches first. When a comment edit leaves multiple possible matches in either document, report the original heading. Leave absent headings to the existing dropped-scenario check.

Scan preamble markup after excluding indented code at the start or after a blank line. Consume preformatted HTML as a unit alongside inline code and comments so examples cannot supply an approval.

On Windows, derive the Bash executable from Git's installation and pass its absolute path directly to Node. Keep bare Bash on other platforms.

## Risks

Nonstandard Git layouts may lack both expected executables. Fail with the reported Git path so the installation can be diagnosed without falling back to WSL.
