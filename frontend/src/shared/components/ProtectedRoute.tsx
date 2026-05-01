import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

/**
 * Gates the recruiter route subtree. Unauthenticated users land on /login;
 * we capture the intended path in location state so login can bounce back.
 *
 * The current login is a stub — real Microsoft Entra External ID OIDC PKCE
 * flow lands in a follow-up PR. This route gate is structural so the wiring
 * is in place when Entra ships.
 */
export function ProtectedRoute() {
  const { token } = useAuth();
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
