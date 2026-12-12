---
metadata_version: 1
artifact: design
change: check-candidate-skill-sink-keyword-and-computed-methods-01m9krhv7pqy67dfhdkyesx17w
---

## Approach

Use the shared tokenizer to track nested object, class, and statement bodies
when the packaged-script scanner includes method declarations. Match the opening
bracket of a computed key before checking its property position. Apply the same
property-position check to quoted and keyword keys, including heads with method
modifiers. Only a parameter list followed by a body becomes a method range.

Reuse the existing parameter binding, sink matching, and added-line reporting.
Those checks keep the packaged-script warning focused on added calls that pass a
method parameter directly as the filesystem path.

## Verification

Extend the existing end-to-end fixture to assert exact warning locations.
Exercise control statements after opening braces, semicolons, and closing braces
within statement blocks, including nested blocks and class static blocks. Run
the selected test shard, both OpenSpec validators, the distribution build, and the
candidate gate against `origin/main`.
