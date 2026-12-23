// Geographic helpers for live delivery tracking.
export function haversineKm(first, second) {
  if (
    !first
    || !second
    || !Number.isFinite(first.lat)
    || !Number.isFinite(first.lng)
    || !Number.isFinite(second.lat)
    || !Number.isFinite(second.lng)
  ) {
    return null;
  }

  const radians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDifference = radians(second.lat - first.lat);
  const longitudeDifference = radians(second.lng - first.lng);
  const haversine = (
    Math.sin(latitudeDifference / 2) ** 2
    + Math.cos(radians(first.lat))
    * Math.cos(radians(second.lat))
    * Math.sin(longitudeDifference / 2) ** 2
  );
  const boundedHaversine = Math.max(0, Math.min(1, haversine));

  return 6371 * 2 * Math.atan2(
    Math.sqrt(boundedHaversine),
    Math.sqrt(1 - boundedHaversine),
  );
}
