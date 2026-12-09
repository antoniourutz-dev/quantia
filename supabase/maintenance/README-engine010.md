# Engine 010 — integrated release candidate (not authorized for merge yet)

The candidate consolidates Engine 005–009 and the latest main mobile changes.
No production writes are part of this candidate. The existing 100 approvals
remain subject to all publication predicates and an initially empty allowlist.

## Release sequence and stop conditions

1. Build and regression tests on the integrated branch. Require CI and browser
   tests including test, results/history, official exams and another curriculum.
2. On a disposable representative staging database, install recorded-order and
   editorial migrations, verify no canonical-field changes and confirm private
   content is accessible only through authorized RPCs. The metadata relocation
   is explicitly limited to C1 GV.
3. Before deploying the new sync edge function, install the atomic RPC in staging.
   Verify its schema, grants, PostgREST exposure, real authenticated calls,
   retry/concurrency behavior and compatibility for every supported curriculum.
   Independently verify submitted question IDs, canonical keys, user scope,
   and score; consistency between two client-supplied values is insufficient.
   Check parity of all persisted event fields, including changed_from_correct.
   Do not deploy the candidate sync function while these gates are unresolved.
4. Recompute the historical preview during a maintenance window: 183 candidates
   and 9 exclusions were identified in the earlier audit; these are not a
   guaranteed future count. Use the selective reconciliation script with the
   current fingerprint and a unique run UUID, verify backup and rollback, and
   leave anomalous sessions unchanged. Never recalculate existing grades.
5. Activate approved content only after all gates pass, for expressly selected
   C1 GV pilot accounts. Verify the approved/withdrawn/official/out-of-scope
   cases in browser test and history, plus legacy unknown presentation.
   Roll back by removing pilot grants; do not remove original questions or scores.

The maintenance SQL scripts are deliberately not installed by a front-end
deployment. Do not merge this draft merely to activate the editorial pilot;
the sync dependency must be released in the correct order.
