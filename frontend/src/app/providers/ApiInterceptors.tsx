import { useEffect, useRef } from 'react';
import type { InternalAxiosRequestConfig } from 'axios';
import { useAuth } from '@/context/AuthContext';
import { useTenant } from '@/context/TenantContext';
import { api, applyAuthHeader, applyTenantHeader, multipartApi } from '@/services/api';

/**
 * Registers a single request interceptor so Axios always reads the latest auth + tenant.
 */
const defaultTenantIdFromEnv =
  import.meta.env.VITE_DEFAULT_TENANT_ID?.trim() || null;

export function ApiInterceptors() {
  const { token } = useAuth();
  const { tenant } = useTenant();
  const tokenRef = useRef(token);
  const tenantIdRef = useRef(
    tenant?.id ?? defaultTenantIdFromEnv ?? null,
  );

  tokenRef.current = token;
  tenantIdRef.current = tenant?.id ?? defaultTenantIdFromEnv ?? null;

  useEffect(() => {
    const attachAuth = (config: InternalAxiosRequestConfig) => {
      applyAuthHeader(config, tokenRef.current);
      applyTenantHeader(config, tenantIdRef.current);
      return config;
    };
    const idApi = api.interceptors.request.use(attachAuth);
    const idMultipart = multipartApi.interceptors.request.use(attachAuth);
    return () => {
      api.interceptors.request.eject(idApi);
      multipartApi.interceptors.request.eject(idMultipart);
    };
  }, []);

  return null;
}
