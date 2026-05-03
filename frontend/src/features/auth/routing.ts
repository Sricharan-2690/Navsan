export function protectedRouteDestination(isAuthenticated: boolean, currentPath: string): string | null {
  if (isAuthenticated) return null;
  return `/login?from=${encodeURIComponent(currentPath || '/jobs')}`;
}

export type LoginRole = 'recruiter' | 'super_admin';

export function loginDestinationForRole(role: LoginRole, requestedPath: string): string {
  if (role === 'super_admin') {
    if (requestedPath.startsWith('/platform') || requestedPath === '/settings/account') return requestedPath;
    return '/platform/tenants';
  }

  if (requestedPath.startsWith('/platform')) return '/jobs';
  return requestedPath || '/jobs';
}

export function routeDestinationForRole(role: string | undefined, currentPath: string): string | null {
  if (currentPath.startsWith('/platform') && role !== 'super_admin') return '/jobs';
  return null;
}
