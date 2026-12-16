/** Distance in km between two points (haversine). */
export function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const rad = d => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** The zone whose circle holds the point, else null. Where zones overlap, `currentId` is kept if it still fits. */
export function zoneFor(zones, lat, lng, currentId) {
  if (lat == null || lng == null) return null;
  const hits = zones.filter(z => z.isActive !== false && distanceKm(z.latitude, z.longitude, lat, lng) <= z.radiusKm);
  return hits.find(z => String(z._id) === String(currentId)) || hits[0] || null;
}
