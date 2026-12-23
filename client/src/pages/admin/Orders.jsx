// Admin order search, assignment, cancellation, and pagination.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/axios.js';
import AdminCancelModal from '../../components/AdminCancelModal.jsx';
import AssignAgentModal from '../../components/AssignAgentModal.jsx';
import Button from '../../components/Button.jsx';
import Card from '../../components/Card.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import OrderPagination from '../../components/OrderPagination.jsx';
import Spinner from '../../components/Spinner.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { useSocket } from '../../hooks/useSocket.js';
import { useToast } from '../../hooks/useToast.js';
import { formatDate } from '../../utils/format.js';

const statuses = ['PLACED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'];

function OrderActions({ order, onAssign, onCancel }) {
  return (
    <div className="flex flex-wrap gap-2">
      {order.status === 'PLACED' && (
        <Button className="min-h-9 px-3 py-1.5 text-xs" onClick={() => onAssign(order._id)}>Assign agent</Button>
      )}
      <Link to={`/admin/orders/${order._id}`} className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
        Details
      </Link>
      {!['DELIVERED', 'CANCELLED'].includes(order.status) && (
        <Button variant="secondary" className="min-h-9 px-3 py-1.5 text-xs text-red-700" onClick={() => onCancel(order._id)}>Cancel</Button>
      )}
    </div>
  );
}

function OrderSummary({ order }) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-slate-900">{order.orderId}</span>
        <StatusBadge status={order.status} />
      </div>
      <p className="mt-1 truncate text-sm text-slate-600" title={`${order.pickup?.address || ''} → ${order.drop?.address || ''}`}>
        {order.pickup?.address || '—'} <span aria-hidden="true">→</span> {order.drop?.address || '—'}
      </p>
    </div>
  );
}

function Orders() {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('');
  const [needsAssignment, setNeedsAssignment] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [assignId, setAssignId] = useState('');
  const [cancelId, setCancelId] = useState('');
  const { socket } = useSocket();
  const { showToast } = useToast();
  const refreshTimer = useRef(null);

  const retry = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const query = needsAssignment ? 'PLACED' : status;
    setLoading(true);
    setError('');
    api.get('/api/orders', {
      params: { ...(query ? { status: query } : {}), page, limit: 10, ...(search ? { search } : {}) },
      signal: controller.signal,
    }).then((response) => {
      setOrders(response.data.orders || []);
      setTotalPages(response.data.totalPages || 1);
    }).catch((requestError) => {
      if (!controller.signal.aborted) setError(getErrorMessage(requestError));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [needsAssignment, page, revision, search, status]);

  useEffect(() => {
    if (!socket) return undefined;
    function scheduleRefresh() {
      window.clearTimeout(refreshTimer.current);
      refreshTimer.current = window.setTimeout(retry, 400);
    }
    socket.on('order:new', scheduleRefresh);
    socket.on('order:status', scheduleRefresh);
    return () => {
      socket.off('order:new', scheduleRefresh);
      socket.off('order:status', scheduleRefresh);
      window.clearTimeout(refreshTimer.current);
    };
  }, [retry, socket]);

  function changeStatus(value) {
    setStatus(value);
    setNeedsAssignment(false);
    setPage(1);
  }

  function toggleNeedsAssignment() {
    setNeedsAssignment((current) => !current);
    if (!needsAssignment) setStatus('');
    setPage(1);
  }

  function handleAssigned(order) {
    setAssignId('');
    showToast(`${order.orderId || 'Order'} assigned successfully.`, 'success');
    retry();
  }

  function handleCancelled(order) {
    setCancelId('');
    showToast(`${order.orderId || 'Order'} cancelled.`, 'success');
    retry();
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-blue-700">Order operations</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Orders</h1>
      </header>

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            <span>Search order code</span>
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="ORD-000001"
              className="block min-h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            <span>Status</span>
            <select
              value={status}
              onChange={(event) => changeStatus(event.target.value)}
              disabled={needsAssignment}
              className="block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm sm:w-48"
            >
              <option value="">All statuses</option>
              {statuses.map((value) => <option key={value} value={value}>{value.replace('_', ' ')}</option>)}
            </select>
          </label>
        </div>
        <button
          type="button"
          aria-pressed={needsAssignment}
          onClick={toggleNeedsAssignment}
          className={`min-h-11 rounded-xl border px-4 text-sm font-semibold ${needsAssignment ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
        >
          Needs assignment
        </button>
      </Card>

      {error ? (
        <div className="space-y-3"><ErrorMessage message={error} /><Button variant="secondary" onClick={retry}>Retry orders</Button></div>
      ) : loading ? (
        <div className="grid min-h-56 place-items-center"><Spinner label="Loading orders" /></div>
      ) : orders.length === 0 ? (
        <EmptyState title="No orders found" description="Try changing the status filter or search term." />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white md:block">
            <table className="min-w-[1000px] w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Agent</th><th className="px-4 py-3">Placed</th><th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => (
                  <tr key={order._id}>
                    <td className="max-w-72 px-4 py-4"><OrderSummary order={order} /></td>
                    <td className="px-4 py-4"><p className="font-medium text-slate-900">{order.customer?.name || '—'}</p><p className="text-xs text-slate-500">{order.customer?.email || ''}</p></td>
                    <td className="px-4 py-4 text-slate-700">{order.agent?.name || 'Unassigned'}</td>
                    <td className="whitespace-nowrap px-4 py-4 text-slate-600">{formatDate(order.placedAt)}</td>
                    <td className="px-4 py-4"><OrderActions order={order} onAssign={setAssignId} onCancel={setCancelId} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-3 md:hidden">
            {orders.map((order) => (
              <Card key={order._id} className="space-y-3 p-4">
                <OrderSummary order={order} />
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><p className="text-xs font-semibold uppercase text-slate-500">Customer</p><p className="mt-1 font-medium text-slate-800">{order.customer?.name || '—'}</p></div>
                  <div><p className="text-xs font-semibold uppercase text-slate-500">Agent</p><p className="mt-1 font-medium text-slate-800">{order.agent?.name || 'Unassigned'}</p></div>
                </div>
                <p className="text-xs text-slate-500">Placed {formatDate(order.placedAt)}</p>
                <OrderActions order={order} onAssign={setAssignId} onCancel={setCancelId} />
              </Card>
            ))}
          </div>
          <OrderPagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}

      {assignId && <AssignAgentModal orderId={assignId} onClose={() => setAssignId('')} onAssigned={handleAssigned} />}
      {cancelId && <AdminCancelModal orderId={cancelId} onClose={() => setCancelId('')} onCancelled={handleCancelled} />}
    </div>
  );
}

export default Orders;
