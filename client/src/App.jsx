import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Toaster from './components/Toaster.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';
import AccessDeniedPage from './pages/AccessDeniedPage.jsx';
import AdminDashboard from './pages/admin/Dashboard.jsx';
import AdminLiveMonitor from './pages/admin/LiveMonitor.jsx';
import AdminOrderDetails from './pages/admin/OrderDetailsAdmin.jsx';
import AdminOrders from './pages/admin/Orders.jsx';
import AdminReports from './pages/admin/Reports.jsx';
import AdminUsers from './pages/admin/Users.jsx';
import Deliveries from './pages/agent/Deliveries.jsx';
import DeliveryDetails from './pages/agent/DeliveryDetails.jsx';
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
      <Toaster />
    </>
  );
}

export default App;
