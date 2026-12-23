// Compact order summary shared by active and historical order lists.
import { Link } from 'react-router-dom';
import { formatDate } from '../utils/format.js';
import Card from './Card.jsx';
import StatusBadge from './StatusBadge.jsx';

function OrderCard({ order, showRating = false }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Order</p>
          <h2 className="mt-1 text-base font-bold text-slate-900">{order.orderId}</h2>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pickup</p>
          <p className="mt-1 truncate text-sm text-slate-800" title={order.pickup?.address}>{order.pickup?.address || '—'}</p>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Drop</p>
          <p className="mt-1 truncate text-sm text-slate-800" title={order.drop?.address}>{order.drop?.address || '—'}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-4">
        <div className="grid gap-x-6 gap-y-2 text-xs text-slate-500 sm:grid-cols-2">
          <p>Placed {formatDate(order.placedAt || order.createdAt)}</p>
          {order.estimatedDelivery && <p>ETA {formatDate(order.estimatedDelivery)}</p>}
          {showRating && (
            <p className="sm:col-span-2">
              Rating: {order.status === 'DELIVERED' && order.rating ? `${order.rating}/5` : 'Not rated'}
            </p>
          )}
        </div>
        <Link
          to={`/orders/${order._id}`}
          className="inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50"
        >
          View / Track <span className="ml-1" aria-hidden="true">→</span>
        </Link>
      </div>
    </Card>
  );
}

export default OrderCard;
