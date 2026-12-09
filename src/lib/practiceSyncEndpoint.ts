// Only the explicitly enabled C1 account can use the separate atomic endpoint.
// Fail closed on an unavailable gate; the existing sync queue retains attempts.
export async function resolvePracticeSyncEndpoint(
  curriculum: string,
  readPilot: () => PromiseLike<{data:unknown;error:unknown}>,
): Promise<'sync-practice-session' | 'sync-practice-session-c1'> {
  if (curriculum !== 'gv_adm_c1_2026') return 'sync-practice-session';
  const {data,error} = await readPilot();
  if (error || typeof data !== 'boolean') throw new Error('No se pudo verificar el acceso al piloto.');
  return data ? 'sync-practice-session-c1' : 'sync-practice-session';
}
