// Admin reports, sortable agent metrics, charts, and CSV exports.
import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getErrorMessage } from '../../api/axios.js';
import Button from '../../components/Button.jsx';
import Card from '../../components/Card.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import ReportDateRange from '../../components/ReportDateRange.jsx';
import Spinner from '../../components/Spinner.jsx';
import useReportResource from '../../hooks/useReportResource.js';
import { useToast } from '../../hooks/useToast.js';
import { downloadCsv } from '../../utils/csv.js';
import { formatDate } from '../../utils/format.js';
import { getRecentDateRange } from '../../utils/reportDates.js';

const columns = [
  { key: 'name', label: 'Agent', type: 'text' },
  { key: 'deliveredCount', label: 'Delivered', type: 'number' },
  { key: 'activeCount', label: 'Active', type: 'number' },
  { key: 'onTimeRate', label: 'On-time rate', type: 'number', suffix: '%' },
  { key: 'averageDeliveryMinutes', label: 'Avg. delivery (min)', type: 'number' },
  { key: 'averageRating', label: 'Avg. rating', type: 'number' },
];

function Reports() {
  const [dateRange, setDateRange] = useState(() => getRecentDateRange(7));
  const [sort, setSort] = useState({ key: 'deliveredCount', direction: 'desc' });
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState('');
  const { showToast } = useToast();
  const agentReport = useReportResource('/api/reports/agents', dateRange, 'agents');
  const dailyReport = useReportResource('/api/reports/orders-per-day', dateRange, 'ordersPerDay');

  const agents = useMemo(() => {
    const values = [...(agentReport.data || [])];
    const column = columns.find((entry) => entry.key === sort.key);
    values.sort((left, right) => {
      const a = left[sort.key];
      const b = right[sort.key];
      const compare = column?.type === 'text'
        ? String(a || '').localeCompare(String(b || ''))
        : a == null && b == null
          ? 0
          : a == null
            ? 1
            : b == null
              ? -1
              : a - b;
      return sort.direction === 'asc' ? compare : -compare;
    });
    return values;
  }, [agentReport.data, sort]);

  function changeSort(key) {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }));
  }

  function exportAgents() {
    const headers = columns.map((column) => column.label);
    const rows = (agentReport.data || []).map((agent) => [
      agent.name,
      agent.deliveredCount,
      agent.activeCount,
      agent.onTimeRate,
      agent.averageDeliveryMinutes,
      agent.averageRating,
    ]);
    downloadCsv(`agent-performance-${dateRange.from}-to-${dateRange.to}.csv`, headers, rows);
  }

  async function exportOrders() {
    setExportLoading(true);
    setExportError('');
    try {
      const orders = [];
      let page = 1;
      let totalPages = 1;
      do {
        const response = await api.get('/api/orders', { params: { page, limit: 50 } });
        orders.push(...(response.data.orders || []));
        totalPages = response.data.totalPages || 1;
        page += 1;
      } while (page <= totalPages);

      const rangeStart = new Date(`${dateRange.from}T00:00:00.000Z`).getTime();
      const rangeEnd = new Date(`${dateRange.to}T23:59:59.999Z`).getTime();
      const selectedOrders = orders.filter((order) => {
        const placedAt = new Date(order.placedAt).getTime();
        return Number.isFinite(placedAt) && placedAt >= rangeStart && placedAt <= rangeEnd;
      });
      downloadCsv(
        `orders-${dateRange.from}-to-${dateRange.to}.csv`,
        ['Order code', 'Status', 'Customer', 'Agent', 'Pickup', 'Drop-off', 'Placed at'],
        selectedOrders.map((order) => [
          order.orderId,
          order.status,
          order.customer?.name,
          order.agent?.name || 'Unassigned',
          order.pickup?.address,
          order.drop?.address,
          order.placedAt,
        ]),
      );
      showToast(`Exported ${selectedOrders.length} orders.`, 'success');
    } catch (requestError) {
      setExportError(getErrorMessage(requestError));
    } finally {
      setExportLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div><p className="text-sm font-semibold text-blue-700">Analytics</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Reports</h1></div>
        <ReportDateRange value={dateRange} onChange={setDateRange} />
      </header>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="secondary" disabled={!agentReport.data} onClick={exportAgents}>Export agent performance CSV</Button>
        <Button variant="secondary" loading={exportLoading} onClick={exportOrders}>Export orders CSV</Button>
      </div>
      {exportError && <ErrorMessage message={exportError} />}

      <Card className="p-4 sm:p-5">
        <h2 className="mb-4 text-lg font-bold text-slate-900">Agent performance</h2>
        {agentReport.error ? (
          <div className="space-y-3"><ErrorMessage message={agentReport.error} /><Button variant="secondary" onClick={agentReport.retry}>Retry agent report</Button></div>
        ) : agentReport.loading ? (
          <div className="grid min-h-40 place-items-center"><Spinner label="Loading agent metrics" /></div>
        ) : agents.length === 0 ? (
          <EmptyState title="No agent data" description="No agent performance is available for this period." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[760px] w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>{columns.map((column) => <th key={column.key} className="px-3 py-3"><button type="button" onClick={() => changeSort(column.key)} className="inline-flex items-center gap-1 font-semibold hover:text-slate-900">{column.label}{sort.key === column.key && <span aria-hidden="true">{sort.direction === 'asc' ? '↑' : '↓'}</span>}</button></th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agents.map((agent) => (
                  <tr key={agent.name}>
                    {columns.map((column) => {
                      const value = agent[column.key];
                      return <td key={column.key} className="px-3 py-3 text-slate-700">{value == null ? '—' : `${value}${column.suffix || ''}`}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="p-4 sm:p-5">
        <h2 className="mb-4 text-lg font-bold text-slate-900">Orders per day</h2>
        {dailyReport.error ? (
          <div className="space-y-3"><ErrorMessage message={dailyReport.error} /><Button variant="secondary" onClick={dailyReport.retry}>Retry daily report</Button></div>
        ) : dailyReport.loading ? (
          <div className="grid min-h-64 place-items-center"><Spinner label="Loading daily orders" /></div>
        ) : !dailyReport.data?.length ? (
          <EmptyState title="No data for this period" description="Choose another date range to view daily order counts." />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyReport.data} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={(value) => value.slice(5)} tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip labelFormatter={(value) => formatDate(value)} />
                <Line type="monotone" dataKey="count" name="Orders" stroke="#2563eb" strokeWidth={3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}

export default Reports;
