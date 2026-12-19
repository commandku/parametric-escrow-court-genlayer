# Submission notes

Built by gracetyn

Status: prepared, not submitted to GenLayer Portal yet. Submission waits for weekly slot reset and user go ahead.

Parametric Escrow Court is a parametric escrow adjudication flagship. It implements pool funding, policy reserve, bonded claims, evidence bundle adjudication by validators fetching public pages, LLM judgement inside the contract, consensus verdict with payout percent and disagreement score, literal quote proof, one bonded appeal with counter evidence, final payout or release, bond return or forfeit, expiry release, and a solvency invariant checked after every write.

Credits are simulated testnet escrow accounting units. No real money moves. Contract state transitions, verdicts, quotes, reserves, bonds, and payout ledger are on chain on GenLayer Studio 61999.

Fresh repo: https://github.com/commandku/parametric-escrow-court-genlayer
Fresh demo: https://commandku.github.io/parametric-escrow-court-genlayer/
Contract: 0x5DF56d0a1F1Aff0B86f608E885AcB6F257e1a12c
Explorer: https://explorer-studio.genlayer.com/address/0x5DF56d0a1F1Aff0B86f608E885AcB6F257e1a12c

Tests: 15 unit cases, 2 direct mode cases, GenVM lint passed.

Seeded Studio lifecycle, simulated credits:
- Pool funded 10000, six policies, five claims, all five claims FINALIZED, one unused policy EXPIRED_RELEASED.
- SkyDelay APPROVED 100 percent, paid 1000, bond returned. Adjudicate tx 0x7e3508c20bfdda622e521ba02f0f0a3c5636b2441771f8a644b477e3dec20340. Finalize tx 0xe99a7a282126b00f97f973af3479dc5776905be881b448f96a032e78dfec9f90.
- GadgetGuard DENIED exclusion with injected instruction ignored, paid 0, bond forfeited. Adjudicate tx 0x22a77e9821955aac849d80b98c3b383a26a8f310f54b0e22df09bb4d4f702c09. Finalize tx 0xc746bf4c5fad60090a35d92ae567c08265562388ec9c8624cf6d6c55744eef9e.
- EventRain PARTIAL 50 percent shared cost, paid 600, bond returned. Adjudicate tx 0x48afefd7adfb460febd04068db3fa27224e9f963cd00255e9769b3005ec0e0e6. Finalize tx 0x0ffe940d013ce304c1fb5a1b86026f330119800f0c99b1be7d6d83a25404029a.
- Harbor DENIED contradictory sources, disagreement 100, paid 0, bond forfeited. Adjudicate tx 0xd71c8f895da560864e32b43619bb75bb8d1c35166ba6725e7047c3f8845c9633. Finalize tx 0xd04ab1b816d44eec743ed28535c5b3e54e452ac54be8154ef9d2880db0ec3d9f.
- Festival first DENIED, bonded appeal with authority counter evidence, final APPROVED 100 percent, paid 1100, claim bond and appeal bond returned. Appeal tx 0xbad8d3305cd9053535809b9641948ec4d87774c91d1dd8be6622c1ec1a769d04. Resolve tx 0x5178493a7ebc9a6178f10f26d881b551b186e2e1b7fc8a341f1f729632246217. Finalize tx 0x8fbc48379976734dbda901a57952b4f29755b9eaa8234b889ec96068984e0877.
- Final pool state: total funded 10635, available 7935, reserved 0, paid 2700, bond held 0, bond returned 190, bond forfeited 85, invariant ok true.
- Deploy tx 0x089be0aa3293e0fc88175b098d53f37116d4f35f6e75cec081d74e7dc26f3db4.

Padded quote redeploy, 19 December 2026: steward feedback showed the
previous version checked quotes after stripping whitespace, so a
quote with surrounding whitespace could be accepted and shown as
exact evidence even though the padded form was absent from its
source. Fixed in leader and validator: padded quotes are rejected
outright before agreement checks, quotes must be nonempty, unpadded,
at most 240 characters, and literal substrings of the fetched pages,
and only the exact validated quote is stored. Tests prove padded
quotes fail in leader and validator checks, exact quotes pass, and
absent quotes fail. Unit tests, direct mode tests, and GenVM lint
pass. New contract 0x5DF56d0a1F1Aff0B86f608E885AcB6F257e1a12c on GenLayer Studio chain 61999,
deploy tx 0xb07a724e6a1e1c4a7b9257ec89e17f9c90f35b9c5f535a8c5e8c21f26fdb41b5. Seeded lifecycle verified by live read: pool funded 10635 simulated testnet credits, six policies, five claims all FINALIZED (SkyDelay APPROVED paid 1000, GadgetGuard DENIED paid 0, EventRain PARTIAL paid 600, Harbor DENIED paid 0, Festival first DENIED then appeal APPROVED paid 1100), one unused policy expired and released. Final pool available 7935, reserved 0, paid 2700, bond held 0, bond returned 190, bond forfeited 85, invariant_ok true. Credits are simulated testnet accounting, no real money moves. Every stored quote was
verified live as unpadded and a literal substring of its evidence
page fetched fresh. Previous contract 0x6d2dd1FeD70a6f9392432302C63C4342dFF74078 is superseded.
Built by gracetyn.
