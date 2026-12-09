# Engine 007 — historical reconciliation candidate
This maintenance script is not part of automated deployment. No repair is performed on installation.
Run through an isolated branch first with synthetic fixtures and verify role permissions.
The candidate scope is gv_adm_c1_2026; only correct_attempts and incorrect_attempts are repaired (the existing updated_at trigger still runs).
Use preview, validate all candidates are eligible, and authorize the exact count and fingerprint before applying with a unique run UUID. Stop activity/writers during the maintenance window. Recompute the preview after the schema is installed. The event fingerprint depends on the event schema.
Rollback requires unchanged source events and state. If anything drifts, abort and review rather than overwrite new learning progress.
Never infer historical presentation order from present-day shuffle.

## Release blockers
The proposed edge guard prevents overwriting an existing session, cross-owner replay, and duplicate-only pointer regressions. It deliberately refuses mixed retries of historical partially recorded sessions; recovery needs its own review.
The draft atomic RPC writes state, events, session and profile progression in one transaction, rejects stale state snapshots and existing session IDs, and rolls back on constraint failures. SQL fixtures exercise these properties in isolation. Full Edge integration, concurrent requests, historical mixed recovery, profile behavior and lock performance remain release gates. Do not deploy independently.
No pilot activation until atomic sync, reconciliation, migrations, authorization, and end-to-end gates pass.
