# APRENDIZAJE-02.2 / 02.3 — Knowledge map, pilot T30

Verified 2026-12-07 using read-only queries against the existing GOLD editorial schema. This is a documentary coverage audit, not a new legal audit or a release authorization.

## Canonical model

- Reuse `private.gold_knowledge_map` for source rules, anchors, exact published version and SHA.
- Reuse `private.gold_knowledge_objectives` for atomic objectives, with normative/doctrinal/cross-reference provenance.
- Reuse `private.gold_scope_audit` for the syllabus boundary. Candidate scope and pending individual review must not be presented as approved scope.
- Reuse `public.preguntas.audit_metadata.gold_families_v1` for question-to-rule/family and explicit objective links. A complete primary objective is recorded in `objective_ids`; a facet in `objective_partial_links`. Narrative secondary links are not promoted to complete links by inference.
- Never count distractors, matching article numbers, family membership or repeated responses as complete objective evidence without an explicit editorial link. A family is not an objective. Preserve original IDs, answers and history.
- Keep case memberships intact. The theory classification in this audit is not permission to serve a question: runtime eligibility and reserved assessment exclusions are separate.

## T30 snapshot

Manual v1.4, published 2026-12-01; version ID `a40a92bf-59e0-4411-98ee-63b2c3d27715`, SHA-256 `b0f96ff29ccf73988cb44dff7bac74e3689d681c53569d9772a7ebe6f6757b34`.
GOLD-MAP-0.5.0 / GOLD-SCOPE-0.5.0; family release GOLD-FAMILIES-T30-0.1.0, staged.

76/76 rules match exact source blocks and anchors. 161 objectives (132 normative, 19 doctrinal, 10 cross-references); 151 nuclear candidates and 10 cross-references, all pending individual scope review. 102 approved shared questions, 98 distinct recorded families, 98 direct rule links, 1 partial and 3 unresolved. Eight case-linked items. 97 explicit objective-link rows; zero orphan links and zero mismatched complete primary rule links.

| Objective coverage | All 102 | Theory-classified only |
|---|---:|---:|
| Complete | 54 | 51 |
| Partial only | 23 | 22 |
| No explicit recorded link | 84 | 88 |

Only one objective has complete links to at least two distinct theory-classified families. This does not establish independent transfer. Four redundancy candidates are recorded in the existing metadata.

Priority: resolve documentary gaps, review candidate scope, then create variations for objectives without adequate coverage rather than duplicate existing items.

## Reproduce

Run [audit-knowledge-map.sql](../scripts/audit-knowledge-map.sql) in an authorized SQL editor. Change curriculum, topic and map/scope versions in the params CTE. This returns all objective rows with sources, scope status and coverage counts; no user records or question texts. Do not expose the private tables via a student API.

The same query was also run for T01: 27/27 rules verified, 244 objectives, 234 approved shared questions. 226 questions have current-source family metadata but none has the explicit objective_ids array. This is a legacy metadata-contract gap, not evidence that the bank contains no questions on those objectives. Review and migrate classification before comparing topic-level coverage.

No DB writes, bank edits, migrations, frontend changes or production activation were performed.
