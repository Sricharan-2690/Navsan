/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** Alias for base URL (e.g. `http://localhost:3000/api/v1`) */
  readonly VITE_API_URL?: string;
  /** Optional static bearer for local/ngrok testing (`Authorization: Bearer …`) */
  readonly VITE_API_BEARER_TOKEN?: string;
  /** Sent as `X-Tenant-Id` when no tenant is set in context */
  readonly VITE_DEFAULT_TENANT_ID?: string;
  /** `recaptcha_token` on `POST /v1/apply` (defaults to `test_token` when unset) */
  readonly VITE_APPLY_RECAPTCHA_TOKEN?: string;
  /** Default job UUID when the apply page is not opened as `/apply/:jobId` */
  readonly VITE_APPLY_JOB_ID?: string;
}
