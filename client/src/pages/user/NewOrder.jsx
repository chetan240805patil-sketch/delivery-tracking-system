// Creates a delivery order with mapped pickup and drop-off coordinates.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/axios.js';
import Button from '../../components/Button.jsx';
import Card from '../../components/Card.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import Input from '../../components/Input.jsx';
import LocationPicker, { AddressSearch } from '../../components/LocationPicker.jsx';
import { useToast } from '../../hooks/useToast.js';

const initialLocations = {
  pickup: { address: '', lat: null, lng: null },
  drop: { address: '', lat: null, lng: null },
};

function NewOrder() {
  const [locations, setLocations] = useState(initialLocations);
  const [activeLocation, setActiveLocation] = useState('pickup');
  const [packageDetails, setPackageDetails] = useState('');
  const [errors, setErrors] = useState({ pickup: {}, drop: {} });
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { showToast } = useToast();

  function updateAddress(kind, address) {
    setLocations((current) => ({
      ...current,
      [kind]: { ...current[kind], address },
    }));
    setErrors((current) => ({
      ...current,
      [kind]: { ...current[kind], address: '' },
    }));
  }

  function updateLocation(kind, values) {
    setLocations((current) => ({
      ...current,
      [kind]: { ...current[kind], ...values },
    }));
    setErrors((current) => ({
      ...current,
      [kind]: { ...current[kind], coordinates: '' },
    }));
  }

  function validate() {
    const nextErrors = { pickup: {}, drop: {} };
    for (const kind of ['pickup', 'drop']) {
      const location = locations[kind];
      if (!location.address.trim()) nextErrors[kind].address = 'Enter an address.';
      if (
        !Number.isFinite(location.lat)
        || !Number.isFinite(location.lng)
        || location.lat < -90
        || location.lat > 90
        || location.lng < -180
        || location.lng > 180
      ) {
        nextErrors[kind].coordinates = `Set a valid ${kind} pin on the map.`;
      }
    }
    setErrors(nextErrors);
    return !nextErrors.pickup.address
      && !nextErrors.pickup.coordinates
      && !nextErrors.drop.address
      && !nextErrors.drop.coordinates;
  }

  async function submitOrder(event) {
    event.preventDefault();
    setServerError('');
    if (!validate()) return;

    setLoading(true);
    try {
      const payload = {
        pickup: locations.pickup,
        drop: locations.drop,
      };
      if (packageDetails.trim()) payload.packageDetails = packageDetails.trim();
      const response = await api.post('/api/orders', payload);
      const order = response.data.order;
      showToast('Your order has been placed.', 'success');
      navigate(`/orders/${order._id}`);
    } catch (requestError) {
      setServerError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-blue-700">New delivery</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Place an order</h1>
        <p className="mt-2 text-sm text-slate-600">Add pickup and drop-off details, then choose both map pins.</p>
      </div>

      <Card className="p-4 sm:p-6">
        <form className="space-y-6" onSubmit={submitOrder} noValidate>
          <ErrorMessage message={serverError} />

          <div className="grid gap-5">
            <div className="space-y-2">
              <AddressSearch
                kind="pickup"
                address={locations.pickup.address}
                onAddressChange={updateAddress}
                onSelect={(kind, selection) => {
                  setLocations((current) => ({ ...current, [kind]: selection }));
                  setErrors((current) => ({ ...current, [kind]: {} }));
                  setActiveLocation(kind);
                }}
              />
              {errors.pickup.address && <p className="text-sm text-red-600">{errors.pickup.address}</p>}
              {errors.pickup.coordinates && <p className="text-sm text-red-600">{errors.pickup.coordinates}</p>}
            </div>
            <div className="space-y-2">
              <AddressSearch
                kind="drop"
                address={locations.drop.address}
                onAddressChange={updateAddress}
                onSelect={(kind, selection) => {
                  setLocations((current) => ({ ...current, [kind]: selection }));
                  setErrors((current) => ({ ...current, [kind]: {} }));
                  setActiveLocation(kind);
                }}
              />
              {errors.drop.address && <p className="text-sm text-red-600">{errors.drop.address}</p>}
              {errors.drop.coordinates && <p className="text-sm text-red-600">{errors.drop.coordinates}</p>}
            </div>
          </div>

          <LocationPicker
            pickup={locations.pickup}
            drop={locations.drop}
            activeLocation={activeLocation}
            onActiveChange={setActiveLocation}
            onLocationChange={updateLocation}
          />

          <div className="space-y-1.5">
            <label htmlFor="package-details" className="block text-sm font-medium text-slate-700">
              Package details <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="package-details"
              rows="3"
              maxLength="1000"
              value={packageDetails}
              onChange={(event) => setPackageDetails(event.target.value)}
              placeholder="Describe the package or any delivery instructions"
              className="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => navigate('/orders')}>Back to orders</Button>
            <Button type="submit" loading={loading}>Place order</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default NewOrder;
