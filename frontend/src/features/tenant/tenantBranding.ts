import type { Tenant } from '@/shared/types/domain';
import { DEFAULT_BRANDING } from '@/features/tenant/tenantResolution';

/** Applies tenant accent tokens only; structural borders use `--tb-line` from global theme. */
export function applyTenantBranding(tenant: Tenant | null) {
  const root = document.documentElement;
  const branding = tenant?.branding ?? DEFAULT_BRANDING;
  root.style.setProperty('--tb-accent', branding.primaryColor);
  root.style.setProperty('--tb-accent-hover', branding.secondaryColor || branding.primaryColor);
  root.style.setProperty('--tb-accent-soft', `color-mix(in srgb, ${branding.primaryColor} 8%, white)`);
  root.style.setProperty('--tb-accent-line', `color-mix(in srgb, ${branding.primaryColor} 30%, white)`);
}
