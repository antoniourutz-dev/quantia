# APRENDIZAJE-02.6 — Objective evidence policy 0.1.0

## Purpose
Assess an atomic objective, not question count, family popularity or predicted exam score. Reuse GOLD-LEARNING and GOLD-MEMORY for existing prioritization and review scheduling; this reducer does not replace them or change production scoring. No weighted mastery total.

## Input and authorization contract
- Owner-scoped, complete, confirmed server evidence and current authorized question snapshot. The existing ScoredActivity only provides questionId, sessionId, answeredAt and isCorrect; it cannot certify exposure history, hints, first response or version at the time of the attempt. Do not invent these fields or promote legacy answers.
- Objective must be individually approved for scope. Only approved primary full links with current source and item revision, reviewed global independence key, authorized eligibility and explicit false reserve/case/assessment flags enter the reducer. Duplicate IDs fail closed. Staged secondary links, partial links, unapproved drafts and protected cases or assessments do not enter.
- Future server adapter needs stable objective ID, manual/source version, item revision, independent-equivalence key, confirmed first scored response, assistance state, verified first exposure of the entire equivalent unit (including preview, solution, tutor or other mode), session, purpose and retention anchor. Do not infer novelty from absence of a scored answer. Unknown history remains unknown. Client claims cannot certify novelty, assistance or timing.
- A server-issued probe purpose must precede the item exposure; do not relabel old practice as transfer. For retention, verified gap only refers to observable platform study/exposure; external study is unknowable. Validate the server anchor and no intervening observable exposure. The reducer itself is pure, not an authorization boundary.

## Dimensions and provisional decision rules
| Dimension | Source operation | Initial evidence | Supported evidence |
|---|---|---|---|
| Recognition | reconocimiento | one first unaided, verified unseen independent unit | two such units in different sessions and moments |
| Understanding | comprension | same policy | same policy |
| Discrimination | contraste | same policy | same policy |
| Transfer | aplicacion + server-issued transfer probe | one novel unaided probe after independent correct retrieval in another earlier session | two distinct successful qualifying probes in separate sessions/moments |
| Retention | server-issued retention probe, any reviewed operation | one novel unaided probe at least 7 elapsed days after verified independent anchor | two distinct successful qualifying probes in separate sessions, one with at least 14 elapsed days |

Application practice is separately reported as a diagnostic, not transfer. Same item or equivalence group cannot manufacture new proof. A later error reopens evidence for that unit; assisted corrections do not clear it. A known unaided correction may clear the difficulty, but cannot create new novelty proof. A separate objective caution identifies unresolved mistakes; a strong dimension cannot cancel another weak one. No evidence is not failure.

States: not_assessable (no eligible material or no independent probe pool), unobserved (material but no qualifying observation), practice_only (observed without independent proof), initial_evidence, needs_review, supported. Supported is provisional observed evidence, not certified mastery. 7/14-day milestones reuse GOLD memory intervals; thresholds are engineering defaults for the pilot, not calibrated psychometric estimates. Review scheduling remains GOLD-MEMORY (1/3/7/14/30 days).

## Pilot baseline and monitoring
From the versioned T30 diversity matrix: 151 nuclear candidates; actual primary theory coverage 51 with one cognitive operation and 100 with none, zero with two or more. Draft-inclusive projection: 61 with none, 88 one, one two, one four. This describes available content, not measured learner performance. Candidate scope and draft links cannot feed the new reducer.

Primary indicators for the pilot:
1. First-exposure unaided success: correct qualifying probes / all qualifying first-exposure probes, by dimension; display count, and null for zero denominator. Do not mix repeat attempts or candidates.
2. Transfer confirmation: objectives with supported transfer / approved in-scope objectives with authorized transfer material; also display unassessable objectives separately. Never silently shrink the curricular denominator.
3. Delayed retention: correct qualifying retention probes / qualifying probes at each verified interval (7, 14, 30 days), with denominator and exposure caveat.
Guardrails: protected data never exposed; count of evidence accepted with unknown novelty or invalid version must be zero; report availability/coverage alongside results. No target pass rates until observed pilot distributions and reliability review. No claims of actual learner results today.

## Verification and release
Pure reducer in src/lib/goldObjectiveEvidence.mjs, typed declaration in .d.mts, 27 test scenarios in .test.mjs (58 assertions passed in isolated execution of the fetched implementation and test callbacks). Full Vitest/TypeScript/browser regression and integration remain pending. Test script includes the new test file. No database or production changes in this phase.

Before enabling a user-facing pilot: review scope and question drafts, define server-authorized objective projection, capture exposure and feedback/assistance events from all relevant surfaces, protect assessment content, validate identity/version and owner isolation, shadow-run and calibrate, then add UI under existing GOLD feature gating. Do not use the historical T30 draft files as a live item pool.
