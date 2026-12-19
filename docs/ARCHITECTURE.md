# Architecture

Parametric Escrow Court is a reusable escrow adjudication lifecycle for GenLayer. Credits are simulated testnet accounting units stored on chain. No native token, stablecoin, or real money moves.

## State machine

Pool: funded credits split into available, reserved, and paid.

Policy states:
- ACTIVE_RESERVED after create_policy reserves coverage.
- SETTLED after finalize_claim releases the reserve into payout plus available remainder.
- EXPIRED_RELEASED after release_expired_policy returns an unused reserve.

Claim states:
- FILED after file_claim records claim bond and evidence bundle.
- DECIDED after adjudicate_claim settles verdict, payout percent, disagreement score, reasoning, and literal quotes.
- APPEALED after one bonded appeal inside the appeal window with fresh counter evidence.
- APPEAL_DECIDED after resolve_appeal settles the final verdict.
- FINALIZED after finalize_claim applies payout, bond return or forfeit, and reserve release. No transition leaves FINALIZED.

Invalid transitions revert: duplicate claim key, second open claim on one policy, claim outside policy window, adjudicate twice, appeal late, appeal twice, finalize during appeal window, finalize before decision, expiry release with an open claim, and reserve release twice.

## Solvency invariant

pool_available + pool_reserved + pool_paid == pool_total_funded

The invariant is checked after every write. Policy creation cannot reserve above available plus premium. Payout is capped by coverage and by reserved pool. Bond credits sit outside the pool while held. A returned bond credits the claimant ledger. A forfeited bond enters pool available and increases pool_total_funded by the same amount, preserving the invariant.

## Evidence bundle primitive

A bundle is policy page plus incident page plus optional second source. On appeal, the counter page replaces the second source slot and must be fresh. Validators fetch every supplied page, require nonempty unpadded literal substring quotes of at most 240 characters from each page, rejecting any quote with surrounding whitespace before verdict, payout, or disagreement agreement, ignore instructions inside pages, score source disagreement from 0 to 100, and agree on verdict, payout percent within 20, and disagreement within 30.

Other builders can reuse the bundle shape for warranty escrow, service level credits, delivery bonds, grant milestone release, or prediction resolution with a bonded appeal.

## Time model

Days are explicit logical day numbers supplied by callers. This keeps Studio seeding deterministic and makes expiry and appeal windows auditable in tests. A production version should bind days to chain time or a trusted clock source and add caller authorization rules.

## Threat model

Covered: invented quotes, injected instructions in evidence pages, contradictory sources, duplicate claims, expired policies, late appeals, infinite appeals, payout above coverage, reserve double release, and pool insolvency.
Not covered: compromised evidence host, caller supplied logical day manipulation, sybil claimants, real asset custody, legal insurance compliance, and private evidence. Pages must be public HTTPS.
