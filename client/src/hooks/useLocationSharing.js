// Manages permission-aware GPS watching and throttled socket updates per order.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocket } from './useSocket.js';
import {
  readLocationSharingPreference,
  writeLocationSharingPreference,
} from '../utils/locationSharingStorage.js';

const sharingStatuses = ['PICKED_UP', 'IN_TRANSIT'];
const SEND_INTERVAL_MS = 4000;

function locationErrorMessage(error) {
  if (error.code === 1) {
    return 'Location permission was denied. Allow location access in your browser settings, then try again.';
  }
  if (error.code === 2) {
    return 'Your location is unavailable. Check your device GPS and try again.';
  }
  if (error.code === 3) {
    return 'Getting your location timed out. Check your GPS signal and try again.';
  }
  return 'Unable to read your location. Check your browser and device settings.';
}

function useLocationSharing(orderId, status) {
  const { socket, connected } = useSocket();
  const [preference, setPreference] = useState(() => ({
    orderId,
    enabled: readLocationSharingPreference(orderId),
  }));
  const enabled = preference.orderId === orderId
    ? preference.enabled
    : readLocationSharingPreference(orderId);
  const [positionState, setPositionState] = useState(null);
  const [lastSentState, setLastSentState] = useState(null);
  const [watchActive, setWatchActive] = useState(false);
  const [error, setError] = useState('');
  const latestPosition = useRef(null);
  const lastSentAtRef = useRef(0);
  const allowed = sharingStatuses.includes(status);
  const finished = status === 'DELIVERED' || status === 'CANCELLED';
  const supported = typeof navigator !== 'undefined' && Boolean(navigator.geolocation);
  const position = positionState?.orderId === orderId ? positionState.value : null;
  const lastSentAt = lastSentState?.orderId === orderId ? lastSentState.value : null;

  const updateEnabled = useCallback((nextValue) => {
    const nextEnabled = Boolean(nextValue);
    setPreference({ orderId, enabled: nextEnabled });
    writeLocationSharingPreference(orderId, nextEnabled);
    if (!nextEnabled) {
      latestPosition.current = null;
      setPositionState(null);
      setLastSentState(null);
      setError('');
    }
  }, [orderId]);

  useEffect(() => {
    latestPosition.current = null;
    lastSentAtRef.current = 0;
    setPositionState(null);
    setLastSentState(null);
    setError('');
    setWatchActive(false);
  }, [orderId]);

  useEffect(() => {
    if (finished && enabled) updateEnabled(false);
  }, [enabled, finished, updateEnabled]);

  useEffect(() => {
    if (!enabled || !allowed || !socket || !connected) {
      setWatchActive(false);
      return undefined;
    }
    if (!supported) {
      setError('This browser does not support geolocation. Use a browser on HTTPS or localhost.');
      setWatchActive(false);
      return undefined;
    }

    let active = true;
    let watchId;
    let timer = null;
    let wakeLock = null;

    function sendLatestPosition() {
      timer = null;
      if (!active || !socket.connected || !latestPosition.current) return;

      const delay = SEND_INTERVAL_MS - (Date.now() - lastSentAtRef.current);
      if (delay > 0) {
        timer = window.setTimeout(sendLatestPosition, delay);
        return;
      }

      const latest = latestPosition.current;
      const sentAt = Date.now();
      lastSentAtRef.current = sentAt;
      setLastSentState({ orderId, value: new Date(sentAt).toISOString() });
      socket.emit('agent:location', {
        orderId,
        lat: latest.lat,
        lng: latest.lng,
      }, (acknowledgement) => {
        if (active && acknowledgement?.success === false) {
          setError(acknowledgement.message || 'The server rejected this location update.');
        }
      });
    }

    function handlePosition(positionUpdate) {
      if (!active) return;
      const nextPosition = {
        lat: positionUpdate.coords.latitude,
        lng: positionUpdate.coords.longitude,
        accuracy: positionUpdate.coords.accuracy,
      };
      latestPosition.current = nextPosition;
      setPositionState({ orderId, value: nextPosition });
      setError('');

      const delay = SEND_INTERVAL_MS - (Date.now() - lastSentAtRef.current);
      if (delay <= 0) sendLatestPosition();
      else if (timer === null) timer = window.setTimeout(sendLatestPosition, delay);
    }

    function handlePositionError(positionError) {
      if (!active) return;
      setError(locationErrorMessage(positionError));
      setWatchActive(false);
    }

    try {
      watchId = navigator.geolocation.watchPosition(
        handlePosition,
        handlePositionError,
        { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
      );
      setWatchActive(true);
    } catch {
      setError('Location access could not be started. Check your browser and device settings.');
      setWatchActive(false);
    }

    if (navigator.wakeLock?.request) {
      navigator.wakeLock.request('screen')
        .then((lock) => {
          if (active) wakeLock = lock;
          else lock.release().catch(() => {});
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      if (watchId !== undefined) navigator.geolocation.clearWatch(watchId);
      if (timer !== null) window.clearTimeout(timer);
      if (wakeLock) wakeLock.release().catch(() => {});
    };
  }, [allowed, connected, enabled, orderId, socket, supported]);

  const toggle = useCallback(() => updateEnabled(!enabled), [enabled, updateEnabled]);

  return {
    enabled,
    toggle,
    allowed,
    supported,
    connected,
    sharing: watchActive && enabled && allowed && connected && Boolean(socket),
    position,
    lastSentAt,
    accuracy: position?.accuracy ?? null,
    error,
  };
}

export default useLocationSharing;
