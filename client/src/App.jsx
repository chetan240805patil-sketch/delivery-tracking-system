import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Toaster from './components/Toaster.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import { useAuth } from './hooks/useAuth.js';
import { getHomePath } from './utils/routes.js';
import Spinner from './components/Spinner.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

const LoginPage = lazy(() => import('./pages/auth/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage.jsx'));
const AccessDeniedPage = lazy(() => import('./pages/AccessDeniedPage.jsx'));
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard.jsx'));
const AdminLiveMonitor = lazy(() => import('./pages/admin/LiveMonitor.jsx'));
const AdminOrderDetails = lazy(() => import('./pages/admin/OrderDetailsAdmin.jsx'));
const AdminOrders = lazy(() => import('./pages/admin/Orders.jsx'));
const AdminReports = lazy(() => import('./pages/admin/Reports.jsx'));
const AdminUsers = lazy(() => import('./pages/admin/Users.jsx'));
const Deliveries = lazy(() => import('./pages/agent/Deliveries.jsx'));
const DeliveryDetails = lazy(() => import('./pages/agent/DeliveryDetails.jsx'));
const NewOrder = lazy(() => import('./pages/user/NewOrder.jsx'));
const OrderDetails = lazy(() => import('./pages/user/OrderDetails.jsx'));
const OrderHistory = lazy(() => import('./pages/user/OrderHistory.jsx'));
const MyOrders = lazy(() => import('./pages/user/MyOrders.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

const allRoles = ['user', 'agent', 'admin'];

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="grid min-h-screen place-items-center"><Spinner label="Loading your account" /></div>;
  }

  return <Navigate to={user ? getHomePath(user.role) : '/login'} replace />;
}

function PageTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    const titles = {
      '/': 'Home',
      '/login': 'Sign in',
      '/register': 'Create account',
      '/orders': 'My orders',
      '/orders/new': 'New order',
      '/orders/history': 'Order history',
      '/agent/deliveries': 'My deliveries',
      '/admin': 'Admin dashboard',
      '/admin/orders': 'Manage orders',
      '/admin/users': 'Manage users',
      '/admin/live': 'Live monitor',
      '/admin/reports': 'Reports',
      '/access-denied': 'Access denied',
    };
    const title = titles[pathname]
      || (pathname.startsWith('/admin/orders/') ? 'Order details'
        : pathname.startsWith('/agent/deliveries/') ? 'Delivery details'
          : pathname.startsWith('/orders/') ? 'Order details'
            : 'Page not found');
    document.title = `${title} | ParcelFlow`;
  }, [pathname]);

  return null;
}

function App() {
  const missingConfig = import.meta.env.PROD
    ? ['VITE_API_URL', 'VITE_SOCKET_URL'].filter((name) => !import.meta.env[name])
    : [];

  return (
    <>
      <PageTitle />
      {missingConfig.length > 0 && (
        <div className="bg-red-800 px-4 py-3 text-center text-sm font-medium text-white" role="alert">
          Missing production configuration: {missingConfig.join(', ')}. Set these build-time environment values and rebuild.
        </div>
      )}
      <ErrorBoundary>
        <Suspense fallback={<div className="grid min-h-screen place-items-center"><Spinner label="Loading page" /></div>}>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route element={<ProtectedRoute allowedRoles={allRoles}><AppLayout /></ProtectedRoute>}>
              <Route element={<ProtectedRoute allowedRoles={['user']} />}>
                <Route path="/orders" element={<MyOrders />} />
                <Route path="/orders/new" element={<NewOrder />} />
                <Route path="/orders/history" element={<OrderHistory />} />
                <Route path="/orders/:id" element={<OrderDetails />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['agent']} />}>
                <Route path="/agent/deliveries" element={<Deliveries />} />
                <Route path="/agent/deliveries/:id" element={<DeliveryDetails />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/orders" element={<AdminOrders />} />
                <Route path="/admin/orders/:id" element={<AdminOrderDetails />} />
                <Route path="/admin/users" element={<AdminUsers />} />
                <Route path="/admin/live" element={<AdminLiveMonitor />} />
                <Route path="/admin/reports" element={<AdminReports />} />
              </Route>

              <Route path="/access-denied" element={<AccessDeniedPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
      <Toaster />
    </>
  );
}

export default App;
