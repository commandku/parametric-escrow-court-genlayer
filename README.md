# Parametric Escrow Court

Built by gracetyn

Parametric Escrow Court is a GenLayer flagship for escrow claims that need real world judgement. A pool reserves coverage for a policy. A claimant posts a simulated claim bond and an evidence bundle. Validators fetch the policy page, incident page, and optional second source. An LLM inside the contract applies trigger, threshold, shared cost, and exclusions. Consensus settles APPROVED, DENIED, or PARTIAL with payout percent, disagreement score, reasoning, and literal quotes. One bonded appeal with fresh counter evidence can overturn the first decision. Finalization pays simulated credits, returns or forfeits bonds, and releases the reserve while preserving solvency.

Credits are simulated testnet escrow accounting units stored on chain. No native token, stablecoin, or real money moves. The consequence is real contract state: reserve, bond, verdict, appeal, payout ledger, forfeit, and release transitions cannot be skipped or repeated.

## Steward checklist

- Demo: https://commandku.github.io/parametric-escrow-court-genlayer/
- Contract: 0x5DF56d0a1F1Aff0B86f608E885AcB6F257e1a12c
- Explorer: https://explorer-studio.genlayer.com/address/0x5DF56d0a1F1Aff0B86f608E885AcB6F257e1a12c
- Network: GenLayer Studio 61999
- Architecture: docs/ARCHITECTURE.md
- Examples: examples/example_lifecycle.md
- Submission notes: SUBMISSION_NOTES.md
- Seeded data: testnet lifecycle examples seeded by the builder wallet, labeled seeded in the demo. Evidence fixtures are in examples/fixtures.
- Real data boundary: contract state, verdicts, quotes, bonds, reserves, and payout ledger are on chain. Credit units are simulated. Logical days are explicit caller supplied day numbers for deterministic Studio seeding.

## Lifecycle

| Step | State | Proof stored |
|---|---|---|
| Fund pool | available credits increase | pool totals |
| Create policy | ACTIVE_RESERVED | trigger, threshold, shared cost, exclusions, coverage, premium, expiry, appeal window |
| File claim | FILED | claim key, bond held, evidence bundle URLs |
| Adjudicate | DECIDED | verdict, payout percent, disagreement score, reasoning, literal quotes |
| Appeal once | APPEALED | appeal bond held, fresh counter evidence URL |
| Resolve appeal | APPEAL_DECIDED | final verdict, appeal reasoning, counter quote |
| Finalize | FINALIZED | payout amount, bond outcome, appeal bond outcome, reserve release |
| Expire unused policy | EXPIRED_RELEASED | reserve returned to available |

## Solvency invariant

pool_available + pool_reserved + pool_paid == pool_total_funded

Policy creation cannot reserve above available plus premium. Payout is capped by coverage and reserved pool. Forfeited bonds enter the pool and increase total funded by the same amount. The invariant is checked after every write and exposed in get_state.

## Adversarial suite

Seeded or tested cases cover injected evidence instructions, contradictory sources, duplicate claim key, expired policy, ambiguous criteria, exclusion, partial shared cost, appeal overturn, appeal denied, late appeal, double appeal, finalize during appeal window, and reserve double release.

## Reusable primitive

The evidence bundle primitive is policy page plus incident page plus optional second source, with literal quote validation, disagreement scoring, bonded appeal, and final accounting. Other builders can reuse it for warranty escrow, service level credits, delivery bonds, grant milestone release, or prediction resolution.

## Tests

Unit tests, 15 cases:

    python3 tests/test_escrow_court.py

Direct mode tests, 2 cases:

    pytest tests/direct/test_escrow_court_direct.py -v

GenVM lint:

    genvm-lint check parametric_escrow_court.py

## Quote validation

Steward review on 19 December 2026 found a padded quote flaw in the
previous version: quotes were checked after stripping whitespace, so a
quote with surrounding space, tab, or newline could be accepted even
though that padded form is not a literal substring of its source page.
That is fixed and redeployed. The leader now rejects any quote whose
original form differs from its stripped form. policy_quote, incident_quote, second_quote, and appeal counter quote must be
nonempty, at most 240 characters, unpadded, and literal substrings of
the corresponding fetched policy, incident, second source, and counter evidence pages, with no truncation. Every
validator independently refetches the pages and applies the same
unpadded literal check before verdict or payout agreement. Only the
exact validated quote is stored and displayed. Padded quotes are
rejected outright, never normalized. Local proof:
`python3 tests/test_escrow_court.py`.

## Known limits

Public HTTPS evidence only. Logical day numbers are caller supplied in this Studio version. Simulated credits are not assets. No legal insurance claim is made. A production version needs chain time binding, caller authorization, asset custody design, and compliance review.
