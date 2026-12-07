---
metadata_version: 1
artifact: design
change: readonly-review-predigest-and-runner-01m993ak2kj1tr1jsc1qn27j2h
---

## Decisions

- Resolve commit IDs once and read the digest from Git objects. This makes inventory independent of checkout line endings and local modifications. Report package counts and their 50-file threshold as review facts.
- Carry the full base and candidate in every prompt. On follow-ups, bind the prior result to an ancestor between them and highlight its findings and the incremental changes.
- Use the existing native sandbox, isolated client profile and supervised process settlement. Verify the workspace identity again after transport settles. Keep optional artifacts outside the source and Git roots.
- Decode native event streams before validating the verdict. The verdict has an exact target, one of two dispositions, structured findings and explicit coverage limitations. Dry runs use the same prompt preparation without launching a reviewer.

## Verification

Exercise Git inventory and positive and negative verdict paths with synthetic repositories and mocked reviewer processes. Run strict OpenSpec and metadata validation, the documentation, packaging and reference suites, the repository dry run and the distribution build.
