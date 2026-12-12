---
metadata_version: 1
artifact: design
change: check-candidate-class-field-asi-and-for-await-fixtures-01m9kxnmng0hhdrrrszjdeb14z
---

## Class-field boundaries

When checking a possible method head after a line break, exclude expression
keywords from field terminators. A keyword used as a property name can still
end the field. Keep the existing delimiter and postfix operator handling.

## Fixtures

Assert the complete callback range for named and async function expressions
in multiline class fields. Check exact packaged-script sink locations for
the field initializer, for-await object methods, and all four relational
operators. The tokenizer presents `<` and `>` directly before the object
brace and presents `=` there for `<=` and `>=`. Exercise both spellings of
member access before a quiet block, including uses in synthetic loop-head
inputs that reach the scanner's member-access guard.
