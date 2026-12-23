import { Link } from 'react-router-dom';

function AuthShell({ title, description, footer, children }) {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-slate-50 px-4 py-10 sm:px-6">
      <div className="pointer-events-none absolute -left-24 -top-32 size-96 rounded-full bg-blue-100/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-20 size-96 rounded-full bg-indigo-100/70 blur-3xl" />

      <div className="relative w-full max-w-md">
        <Link to="/" className="mb-7 flex items-center justify-center gap-2.5 font-bold tracking-tight text-slate-900">
          <span className="grid size-10 place-items-center rounded-xl bg-blue-600 text-sm text-white shadow-sm">P</span>
          <span className="text-lg">ParcelFlow</span>
        </Link>
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Delivery management</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
          </div>
          {children}
          <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
            {footer}
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">Real-time delivery tracking &amp; order management</p>
      </div>
    </main>
  );
}

export default AuthShell;
