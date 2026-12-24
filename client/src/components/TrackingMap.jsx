// Live map with draggable-time animation, route trail, and follow controls.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import markerRetina from 'leaflet/dist/images/marker-icon-2x.png';
import markerImage from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import Button from './Button.jsx';

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerRetina,
  iconUrl: markerImage,
  shadowUrl: markerShadow,
});

const pickupIcon = L.divIcon({
  className: 'tracking-map-pin',
  html: '<span style="display:grid;width:32px;height:32px;place-items:center;border:3px solid white;border-radius:50%;background:#16a34a;color:white;font-weight:700;box-shadow:0 2px 6px #0005">P</span>',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});
const dropIcon = L.divIcon({
  className: 'tracking-map-pin',
  html: '<span style="display:grid;width:32px;height:32px;place-items:center;border:3px solid white;border-radius:50%;background:#dc2626;color:white;font-weight:700;box-shadow:0 2px 6px #0005">D</span>',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});
const agentIcon = L.divIcon({
  className: 'tracking-map-pin',
  html: '<span style="display:grid;width:38px;height:38px;place-items:center;border:3px solid white;border-radius:50%;background:#2563eb;color:white;font-size:21px;font-weight:700;box-shadow:0 2px 8px #0006">➤</span>',
  iconSize: [38, 38],
  iconAnchor: [19, 19],
});
const emptyTrail = [];

function coordinates(point) {
  if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return null;
  return [point.lat, point.lng];
}

function MapEvents({ onUserDrag }) {
  useMapEvents({
    dragstart: onUserDrag,
  });
  return null;
}

function MapController({ points, agentPosition, follow, recenterRequest, onUserDrag }) {
  const map = useMap();
  const hasFitted = useRef(false);
  const previousRecenter = useRef(recenterRequest);
  const agentLat = agentPosition?.lat;
  const agentLng = agentPosition?.lng;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => map.invalidateSize());
    return () => window.cancelAnimationFrame(frame);
  }, [map]);

  useEffect(() => {
    if (hasFitted.current || points.length === 0) return undefined;
    const frame = window.requestAnimationFrame(() => {
      map.invalidateSize();
      if (points.length === 1) {
        map.setView(points[0], 14);
      } else {
        map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 14 });
      }
      hasFitted.current = true;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [map, points]);

  useEffect(() => {
    if (previousRecenter.current === recenterRequest) return;
    previousRecenter.current = recenterRequest;
    if (points.length === 1) {
      map.flyTo(points[0], Math.max(map.getZoom(), 14), { duration: 0.6 });
    } else if (points.length > 1) {
      map.flyToBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 14, duration: 0.6 });
    }
  }, [map, points, recenterRequest]);

  useEffect(() => {
    if (follow && Number.isFinite(agentLat) && Number.isFinite(agentLng)) {
      map.panTo([agentLat, agentLng], { animate: true, duration: 0.6 });
    }
  }, [agentLat, agentLng, follow, map]);

  return <MapEvents onUserDrag={onUserDrag} />;
}

