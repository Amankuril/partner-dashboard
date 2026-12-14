/** Distance in km between two points (haversine). */
export function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const rad = d => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** The first zone whose circle holds the point, else null. */
export const zoneFor = (zones, lat, lng) =>
  lat == null || lng == null ? null : zones.find(z => z.isActive !== false && distanceKm(z.latitude, z.longitude, lat, lng) <= z.radiusKm) || null;
