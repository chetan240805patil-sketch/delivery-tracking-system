import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import Card from '../components/Card.jsx';
import { getHomePath } from '../utils/routes.js';

function NotFoundPage() {
  const { user } = useAuth();

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10">
      <Card className="w-full max-w-lg p-8 text-center sm:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-600">404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Page not found</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">The page you’re looking for doesn’t exist or has moved.</p>
        <Link
          to={user ? getHomePath(user.role) : '/login'}
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
        >
          Back to your workspace
        </Link>
      </Card>
    </main>
  );
}

export default NotFoundPage;
