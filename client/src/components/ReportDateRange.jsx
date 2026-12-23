// Shared preset and custom date selector for admin reports.
import { useEffect, useState } from 'react';
import { getRecentDateRange } from '../utils/reportDates.js';

function ReportDateRange({ value, onChange }) {
  const [preset, setPreset] = useState('7');
  const [customRange, setCustomRange] = useState(value);

  useEffect(() => setCustomRange(value), [value]);

  function choosePreset(nextPreset) {
    setPreset(nextPreset);
    if (nextPreset !== 'custom') onChange(getRecentDateRange(Number(nextPreset)));
  }

  function updateCustom(key, nextValue) {
    const updated = { ...customRange, [key]: nextValue };
    setCustomRange(updated);
    if (updated.from && updated.to && updated.from <= updated.to) onChange(updated);
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="space-y-1.5 text-sm font-medium text-slate-700">
        <span>Date range</span>
        <select
          value={preset}
          onChange={(event) => choosePreset(event.target.value)}
          className="block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 sm:w-44"
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="custom">Custom</option>
        </select>
      </label>
      {preset === 'custom' && (
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            <span>From</span>
            <input
              type="date"
              value={customRange.from || ''}
              max={customRange.to || undefined}
              onChange={(event) => updateCustom('from', event.target.value)}
              className="block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            <span>To</span>
            <input
              type="date"
              value={customRange.to || ''}
              min={customRange.from || undefined}
              onChange={(event) => updateCustom('to', event.target.value)}
              className="block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            />
          </label>
        </div>
      )}
    </div>
  );
}

export default ReportDateRange;
