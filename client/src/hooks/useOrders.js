// Fetches paginated orders, including merged status-filtered history lists.
import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/axios.js';

const STATUS_PAGE_SIZE = 50;

function newestFirst(left, right) {
  const leftDate = new Date(left.placedAt || left.createdAt || 0).getTime();
  const rightDate = new Date(right.placedAt || right.createdAt || 0).getTime();
  return rightDate - leftDate;
}

export default function useOrders({
  status = '',
  statuses = [],
  search = '',
  page = 1,
  limit = 10,
} = {}) {
  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const statusesKey = statuses.join('|');

  const refresh = useCallback(() => {
    setRefreshVersion((current) => current + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const statusFilters = statusesKey ? statusesKey.split('|') : [];

    async function loadOrders() {
      setLoading(true);
      setError('');

      try {
        if (statusFilters.length > 1) {
          const requiredCount = page * limit;
          const results = await Promise.all(statusFilters.map(async (filter) => {
            const firstResponse = await api.get('/api/orders', {
              params: { status: filter, page: 1, limit: STATUS_PAGE_SIZE },
              signal: controller.signal,
            });
            const firstPage = firstResponse.data;
            const pageCount = Math.min(
              Math.ceil((firstPage.total || 0) / STATUS_PAGE_SIZE),
              Math.ceil(requiredCount / STATUS_PAGE_SIZE),
            );
            const remainingResponses = await Promise.all(
              Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) => (
                api.get('/api/orders', {
                  params: { status: filter, page: index + 2, limit: STATUS_PAGE_SIZE },
                  signal: controller.signal,
                })
              )),
            );

            return {
              total: firstPage.total || 0,
              orders: [
                ...(firstPage.orders || []),
                ...remainingResponses.flatMap((response) => response.data.orders || []),
              ],
            };
          }));

          const combinedOrders = results.flatMap((result) => result.orders).sort(newestFirst);
          const combinedTotal = results.reduce((sum, result) => sum + result.total, 0);
          setOrders(combinedOrders.slice((page - 1) * limit, page * limit));
          setTotal(combinedTotal);
          setTotalPages(Math.ceil(combinedTotal / limit));
        } else {
          const params = { page, limit };
          if (status) params.status = status;
          if (search) params.search = search;
          const response = await api.get('/api/orders', {
            params,
            signal: controller.signal,
          });
          setOrders(response.data.orders || []);
          setTotal(response.data.total || 0);
          setTotalPages(response.data.totalPages || 0);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(requestError));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadOrders();
    return () => controller.abort();
  }, [limit, page, search, status, statusesKey, refreshVersion]);

  return { orders, total, totalPages, loading, error, refresh };
}
