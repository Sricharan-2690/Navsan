import axios, { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { buildApiHeaders, getApiRuntime } from '@/shared/api/runtime';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '/api';

export const api = axios.create({
  baseURL,
  withCredentials: false,
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const runtimeHeaders = buildApiHeaders(getApiRuntime());
  const headers = AxiosHeaders.from(config.headers);
  for (const [key, value] of Object.entries(runtimeHeaders)) {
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
