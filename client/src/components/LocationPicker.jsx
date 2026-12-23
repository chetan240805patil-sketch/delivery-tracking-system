// Map-based pickup and drop pin selection with explicit address lookup.
import { useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import markerRetina from 'leaflet/dist/images/marker-icon-2x.png';
import markerImage from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import Input from './Input.jsx';

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerRetina,
  iconUrl: markerImage,
  shadowUrl: markerShadow,
});

const MUMBAI = [19.076, 72.8777];
const pinIcons = {
  pickup: L.divIcon({
    className: 'location-pin',
    html: '<span style="display:grid;width:34px;height:34px;place-items:center;border:3px solid white;border-radius:50% 50% 50% 0;background:#2563eb;color:white;font-weight:700;box-shadow:0 2px 6px #0005;transform:rotate(-45deg)"><span style="transform:rotate(45deg)">P</span></span>',
    iconSize: [34, 34],
    iconAnchor: [17, 30],
  }),
  drop: L.divIcon({
    className: 'location-pin',
    html: '<span style="display:grid;width:34px;height:34px;place-items:center;border:3px solid white;border-radius:50% 50% 50% 0;background:#e11d48;color:white;font-weight:700;box-shadow:0 2px 6px #0005;transform:rotate(-45deg)"><span style="transform:rotate(45deg)">D</span></span>',
    iconSize: [34, 34],
    iconAnchor: [17, 30],
  }),
};

function ClickToPlace({ activeLocation, onLocationChange }) {
  useMapEvents({
    click(event) {
      onLocationChange(activeLocation, {
        lat: event.latlng.lat,
        lng: event.latlng.lng,
      });
    },
  });
  return null;
}

function AddressSearch({ kind, address, onSelect, onAddressChange }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState([]);

  async function searchAddress() {
    const query = address.trim();
    if (!query) {
      setError('Enter an address to search.');
      setResults([]);
      return;
    }

    setLoading(true);
    setError('');
    setResults([]);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Address search is unavailable right now.');
      const matches = await response.json();
      if (!Array.isArray(matches)) throw new Error('Address search returned an unexpected response.');
      if (matches.length === 0) {
        setError('No matching addresses found. Try adding a city or area.');
      } else {
        setResults(matches);
      }
    } catch (searchError) {
      setError(searchError.message || 'Could not search addresses. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function chooseResult(result) {
    const lat = Number(result.lat);
    const lng = Number(result.lon);
    if (
      !Number.isFinite(lat)
      || !Number.isFinite(lng)
      || lat < -90
      || lat > 90
      || lng < -180
      || lng > 180
    ) {
      setError('This result does not have valid map coordinates.');
      return;
    }
    onSelect(kind, {
      address: result.display_name,
      lat,
      lng,
    });
    setResults([]);
    setError('');
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={`${kind}-address`}
          label={`${kind === 'pickup' ? 'Pickup' : 'Drop'} address`}
          value={address}
          onChange={(event) => {
            onAddressChange(kind, event.target.value);
            setResults([]);
            setError('');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              searchAddress();
            }
          }}
          placeholder="Enter a street, area, or landmark"
          className="sm:flex-1"
        />
        <button
          type="button"
          className="min-h-11 self-end rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          onClick={searchAddress}
          disabled={loading}
        >
          {loading ? 'Searching…' : 'Search address'}
        </button>
      </div>
      <p className="text-xs text-slate-500">Address results are provided by OpenStreetMap.</p>
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      {results.length > 0 && (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white" aria-label={`${kind} address results`}>
          {results.map((result) => (
            <li key={`${result.place_id}-${result.lat}-${result.lon}`}>
              <button
                type="button"
                className="w-full px-3 py-3 text-left text-sm text-slate-700 hover:bg-blue-50"
                onClick={() => chooseResult(result)}
              >
                {result.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LocationPicker({
  pickup,
  drop,
  activeLocation,
  onActiveChange,
  onLocationChange,
}) {
  const locations = { pickup, drop };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Choose which map pin to set">
        <button
          type="button"
          aria-pressed={activeLocation === 'pickup'}
          onClick={() => onActiveChange('pickup')}
          className={`min-h-10 rounded-xl px-3 text-sm font-semibold ${activeLocation === 'pickup' ? 'bg-blue-600 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
        >
          Set pickup
        </button>
        <button
          type="button"
          aria-pressed={activeLocation === 'drop'}
          onClick={() => onActiveChange('drop')}
          className={`min-h-10 rounded-xl px-3 text-sm font-semibold ${activeLocation === 'drop' ? 'bg-rose-600 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
        >
          Set drop
        </button>
        {['pickup', 'drop'].map((kind) => (
          <button
            key={kind}
            type="button"
            className="min-h-10 rounded-xl px-3 text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
            onClick={() => onLocationChange(kind, { lat: null, lng: null })}
          >
            Clear {kind}
          </button>
        ))}
        <span className="basis-full text-xs text-slate-500 sm:basis-auto">
          Click the map to place the {activeLocation} pin. Drag a pin to adjust it.
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <MapContainer center={MUMBAI} zoom={12} scrollWheelZoom={false} className="h-[320px] w-full sm:h-[380px]">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickToPlace activeLocation={activeLocation} onLocationChange={onLocationChange} />
          {['pickup', 'drop'].map((kind) => {
            const location = locations[kind];
            if (!Number.isFinite(location.lat) || !Number.isFinite(location.lng)) return null;
            return (
              <Marker
                key={kind}
                position={[location.lat, location.lng]}
                icon={pinIcons[kind]}
                draggable
                eventHandlers={{
                  dragend(event) {
                    const point = event.target.getLatLng();
                    onLocationChange(kind, { lat: point.lat, lng: point.lng });
                  },
                }}
              />
            );
          })}
        </MapContainer>
      </div>

      <div className="grid gap-2 text-xs text-slate-500 sm:grid-cols-2" aria-live="polite">
        {['pickup', 'drop'].map((kind) => {
          const { lat, lng } = locations[kind];
          return (
            <p key={kind}>
              <span className="font-semibold capitalize text-slate-700">{kind} coordinates:</span>{' '}
              {Number.isFinite(lat) && Number.isFinite(lng) ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'Not set'}
            </p>
          );
        })}
      </div>
    </div>
  );
}

export { AddressSearch };
export default LocationPicker;
