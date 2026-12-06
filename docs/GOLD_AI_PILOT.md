# GOLD-LEARNING AI — Pilot 0.1

## Scope and status

First increment: individual entitlement management in the existing student detail screen.
The feature is denied by default (only an explicit `app_metadata.gold_ai_enabled === true` grants eligibility).
The owner can grant/revoke it; delegated users.manage is insufficient for this paid capability.
Restricted question-bank viewers, anonymous and banned users cannot receive an enabled entitlement.
No AI calls, secret provisioning, automatic recharge, database migrations, or production access are introduced by this increment.

## Contract for the next implementation

- Every inference request must validate the current authenticated user server-side, fetch fresh trusted entitlement (never rely on client flags or stale JWT app_metadata), verify the current C1 assignment and permitted study mode; deny in simulations.
- Global feature switch off by default; separate owner grant per learner. Initial opposition: Administrativo C1. Revocation blocks subsequent calls. No alternate direct API route.
- Server-only OpenAI API credentials, project-specific, no keys in Vite variables or repository. Keep model identifiers configurable, verify actual availability/pricing. No billing via an unrelated provider.
- Initial pilot budget USD 4 total; transactional reservation of maximum request cost, reconciliation with billed usage, bounded input/output and retries, per-learner limits, fail closed on missing budget or credentials. An unknown usage outcome must retain its reservation for reconciliation. No automatic top-ups.
- Context from the authenticated learner's existing, completed question attempt and versioned, approved legal sources; never trust submitted answer keys or source text. Preserve official question and key. If sources are missing, use the existing audited explanation instead. Treat source text as data, not instructions.
- First intervention: after correction, "Explícamelo de otra manera", only when requested. A short alternate explanation, distinction or example, linked to the source. No unrestricted chat or unvalidated question generation.
- Follow-up: select a distinct existing audited item without AI assistance, then schedule a later retrieval check. Store consent/usage, source revision, intervention and outcome with user-scoped access. Assess delayed retention and unseen-question net score per minute. Standard study continues on all failures.
- Before enabling paid requests: CI and security tests; verify account/project and budget, sources, permission grant/revoke, no calls in simulation or when quota is exhausted, and a real end-to-end pilot under owner control.

## Deployment

Deploy only after review/CI. The frontend treats a missing entitlement field from an older admin-users function as unavailable. Until the inference service and budget guard exist, granting the permission does not turn on the tutor.
