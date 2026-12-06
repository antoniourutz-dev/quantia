# GOLD AI CORE 0.2 — pre-activation review

## Scope
Server-side prototype for post-session, contextual explanations in C1; no free chat, new exam questions, changes to answer keys, auto-planning, or general availability. The existing owner-managed feature registry supplies both GOLD-LEARNING and GOLD-LEARNING AI grants; neither alone activates inference. An attempt must already be recorded, incorrect, in a completed non-simulation session. An active unfinished simulation blocks access.

Live read-only inventory (2026-12-06): 2,721 approved shared C1 questions with explanations and legal references; 2,048 own, 673 academy. All 34 topics have a published manual. 2,280 questions have a section key. Only own questions enter this pilot; independently reviewed excerpts have not been seeded. No actual learner or copyrighted course text is committed.

## Files
- gold-ai/core.ts: fail-closed orchestration, bounded prompt, strict output and literal quote check, conservative usage.
- gold-ai/index.ts: Supabase Auth + fresh grant and assignment, direct Responses API using a server secret, no retries.
- gold-ai-pilot-schema.sql: proposed service-role-only tables and RPCs. NOT a migration or production change.
- goldAiCore.test.ts: unit-level mock tests. SQL concurrency, API integration, end-to-end UI and regulatory/privacy review are separate acceptance gates.

## Cost
Official model and API docs checked 2026-12-06:
https://developers.openai.com/api/docs/models/gpt-6-luna
https://developers.openai.com/api/reference/resources/responses/methods/create
https://developers.openai.com/api/docs/guides/structured-outputs
Use gpt-6-luna only for the first pilot, configured explicitly, with short text, no hosted tools and store:false. The provider may retain abuse-monitoring data under its account terms; store:false alone is not zero retention. Verify eligibility, account data controls, model access, current pricing and privacy notice before any real learner request.
At current standard rates ($0.10 input/$0.50 output per million), 3,000 input + 800 output tokens is $0.0007, excluding any cache write premium/tax. The DB holds $0.65 per in-flight request against a $4 total pilot ceiling (full context bound plus bounded output and conservative tariff margin) and settles a conservative token estimate; unknown usage stays reserved. The hold is not a debit at OpenAI. The local ceiling is not a guarantee of provider invoices if pricing/model/tier changes; use a dedicated API project and reconcile provider usage. Never raise limits or enable auto-recharge automatically. No provider call has been made by this change.

## Before activating
1. Run existing CI and targeted unit tests; review authorization and the SQL in isolated staging. Generate a real migration via CLI only after DB/RLS and concurrent reservation tests; check grants and advisors.
2. Confirm correct deployment project and trusted model access, configure GOLD_AI_OPENAI_KEY using protected secret settings (not VITE variables or chat); leave GOLD_AI_ENABLED unset until acceptance. Keep database global switch false.
3. Review and register exact, short excerpts against current published manual versions and approved question revisions. No automatic approval or third-party academy sources.
4. Add a post-session tutor UI in the existing correction flow; keep all regular study working without AI. Show attribution from server metadata, not model links. A correct quotation is NOT proof that the explanation is legally correct; audit generated outputs before exposing to real learners.
5. Connect follow-up to a distinct existing approved question, track exposure and delayed retrieval without assistance. Evaluate net score improvement per study minute, not use counts. Do not mark AI output as approved bank content.
6. Verify all real gates (owner grant/revoke, unauthorized and restricted user, active simulation, exhausted budget, duplicate attempt, source revision changed, unknown provider usage, timeouts), and reconcile cost in the dedicated OpenAI project. Only then enable the pilot for the chosen student.
