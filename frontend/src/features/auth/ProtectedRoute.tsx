import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { protectedRouteDestination, routeDestinationForRole } from '@/features/auth/routing';

export function ProtectedRoute() {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const destination =
    protectedRouteDestination(isAuthenticated, location.pathname) ??
    routeDestinationForRole(user?.role, location.pathname);
  return destination ? <Navigate to={destination} replace /> : <Outlet />;
}
