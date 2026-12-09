# Engine 012 — CI closure and safe active-exam drafts

CI for Engine 011 failed lint and three browser runs (desktop and two mobile
viewports) because the active C1 simulacro draft serialized explicit grading.
New drafts serialize only selection identity and timing evidence; correctness
is restored only when the recorded question fingerprint still matches.
Legacy grade evidence is checked in memory before migration, not overwritten.
The fingerprint detects accidental changes, not malicious tampering: the
server-side canonical validation remains essential.

Regression checks cover correct restoration, changed source rejection, legacy
grade disagreement, and the absence of grading keys in active local storage.
The browser scenario additionally exercises the approved neutral explanation
and practical example after finalizing the simulation, with mocked transport.

No production data or pilot grants are changed by this candidate. An actual
authenticated staging user and a complete green CI remain mandatory gates.

## Authenticated Edge acceptance on isolated branch

A temporary password on the pre-existing synthetic fixture enabled actual
Supabase Auth and JWT-based requests without enabling anonymous sign-in.
The first request caught a boot failure: the old corsHeaders export no longer
exists. The Edge candidate now uses buildCorsHeaders and corsPreflightResponse.
The second attempt found missing staging-only service-role SELECT grants.
The four required tables already have these grants in production; only the
isolated fixture schema was aligned.

After correction: two concurrent authenticated requests gave one HTTP 200
and one rejected write (HTTP 500); the exact retry returned 200 duplicate_only.
A forged key returned 500 and created no session. Database evidence: one valid
session, one event, and changed_from_correct preserved. Logout returned 204;
temporary fixture credentials were removed. All data was synthetic.
The concurrent rejection and canonical rejection are still generic HTTP 500
responses; they must not be interpreted as a second successful write.

## Scoped rollout

A production read-only compatibility audit found legacy/shared or unresolved
question IDs in other curricula; do not replace the global deployed sync
function. A dedicated sync-practice-session-c1 entrypoint uses the same
verified handler with an explicit C1-only and authenticated allowlist gate.
The frontend queries the same boolean RPC only for C1, routes other curricula
and unlisted C1 users to the existing endpoint and retains the queued payload
if gate verification fails. Deploy the database RPC before the frontend; keep
the allowlist empty until the scoped function and browser checks pass.
The production pilot is to contain exactly one verified C1 account selected
by the owner; never put the actual email or user ID into this public repo.
