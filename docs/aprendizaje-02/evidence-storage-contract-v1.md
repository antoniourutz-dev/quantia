# APRENDIZAJE-02.7A/B — Private pedagogical evidence storage v1

Date: 2026-12-07. Migration applied to the shared Oposik Supabase project; no collection or user-facing feature enabled.

## Existing history remains authoritative for existing test features

Audit snapshot: 72,891 rows in public.user_question_activity (71,021 test, 923 question-bank, 903 mistake-review, 44 study); 70,201 answered. This is a count of rows, not unique questions, learners or proof of mastery. Client-synchronized activity is owner-scoped but mutable under its existing RLS; it is not authoritative evidence of novelty or unaided first responses. No historical backfill and no changes to this table, existing bank, test marks or current GOLD views.

## Three private tables

| Table | Responsibility |
|---|---|
| gold_pedagogical_attempts_v1 | Future server-issued context: owner, curriculum/session/question IDs, objective and map/scope/source versions, item revision, reviewed global independence key, operation, purpose, issue and expiry times. |
| gold_pedagogical_events_v1 | Minimal observations: event UUID, owner/context, kind and surface, optional issued attempt, canonical selected option for answers, optional manual version/anchor or legacy correlation, client-reported time distinct from server receipt time. |
| gold_pedagogical_receipts_v1 | Future server-validated first-answer record linked to the exact owner, issued attempt and server-observed first answer; correctness, assistance, novelty, policy version and optional retention anchor. |

No question text, answer key, chat transcript, IP, device fingerprint or personal notes are stored. No direct table privileges for anon/authenticated/service_role; RLS enabled and forced, no access policies, no new RPCs, no Realtime publication. Owner is postgres. Account deletion cascades via auth.users. Snapshot IDs deliberately do not introduce new foreign-key dependencies on editorial content or existing activity; the future server adapter must validate their current authorization and provenance. The tables are dormant; no API writer is enabled.

## Client contract

[goldPedagogicalEvents.mjs](../../src/lib/goldPedagogicalEvents.mjs) and its declaration specify a bounded batch of at most 100 observations, strictly allowlisted fields, UUID v4 retry identity and canonical option IDs. Unknown or forged trust fields are rejected, exact duplicates within a batch are collapsed and contradictory UUID payloads rejected. Only the server can derive user/curriculum and observation origin/time. The DTO validator is not an authorization boundary.

For future ingestion: authenticate caller and recheck active owner, entitlement, current GOLD flag and curriculum/session membership; validate question/attempt/manual access including exclusions, validate size and rate limits; do not accept client supplied owner, key, correctness, purpose, server timestamps, assistance/novelty/gap claims or objective equivalence. Inserting a new UUID is append-only; on retry compare canonical payload against the original and reject conflicting reuse, never update past evidence. Client-reported events may conservatively indicate exposure/assistance, never establish their absence. Unknown history remains unknown, including historic users and offline gaps. Legacy correlation is not proof and no historical record is upgraded automatically.

## Future server receipt and projection to APRENDIZAJE-02.6

Issue attempt before delivery; resolve current approved primary objective, source and item revision, canonical reviewed global equivalence group, permitted mode, expiry and authorization. Record actual server-observed first response, compute correctness against the authorized canonical key, validate chronological and owner relationships. Recheck current source and exclusions on projection. Scope candidates, secondary/partial/staged links and protected assessment/case items do not feed the initial theory reducer.

Join receipt to issued attempt and first-answer event for questionId, sessionId, sourceVersionId, revisionId, purpose and server-observed answeredAt. The confirmed/firstResponse flags are derived only from a successfully validated receipt, never supplied by the browser. The retention anchor is a reference to a prior receipt of the same owner; before certifying a gap, also check same objective/version, independent item, earlier successful unaided retrieval, real elapsed time and no intervening observable exposure. The SQL FK alone does NOT establish those conditions. Expiry is stored but must be enforced by server logic. Merely storing a row in the receipt table does not prove mastery or honesty.

No guarantee of knowing external study or all past exposures. Where delivery or history coverage is incomplete, do not claim verified_unseen or no assistance. Do not rely on absence of browser telemetry as evidence that no help occurred. Transfer and retention should remain disabled until a trustworthy issuance/answer path and coverage rules exist.

## Verification

Migration version 20261207123624, kuantia_gold_pedagogical_evidence_storage_v1. Before applying: DDL exercised in a rollback transaction, checked no access grants or publication, then ran 15 constraint scenarios against identical temporary fixture tables using synthetic user identities instead of touching auth.users. Preview rollback confirmed. After applying: 3 real private tables, 0 rows each, 55 constraints, 15 valid indexes, RLS + FORCE on all, zero direct grants to the three application roles and no realtime publication. Fingerprints of public.user_question_activity, public.preguntas, public.gold_pilot_access_v1 and public.gold_training_questions_v1 unchanged (columns, constraints, ACL/RLS, policies, noninternal triggers, view definition). Security advisor: informational RLS enabled without policies is intentional for dormant storage; four other warnings on the shared project (extension in public, authenticated security-definer execution, leaked password protection and MFA) not addressed or attributed to this migration. No whole-project security certification.

12 DTO test scenarios / 64 assertions passed using an isolated V8 harness on the retrieved implementation. Full Vitest/TypeScript/browser regression and latency measurement remain pending. No UI deployment or main merge.

## Retention and rollback

Before enabling collection, approve retention/purge and privacy policy with explicit treatment of linked receipts/anchors and a minimal durable exposure summary if raw observations are purged; if history is incomplete, downgrade novelty to unknown. Do not silently delete anchors and keep a verified gap. Account deletion cascade verified with synthetic users. No automatic purge job or policy configured here. For rollback while dormant, first verify all three tables are empty, no writer/dependent objects exist, and obtain approval for a separate migration dropping receipts, events and attempts in dependency order; never use CASCADE on a live populated schema. If any data exists, disable writers and plan a preservation/export before destructive changes.
