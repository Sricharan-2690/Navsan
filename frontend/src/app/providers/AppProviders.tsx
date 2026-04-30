import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { type ReactNode, useState } from 'react';
import axios from 'axios';
import { AuthProvider } from '@/context/AuthContext';
import { TenantProvider } from '@/context/TenantContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ApiInterceptors } from '@/app/providers/ApiInterceptors';
import { TenantBrandingResync } from '@/app/providers/TenantBrandingResync';

/** One retry for GET on network/5xx; no retry for typical 4xx client errors. */
function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (axios.isAxiosError(error)) {
    const s = error.response?.status;
    if (s != null && s >= 400 && s < 500) return false;
  }
  return true;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            /** GET: retry network/server errors; skip retry on most 4xx */
            retry: shouldRetryQuery,
            refetchOnWindowFocus: false,
          },
          mutations: {
            /** POST/PATCH/DELETE: fail fast, surface errors to UI */
            retry: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <TenantProvider>
          <ThemeProvider>
            <TenantBrandingResync />
            <AuthProvider>
              <ApiInterceptors />
              {children}
            </AuthProvider>
          </ThemeProvider>
        </TenantProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
