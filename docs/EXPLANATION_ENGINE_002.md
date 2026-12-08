# Explanation Engine 002 — Administrativo C1 GV

Status: development branch, not enabled in production. Depends on QA-ALEATORIEDAD 002 (PR #93). No changes to canonical questions, answer IDs, shuffle rules, score calculation, or stored attempts.

## Data contract

Drafts are kept in `public.preguntas.audit_metadata.qa_aleatoriedad_004`.
The UI queries only shared, approved C1 questions with an editorial status of `approved`, and refuses to display a record unless:

- the original question is a canonical four-option question with a known answer and no official or audited-incident marker;
- the source ID, text, option identities/text, key and original explanation match the active question;
- `approval.approved_by`, `approval.approved_at` and the matching `canonical_revision_md5` exist;
- `approval.canonical_snapshot` is the array of exact DB values, in this order:
  `pregunta, opcion_a, opcion_b, opcion_c, opcion_d, respuesta_correcta, explicacion, explicacion_editorial`;
- `approval.editorial_snapshot` is an object containing each of the following keys, with the exact current JSON value (or null for an absent field):
  `explanation_neutral, conceptual_clarification, practical_example, diagram, calculation, source_reference, source_urls, source_url`.

An authorized editorial workflow must explicitly approve an individually verified record and capture both snapshots in a single transaction guarded by the expected canonical revision. A later source or editorial change invalidates display. The client never grants approval. The metadata is not a confidential storage boundary: existing broad question selects can include the audit_metadata column. Before production, evaluate a private editorial store and approved-only projection if draft confidentiality is required. Do not relax RLS.

## Presentation

`QuestionExplanation` is shared by TestInterface (after answer, outside in-progress exam simulation), PostTestStats (review), and GOLD AI mistake review (on opening its explanation). On-demand lookup uses the existing Supabase client; aborted or failed requests keep the original. The original explanation and existing highlight offsets are preserved in an expandable block. Optional sections render only when populated. Legacy sequence data uses discrete visual nodes because some stored schemas express comparisons rather than temporal order. Source links are restricted to HTTPS BOE/Euskadi domains; no HTML from metadata is evaluated. Spanish content has ES/EU interface labels, not machine-translated text.

## Verification before merge

Run the new parser, API and UI tests, all production regression tests, TypeScript build and real-account browser checks (student, administrator, official question, offline, question switch, resumed session and simulacro). Current 300 draft records must remain undisplayed. Validate sources individually, fix links, and prepare a controlled editorial approval workflow. Persist answer presentation order/version before releasing the dependent shuffle fix: previous sessions must not silently change order. No production deployment until those gates are satisfied.
