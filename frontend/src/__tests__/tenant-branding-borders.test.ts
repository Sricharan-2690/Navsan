// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { applyTenantBranding } from '@/features/tenant/tenantBranding';
import { tenantFromId } from '@/features/tenant/tenantResolution';
import type { Tenant } from '@/shared/types/domain';

const DEFAULT_LINE = '#e7e5e0';

describe('tenant branding borders', () => {
  beforeEach(() => {
    const root = document.documentElement;
    root.style.setProperty('--tb-line', DEFAULT_LINE);
    root.style.removeProperty('--tb-accent');
    root.style.removeProperty('--tb-accent-hover');
    root.style.removeProperty('--tb-accent-soft');
    root.style.removeProperty('--tb-accent-line');
  });

  it('updates accent tokens when tenant colors are applied', () => {
    const tenant: Tenant = {
      ...tenantFromId('acme'),
      branding: { primaryColor: '#ffffff', secondaryColor: '#f5f5f5' },
    };

    applyTenantBranding(tenant);

    const root = document.documentElement;
    expect(root.style.getPropertyValue('--tb-accent')).toBe('#ffffff');
    expect(root.style.getPropertyValue('--tb-accent-hover')).toBe('#f5f5f5');
    expect(root.style.getPropertyValue('--tb-accent-soft')).toContain('color-mix');
    expect(root.style.getPropertyValue('--tb-accent-line')).toContain('color-mix');
  });

  it('does not override the default border line token for white tenant accents', () => {
    const tenant: Tenant = {
      ...tenantFromId('acme'),
      branding: { primaryColor: '#ffffff', secondaryColor: '#ffffff' },
    };

    applyTenantBranding(tenant);

    expect(document.documentElement.style.getPropertyValue('--tb-line')).toBe(DEFAULT_LINE);
  });
});
