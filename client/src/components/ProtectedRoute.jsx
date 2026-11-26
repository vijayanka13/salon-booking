import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui';

/**
 * Redirects to /login when logged out (remembering where the user was going).
 * With `roles`, users without the role are sent home instead of seeing the page.
 */
export default function ProtectedRoute({ roles }) {
  const { user, initialising } = useAuth();
  const location = useLocation();

  if (initialising) return <Spinner label="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** For /login and /register: logged-in users are bounced to the right home page */
export function GuestRoute() {
  const { user, initialising } = useAuth();
  if (initialising) return <Spinner />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin/appointments' : '/services'} replace />;
  return <Outlet />;
}
