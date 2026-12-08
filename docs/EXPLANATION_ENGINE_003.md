# Explanation Engine 003 — publication pilot and answer presentation

Scope: Administrativo C1 Gobierno Vasco (gv_adm_c1_2026).

## Editorial review

Canonical question text, option identities, answer key and original explanation are never changed by this process.

Store editorial drafts in `public.preguntas.audit_metadata.qa_aleatoriedad_004`. Review each item against the applicable primary legal source. Check the stem, all four options, correct option and explanation; record article-specific URLs and the review date. Examples are hypothetical teaching aids, not additional legal authority. Reject or hold any ambiguous, outdated or unsupported item.

Approval must be an explicit, per-item decision with an identified review origin. The 50-item pilot uses assisted self-review (`review_kind: assistant_self_review_with_primary_sources`); this is not independent human legal review. Do not equate approval with deployment.

Before promoting a draft, check both the canonical MD5 and the editorial JSON against the values inspected by the reviewer, and update conditionally by id, curriculum and draft status. Abort the batch on mismatches. Keep the approved canonical snapshot (stem, four options, answer key, original and editorial explanations), exact editorial snapshot, reviewer, date, and source evidence. Re-query after writing and verify counts and snapshots. Editing content or canonical data invalidates the previously approved snapshot. Return the item to draft and re-review rather than silently updating approval evidence. To withdraw, set status to draft or rejected; the existing presentation parser will no longer return the enrichment. A separately authorized publication gate is needed for release.

As of 2026-12-08 the pilot is batch 004-C1GV-07 (50 approvals, 300 other drafts). No question text or answer key was edited. Approval occurred in guarded SQL; an editorial administration UI is not part of this change.

## Session presentation

- Record version, provenance and option-ID permutation per question before a new session.
- Keep the same seed namespace for compatible questions; v2 uses the hardened eligibility detector.
- Persist in simulacro attempts/drafts and GOLD practice drafts; include the snapshot in the completed-session UI payload.
- Preserve canonical IDs and original annotation indices. Never change grading to depend on display letters.
- If a legacy session has no recorded snapshot, reconstruct using the old eligibility rules and seed when available; label the result as reconstructed. Without a seed, use canonical order.
- Source mismatch or invalid presentation: use canonical order and warn; do not discard selected answers merely because presentation data is invalid.
- Keep official, unscored and audit-flagged questions in canonical order.
- The lightweight fingerprint detects accidental edits; it is not cryptographic or a security control.
- The original explanation retains its text and marks. When options are moved, show the canonical-to-displayed letter mapping.

## Remaining release gates

1. Merge dependent PRs only after CI and explicit approval. Test real authenticated desktop and mobile flows against the approved pilot.
2. Enforce approved-only delivery at the data boundary. The existing metadata field may be returned by other question reads, so the component's approval filter does not provide draft confidentiality. Preserve restrictive RLS.
3. Persist versioned presentation on the server through a separately reviewed migration and the session sync contract. Historical records without saved order are not recoverable with certainty; do not fabricate historical permutations.
4. Integrate the validated neutral explanation into shuffle eligibility before session creation. Current new-session eligibility still checks the original explanation; a pilot approval by itself does not make an originally protected question shuffleable.
5. Provide an editorial queue, explicit approval/withdrawal controls and an independent reviewer where needed. Keep audit history and rollback capability.
