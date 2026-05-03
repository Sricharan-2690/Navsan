import type { AuthUser } from '@/shared/types/domain';

export type AuthSession = {
  token: string;
  user: AuthUser;
};

export function createDevSession(options?: { tenantId?: string | null; token?: string; role?: string }): AuthSession {
  const tenantId = options?.tenantId || 'local';
  const role = options?.role || (options?.token === 'super-test' ? 'super_admin' : 'recruiter');
  return {
    token: options?.token || 'test',
    user: {
      id: role === 'super_admin' ? 'dev-super-admin' : 'dev-recruiter',
      email: role === 'super_admin' ? 'platform.admin@talentbridge.local' : `recruiter@${tenantId}.example`,
      name: role === 'super_admin' ? 'Platform Admin' : 'Dev Recruiter',
      role,
    },
  };
}
