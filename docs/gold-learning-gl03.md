# GOLD-LEARNING GL-03 — Intelligent Study Priority

Status: experimental, not wired to the live coach. No schema, statistics, content, historical answer or production changes.

## Policy and integration contract

Use the existing C1 coach's authenticated, curriculum-scoped, deduplicated scored history and authorized theory question snapshot. Intersect by stable question ID with explicitly approved, shared, current-version family metadata. The caller must enforce curriculum, visibility, editorial release allowlist, current GOLD-MAP version and reservations; no private or assessment data should be exposed. Practical cases remain atomic and are planned by the existing coach. Partial links, reserved questions, assessment material and case questions do not enter this theoretical priority pool.

1. `classifyIvapSignal` accepts existing editorial candidate metadata: direct-rule candidate, thematic candidate, IVAP release provenance, unknown. No historical counts are treated as frequency, probability or exam weight. A candidate is not a verified historical mapping.
2. `buildGoldStudyPriority` reuses `buildGoldFamilyEvidence` and `buildC1MasteryMission` to derive family actions from existing activity. Family signal is the strongest candidate among eligible members. Select an independent unanswered variant when appropriate, not a second known equivalent. Distinct question IDs alone do not prove psychometric independence.
3. `rankGoldCandidates` ranks repair, confirmation, then ordinary retention in the review lane. Every third available slot is reserved for discovery if both lanes have material. Within the same reason, compare historical candidate signal, then last answered time, then stable IDs. Unknown remains eligible. These are pilot policy choices, not validated exam probabilities or official weights.
4. Defer a family with any scored answer on the current local day. Return at most one candidate per family, never exceed budget or pad an exhausted pool. The returned manual anchor is optional and must be validated by the caller against the current published manual before navigation.
5. The existing coach retains its case budget, reading and fallback behavior. GL-04 must explicitly distinguish the experimental queue from the normal full-curriculum fallback and protect the experimental exclusion rules. An unavailable or stale snapshot must not be interpreted as no learning history. No new score or persistent mastery state.

## Limitations and gates

- Historical rule candidates still require semantic and current-scope reconciliation; lack of a candidate must not be interpreted as unexaminable. Official scope and objective-level relevance must be joined only after verified mapping.
- Missing cognitive operation is unknown, not recognition. No transfer or exam-readiness claim follows from this module.
- Existing C1 readiness excludes items with repeated spaced success; GL-04 must design and test a long-term family retention policy rather than silently declare those families mastered forever.
- The one-in-three discovery policy and whole-family same-day deferral are conservative defaults to test. Monitor unknown-signal coverage, overdue retention and topic starvation; no fixed official weights or validated effect size.
- Treat old reservations and newer GOLD metadata together; inspect legacy regulatory flags before an item is eligible. A reserved assessment stays outside the training route.
- The module was checked in isolation with TypeScript strict compilation and equivalent Node assertion scenarios against the existing dependency functions. Full repository Vitest, CI, authenticated snapshot/RLS and real UI workflow remain acceptance gates for GL-04.
