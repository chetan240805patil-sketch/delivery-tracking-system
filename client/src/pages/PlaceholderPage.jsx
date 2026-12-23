import Card from '../components/Card.jsx';
import { useAuth } from '../hooks/useAuth.js';

function PlaceholderPage({ title, description = 'This area will be available in a future phase.' }) {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-blue-700">ParcelFlow workspace</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
      </div>
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-700">
            <span className="text-xl" aria-hidden="true">↗</span>
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">{title} is ready for a future phase</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
            <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-400">
              Signed in as <span className="text-slate-600">{user?.role}</span>
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default PlaceholderPage;
