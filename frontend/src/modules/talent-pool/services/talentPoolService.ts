import { api } from '@/services/api';

/** Optional aggregate endpoint when the API exposes a combined talent-pool summary. */
export async function fetchTalentPoolSummary(): Promise<{
  openJobs: number;
  candidates: number;
}> {
  const { data } = await api.get<{ openJobs: number; candidates: number }>(
    '/hiring-manager/talent-pool/summary',
  );
  return data;
}
