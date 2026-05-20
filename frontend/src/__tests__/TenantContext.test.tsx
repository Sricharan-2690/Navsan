// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { TenantProvider, useTenant } from '@/features/tenant/TenantContext';
import { publicApi } from '@/shared/api/publicClient';
import React from 'react';
import * as tenantResolution from '@/features/tenant/tenantResolution';

vi.mock('@/shared/api/publicClient', () => ({
  publicApi: {
    get: vi.fn()
  }
}));

describe('TenantContext dynamic hydration', () => {
  beforeEach(() => {
    vi.spyOn(tenantResolution, 'resolveTenantId').mockReturnValue('test-tenant');
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches and merges branding dynamically on mount', async () => {
    const mockBrandingResponse = {
      data: {
        branding: {
          website_url: 'https://dynamictenant.com',
          linkedin_url: 'https://linkedin.com/company/dynamic'
        }
      }
    };
    
    (publicApi.get as any).mockResolvedValueOnce(mockBrandingResponse);

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <TenantProvider>{children}</TenantProvider>
    );

    const { result } = renderHook(() => useTenant(), { wrapper });

    // Initial state (statically resolved from resolveTenantId)
    expect(result.current.tenant?.id).toBe('test-tenant');
    expect(result.current.tenant?.branding.websiteUrl).toBeUndefined();

    // Wait for the async useEffect to resolve and update state
    await waitFor(() => {
      // Ensure the snake_case API response was properly normalized into camelCase
      expect(result.current.tenant?.branding.websiteUrl).toBe('https://dynamictenant.com');
      expect(result.current.tenant?.branding.linkedinUrl).toBe('https://linkedin.com/company/dynamic');
    });

    expect(publicApi.get).toHaveBeenCalledWith('/v1/tenant/branding');
  });
});
