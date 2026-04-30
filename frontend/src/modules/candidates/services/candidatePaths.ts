/**
 * Builds paths for `GET/POST /v1/candidates` relative to the Axios `baseURL`.
 * If `VITE_API_BASE_URL` / `VITE_API_URL` already ends with `/v1`, only `/candidates`
 * is appended (e.g. base `http://localhost:3000/api/v1` → `/candidates`).
 */
export function getCandidatesApiPath(candidateId?: string): string {
  const raw =
    import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '';
  const normalized = String(raw).replace(/\/$/, '');
  const root = /\/v1$/.test(normalized) ? '/candidates' : '/v1/candidates';
  return candidateId ? `${root}/${candidateId}` : root;
}
