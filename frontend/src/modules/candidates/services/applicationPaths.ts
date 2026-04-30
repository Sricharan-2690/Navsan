/**
 * Builds paths for `GET /v1/applications/:id` relative to the Axios `baseURL`.
 * Mirrors {@link getCandidatesApiPath} so a base URL ending in `/v1` still works.
 */
export function getApplicationsApiPath(applicationId: string): string {
  const raw =
    import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '';
  const normalized = String(raw).replace(/\/$/, '');
  const root = /\/v1$/.test(normalized) ? '/applications' : '/v1/applications';
  return `${root}/${applicationId}`;
}
