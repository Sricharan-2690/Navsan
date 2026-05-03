import axios, { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { getApiRuntime } from '@/shared/api/runtime';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '/api';

export const publicApi = axios.create({
  baseURL,
  withCredentials: false,
});

export function buildPublicApiHeaders(tenantId: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'ngrok-skip-browser-warning': 'true',
  };
  const safeTenant = tenantId?.trim();
  if (safeTenant) headers['x-tenant-id'] = safeTenant;
  return headers;
}

publicApi.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const headers = AxiosHeaders.from(config.headers);
  for (const [key, value] of Object.entries(buildPublicApiHeaders(getApiRuntime().tenantId))) {
    headers.set(key, value);
  }
  if (config.data instanceof FormData) {
    headers.delete('Content-Type');
  } else if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  config.headers = headers;
  return config;
});
