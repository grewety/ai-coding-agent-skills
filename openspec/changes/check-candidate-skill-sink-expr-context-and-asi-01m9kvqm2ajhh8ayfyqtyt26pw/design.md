---
metadata_version: 1
artifact: design
change: check-candidate-skill-sink-expr-context-and-asi-01m9kvqm2ajhh8ayfyqtyt26pw
---

## Approach

Extend the existing delimiter tracking to recognize object literals after
spread and relational operators. The shared tokenizer emits spread as three
dot tokens and emits the final `=` of `<=` and `>=` separately. Treat `of` as
an expression prefix within a loop header so an identifier named `of` can
still precede a statement block elsewhere.

Within class bodies, consider a line break after a token that can end a field
when locating the next method head. Allow quoted, computed, and keyword keys
to use the same boundary. A bare computed key follows an uninitialized field
in the fixture. The initialized-field case uses an `async` computed method
because a bare `[` can continue the initializer as property access.

Method bodies retain their statement-block context. The existing parameter
binding and sink checks continue to produce the packaged-script diagnostics.

## Verification

Extend the existing packaged-script fixture with exact warning locations and
quiet cases for control flow inside object and class methods. Run the selected
test shard, both OpenSpec validators, the distribution build, and the candidate
gate against `origin/main`.
