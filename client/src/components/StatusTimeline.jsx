// Displays order status history from oldest to newest.
import { formatDate } from '../utils/format.js';
import StatusBadge from './StatusBadge.jsx';

function StatusTimeline({ entries = [], currentStatus }) {
  if (entries.length === 0) {
    return <p className="text-sm text-slate-500">No status updates are available yet.</p>;
  }

  return (
    <ol className="relative space-y-0" aria-label="Order status timeline">
      {entries.map((entry, index) => {
        const isCurrent = entry.status === currentStatus;
        return (
          <li key={entry._id || `${entry.status}-${entry.timestamp}-${index}`} className="relative flex gap-4 pb-6 last:pb-0">
            {index < entries.length - 1 && (
              <span className="absolute left-[11px] top-7 h-full w-px bg-slate-200" aria-hidden="true" />
            )}
            <span className={`relative mt-1 size-6 shrink-0 rounded-full border-2 ${isCurrent ? 'border-blue-600 bg-blue-600 ring-4 ring-blue-100' : 'border-slate-300 bg-white'}`} aria-hidden="true" />
            <div className={`min-w-0 flex-1 rounded-xl p-3 ${isCurrent ? 'bg-blue-50 ring-1 ring-blue-100' : 'bg-slate-50'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge status={entry.status} />
                <time className="text-xs text-slate-500" dateTime={entry.timestamp}>
                  {formatDate(entry.timestamp)}
                </time>
              </div>
              {entry.note && <p className="mt-2 text-sm text-slate-700">{entry.note}</p>}
              {entry.changedBy?.name && (
                <p className="mt-1 text-xs text-slate-500">Updated by {entry.changedBy.name}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default StatusTimeline;
