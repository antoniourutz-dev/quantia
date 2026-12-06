# GOLD AI KNOWLEDGE & TUTOR 0.3 — review gate

Status: code/draft SQL only. No production migration, deployment, student grant,
API key provisioning, or inference. Global and browser switches stay OFF.

## Editorial scope
The 2026-12-06 read-only check of Oposik found the published Tema 30 manual v1.4
and three own, approved questions (9255, 9264, 9271). They test deviation of
power (48.1), impossible content (47.1.c), and missing essential requirements
(47.1.f). The candidate query pins all three revisions, the manual revision,
its body hash, the exact 3,487-character excerpt and its hash. It proposes
rotations among these three different situations; they do not have the same
knowledge-family key and measure classification/contrast, not comprehensive
mastery of articles 47–52. The source and pair approvals are explicitly false.
No source text is committed to this public repository.

In isolated staging, run the schema proposals in order (0.2 then 0.3), then
run the candidate query. An authorized reviewer must inspect the full current
manual, the original question/options, answer/explanation and both follow-up
items. Register each approved excerpt and pair privately in the corresponding
service-role-only tables with actual reviewer ID and review date. Do not mark
the candidates approved merely because the hashes match. Recheck if the source
or question revision changes. Never seed the synthetic fixture in production.

## Authorization and current main
Rebased integration on main 0f1dabd7 without overwriting guided routes, memory,
planner or the existing admin permission center. Register gold_ai disabled in
the existing kuantia feature registry; require both gold_learning and gold_ai
global and individual grants, C1 assignment, active context and pilot controls
server-side. The existing GOLD-LEARNING admin feature selector manages the new
grant after the reviewed schema is applied. Do not use the earlier JWT flag.
The UI appears only within a guided GOLD correction; server-side eligibility
also accepts otherwise valid completed C1 practice attempts for authorized
students. Retention uses its own review records; it does not yet change the
adaptive daily planner or mastery metrics.

## Learner flow
- The existing guided GOLD post-test correction gets an optional tutor after a wrong,
  synced, non-simulation own C1 question and after viewing the usual explanation.
- A no-cost probe resolves the learner-owned attempt and approved pair.
  A deliberate click generates a bounded alternative explanation, contrast
  (when supported), recall cue, and self-explanation prompt. The reflection is
  private and not scored; the pupil then answers a distinct audited item.
- The API records a billed request before displaying a lesson; a saved lesson
  can be recovered without new inference. All source/target revisions are pinned.
- The follow-up dialog does not supply the answer key or explanation until
  the server scores the selected option. Logged prior exposure is snapshotted;
  no claim of novelty or mastery is made. It is an independent self-study
  check, not an exam proctor. The result is separate from the official score.
- Both immediate outcomes schedule a different retrieval item after seven
  days (168 hours). The existing GOLD coach provides an on-demand check for
  pending or due reviews. No AI call is required for either evaluation.
- Failure, missing sources, revocation, stale content, budget or unsynced session
  leave the established learning flow intact.

## Release gate
Use an isolated database with synthetic users and questions; run the schema
and authorization, lifecycle, replay, due-date, revision and concurrency tests.
Run TypeScript, unit/UI and existing integration tests; test a real completed
session sync and the actual OpenAI model only after the user configures a
dedicated secret and price/budget guard. Browser flag VITE_GOLD_AI_PILOT_UI and
server flag GOLD_AI_ENABLED must remain unset until release readiness.

The active-simulation check is enforced for stored sessions and supported local
drafts on the current browser. Cross-device unsynced local simulations are not
server-observable; that limitation must be addressed before stronger
anti-assistance guarantees. The current model citation validation confirms an
exact quote, not legal correctness. Do an independent audit of model outputs
and a privacy/rights review before any real learner receives them.
