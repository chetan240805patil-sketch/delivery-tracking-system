// Agent GPS sharing switch with status, permission, and accuracy feedback.
import Card from './Card.jsx';
import { formatDate } from '../utils/format.js';

function LocationShareToggle({
  enabled,
  toggle,
  allowed,
  status,
  supported,
  connected,
  sharing,
  lastSentAt,
  accuracy,
  error,
}) {
  const disabled = !allowed || !supported;

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Share live location</h2>
          <p className="mt-1 text-sm leading-5 text-slate-600">
            Share your GPS position with the customer while delivering this order.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Share live location"
          disabled={disabled}
          onClick={toggle}
          className={`relative mt-0.5 inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50 ${enabled ? 'bg-emerald-600' : 'bg-slate-300'}`}
        >
          <span className={`inline-block size-6 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-7' : 'translate-x-1'}`} />
        </button>
      </div>

      {!allowed && (
        <p className="mt-3 text-sm font-medium text-slate-500">
          {['DELIVERED', 'CANCELLED'].includes(status) ? 'This delivery is finished.' : 'Available after pickup'}
        </p>
      )}
      {!supported && (
        <p className="mt-3 text-sm text-amber-800" role="status">
          Geolocation is not supported in this browser. Location access requires HTTPS or localhost.
        </p>
      )}
      {allowed && enabled && !connected && (
        <p className="mt-3 text-sm text-amber-800" role="status">
          Waiting for the socket connection. Sharing will resume automatically when it reconnects.
        </p>
      )}

      {allowed && enabled && (
        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <span className={`size-2.5 rounded-full ${sharing ? 'bg-emerald-500' : 'bg-amber-500'}`} aria-hidden="true" />
            {sharing ? 'Location sharing active' : 'Location sharing paused'}
          </p>
          <p className="text-sm text-slate-600">
            Last sent: {lastSentAt ? formatDate(lastSentAt) : 'Waiting for GPS location'}
          </p>
          {Number.isFinite(accuracy) && (
            <p className="text-sm text-slate-600">GPS accuracy: about {Math.round(accuracy)} m</p>
          )}
          {Number.isFinite(accuracy) && accuracy > 100 && (
            <p className="text-sm font-medium text-amber-800" role="status">
              GPS accuracy is low. Move to an open area for a better signal.
            </p>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
      <p className="mt-3 text-xs leading-5 text-slate-500">
        Location requires HTTPS or localhost. Keep this screen on; browsers may pause tracking when the screen is off or this tab is in the background.
      </p>
    </Card>
  );
}

export default LocationShareToggle;
