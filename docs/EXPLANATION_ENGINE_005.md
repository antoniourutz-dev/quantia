# Explanation Engine 005 — staging only

## Editorial
- 50 new proposed enrichment records prepared locally, not uploaded to GitHub. 47 are proposed for approval; 3 need further review (7344 ambiguous wording, 7264 glossary reference, 5893 supplementary regional regulation).
- Three prior lot 06 records (7463, 7471, 7493) are proposed for approval in a local review proposal after comparing the Estatuto articles 2 and 5.
- Proposed approvals are assistant self-review against primary sources, not independent human legal review. No database update succeeded; the write was rejected by the safety reviewer. Do not retry without explicit authorization. All 50 new records remain offline proposals.
- No question-bank content is included in this remote commit.

## Engine
- Version 3 order preflight is limited to fresh ordinary C1 sessions of up to 100 questions. RPC unavailable, timeout or empty pilot grant falls back to original v2 behavior.
- Approved explanations only unlock questions whose stem and every alternative have no order dependency. Canonical source fingerprint and answer identity are unchanged. Valid order is frozen before the test mounts; subsequent withdrawal can fall back to original-letter mapping.
- Private editorial table and owner-only RPCs; student RPC checks opposition entitlement, pilot allowlist, approved status, canonical and editorial snapshots. Empty allowlist by default.
- Type-only declarations reconstructed from deployed learning-engine consumers; pure engine checks pass. This does not constitute Deno edge runtime or production sync validation.

## Gates
- 185 production-regression tests passed; 79 targeted tests passed (overlapping suites); application tsc and isolated pure engine tsc passed.
- Production remains unchanged. Execute migrations on isolated DB and test SQL/RLS, owner review, unauthorized users, withdrawal, retry and historical scoring. No pilot users granted yet. Do not deploy until complete.
- The recovered sync function uses a snake_case database state cast to a camelCase engine type; this preexisting issue needs independent audit before deployment. No scoring algorithm altered here.
- User approval explicitly required for the proposed production metadata insert/approval. No production question or assessment modified.
