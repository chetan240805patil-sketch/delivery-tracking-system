// Assigns a placed order to an active, available agent.
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/axios.js';
import Button from './Button.jsx';
import ErrorMessage from './ErrorMessage.jsx';
import Modal from './Modal.jsx';
import Spinner from './Spinner.jsx';

function AssignAgentModal({ orderId, onClose, onAssigned }) {
  const [agents, setAgents] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    api.get('/api/admin/agents', { signal: controller.signal }).then((response) => {
      const available = (response.data.agents || [])
        .filter((agent) => agent.isAvailable && agent.isActive !== false)
        .sort((left, right) => left.activeOrders - right.activeOrders || left.name.localeCompare(right.name));
      setAgents(available);
      setSelectedAgent(available[0]?._id || '');
    }).catch((requestError) => {
      if (!controller.signal.aborted) setError(getErrorMessage(requestError));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, []);

  async function assign(event) {
    event.preventDefault();
    if (!selectedAgent) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await api.patch(`/api/orders/${orderId}/assign`, { agentId: selectedAgent });
      onAssigned(response.data.order || response.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open title="Assign agent" onClose={onClose}>
      <form className="space-y-4" onSubmit={assign}>
        {error && <ErrorMessage message={error} />}
        {loading ? (
          <div className="grid min-h-28 place-items-center"><Spinner label="Loading available agents" /></div>
        ) : agents.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No agents are currently available.</p>
        ) : (
          <fieldset className="max-h-72 space-y-2 overflow-y-auto">
            <legend className="mb-2 text-sm text-slate-600">Available agents, ordered by active workload</legend>
            {agents.map((agent) => (
              <label key={agent._id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${selectedAgent === agent._id ? 'border-blue-400 bg-blue-50' : 'border-slate-200'}`}>
                <input
                  type="radio"
                  name="agent"
                  value={agent._id}
                  checked={selectedAgent === agent._id}
                  onChange={() => setSelectedAgent(agent._id)}
                  className="mt-1 accent-blue-600"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-slate-900">{agent.name}</span>
                  <span className="block text-sm text-slate-600">{agent.phone || 'No phone listed'} · {agent.activeOrders || 0} active</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={submitting} disabled={loading || !agents.length || !selectedAgent}>Assign order</Button>
        </div>
      </form>
    </Modal>
  );
}

export default AssignAgentModal;
