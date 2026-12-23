// Shows an assigned delivery, advances its status, and shares agent GPS.
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/axios.js';
import Button from '../../components/Button.jsx';
import Card from '../../components/Card.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import LocationShareToggle from '../../components/LocationShareToggle.jsx';
import Modal from '../../components/Modal.jsx';
import Spinner from '../../components/Spinner.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import StatusTimeline from '../../components/StatusTimeline.jsx';
import TrackingMap from '../../components/TrackingMap.jsx';
import useLiveTracking from '../../hooks/useLiveTracking.js';
import useLocationSharing from '../../hooks/useLocationSharing.js';
import { useToast } from '../../hooks/useToast.js';
import { formatDate, formatStatus } from '../../utils/format.js';

const nextStatus = {
  ASSIGNED: { status: 'PICKED_UP', label: 'Mark as picked up' },
  PICKED_UP: { status: 'IN_TRANSIT', label: 'Start delivery' },
  IN_TRANSIT: { status: 'DELIVERED', label: 'Mark as delivered' },
};

function directionsUrl(point) {
  if (!Number.isFinite(point?.lat) || !Number.isFinite(point?.lng)) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`;
}

function DeliveryDetails() {
  const { id } = useParams();
  const tracking = useLiveTracking(id);
  const status = tracking.status || tracking.order?.status;
  const sharing = useLocationSharing(id, status);
  const { showToast } = useToast();
  const [actionOpen, setActionOpen] = useState(false);
  const [actionNote, setActionNote] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  const visiblePosition = sharing.position || tracking.agentPosition;
  const visibleTrail = useMemo(() => {
    if (!sharing.position) return tracking.trail;
    const lastPoint = tracking.trail[tracking.trail.length - 1];
    if (lastPoint?.[0] === sharing.position.lat && lastPoint?.[1] === sharing.position.lng) {
      return tracking.trail;
    }
    return [...tracking.trail, [sharing.position.lat, sharing.position.lng]];
  }, [sharing.position, tracking.trail]);

  async function confirmStatusChange(event) {
    event.preventDefault();
    const transition = nextStatus[status];
    if (!transition) return;

    setActionLoading(true);
    setActionError('');
    try {
      const payload = { status: transition.status };
      if (actionNote.trim()) payload.note = actionNote.trim();
      await api.patch(`/api/orders/${id}/status`, payload);
      setActionOpen(false);
      setActionNote('');
      showToast(`Delivery marked ${formatStatus(transition.status).toLowerCase()}.`, 'success');
      await tracking.refetch();
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    } finally {
      setActionLoading(false);
    }
  }

  if (tracking.loading) {
    return <div className="grid min-h-64 place-items-center"><Spinner label="Loading delivery" /></div>;
  }

  if (!tracking.order) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <ErrorMessage message={tracking.error || "We couldn't find this delivery or you don't have access to it."} />
        <Button variant="secondary" onClick={tracking.refetch}>Retry</Button>
        <Link to="/agent/deliveries" className="inline-flex min-h-12 items-center rounded-xl bg-blue-600 px-5 text-sm font-bold text-white hover:bg-blue-700">
          Back to my deliveries
        </Link>
      </div>
    );
  }

  const order = tracking.order;
  const pickupUrl = directionsUrl(order.pickup);
  const dropUrl = directionsUrl(order.drop);
  const transition = nextStatus[status];
  const packageDetails = typeof order.packageDetails === 'string'
    ? order.packageDetails
    : 'No package details provided.';
  const hasMapCoordinates = Number.isFinite(order.pickup?.lat)
    && Number.isFinite(order.pickup?.lng)
    && Number.isFinite(order.drop?.lat)
    && Number.isFinite(order.drop?.lng);

  return (
    <div className="space-y-5">
      {tracking.error && (
        <div className="space-y-2">
          <ErrorMessage message={tracking.error} />
          <Button variant="secondary" onClick={tracking.refetch}>Retry delivery data</Button>
        </div>
      )}
      <div className="space-y-3">
        <Link to="/agent/deliveries" className="inline-flex min-h-10 items-center text-sm font-semibold text-blue-700 hover:text-blue-800">
          ← My Deliveries
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{order.orderId}</h1>
          <StatusBadge status={status} />
        </div>
      </div>

      <Card className="space-y-4 p-4 sm:p-5">
        <h2 className="text-lg font-bold text-slate-900">Customer and delivery</h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-semibold text-slate-900">{order.customer?.name || 'Customer'}</span>
          {order.customer?.phone && (
            <a className="min-h-10 inline-flex items-center font-semibold text-blue-700 hover:underline" href={`tel:${order.customer.phone}`}>
              Call customer · {order.customer.phone}
            </a>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pickup</p>
                <p className="mt-1 break-words text-sm text-slate-800">{order.pickup?.address}</p>
              </div>
              {pickupUrl && <a className="inline-flex min-h-10 shrink-0 items-center rounded-lg px-2 text-sm font-semibold text-blue-700 hover:bg-blue-50" href={pickupUrl} target="_blank" rel="noopener noreferrer">Navigate</a>}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Drop-off</p>
                <p className="mt-1 break-words text-sm text-slate-800">{order.drop?.address}</p>
              </div>
              {dropUrl && <a className="inline-flex min-h-10 shrink-0 items-center rounded-lg px-2 text-sm font-semibold text-blue-700 hover:bg-blue-50" href={dropUrl} target="_blank" rel="noopener noreferrer">Navigate</a>}
            </div>
          </div>
        </div>

        <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Package details</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{packageDetails}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Estimated delivery</p>
            <p className="mt-1 text-sm text-slate-800">{formatDate(order.estimatedDelivery)}</p>
          </div>
        </div>
      </Card>

      <LocationShareToggle
        enabled={sharing.enabled}
        toggle={sharing.toggle}
        allowed={sharing.allowed}
        status={status}
        supported={sharing.supported}
        connected={sharing.connected}
        sharing={sharing.sharing}
        lastSentAt={sharing.lastSentAt}
        accuracy={sharing.accuracy}
        error={sharing.error}
      />

      <Card className="space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Delivery map</h2>
          <p className="mt-1 text-sm text-slate-600">Your current position appears as soon as GPS provides a fix.</p>
        </div>
        {hasMapCoordinates ? (
          <TrackingMap
            pickup={order.pickup}
            drop={order.drop}
            agentPosition={visiblePosition}
            trail={visibleTrail}
            status={status}
          />
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
            Map coordinates are not available for this delivery.
          </p>
        )}
      </Card>

      <Card className="space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Update delivery status</h2>
          <p className="mt-1 text-sm text-slate-600">Only the next valid step is available.</p>
        </div>
        {actionError && <ErrorMessage message={actionError} />}
        {transition ? (
          <Button className="min-h-14 w-full text-base" onClick={() => setActionOpen(true)}>
            {transition.label}
          </Button>
        ) : (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            This delivery has no further status updates.
          </p>
        )}
      </Card>

      <Card className="p-4 sm:p-5">
        <h2 className="mb-5 text-lg font-bold text-slate-900">Status timeline</h2>
        <StatusTimeline entries={tracking.history} currentStatus={status} />
      </Card>

      <Modal open={actionOpen} title={`Confirm: ${transition?.label || 'update status'}`} onClose={() => setActionOpen(false)}>
        <form onSubmit={confirmStatusChange} className="space-y-4">
          <p className="text-sm leading-6 text-slate-600">
            Update this delivery to {transition ? formatStatus(transition.status) : 'the next status'}?
          </p>
          <div className="space-y-1.5">
            <label htmlFor="status-note" className="block text-sm font-medium text-slate-700">
              Note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="status-note"
              rows="3"
              maxLength="1000"
              value={actionNote}
              onChange={(event) => setActionNote(event.target.value)}
              className="block w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </div>
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button type="button" variant="secondary" onClick={() => setActionOpen(false)}>Go back</Button>
            <Button type="submit" loading={actionLoading}>Confirm update</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default DeliveryDetails;
