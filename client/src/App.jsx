import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Toaster from './components/Toaster.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';
import AccessDeniedPage from './pages/AccessDeniedPage.jsx';
import AdminHomePage from './pages/admin/AdminHomePage.jsx';
import AdminLivePage from './pages/admin/AdminLivePage.jsx';
import AdminOrdersPage from './pages/admin/AdminOrdersPage.jsx';
import AdminReportsPage from './pages/admin/AdminReportsPage.jsx';
import AdminUsersPage from './pages/admin/AdminUsersPage.jsx';
import AgentDeliveriesPage from './pages/agent/AgentDeliveriesPage.jsx';
import AgentDeliveryDetailPage from './pages/agent/AgentDeliveryDetailPage.jsx';
import NewOrder from './pages/user/NewOrder.jsx';
import OrderDetails from './pages/user/OrderDetails.jsx';
import OrderHistory from './pages/user/OrderHistory.jsx';
import MyOrders from './pages/user/MyOrders.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import { useAuth } from './hooks/useAuth.js';
import { getHomePath } from './utils/routes.js';
import Spinner from './components/Spinner.jsx';

const allRoles = ['user', 'agent', 'admin'];

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="grid min-h-screen place-items-center"><Spinner label="Loading your account" /></div>;
  }

  return <Navigate to={user ? getHomePath(user.role) : '/login'} replace />;
}

function App() {
  return (
    <>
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
            <Route path="/agent/deliveries" element={<AgentDeliveriesPage />} />
            <Route path="/agent/deliveries/:id" element={<AgentDeliveryDetailPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin" element={<AdminHomePage />} />
            <Route path="/admin/orders" element={<AdminOrdersPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/live" element={<AdminLivePage />} />
            <Route path="/admin/reports" element={<AdminReportsPage />} />
          </Route>

          <Route path="/access-denied" element={<AccessDeniedPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <Toaster />
    </>
  );
}

export default App;
