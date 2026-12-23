// Admin order detail, audit timeline, live tracking, assignment, and cancellation.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AdminCancelModal from '../../components/AdminCancelModal.jsx';
import AssignAgentModal from '../../components/AssignAgentModal.jsx';
import Button from '../../components/Button.jsx';
import Card from '../../components/Card.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import Spinner from '../../components/Spinner.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import StatusTimeline from '../../components/StatusTimeline.jsx';
import TrackingMap from '../../components/TrackingMap.jsx';
import useLiveTracking from '../../hooks/useLiveTracking.js';
import { useToast } from '../../hooks/useToast.js';
import { formatDate } from '../../utils/format.js';

function OrderDetailsAdmin() {
  const { id } = useParams();
  const tracking = useLiveTracking(id);
  const { showToast } = useToast();
  const [assignOpen, setAssignOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (tracking.loading) {
    return <div className="grid min-h-64 place-items-center"><Spinner label="Loading order details" /></div>;
  }

  if (!tracking.order) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <ErrorMessage message={tracking.error || "We couldn't find this order."} />
        <Button variant="secondary" onClick={tracking.refetch}>Retry</Button>
        <Link to="/admin/orders" className="inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-4 font-semibold text-white">Back to orders</Link>
      </div>
    );
  }

  const order = tracking.order;
  const canMap = Number.isFinite(order.pickup?.lat) && Number.isFinite(order.pickup?.lng)
    && Number.isFinite(order.drop?.lat) && Number.isFinite(order.drop?.lng);
  const canCancel = !['DELIVERED', 'CANCELLED'].includes(tracking.status || order.status);

  function assigned() {
    setAssignOpen(false);
    showToast('Agent assigned successfully.', 'success');
    tracking.refetch();
  }

  function cancelled() {
    setCancelOpen(false);
    showToast('Order cancelled.', 'success');
    tracking.refetch();
  }

  return (
    <div className="space-y-5">
      {tracking.error && <div className="space-y-2"><ErrorMessage message={tracking.error} /><Button variant="secondary" onClick={tracking.refetch}>Retry order data</Button></div>}
      <div className="space-y-3">
        <Link to="/admin/orders" className="inline-flex min-h-10 items-center text-sm font-semibold text-blue-700 hover:text-blue-800">← Orders</Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm text-slate-500">Order details</p><h1 className="text-2xl font-bold tracking-tight text-slate-900">{order.orderId}</h1></div>
          <StatusBadge status={tracking.status || order.status} />
        </div>
      </div>

      <Card className="grid gap-5 p-4 sm:grid-cols-2 sm:p-5">
        <InfoBlock title="Customer" value={order.customer?.name || '—'} detail={order.customer?.email}>
          {order.customer?.phone && <a className="mt-1 inline-flex min-h-10 items-center text-sm font-semibold text-blue-700" href={`tel:${order.customer.phone}`}>{order.customer.phone}</a>}
        </InfoBlock>
        <InfoBlock title="Assigned agent" value={order.agent?.name || 'Unassigned'} detail={order.agent?.phone}>
          {order.agent?.phone && <a className="mt-1 inline-flex min-h-10 items-center text-sm font-semibold text-blue-700" href={`tel:${order.agent.phone}`}>{order.agent.phone}</a>}
        </InfoBlock>
        <InfoBlock title="Pickup" value={order.pickup?.address || '—'} />
        <InfoBlock title="Drop-off" value={order.drop?.address || '—'} />
        <InfoBlock title="Placed" value={formatDate(order.placedAt)} />
        <InfoBlock title="Estimated delivery" value={formatDate(order.estimatedDelivery)} />
        <InfoBlock title="Delivered" value={formatDate(order.deliveredAt)} />
        <InfoBlock title="Package details" value={typeof order.packageDetails === 'string' ? order.packageDetails : '—'} />
      </Card>

      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-bold text-slate-900">Live tracking</h2><p className="text-sm text-slate-500">{tracking.connection === 'live' ? 'Connected' : tracking.connection === 'reconnecting' ? 'Reconnecting…' : 'Not tracking'}</p></div>
          <div className="flex gap-2">
            {order.status === 'PLACED' && <Button variant="secondary" onClick={() => setAssignOpen(true)}>Assign agent</Button>}
            {canCancel && <Button variant="secondary" className="text-red-700" onClick={() => setCancelOpen(true)}>Cancel order</Button>}
          </div>
        </div>
        {canMap ? (
          <TrackingMap pickup={order.pickup} drop={order.drop} agentPosition={tracking.agentPosition} trail={tracking.trail} status={tracking.status || order.status} />
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">Map coordinates are not available for this order.</p>
        )}
      </Card>

      <Card className="p-4 sm:p-5">
        <h2 className="mb-5 text-lg font-bold text-slate-900">Status timeline</h2>
        <StatusTimeline entries={tracking.history} currentStatus={tracking.status || order.status} />
      </Card>

      {assignOpen && <AssignAgentModal orderId={order._id} onClose={() => setAssignOpen(false)} onAssigned={assigned} />}
      {cancelOpen && <AdminCancelModal orderId={order._id} onClose={() => setCancelOpen(false)} onCancelled={cancelled} />}
    </div>
  );
}

function InfoBlock({ title, value, detail, children }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-900">{value}</p>
      {detail && <p className="mt-1 break-all text-sm text-slate-600">{detail}</p>}
      {children}
    </div>
  );
}

export default OrderDetailsAdmin;
