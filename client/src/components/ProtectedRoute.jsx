import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import AccessDeniedPage from '../pages/AccessDeniedPage.jsx';
import Spinner from './Spinner.jsx';

function ProtectedRoute({ allowedRoles = [], children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="grid min-h-screen place-items-center"><Spinner label="Checking your session" /></div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles.length && !allowedRoles.includes(user.role)) {
    return <AccessDeniedPage />;
  }
  return children || <Outlet />;
}

export default ProtectedRoute;
