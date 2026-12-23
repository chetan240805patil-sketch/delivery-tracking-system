// Admin overview with report KPIs, charts, activity, and live refresh.
import { useEffect, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Button from '../../components/Button.jsx';
import Card from '../../components/Card.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import ReportDateRange from '../../components/ReportDateRange.jsx';
import Spinner from '../../components/Spinner.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import useReportResource from '../../hooks/useReportResource.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useToast } from '../../hooks/useToast.js';
import { getRecentDateRange } from '../../utils/reportDates.js';

const statusColors = {
  PLACED: '#64748b',
  ASSIGNED: '#2563eb',
  PICKED_UP: '#d97706',
  IN_TRANSIT: '#7c3aed',
  DELIVERED: '#059669',
  CANCELLED: '#dc2626',
};

function relativeTime(value, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - new Date(value).getTime()) / 1000));
  if (!Number.isFinite(seconds)) return 'recently';
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

function ReportPanel({ title, loading, error, retry, empty, children }) {
  return (
    <Card className="min-w-0 p-4 sm:p-5">
      <h2 className="mb-4 text-base font-bold text-slate-900">{title}</h2>
      {error ? (
        <div className="space-y-3">
          <ErrorMessage message={error} />
          <Button variant="secondary" onClick={retry}>Retry</Button>
        </div>
      ) : loading ? (
        <div className="grid min-h-56 place-items-center"><Spinner label={`Loading ${title.toLowerCase()}`} /></div>
      ) : empty ? (
        <div className="grid min-h-56 place-items-center">
          <p className="text-sm text-slate-500">No data for this period.</p>
        </div>
      ) : children}
    </Card>
  );
}

function Dashboard() {
  const [dateRange, setDateRange] = useState(() => getRecentDateRange(7));
  const summary = useReportResource('/api/reports/summary', dateRange);
  const daily = useReportResource('/api/reports/orders-per-day', dateRange, 'ordersPerDay');
  const agents = useReportResource('/api/reports/agents', dateRange, 'agents');
  const activity = useReportResource('/api/reports/recent-activity', dateRange, 'recentActivity');
  const { socket } = useSocket();
  const { showToast } = useToast();
  const retrySummary = summary.retry;
  const retryActivity = activity.retry;
  const refreshTimer = useRef(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    function scheduleRefresh() {
      window.clearTimeout(refreshTimer.current);
      refreshTimer.current = window.setTimeout(() => {
        retrySummary();
        retryActivity();
      }, 1500);
    }
    function handleNewOrder(payload) {
      showToast(`New order received${payload?.orderCode ? `: ${payload.orderCode}` : ''}.`, 'info');
      scheduleRefresh();
    }
    socket.on('order:new', handleNewOrder);
    socket.on('order:status', scheduleRefresh);
    return () => {
      socket.off('order:new', handleNewOrder);
      socket.off('order:status', scheduleRefresh);
      window.clearTimeout(refreshTimer.current);
    };
  }, [retryActivity, retrySummary, showToast, socket]);

  const kpis = summary.data;
  const byStatus = kpis?.ordersByStatus
    ? Object.entries(kpis.ordersByStatus).map(([name, value]) => ({ name, value }))
    : [];
  const dailyData = daily.data || [];
  const agentData = agents.data || [];
  const activityData = activity.data || [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-semibold text-blue-700">Operations</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Admin dashboard</h1>
          <p className="mt-2 text-sm text-slate-600">Delivery performance and recent order activity.</p>
        </div>
        <ReportDateRange value={dateRange} onChange={setDateRange} />
      </header>

      <section aria-label="Key performance indicators">
        {summary.error ? (
          <div className="space-y-3"><ErrorMessage message={summary.error} /><Button variant="secondary" onClick={summary.retry}>Retry KPIs</Button></div>
        ) : summary.loading ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => <Card key={index} className="h-28 animate-pulse bg-slate-100" />)}
          </div>
        ) : !kpis ? (
          <EmptyState title="No KPI data" description="No summary data is available for this period." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <KpiCard label="Total orders" value={kpis.totalOrders} accent="blue" />
            <KpiCard label="Active deliveries" value={kpis.activeDeliveries} accent="violet" />
            <KpiCard label="On-time delivery rate" value={kpis.onTimeDeliveryRate == null ? '-' : `${kpis.onTimeDeliveryRate}%`} accent="emerald" />
            <KpiCard label="Average delivery time" value={kpis.averageDeliveryMinutes == null ? '-' : `${kpis.averageDeliveryMinutes} min`} accent="amber" />
            <KpiCard label="Average rating" value={kpis.averageRating == null ? '—' : `${kpis.averageRating} / 5`} detail={`${kpis.ratingCount || 0} ratings`} rating={kpis.averageRating} accent="amber" />
            <KpiCard label="Delivered vs cancelled" value={`${kpis.deliveredCount} / ${kpis.cancelledCount}`} detail="Delivered / Cancelled" accent="slate" />
          </div>
        )}
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <ReportPanel title="Orders per day" loading={daily.loading} error={daily.error} retry={daily.retry} empty={dailyData.length === 0}>
          <div className="h-64 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyData} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={(value) => value.slice(5)} tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="count" name="Orders" stroke="#2563eb" strokeWidth={3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ReportPanel>

        <ReportPanel title="Orders by status" loading={summary.loading} error={summary.error} retry={summary.retry} empty={byStatus.every((entry) => entry.value === 0)}>
          <div className="h-64 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={byStatus} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius="72%" label={({ name, value }) => `${name.replace('_', ' ')} (${value})`}>
                  {byStatus.map((entry) => <Cell key={entry.name} fill={statusColors[entry.name] || '#64748b'} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ReportPanel>

        <ReportPanel title="Agent performance · delivered orders" loading={agents.loading} error={agents.error} retry={agents.retry} empty={agentData.length === 0}>
          <div className="h-64 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agentData} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="deliveredCount" name="Delivered" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ReportPanel>

        <ReportPanel title="Recent activity" loading={activity.loading} error={activity.error} retry={activity.retry} empty={activityData.length === 0}>
          <ul className="max-h-72 space-y-3 overflow-y-auto">
            {activityData.map((entry, index) => (
              <li key={`${entry.orderCode}-${entry.timestamp}-${index}`} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{entry.orderCode || 'Order'}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <StatusBadge status={entry.status} />
                    <span className="text-xs text-slate-500">{entry.changedBy || 'System'}</span>
                  </div>
                </div>
                <time className="shrink-0 text-xs text-slate-500" dateTime={entry.timestamp}>
                  {relativeTime(entry.timestamp, now)}
                </time>
              </li>
            ))}
          </ul>
        </ReportPanel>
      </section>
    </div>
  );
}

function KpiCard({ label, value, detail, rating, accent }) {
  const accents = {
    blue: 'bg-blue-50 text-blue-700',
    violet: 'bg-violet-50 text-violet-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
      {rating != null && <p className="mt-1 text-sm tracking-wider text-amber-500" aria-label={`${rating} out of 5 stars`}>{'★'.repeat(Math.max(0, Math.min(5, Math.round(rating))))}{'☆'.repeat(5 - Math.max(0, Math.min(5, Math.round(rating))))}</p>}
      {detail && <p className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs font-semibold ${accents[accent]}`}>{detail}</p>}
    </Card>
  );
}

export default Dashboard;
