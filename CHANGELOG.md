# Changelog

## 0.1.1

Padded quote steward fix, 19 December 2026. The previous version
checked quotes after stripping whitespace, so a padded quote could
pass even though its padded form was absent from the source page.
Leader and validators now reject any quote with surrounding space,
tab, or newline outright, before agreement checks. Quotes must be
nonempty, unpadded, at most 240 characters, and literal substrings
of the fetched pages. Added tests proving padded quotes are rejected
by leader and validator, exact quotes pass, and absent quotes fail.
Redeployed to Studio 61999 at 0x5DF56d0a1F1Aff0B86f608E885AcB6F257e1a12c and reseeded.

## 0.1.0
- Parametric escrow lifecycle with pool reserve, claim bond, evidence bundle adjudication, disagreement score, one bonded appeal, final payout or release, and solvency invariant.
- Literal quote validation by leader and validators.
- Unit tests, direct mode tests, seeded Studio lifecycle, and live dashboard demo.
