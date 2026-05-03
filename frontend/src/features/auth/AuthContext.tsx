import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createDevSession, type AuthSession } from '@/features/auth/authAdapter';
import { useTenant } from '@/features/tenant/TenantContext';
import type { AuthUser } from '@/shared/types/domain';
import { setApiRuntime } from '@/shared/api/runtime';

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (options?: { role?: 'recruiter' | 'super_admin' }) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const STORAGE_KEY = 'tb.v2.auth';

function readSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

function writeSession(session: AuthSession | null) {
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* session storage may be unavailable */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { tenant } = useTenant();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<AuthSession | null>(() =>
    typeof window === 'undefined' ? null : readSession(),
  );

  const login = (options?: { role?: 'recruiter' | 'super_admin' }) => {
    const isSuperAdmin = options?.role === 'super_admin';
    const next = createDevSession({
      tenantId: tenant?.id,
      token: isSuperAdmin ? 'super-test' : import.meta.env.VITE_API_BEARER_TOKEN?.trim() || 'test',
      role: options?.role,
    });
    queryClient.clear();
    setApiRuntime({ token: next.token });
    setSession(next);
    writeSession(next);
  };

  const logout = () => {
    queryClient.clear();
    setApiRuntime({ token: null });
    setSession(null);
    writeSession(null);
  };

  useEffect(() => {
    setApiRuntime({ token: session?.token ?? null });
  }, [session]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.token),
      login,
      logout,
    }),
    [login, logout, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
