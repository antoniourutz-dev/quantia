gold-ai beta — deployment record (2026-12-06)

- Production schema migration 20261206082835 applied via Supabase MCP after isolated synthetic PostgreSQL tests passed (workflow 47628004715).
- 5 private RLS tables; anon/authenticated have no direct CRUD. 12 RPCs; no anon/authenticated execution and no security definer. The security advisor INFO for missing RLS policies on these 5 tables is intentional: server-only service role, deny all client access.
- Both DB global pilot switch and gold_ai registry flag remain false; zero grants, zero requests. USD 4 total local ceiling, 10 daily requests per authorized learner.
- Source links and pairs are not approved or seeded. Admin selection, real provider credentials/model verification and output audit, UI/runtime flags, and actual learner E2E are still required.
- Historical practice_sessions.finished_at is NOT NULL; cross-device unsynced or active simulations cannot be reliably detected from this table. The current checks cover completed stored mode and local drafts, not a server-observable active simulation guarantee.
- The migration file is the exact applied schema (outer transaction wrappers removed for the MCP migration); it is not a second migration to re-run manually.
