import axios, {
  AxiosHeaders,
  type AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios';

/**
 * API origin + prefix (no trailing slash). Examples:
 * - `/api` → requests like `/api/v1/candidates` (Vite proxy to backend)
 * - `http://localhost:3000/api` → same, direct
 * - `http://localhost:3000/api/v1` → use paths `/candidates` only (see candidateService)
 */
const baseURL =
  import.meta.env.VITE_API_BASE_URL ??
  import.meta.env.VITE_API_URL ??
  'https://satchel-uncommon-quicken.ngrok-free.dev';

// x-tenant-id is injected per-request from auth context (see ApiInterceptors).
// Don't bake it in here — that's the bug the security review caught: a literal
// fallback would route a logged-out request to the wrong tenant DB.
const sharedHeaders = {
  'ngrok-skip-browser-warning': 'true',
} as const;

/** JSON APIs — default `Content-Type: application/json` (do not use for `FormData`). */
export const api = axios.create({
  baseURL,
  headers: {
    ...sharedHeaders,
    'Content-Type': 'application/json',
  },
  withCredentials: false,
});

/**
 * Multipart uploads only. No default JSON `Content-Type`, so `FormData` is not run through
 * Axios’s JSON `transformRequest` path (which would stringify files and break `/v1/apply`).
 */
export const multipartApi = axios.create({
  baseURL,
  headers: { ...sharedHeaders },
  withCredentials: false,
});

/**
 * If anything posts `FormData` on `api` by mistake, strip JSON content-type so the browser
 * sets multipart boundaries.
 */
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    const headers = AxiosHeaders.from(config.headers);
    headers.delete('Content-Type');
    config.headers = headers;
  }
  return config;
});

export function applyAuthHeader(
  config: InternalAxiosRequestConfig,
  token: string | null,
): InternalAxiosRequestConfig {
  const bearer =
    token?.trim() ||
    import.meta.env.VITE_API_BEARER_TOKEN?.trim() ||
    (import.meta.env.DEV ? 'test' : '');
  if (bearer) {
    config.headers.Authorization = `Bearer ${bearer}`;
  }
  return config;
}

export function applyTenantHeader(
  config: InternalAxiosRequestConfig,
  tenantId: string | null,
): InternalAxiosRequestConfig {
  // Don't synthesize a tenant ID. If the caller doesn't have one resolved
  // (no auth context, no env override), let the request go without the
  // header — the API's tenant middleware will reject it. Defaulting to
  // a literal tenant slug here would silently route requests across the
  // wrong tenant DB, which is worse than a 401.
  const resolved = tenantId?.trim();
  if (!resolved) return config;
  if (config.headers && typeof config.headers.set === 'function') {
    config.headers.set('x-tenant-id', resolved);
  } else {
    config.headers['x-tenant-id'] = resolved;
  }
  return config;
}

export function isAxiosError(error: unknown): error is AxiosError {
  return axios.isAxiosError(error);
}
