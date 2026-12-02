# Kuantia Audio — staging candidate

Phase 1: a persistent, authenticated audio player integrated with the study library and reader. Audio does not count as subject mastery.

## Deployment sequence
1. Do not merge this branch or apply its migration to production yet.
2. Use a separate test Supabase project/branch (requires approval if billable), with the existing study/auth schema and authorized test users. A GitHub/Vercel preview alone is not database isolation.
3. Create a private bucket named kuantia-audio (50 MiB limit). Upload the verified five M4A files and compare bytes/hash to the clean originals. Apply the migration and then scripts/seed-study-audio.sql against that test project only.
4. Configure the Vercel preview for the test project. Run npm ci, npm run lint, npm test, npm run build and existing end-to-end tests.
5. Check authenticated assigned user vs unassigned/restricted/anonymous: catalogue, storage signed URL, progress for own user only; verify expired links and sign-out. Verify audio seeks, rate, queue, pause, reload, local persistence, cloud progress, mobile Safari/Android and browser media controls. Check the existing tests/reader for regressions.
6. Only after these checks approve a production rollout. No service key in frontend. Do not publish the bucket.

## Editorial workflow
Technical file names: ASCII lower-case, hyphens, two-digit episode, version suffix. Existing five objects retain their current keys. Titles remain correctly accented in UI. Publication/administration for additional episodes and recommendations from question mistakes are next increments; the initial catalogue is seeded by a trusted administrator and is read-only for learners. Signed URLs are valid for one hour and can be renewed on error. Browser background playback depends on OS. Audio progress is separate from study document progress.

## Rollback
Keep production untouched. To disable the test feature, use the previous deployment/branch; do not delete uploaded objects. If eventually deployed, unpublish catalogue entries or revoke audio access policy without changing other study tables. Signed URLs already issued may continue to work until expiry.
