// Lets an agent update whether they can receive new assignments.
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/axios.js';
import { useAuth } from '../hooks/useAuth.js';

function AgentAvailabilityToggle() {
  const { user } = useAuth();
  const [available, setAvailable] = useState(Boolean(user?.isAvailable));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setAvailable(Boolean(user?.isAvailable));
  }, [user?.isAvailable]);

  async function toggleAvailability() {
    const nextValue = !available;
    setLoading(true);
    setError('');
    try {
      const response = await api.patch('/api/agents/me/availability', {
        isAvailable: nextValue,
      });
      setAvailable(response.data.isAvailable);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
        <div>
          <p className="text-sm font-semibold text-slate-800">Available for new deliveries</p>
          <p className="text-xs text-slate-500">{available ? 'You can receive assignments' : 'You will not receive new assignments'}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-label="Available for new deliveries"
          aria-checked={available}
          aria-busy={loading}
          disabled={loading}
          onClick={toggleAvailability}
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:opacity-60 ${available ? 'bg-emerald-600' : 'bg-slate-300'}`}
        >
          <span className={`inline-block size-6 rounded-full bg-white shadow transition-transform ${available ? 'translate-x-7' : 'translate-x-1'}`} />
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
    </div>
  );
}

export default AgentAvailabilityToggle;
