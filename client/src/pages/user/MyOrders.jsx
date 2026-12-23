// Lists a user's orders with filters, pagination, and socket refreshes.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/axios.js';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import Input from '../../components/Input.jsx';
import OrderCard from '../../components/OrderCard.jsx';
import OrderPagination from '../../components/OrderPagination.jsx';
import Spinner from '../../components/Spinner.jsx';
import { useSocket } from '../../hooks/useSocket.js';
import useOrders from '../../hooks/useOrders.js';

const ORDER_STATUSES = ['PLACED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'];

function MyOrders() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [trackCode, setTrackCode] = useState('');
  const [trackError, setTrackError] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const refreshTimer = useRef(null);
  const navigate = useNavigate();
  const { socket } = useSocket();
  const { orders, total, totalPages, loading, error, refresh } = useOrders({
    status,
    search: debouncedSearch,
    page,
    limit: 10,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [search]);

  const scheduleRefresh = useCallback(() => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(refresh, 350);
  }, [refresh]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('order:status', scheduleRefresh);
    socket.on('notification', scheduleRefresh);
    return () => {
      socket.off('order:status', scheduleRefresh);
      socket.off('notification', scheduleRefresh);
      window.clearTimeout(refreshTimer.current);
    };
  }, [scheduleRefresh, socket]);

  async function trackOrder(event) {
    event.preventDefault();
    const orderCode = trackCode.trim();
    if (!orderCode) {
      setTrackError('Enter an order code to track.');
      return;
    }

    setTrackLoading(true);
    setTrackError('');
    try {
      const response = await api.get('/api/orders', {
        params: { search: orderCode, page: 1, limit: 10 },
      });
      const match = (response.data.orders || []).find(
        (order) => order.orderId?.toLowerCase() === orderCode.toLowerCase(),
      );
      if (!match) {
        setTrackError('Order not found');
      } else {
        navigate(`/orders/${match._id}`);
      }
    } catch (requestError) {
      setTrackError(getErrorMessage(requestError));
    } finally {
      setTrackLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-blue-700">Your deliveries</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">My Orders</h1>
          <p className="mt-2 text-sm text-slate-600">{total} {total === 1 ? 'order' : 'orders'} in total</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/orders/history" className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">History</Link>
          <Link to="/orders/new" className="inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">New Order</Link>
        </div>
      </div>

      <form onSubmit={trackOrder} className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <Input
            id="track-order-code"
            label="Track an order"
            value={trackCode}
            onChange={(event) => {
              setTrackCode(event.target.value);
              setTrackError('');
            }}
            placeholder="Enter an order code, e.g. ORD-000001"
          />
          <Button type="submit" loading={trackLoading}>Track order</Button>
        </div>
        {trackError && <p className="mt-2 text-sm text-red-700" role="alert">{trackError}</p>}
      </form>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <Input
          id="order-search"
          label="Search order ID"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="e.g. ORD-000001"
        />
        <div className="space-y-1.5">
          <label htmlFor="order-status" className="block text-sm font-medium text-slate-700">Status</label>
          <select
            id="order-status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          >
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((value) => <option key={value} value={value}>{value.replace('_', ' ')}</option>)}
          </select>
        </div>
      </div>

      {error ? (
        <div className="space-y-3">
          <ErrorMessage message={error} />
          <Button variant="secondary" onClick={refresh}>Retry</Button>
        </div>
      ) : loading ? (
        <div className="grid min-h-48 place-items-center"><Spinner label="Loading your orders" /></div>
      ) : orders.length === 0 ? (
        <EmptyState
          title={search || status ? 'No matching orders' : 'No orders yet'}
          description={search || status ? 'Try changing your search or status filter.' : 'Your deliveries will appear here after you place an order.'}
        >
          <Link to="/orders/new" className="inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700">
            Place your first order
          </Link>
        </EmptyState>
      ) : (
        <>
          <div className="space-y-3">
            {orders.map((order) => <OrderCard key={order._id} order={order} />)}
          </div>
          <OrderPagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

export default MyOrders;
