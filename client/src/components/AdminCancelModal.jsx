// Confirms an admin order cancellation with an optional note.
import { useState } from 'react';
import api, { getErrorMessage } from '../api/axios.js';
import Button from './Button.jsx';
import ErrorMessage from './ErrorMessage.jsx';
import Modal from './Modal.jsx';

function AdminCancelModal({ orderId, onClose, onCancelled }) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function cancel(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await api.patch(`/api/orders/${orderId}/cancel`, {
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      onCancelled(response.data.order || response.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open title="Cancel order" onClose={onClose}>
      <form onSubmit={cancel} className="space-y-4">
        <p className="text-sm text-slate-600">This order will be marked as cancelled.</p>
        {error && <ErrorMessage message={error} />}
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
          <span>Reason <span className="font-normal text-slate-400">(optional)</span></span>
          <textarea
            rows="3"
            maxLength="1000"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="block w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
        </label>
        <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <Button type="button" variant="secondary" onClick={onClose}>Keep order</Button>
          <Button type="submit" loading={loading} className="bg-red-600 hover:bg-red-700 focus-visible:ring-red-500">Cancel order</Button>
        </div>
      </form>
    </Modal>
  );
}

export default AdminCancelModal;
