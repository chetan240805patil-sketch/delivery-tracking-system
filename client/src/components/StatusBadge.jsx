import { formatStatus } from '../utils/format.js';

const colors = {
  PLACED: 'bg-slate-100 text-slate-700 ring-slate-200',
  ASSIGNED: 'bg-blue-50 text-blue-700 ring-blue-200',
  PICKED_UP: 'bg-amber-50 text-amber-800 ring-amber-200',
  IN_TRANSIT: 'bg-violet-50 text-violet-700 ring-violet-200',
  DELIVERED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  CANCELLED: 'bg-red-50 text-red-700 ring-red-200',
};

function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${colors[status] || colors.PLACED}`}>
      {formatStatus(status)}
    </span>
  );
}

export default StatusBadge;
