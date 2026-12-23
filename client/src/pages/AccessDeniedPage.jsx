import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import Card from '../components/Card.jsx';
import { getHomePath } from '../utils/routes.js';

function AccessDeniedPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-xl">
      <Card className="p-8 text-center sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Access denied</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">You don’t have access to this page.</h1>
        <p className="mt-3 text-sm text-slate-500">Your account is signed in with the {user?.role} role.</p>
        <Link
          to={getHomePath(user?.role)}
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Go to your home
        </Link>
      </Card>
    </div>
  );
}

export default AccessDeniedPage;
