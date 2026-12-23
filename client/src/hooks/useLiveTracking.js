// Loads an order and synchronizes its trail and status with Socket.IO.
import { useCallback, useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '../api/axios.js';
import { useSocket } from './useSocket.js';
import { useToast } from './useToast.js';
import { formatStatus } from '../utils/format.js';

const activeStatuses = ['PLACED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'];

function isValidLocation(location) {
  return Number.isFinite(location?.lat)
    && Number.isFinite(location?.lng)
    && location.lat >= -90
    && location.lat <= 90
    && location.lng >= -180
    && location.lng <= 180;
}

function useLiveTracking(orderId) {
  const { socket, connected } = useSocket();
  const { showToast } = useToast();
  const [order, setOrder] = useState(null);
  const [history, setHistory] = useState([]);
  const [agentPosition, setAgentPosition] = useState(null);
  const [trail, setTrail] = useState([]);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestController = useRef(null);
  const loaded = useRef(false);
  const statusRef = useRef(null);

  const refetch = useCallback(async (showSpinner = false) => {
    requestController.current?.abort();
    const controller = new AbortController();
    requestController.current = controller;
    if (showSpinner || !loaded.current) setLoading(true);

    try {
      const [orderResponse, historyResponse] = await Promise.all([
        api.get(`/api/orders/${orderId}`, { signal: controller.signal }),
        api.get(`/api/orders/${orderId}/history`, { signal: controller.signal }),
      ]);
      if (controller.signal.aborted) return;

      const fetchedOrder = orderResponse.data.order || orderResponse.data;
      const historyData = historyResponse.data;
      const logs = historyData.history || historyData.logs || [];
      const locations = (historyData.locations || []).filter(isValidLocation);
      const newestLocation = locations[locations.length - 1];

      setOrder(fetchedOrder);
      setHistory(logs);
      setStatus(fetchedOrder.status);
      statusRef.current = fetchedOrder.status;
      setTrail(locations.slice(-200).map((location) => [location.lat, location.lng]));
      setAgentPosition(newestLocation ? { lat: newestLocation.lat, lng: newestLocation.lng } : null);
      setLastUpdate(newestLocation?.timestamp || null);
      setError('');
      loaded.current = true;
    } catch (requestError) {
      if (!controller.signal.aborted) {
        const responseStatus = requestError.response?.status;
        if (responseStatus === 403 || responseStatus === 404) {
          setError("We couldn't find this order, or you don't have permission to view it.");
        } else {
          setError(getErrorMessage(requestError));
        }
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loaded.current = false;
    setOrder(null);
    setHistory([]);
    setAgentPosition(null);
    setTrail([]);
    setLastUpdate(null);
    setStatus(null);
    statusRef.current = null;
    setError('');
    refetch(true);
    return () => requestController.current?.abort();
  }, [orderId, refetch]);

  useEffect(() => {
    if (!socket) return undefined;
    let active = true;

    function joinRoom() {
      if (!socket.connected) return;
      socket.timeout(7000).emit('order:join', { orderId }, (timeoutError, acknowledgement) => {
        if (!active) return;
        if (timeoutError) {
          showToast('Live tracking could not join this order yet.', 'error');
        } else if (!acknowledgement?.success) {
          showToast(acknowledgement?.message || 'Live tracking could not join this order.', 'error');
        }
      });
    }

    function handleConnect() {
      joinRoom();
      refetch();
    }

    function handleLocation(update) {
      if (String(update?.orderId).toLowerCase() !== String(orderId).toLowerCase()) return;
      if (statusRef.current === 'DELIVERED' || statusRef.current === 'CANCELLED') return;
      if (!isValidLocation(update)) return;

      setAgentPosition({ lat: update.lat, lng: update.lng });
      setTrail((current) => [...current.slice(-199), [update.lat, update.lng]]);
      setLastUpdate(update.timestamp || new Date().toISOString());
    }

    function handleStatus(update) {
      if (String(update?.orderId).toLowerCase() !== String(orderId).toLowerCase()) return;
      if (typeof update.status !== 'string') return;

      setStatus(update.status);
      statusRef.current = update.status;
      setOrder((current) => current ? { ...current, status: update.status } : current);
      showToast(`Order status updated to ${formatStatus(update.status).toLowerCase()}.`, 'info');
      refetch();
    }

    socket.on('connect', handleConnect);
    socket.on('location:update', handleLocation);
    socket.on('order:status', handleStatus);
    if (socket.connected) joinRoom();

    return () => {
      active = false;
      socket.off('connect', handleConnect);
      socket.off('location:update', handleLocation);
      socket.off('order:status', handleStatus);
      if (socket.connected) socket.emit('order:leave', { orderId });
    };
  }, [orderId, refetch, showToast, socket]);

  const isFinished = status === 'DELIVERED' || status === 'CANCELLED';
  const connection = isFinished || !activeStatuses.includes(status)
    ? 'offline'
    : connected
      ? 'live'
      : 'reconnecting';

  return {
    order,
    history,
    agentPosition,
    trail,
    lastUpdate,
    status,
    connection,
    loading,
    error,
    refetch,
  };
}

export default useLiveTracking;
