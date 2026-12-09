import { createPracticeSyncHandler } from '../_shared/syncPracticeHandler.ts';
Deno.serve(createPracticeSyncHandler(true));
