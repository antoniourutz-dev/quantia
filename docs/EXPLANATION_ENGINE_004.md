# Explanation Engine 004 — C1 GV, staging only

## Implemented
- Optional per-attempt recorded answer order, engine version and source fingerprint.
- Only valid recorded snapshots matching the current question leave the client, after private practice filtering.
- Sync payload parser rejects malformed/reconstructed metadata by omitting it (does not discard the attempt).
- Additive nullable JSONB column with a four-option permutation constraint. No legacy backfill.
- Owner-only editorial pagination and approval/withdrawal RPCs with stale-review protection and review history. Canonical question fields are untouched.
- Quality administration tab for side-by-side review.

## Deployment gates (not passed)
- Database migrations have not run against production or an isolated database. SQL and permission tests are required.
- The active sync-practice-session v17 source was recovered from the deployed function. Its learning-engine/types.ts was returned empty by the source API. Obtain the authoritative type source and run Deno checks before deploying; the frontend TypeScript check does not check edge code.
- Confirm that approval inputs from all earlier lots match the original explanation fields; the RPC intentionally refuses mismatches.
- Current approved delivery still queries public.preguntas; drafts remain potentially reachable via other existing question projections. Separate editorial data from student-visible metadata before enabling pilot.
- The neutral explanation must be verified before an order is established; never use a later approval to change an in-flight session. If a previously approved explanation is withdrawn, an already shuffled attempt needs original-position mapping, not a new order. Implement version 3 and test it separately.
- Verify authentication, student/owner RLS, retry/idempotency, historical score consistency and mobile/desktop in real staging.
- No production release or migration applied. Do not deploy the recovered edge package until checks pass.
