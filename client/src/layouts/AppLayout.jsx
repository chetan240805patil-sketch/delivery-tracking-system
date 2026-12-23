import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { getHomePath } from '../utils/routes.js';
import Button from '../components/Button.jsx';

const navigation = {
  user: [
    { label: 'My Orders', to: '/orders' },
    { label: 'New Order', to: '/orders/new' },
    { label: 'History', to: '/orders/history' },
  ],
  agent: [
    { label: 'My Deliveries', to: '/agent/deliveries' },
  ],
  admin: [
    { label: 'Dashboard', to: '/admin' },
    { label: 'Orders', to: '/admin/orders' },
    { label: 'Users', to: '/admin/users' },
    { label: 'Live Monitor', to: '/admin/live' },
    { label: 'Reports', to: '/admin/reports' },
  ],
};

function AppLayout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = navigation[user.role] || [];

  const linkClass = ({ isActive }) => (
    `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to={getHomePath(user.role)} className="flex items-center gap-2.5 font-bold tracking-tight text-slate-900">
            <span className="grid size-9 place-items-center rounded-xl bg-blue-600 text-sm text-white">P</span>
            <span>ParcelFlow</span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.to === '/admin' || link.to === '/orders'} className={linkClass}>
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <div className="text-right">
              <p className="max-w-40 truncate text-sm font-semibold text-slate-800">{user.name}</p>
              <span className="mt-1 inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold capitalize text-blue-700">
                {user.role}
              </span>
            </div>
            <Button variant="secondary" className="min-h-10 px-3 py-2" onClick={logout}>Log out</Button>
          </div>

          <button
            type="button"
            className="grid size-10 place-items-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="text-xl leading-none" aria-hidden="true">{menuOpen ? '×' : '☰'}</span>
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/admin' || link.to === '/orders'}
                  className={linkClass}
                  onClick={() => setMenuOpen(false)}
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">{user.name}</p>
                <span className="mt-1 inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold capitalize text-blue-700">
                  {user.role}
                </span>
              </div>
              <Button variant="secondary" className="min-h-10 px-3 py-2" onClick={logout}>Log out</Button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}

export default AppLayout;
