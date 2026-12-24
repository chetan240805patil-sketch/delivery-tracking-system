// Shows an order, live tracking, its timeline, cancellation, and customer rating.
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/axios.js';
import Button from '../../components/Button.jsx';
import Card from '../../components/Card.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import Modal from '../../components/Modal.jsx';
import Spinner from '../../components/Spinner.jsx';
import StarRating from '../../components/StarRating.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import StatusTimeline from '../../components/StatusTimeline.jsx';
import TrackingMap from '../../components/TrackingMap.jsx';
import useLiveTracking from '../../hooks/useLiveTracking.js';
import { useToast } from '../../hooks/useToast.js';
import { haversineKm } from '../../utils/geo.js';
import { formatDate } from '../../utils/format.js';

function OrderDetails() {
  const { id } = useParams();
  const { showToast } = useToast();
  const {
    order,
    history,
    agentPosition,
    trail,
    lastUpdate,
    status,
    connection,
    loading,
    error,
    refetch,
  } = useLiveTracking(id);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [selectedRating, setSelectedRating] = useState(0);
  const [ratingLoading, setRatingLoading] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const [deliveryCelebration, setDeliveryCelebration] = useState(false);
  const previousStatus = useRef(null);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (status === 'DELIVERED' && previousStatus.current && previousStatus.current !== 'DELIVERED') {
      setDeliveryCelebration(true);
      showToast('Your order has been delivered!', 'success');
    }
    previousStatus.current = status;
  }, [showToast, status]);

  async function cancelOrder(event) {
    event.preventDefault();
    if (cancelLoading) return;
    setCancelLoading(true);
    try {
      const payload = {};
      if (cancelReason.trim()) payload.reason = cancelReason.trim();
      await api.patch(`/api/orders/${id}/cancel`, payload);
      setCancelOpen(false);
      setCancelReason('');
      showToast('Order cancelled.', 'success');
      await refetch();
    } catch (requestError) {
      showToast(getErrorMessage(requestError), 'error');
    } finally {
      setCancelLoading(false);
    }
  }

  async function submitRating() {
    if (!selectedRating || ratingLoading) return;
    setRatingLoading(true);
    try {
      await api.patch(`/api/orders/${id}/rate`, { rating: selectedRating });
      showToast('Thank you for rating this delivery.', 'success');
      await refetch();
    } catch (requestError) {
      showToast(getErrorMessage(requestError), 'error');
    } finally {
      setRatingLoading(false);
    }
  }

  if (loading) {
    return <div className="grid min-h-64 place-items-center"><Spinner label="Loading order details" /></div>;
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <ErrorMessage
          message={error || "We couldn't find this order."}
        />
        <Button variant="secondary" onClick={refetch}>Retry</Button>
        <Link to="/orders" className="inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700">
          Back to my orders
        </Link>
      </div>
    );
  }

  const currentStatus = status || order.status;
  const canCancel = ['PLACED', 'ASSIGNED'].includes(currentStatus);
  const packageDetails = typeof order.packageDetails === 'string' ? order.packageDetails : '';
  const isFinished = ['DELIVERED', 'CANCELLED'].includes(currentStatus);
  const lastUpdateTime = lastUpdate ? new Date(lastUpdate).getTime() : NaN;
  const secondsSinceUpdate = Number.isFinite(lastUpdateTime)
    ? Math.max(0, Math.floor((clock - lastUpdateTime) / 1000))
    : null;
  const remainingKm = haversineKm(agentPosition, order.drop);
  const connectionDisplay = {
    live: { label: 'Live', color: 'bg-emerald-500' },
    reconnecting: { label: 'Reconnecting...', color: 'bg-amber-500' },
    offline: { label: 'Not tracking', color: 'bg-slate-400' },
  }[connection];
  const hasMapCoordinates = Number.isFinite(order.pickup?.lat)
    && Number.isFinite(order.pickup?.lng)
    && Number.isFinite(order.drop?.lat)
    && Number.isFinite(order.drop?.lng);
  const staleLocation = currentStatus === 'IN_TRANSIT'
    && (secondsSinceUpdate === null || secondsSinceUpdate >= 60);

  return (
    <div className="space-y-6">
      {error && (
        <div className="space-y-3">
          <ErrorMessage message={error} />
          <Button variant="secondary" onClick={refetch}>Retry tracking data</Button>
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/orders" className="text-sm font-semibold text-blue-700 hover:text-blue-800">← My Orders</Link>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{order.orderId}</h1>
            <StatusBadge status={currentStatus} />
          </div>
        </div>
        {canCancel && <Button variant="secondary" onClick={() => setCancelOpen(true)}>Cancel order</Button>}
      </div>

      <Card className="p-4 sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">Delivery details</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pickup</p>
            <p className="mt-1 text-sm leading-6 text-slate-800">{order.pickup?.address}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Drop-off</p>
            <p className="mt-1 text-sm leading-6 text-slate-800">{order.drop?.address}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Placed</p>
            <p className="mt-1 text-sm text-slate-800">{formatDate(order.placedAt)}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Estimated delivery</p>
            <p className="mt-1 text-sm text-slate-800">{formatDate(order.estimatedDelivery)}</p>
          </div>
          {order.deliveredAt && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Delivered</p>
              <p className="mt-1 text-sm text-slate-800">{formatDate(order.deliveredAt)}</p>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Assigned agent</p>
            {order.agent ? (
              <div className="mt-1 text-sm text-slate-800">
                <p>{order.agent.name}</p>
                {order.agent.phone && <a className="font-medium text-blue-700 hover:underline" href={`tel:${order.agent.phone}`}>{order.agent.phone}</a>}
              </div>
            ) : <p className="mt-1 text-sm text-slate-500">Not assigned yet</p>}
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Package details</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{packageDetails || 'No package details provided.'}</p>
          </div>
        </div>
      </Card>

      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Live tracking</h2>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={currentStatus} />
            <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700" role="status">
              <span className={`size-2.5 rounded-full ${connectionDisplay.color}`} aria-hidden="true" />
              {connectionDisplay.label}
            </span>
          </div>
        </div>
        {deliveryCelebration && currentStatus === 'DELIVERED' && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800" role="status">
            Delivered successfully. Thank you for choosing ParcelFlow!
          </div>
        )}
        {currentStatus === 'PLACED' || currentStatus === 'ASSIGNED' ? (
          <p className="mt-4 rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-800">
            Tracking starts when the agent picks up your order.
          </p>
        ) : null}
        {isFinished && (
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
            {currentStatus === 'DELIVERED'
              ? `Delivery completed${order.deliveredAt ? ` at ${formatDate(order.deliveredAt)}` : ''}.`
              : 'This order was cancelled. The map shows the latest available route trail.'}
          </p>
        )}
        {staleLocation && (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
            Waiting for the agent&apos;s location...
          </p>
        )}
        <div className="mt-4">
          {hasMapCoordinates ? (
            <TrackingMap
              pickup={order.pickup}
              drop={order.drop}
              agentPosition={agentPosition}
              trail={trail}
              status={currentStatus}
            />
          ) : (
            <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
              Map coordinates are not available for this order yet.
            </p>
          )}
        </div>
        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Delivery agent</p>
            {order.agent ? (
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-800">
                <span>{order.agent.name}</span>
                {order.agent.phone && <a className="font-semibold text-blue-700 hover:underline" href={`tel:${order.agent.phone}`}>Call</a>}
              </div>
            ) : <p className="mt-1 text-sm text-slate-500">Waiting for an agent to be assigned</p>}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Estimated delivery</p>
            <p className="mt-1 text-sm text-slate-800">{formatDate(order.estimatedDelivery)}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Last location update</p>
            <p className="mt-1 text-sm text-slate-800">
              {secondsSinceUpdate === null ? 'No location update yet.' : `Last updated ${secondsSinceUpdate} seconds ago`}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Approximate distance to drop-off</p>
            <p className="mt-1 text-sm text-slate-800">
              {remainingKm === null
                ? "Waiting for the agent's location"
                : remainingKm < 1
                  ? `${Math.round(remainingKm * 1000)} m`
                  : `${remainingKm.toFixed(1)} km`}
            </p>
          </div>
        </div>
      </Card>

      <Card className="p-4 sm:p-6">
        <h2 className="mb-5 text-lg font-bold text-slate-900">Status timeline</h2>
        <StatusTimeline entries={history} currentStatus={currentStatus} />
      </Card>

      {currentStatus === 'DELIVERED' && (
        <Card className="p-4 sm:p-6">
          <h2 className="text-lg font-bold text-slate-900">Rate your delivery</h2>
          {order.rating ? (
            <div className="mt-3">
              <StarRating value={order.rating} disabled label={`Your rating: ${order.rating} out of 5`} />
              <p className="mt-1 text-sm text-slate-600">Thanks for sharing your feedback.</p>
            </div>
          ) : (
            <div className="mt-3 flex flex-col items-start gap-3">
              <StarRating value={selectedRating} onChange={setSelectedRating} />
              <Button loading={ratingLoading} disabled={!selectedRating} onClick={submitRating}>Submit rating</Button>
            </div>
          )}
        </Card>
      )}

      <Modal open={cancelOpen} title="Cancel this order?" onClose={() => setCancelOpen(false)}>
        <form onSubmit={cancelOrder} className="space-y-4">
          <p className="text-sm leading-6 text-slate-600">This order will be marked as cancelled. You can optionally tell us why.</p>
          <div className="space-y-1.5">
            <label htmlFor="cancel-reason" className="block text-sm font-medium text-slate-700">Reason <span className="font-normal text-slate-400">(optional)</span></label>
            <textarea
              id="cancel-reason"
              rows="3"
              maxLength="1000"
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              className="block w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </div>
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button type="button" variant="secondary" onClick={() => setCancelOpen(false)}>Keep order</Button>
            <Button type="submit" loading={cancelLoading}>Confirm cancellation</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default OrderDetails;