function TrackingMap({ pickup, drop, agentPosition, trail = [], status }) {
  const [follow, setFollow] = useState(true);
  const [recenterRequest, setRecenterRequest] = useState(0);
  const [animatedPosition, setAnimatedPosition] = useState(agentPosition);
  const animationFrame = useRef(null);
  const animatedPositionRef = useRef(agentPosition);
  const sourceTrail = trail || emptyTrail;
  const pickupLat = pickup?.lat;
  const pickupLng = pickup?.lng;
  const dropLat = drop?.lat;
  const dropLng = drop?.lng;
  const targetLat = agentPosition?.lat;
  const targetLng = agentPosition?.lng;
  const isFinished = status === 'DELIVERED' || status === 'CANCELLED';
  const pickupPoint = useMemo(
    () => coordinates({ lat: pickupLat, lng: pickupLng }),
    [pickupLat, pickupLng],
  );
  const dropPoint = useMemo(
    () => coordinates({ lat: dropLat, lng: dropLng }),
    [dropLat, dropLng],
  );
  const rawAgentPoint = useMemo(
    () => coordinates({ lat: targetLat, lng: targetLng }),
    [targetLat, targetLng],
  );
  const trailPoints = useMemo(() => sourceTrail.filter(
    (point) => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]),
  ), [sourceTrail]);
  const allPoints = useMemo(() => [
    ...(pickupPoint ? [pickupPoint] : []),
    ...(dropPoint ? [dropPoint] : []),
    ...trailPoints,
    ...(rawAgentPoint ? [rawAgentPoint] : []),
  ], [dropPoint, pickupPoint, rawAgentPoint, trailPoints]);

  useEffect(() => {
    animatedPositionRef.current = animatedPosition;
  }, [animatedPosition]);

  useEffect(() => {
    if (isFinished) setFollow(false);
  }, [isFinished]);

  useEffect(() => {
    if (!Number.isFinite(targetLat) || !Number.isFinite(targetLng)) return undefined;

    const currentPosition = animatedPositionRef.current;
    const start = currentPosition
      && Number.isFinite(currentPosition.lat)
      && Number.isFinite(currentPosition.lng)
      ? currentPosition
      : { lat: targetLat, lng: targetLng };
    const end = { lat: targetLat, lng: targetLng };
    const startTime = performance.now();
    const duration = 1000;

    if (start.lat === end.lat && start.lng === end.lng) {
      setAnimatedPosition(end);
      return undefined;
    }

    function animate(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      setAnimatedPosition({
        lat: start.lat + (end.lat - start.lat) * progress,
        lng: start.lng + (end.lng - start.lng) * progress,
      });
      if (progress < 1) animationFrame.current = window.requestAnimationFrame(animate);
    }

    animationFrame.current = window.requestAnimationFrame(animate);
    return () => {
      if (animationFrame.current !== null) {
        window.cancelAnimationFrame(animationFrame.current);
        animationFrame.current = null;
      }
    };
  }, [targetLat, targetLng]);

  useEffect(() => () => {
    if (animationFrame.current !== null) window.cancelAnimationFrame(animationFrame.current);
  }, []);

  const agentPoint = coordinates(animatedPosition);
  const routeStart = agentPoint || pickupPoint;
  const dashedRoute = routeStart && dropPoint ? [routeStart, dropPoint] : [];
  const center = pickupPoint || dropPoint || [19.076, 72.8777];
  const disableFollow = useCallback(() => setFollow(false), []);

  function recenter() {
    setFollow(!isFinished);
    setRecenterRequest((current) => current + 1);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {status === 'IN_TRANSIT' ? 'Agent position and route' : 'Pickup and drop-off route'}
        </p>
        <div className="flex gap-2">
          {!isFinished && (
            <Button
              type="button"
              variant={follow ? 'primary' : 'secondary'}
              className="min-h-9 px-3 py-1.5 text-xs"
              aria-pressed={follow}
              onClick={() => setFollow((current) => !current)}
            >
              Follow agent {follow ? 'On' : 'Off'}
            </Button>
          )}
          <Button type="button" variant="secondary" className="min-h-9 px-3 py-1.5 text-xs" onClick={recenter}>
            Re-center
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <MapContainer center={center} zoom={12} scrollWheelZoom={false} className="h-[320px] w-full lg:h-[480px]">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapController
            points={allPoints}
            agentPosition={agentPosition}
            follow={follow}
            recenterRequest={recenterRequest}
            onUserDrag={disableFollow}
          />
          {pickupPoint && <Marker position={pickupPoint} icon={pickupIcon} title="Pickup" />}
          {dropPoint && <Marker position={dropPoint} icon={dropIcon} title="Drop-off" />}
          {agentPoint && <Marker position={agentPoint} icon={agentIcon} title="Delivery agent" />}
          {trailPoints.length > 1 && (
            <Polyline positions={trailPoints} pathOptions={{ color: '#2563eb', weight: 4, opacity: 0.75 }} />
          )}
          {dashedRoute.length > 1 && (
            <Polyline positions={dashedRoute} pathOptions={{ color: '#64748b', weight: 2, dashArray: '7 8', opacity: 0.8 }} />
          )}
        </MapContainer>
      </div>
    </div>
  );
}

export default memo(TrackingMap);
