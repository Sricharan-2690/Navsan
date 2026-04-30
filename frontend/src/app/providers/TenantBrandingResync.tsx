import { useEffect } from 'react';
import {
  applyBrandingToDocument,
  DEFAULT_BRANDING,
  useTenant,
} from '@/context/TenantContext';
import { useTheme } from '@/context/ThemeContext';

/** Re-applies tenant primary soft-fill when light/dark toggles (inline soft alpha differs). */
export function TenantBrandingResync() {
  const { tenant } = useTenant();
  const { effectiveTheme } = useTheme();

  useEffect(() => {
    applyBrandingToDocument(tenant?.branding ?? DEFAULT_BRANDING);
  }, [tenant, effectiveTheme]);

  return null;
}
