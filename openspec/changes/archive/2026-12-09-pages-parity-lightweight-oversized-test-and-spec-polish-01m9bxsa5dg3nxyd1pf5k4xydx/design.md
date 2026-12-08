---
metadata_version: 1
artifact: design
change: pages-parity-lightweight-oversized-test-and-spec-polish-01m9bxsa5dg3nxyd1pf5k4xydx
---
## Decisions

- Export the 100 MiB cap and default the API to it. Validate the optional limit before walking the distribution and pass it to the existing guarded reader.
- Use a 16-byte limit and a 17-byte fixture to verify oversized rejection before fetching. Cover invalid limit inputs and assert the production cap.
- Copy each affected requirement in full into a `MODIFIED Requirements` delta. Preserve requirement text, scenario titles, and Markdown bullets. Keep the two advisory edits to one word each.
- Check projected integration and wiki spec sizes against 32,400 and 31,600 bytes respectively. Run the parity suite, strict OpenSpec validation, issue metadata validation, and the candidate check against the pinned base.
