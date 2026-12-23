// Lists an agent's active and completed deliveries with live refresh.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import AgentAvailabilityToggle from '../../components/AgentAvailabilityToggle.jsx';
import Button from '../../components/Button.jsx';
import Card from '../../components/Card.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import OrderPagination from '../../components/OrderPagination.jsx';
import Spinner from '../../components/Spinner.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { useSocket } from '../../hooks/useSocket.js';
import { useToast } from '../../hooks/useToast.js';
import useOrders from '../../hooks/useOrders.js';
import { formatDate } from '../../utils/format.js';

const ACTIVE_STATUSES = ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'];
const COMPLETED_STATUSES = ['DELIVERED', 'CANCELLED'];

function isToday(value) {
  if (!value) return false;
  const date = new Date(value);
  const today = new Date();
  return Number.isFinite(date.getTime())
    && date.getFullYear() === today.getFullYear()
    && date.getMonth() === today.getMonth()
    && date.getDate() === today.getDate();
}

function DeliveryCard({ order }) {
  const destination = order.status === 'ASSIGNED' ? order.pickup : order.drop;
  const mapsUrl = Number.isFinite(destination?.lat) && Number.isFinite(destination?.lng)
    ? `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}`
    : null;

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Delivery</p>
          <h2 className="mt-1 text-lg font-bold text-slate-900">{order.orderId}</h2>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <p className="mt-4 text-sm text-slate-700">
        Customer <span className="font-semibold text-slate-900">{order.customer?.name || 'Customer'}</span>
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pickup</p>
          <p className="mt-1 truncate text-sm text-slate-800" title={order.pickup?.address}>{order.pickup?.address || '—'}</p>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Drop-off</p>
          <p className="mt-1 truncate text-sm text-slate-800" title={order.drop?.address}>{order.drop?.address || '—'}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <div className="text-xs text-slate-500">
          <p>ETA {formatDate(order.estimatedDelivery)}</p>
          <p className="mt-1">Placed {formatDate(order.placedAt || order.createdAt)}</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Navigate
            </a>
          )}
          <Link
            to={`/agent/deliveries/${order._id}`}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-blue-600 px-6 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
          >
            Open delivery
          </Link>
        </div>
      </div>
    </Card>
  );
}

function Deliveries() {
  const [tab, setTab] = useState('active');
  const [page, setPage] = useState(1);
  const refreshTimer = useRef(null);
  const { socket } = useSocket();
  const { showToast } = useToast();
  const statuses = tab === 'active' ? ACTIVE_STATUSES : COMPLETED_STATUSES;
  const {
    orders,
    totalPages,
    loading,
    error,
    refresh,
  } = useOrders({ statuses, page, limit: 10 });
  const {
    total: activeCount,
    loading: activeSummaryLoading,
    error: activeSummaryError,
    refresh: refreshActiveSummary,
  } = useOrders({ statuses: ACTIVE_STATUSES, page: 1, limit: 10 });
  const {
    orders: deliveredOrders,
    loading: deliveredSummaryLoading,
    error: deliveredSummaryError,
    refresh: refreshDeliveredSummary,
  } = useOrders({ status: 'DELIVERED', page: 1, limit: 50 });
  const completedToday = useMemo(
    () => deliveredOrders.filter((order) => isToday(order.deliveredAt)).length,
    [deliveredOrders],
  );

  const refreshAll = useCallback(() => {
    refresh();
    refreshActiveSummary();
    refreshDeliveredSummary();
  }, [refresh, refreshActiveSummary, refreshDeliveredSummary]);

  const scheduleRefresh = useCallback((showStatusToast = false) => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => {
      refreshAll();
      if (showStatusToast) showToast('A delivery status was updated.', 'info');
    }, 350);
  }, [refreshAll, showToast]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleNotification = () => scheduleRefresh(false);
    const handleOrderStatus = () => scheduleRefresh(true);
    socket.on('notification', handleNotification);
    socket.on('order:status', handleOrderStatus);
    return () => {
      socket.off('notification', handleNotification);
      socket.off('order:status', handleOrderStatus);
      window.clearTimeout(refreshTimer.current);
    };
  }, [scheduleRefresh, socket]);

  function changeTab(nextTab) {
    setTab(nextTab);
    setPage(1);
  }

  const summaryError = activeSummaryError || deliveredSummaryError;

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <p className="text-sm font-semibold text-blue-700">Agent workspace</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">My Deliveries</h1>
          <p className="mt-2 text-sm text-slate-600">Open a delivery to update its status and share your location.</p>
        </div>
        <AgentAvailabilityToggle />
      </div>

      {summaryError && (
        <div className="space-y-2">
          <ErrorMessage message={summaryError} />
          <Button variant="secondary" onClick={refreshAll}>Retry summary</Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3" aria-label="Delivery summary">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active deliveries</p>
          <p className="mt-2 text-2xl font-bold text-slate-900" aria-live="polite">
            {activeSummaryLoading ? '—' : activeCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Completed today</p>
          <p className="mt-2 text-2xl font-bold text-slate-900" aria-live="polite">
            {deliveredSummaryLoading ? '—' : completedToday}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-200 p-1" role="tablist" aria-label="Delivery status">
        {[
          ['active', 'Active'],
          ['completed', 'Completed'],
        ].map(([value, label]) => (
          <button
            key={value}
            id={`deliveries-tab-${value}`}
            type="button"
            role="tab"
            aria-selected={tab === value}
            aria-controls="delivery-list"
            onClick={() => changeTab(value)}
            className={`min-h-12 rounded-xl px-4 text-sm font-bold transition-colors ${tab === value ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div id="delivery-list" role="tabpanel" aria-labelledby={`deliveries-tab-${tab}`} className="space-y-4">
        {error ? (
          <div className="space-y-3">
            <ErrorMessage message={error} />
            <Button variant="secondary" onClick={refreshAll}>Retry deliveries</Button>
          </div>
        ) : loading ? (
          <div className="grid min-h-48 place-items-center"><Spinner label="Loading deliveries" /></div>
        ) : orders.length === 0 ? (
          <EmptyState
            title={tab === 'active' ? 'No deliveries assigned yet' : 'No completed deliveries yet'}
            description={tab === 'active' ? 'New assignments will appear here.' : 'Completed deliveries will appear here.'}
          />
        ) : (
          <>
            <div className="space-y-3">
              {orders.map((order) => <DeliveryCard key={order._id} order={order} />)}
            </div>
            <OrderPagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
}

export default Deliveries;
