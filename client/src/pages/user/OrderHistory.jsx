// Lists delivered and cancelled orders with ratings and merged pagination.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import OrderCard from '../../components/OrderCard.jsx';
import OrderPagination from '../../components/OrderPagination.jsx';
import Spinner from '../../components/Spinner.jsx';
import useOrders from '../../hooks/useOrders.js';

const HISTORY_STATUSES = ['DELIVERED', 'CANCELLED'];

function OrderHistory() {
  const [page, setPage] = useState(1);
  const { orders, totalPages, loading, error, refresh } = useOrders({
    statuses: HISTORY_STATUSES,
    page,
    limit: 10,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-blue-700">Completed and cancelled</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Order History</h1>
          <p className="mt-2 text-sm text-slate-600">Delivered orders include their customer rating when available.</p>
        </div>
        <Link to="/orders" className="inline-flex min-h-11 items-center self-start rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">My Orders</Link>
      </div>

      {error ? (
        <div className="space-y-3">
          <ErrorMessage message={error} />
          <Button variant="secondary" onClick={refresh}>Retry</Button>
        </div>
      ) : loading ? (
        <div className="grid min-h-48 place-items-center"><Spinner label="Loading order history" /></div>
      ) : orders.length === 0 ? (
        <EmptyState title="No order history yet" description="Delivered and cancelled orders will appear here.">
          <Link to="/orders/new" className="inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700">
            Place an order
          </Link>
        </EmptyState>
      ) : (
        <>
          <div className="space-y-3">
            {orders.map((order) => <OrderCard key={order._id} order={order} showRating />)}
          </div>
          <OrderPagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

export default OrderHistory;
