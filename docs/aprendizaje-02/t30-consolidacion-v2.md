# APRENDIZAJE-02.5 — T30 consolidation
Fecha 2026-12-07. Manual publicado 1.4 / GOLD-MAP-0.5.0 / GOLD-SCOPE-0.5.0.

## A — Applied, staged
Three complete secondary links were transcribed from the existing explicit editorial notes into `audit_metadata.gold_families_v1.objective_secondary_full_links` for questions 7604, 7995 (case only) and 9253. The preflight compared all 102 previous hashes, exact manual version, objective IDs and existing notes. Update returned three rows. Postflight: 102/102 original hashes preserved after removing only the new field. All keys, stems, options, explanations and pre-existing GOLD fields preserved. No production activation; primary links unchanged. [Guarded SQL](t30-secondary-links-stage.sql) is a historical one-shot operation: do not rerun without preparing a new snapshot.

## B–D — Drafts
[Coverage variants](t30-coverage-variants-v1.json): 33 new draft items for distinct objectives (19 partial gaps, 5 invalidity, 9 Basque notification). Together with the previous 11 drafts this is 44. Five items strengthened in self-review. Of 22 nuclear partial-only objectives, 19 have a new targeted draft, one (R044-K01) has a complete candidate in the previous batch, two remain on hold (R027-K02/R031-K02); R031-K01 remains on hold as well. The existing reserves 7579, 7601, 7642, 7645 are not formally closed by this work.
Basque references: [BOPV decree](https://www.euskadi.eus/bopv2/datos/2023/06/2303141a.pdf), arts. 88–89 (text p.57–59; visual check p.57 succeeded, p.58–59 screenshots failed), [L3/2022](https://www.boe.es/buscar/act.php?id=BOE-A-2022-8833) art. 72.4–5, and [LPAC](https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565). Doctrinal items follow published manual; no full independent audit of IVAP doctrine or case law.

## E — Verified coverage
| Measure | Count |
|---|---:|
| Approved shared bank T30 | 102 |
| Complete primary objectives | 54 |
| Including staged full secondary | 57 |
| Projection including 44 drafts' explicit complete candidates | 94 |
| Nuclear candidate objectives | 151 |
| Whole topic objectives incl. remissions | 161 |
| Exact normalized duplicate stem pairs vs 2721 approved shared C1 questions | 0 |

[Coverage reconciliation](t30-coverage-reconciliation-v1.json) distinguishes real and projected. [Diversity matrix](t30-diversity-matrix-v1.json) lists all 151 nuclear candidates with primary/secondary/partial/draft links and cognitive operations. In actual theory, 51 objectives have one recorded complete operation, none has two; 100 have none. In the conditional projection, 61 have none, 88 one, one two, one four. A single item or operation is not mastery. Lexical similarity screen against 102 T30 items is not semantic duplicate clearance; no independent approval of the drafts, scope or publication. No new questions imported. No student-facing changes deployed.
