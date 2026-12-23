// Fetches one report resource with independent loading and retry state.
import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/axios.js';

function useReportResource(endpoint, dateRange, dataKey) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  const retry = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.get(endpoint, {
      params: dateRange,
      signal: controller.signal,
    }).then((response) => {
      const payload = dataKey ? response.data[dataKey] : response.data;
      setData(payload ?? null);
    }).catch((requestError) => {
      if (!controller.signal.aborted) {
        setError(getErrorMessage(requestError));
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [dataKey, dateRange, dateRange.from, dateRange.to, endpoint, revision]);

  return { data, loading, error, retry };
}

export default useReportResource;
