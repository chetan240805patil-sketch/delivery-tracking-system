// Live map of active orders using current agent locations and admin socket events.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import api, { getErrorMessage } from '../../api/axios.js';
import Card from '../../components/Card.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import Spinner from '../../components/Spinner.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { useSocket } from '../../hooks/useSocket.js';
import { formatStatus } from '../../utils/format.js';

const activeStatuses = ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'];
const statusColors = { ASSIGNED: '#2563eb', PICKED_UP: '#d97706', IN_TRANSIT: '#7c3aed' };
const frameByOrder = new Map();

const pickupIcon = L.divIcon({
  className: 'admin-live-pin',
  html: '<span style="display:grid;width:24px;height:24px;place-items:center;border:2px solid white;border-radius:50%;background:#94a3b8;color:white;font-size:10px;font-weight:700;box-shadow:0 1px 5px #0005">P</span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});
const dropIcon = L.divIcon({
  className: 'admin-live-pin',
  html: '<span style="display:grid;width:24px;height:24px;place-items:center;border:2px solid white;border-radius:50%;background:#64748b;color:white;font-size:10px;font-weight:700;box-shadow:0 1px 5px #0005">D</span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function agentIcon(status) {
  const color = statusColors[status] || '#2563eb';
  return L.divIcon({
    className: 'admin-live-pin',
    html: `<span style="display:grid;width:36px;height:36px;place-items:center;border:3px solid white;border-radius:50%;background:${color};color:white;font-size:18px;font-weight:700;box-shadow:0 2px 8px #0006">➤</span>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function validPosition(value) {
  return Number.isFinite(value?.lat) && Number.isFinite(value?.lng)
    && value.lat >= -90 && value.lat <= 90 && value.lng >= -180 && value.lng <= 180;
}

function ageLabel(value, now = Date.now()) {
  if (!value) return 'No location';
  const seconds = Math.max(0, Math.floor((now - new Date(value).getTime()) / 1000));
  if (!Number.isFinite(seconds)) return 'No location';
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
}

async function fetchAllOrdersByStatus(status, signal) {
  const result = [];
  let page = 1;
  let totalPages = 1;
  do {
    const response = await api.get('/api/orders', {
      params: { status, page, limit: 50 },
      signal,
    });
    result.push(...(response.data.orders || []));
    totalPages = response.data.totalPages || 1;
    page += 1;
  } while (page <= totalPages);
  return result;
}

function MapController({ mapRef, points }) {
  const map = useMap();
  const fitted = useRef(false);

  useEffect(() => {
    mapRef.current = map;
    const frame = window.requestAnimationFrame(() => map.invalidateSize());
    return () => {
      window.cancelAnimationFrame(frame);
      if (mapRef.current === map) mapRef.current = null;
    };
  }, [map, mapRef]);

  useEffect(() => {
    if (fitted.current || points.length === 0) return undefined;
    const frame = window.requestAnimationFrame(() => {
      map.invalidateSize();
      map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 14 });
      fitted.current = true;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [map, points]);

  return null;
}

function LiveAgentMarker({ order, positionRef, registerMarker }) {
  const position = positionRef.current.get(String(order._id).toLowerCase())?.position;
  if (!validPosition(position)) return null;

  return (
    <Marker
      position={[position.lat, position.lng]}
      icon={agentIcon(order.status)}
      ref={(marker) => registerMarker(order._id, marker)}
      title={`${order.orderId} agent`}
    >
      <Popup>
        <div className="space-y-1">
          <strong>{order.orderId}</strong>
          <p>{order.agent?.name || 'Agent'} · {formatStatus(order.status)}</p>
          <Link to={`/admin/orders/${order._id}`}>Open order details</Link>
        </div>
      </Popup>
    </Marker>
  );
}

function LiveMonitor() {
  const { socket, connected } = useSocket();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [clock, setClock] = useState(Date.now());
  const ordersRef = useRef([]);
  const markersRef = useRef(new Map());
  const positionRef = useRef(new Map());
  const mapRef = useRef(null);
  const refreshTimer = useRef(null);
  const popupTimer = useRef(null);

  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    Promise.all([
      Promise.all(activeStatuses.map((status) => fetchAllOrdersByStatus(status, controller.signal))).then((groups) => groups.flat()),
      api.get('/api/admin/agents', { signal: controller.signal }).then((response) => response.data.agents || []),
    ]).then(([allOrders, agents]) => {
      if (controller.signal.aborted) return;
      const locationByAgent = new Map(agents.map((agent) => [String(agent._id), agent.currentLocation]));
      const nextOrders = allOrders.sort((left, right) => new Date(right.placedAt) - new Date(left.placedAt));
      const activeIds = new Set(nextOrders.map((order) => String(order._id).toLowerCase()));
      for (const id of positionRef.current.keys()) {
        if (!activeIds.has(id)) {
          positionRef.current.delete(id);
          const frame = frameByOrder.get(id);
          if (frame) window.cancelAnimationFrame(frame);
          frameByOrder.delete(id);
        }
      }
      for (const order of nextOrders) {
        const key = String(order._id).toLowerCase();
        const existing = positionRef.current.get(key);
        const currentLocation = locationByAgent.get(String(order.agent?._id));
        const incomingTime = new Date(currentLocation?.updatedAt || 0).getTime();
        const existingTime = new Date(existing?.timestamp || 0).getTime();
        if (!existing || incomingTime >= existingTime) {
          positionRef.current.set(key, {
            position: validPosition(currentLocation) ? { lat: currentLocation.lat, lng: currentLocation.lng } : null,
            timestamp: currentLocation?.updatedAt || null,
          });
        }
      }
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
    }).catch((requestError) => {
      if (!controller.signal.aborted) setError(getErrorMessage(requestError));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  const registerMarker = useCallback((orderId, marker) => {
    const key = String(orderId).toLowerCase();
    const instance = marker?.leafletElement || marker;
    if (!instance) {
      markersRef.current.delete(key);
      return;
    }
    markersRef.current.set(key, instance);
    const latest = positionRef.current.get(key)?.position;
    if (validPosition(latest)) instance.setLatLng([latest.lat, latest.lng]);
  }, []);

  const animateTo = useCallback((orderId, destination) => {
    const key = String(orderId).toLowerCase();
    const marker = markersRef.current.get(key);
    const previousPosition = positionRef.current.get(key)?.position;
    positionRef.current.set(key, { position: destination, timestamp: new Date().toISOString() });
    if (!marker) return;

    const startPoint = marker.getLatLng();
    const start = { lat: startPoint.lat, lng: startPoint.lng };
    const begin = performance.now();
    const duration = 900;
    const priorFrame = frameByOrder.get(key);
    if (priorFrame) window.cancelAnimationFrame(priorFrame);

    function animate(now) {
      const progress = Math.min((now - begin) / duration, 1);
      marker.setLatLng([
        start.lat + (destination.lat - start.lat) * progress,
        start.lng + (destination.lng - start.lng) * progress,
      ]);
      if (progress < 1) frameByOrder.set(key, window.requestAnimationFrame(animate));
      else frameByOrder.delete(key);
    }
    if (!previousPosition || (start.lat === destination.lat && start.lng === destination.lng)) {
      marker.setLatLng([destination.lat, destination.lng]);
      return;
    }
    frameByOrder.set(key, window.requestAnimationFrame(animate));
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    function scheduleRefresh() {
      window.clearTimeout(refreshTimer.current);
      refreshTimer.current = window.setTimeout(refresh, 450);
    }
    function handleLocation(update) {
      if (!validPosition(update)) return;
      const id = String(update.orderId || '').toLowerCase();
      if (!ordersRef.current.some((order) => String(order._id).toLowerCase() === id)) return;
      const marker = markersRef.current.get(id);
      positionRef.current.set(id, {
        position: { lat: update.lat, lng: update.lng },
        timestamp: update.timestamp || new Date().toISOString(),
      });
      if (marker) animateTo(id, { lat: update.lat, lng: update.lng });
    }
    socket.on('location:update', handleLocation);
    socket.on('order:status', scheduleRefresh);
    socket.on('order:new', scheduleRefresh);
    return () => {
      socket.off('location:update', handleLocation);
      socket.off('order:status', scheduleRefresh);
      socket.off('order:new', scheduleRefresh);
      window.clearTimeout(refreshTimer.current);
    };
  }, [animateTo, refresh, socket]);

  useEffect(() => () => {
    for (const frame of frameByOrder.values()) window.cancelAnimationFrame(frame);
    frameByOrder.clear();
    window.clearTimeout(popupTimer.current);
  }, []);

  const points = useMemo(() => orders.flatMap((order) => {
    const values = [];
    if (Number.isFinite(order.pickup?.lat) && Number.isFinite(order.pickup?.lng)) values.push([order.pickup.lat, order.pickup.lng]);
    if (Number.isFinite(order.drop?.lat) && Number.isFinite(order.drop?.lng)) values.push([order.drop.lat, order.drop.lng]);
    const position = positionRef.current.get(String(order._id).toLowerCase())?.position;
    if (validPosition(position)) values.push([position.lat, position.lng]);
    return values;
  }), [orders]);

  function focusOrder(order) {
    const id = String(order._id).toLowerCase();
    const position = positionRef.current.get(id)?.position;
    const target = validPosition(position) ? [position.lat, position.lng] : [order.pickup.lat, order.pickup.lng];
    if (target.every(Number.isFinite)) mapRef.current?.flyTo(target, 15, { duration: 0.6 });
    window.clearTimeout(popupTimer.current);
    popupTimer.current = window.setTimeout(() => markersRef.current.get(id)?.openPopup(), 650);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold text-blue-700">Operations</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Live monitor</h1></div>
        <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200">
          <span className={`size-2.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          {connected ? 'Live connection' : 'Reconnecting'}
        </div>
      </header>

      {error && <div className="space-y-3"><ErrorMessage message={error} /><button type="button" onClick={refresh} className="min-h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold">Retry</button></div>}
      {loading ? (
        <div className="grid min-h-72 place-items-center"><Spinner label="Loading active deliveries" /></div>
      ) : orders.length === 0 ? (
        <EmptyState title="No active deliveries" description="Active orders will appear on the map when assigned or picked up." />
      ) : (
        <>
          <div className="flex flex-wrap gap-3 rounded-xl bg-white px-4 py-3 ring-1 ring-slate-200" aria-label="Map legend">
            {activeStatuses.map((status) => <span key={status} className="inline-flex items-center gap-2 text-xs font-medium text-slate-600"><span className="size-3 rounded-full" style={{ backgroundColor: statusColors[status] }} />{formatStatus(status)}</span>)}
            <span className="inline-flex items-center gap-2 text-xs text-slate-500"><span className="size-3 rounded-full bg-slate-400" />Pickup / drop</span>
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <Card className="overflow-hidden p-2 sm:p-3">
              <MapContainer center={points[0] || [19.076, 72.8777]} zoom={11} scrollWheelZoom className="h-[60vh] min-h-[360px] max-h-[680px] w-full rounded-xl">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapController mapRef={mapRef} points={points} />
                {orders.map((order) => (
                  <Fragment key={`route-${order._id}`}>
                    {Number.isFinite(order.pickup?.lat) && Number.isFinite(order.pickup?.lng) && <Marker position={[order.pickup.lat, order.pickup.lng]} icon={pickupIcon} ref={(marker) => registerMarker(order._id, marker)}><Popup>{order.orderId} pickup</Popup></Marker>}
                    {Number.isFinite(order.drop?.lat) && Number.isFinite(order.drop?.lng) && <Marker position={[order.drop.lat, order.drop.lng]} icon={dropIcon}><Popup>{order.orderId} drop-off</Popup></Marker>}
                    <LiveAgentMarker order={order} positionRef={positionRef} registerMarker={registerMarker} />
                  </Fragment>
                ))}
              </MapContainer>
            </Card>

            <Card className="max-h-[680px] overflow-hidden p-0">
              <div className="border-b border-slate-100 px-4 py-4">
                <h2 className="font-bold text-slate-900">Active deliveries <span className="ml-1 text-sm font-medium text-slate-500">({orders.length})</span></h2>
                <p className="mt-1 text-xs text-slate-500">Select an order to focus the map.</p>
              </div>
              <ul className="max-h-[360px] divide-y divide-slate-100 overflow-y-auto lg:max-h-[620px]">
                {orders.map((order) => {
                  const position = positionRef.current.get(String(order._id).toLowerCase());
                  const updatedAt = position?.timestamp;
                  const age = ageLabel(updatedAt, clock);
                  const updatedTime = new Date(updatedAt || 0).getTime();
                  const stale = !updatedAt || !Number.isFinite(updatedTime) || clock - updatedTime > 60000;
                  return (
                    <li key={order._id}>
                      <button type="button" onClick={() => focusOrder(order)} className="w-full p-4 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500">
                        <div className="flex items-start justify-between gap-2"><span className="font-bold text-slate-900">{order.orderId}</span><StatusBadge status={order.status} /></div>
                        <p className="mt-1 truncate text-sm text-slate-600">{order.agent?.name || 'Unassigned agent'}</p>
                        <p className={`mt-2 text-xs ${stale ? 'font-semibold text-amber-700' : 'text-slate-500'}`}>{stale ? 'Stale · ' : 'Updated '}{age}</p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

export default LiveMonitor;
