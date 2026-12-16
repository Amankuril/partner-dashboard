import { useEffect, useRef, useState } from 'react';
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Crosshair, Loader2, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from './ui';

// A round pin in the brand colour (Leaflet's default marker images do not survive bundling).
const pin = L.divIcon({
  className: '',
  html: '<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--brand);border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,.35)"></div>',
  iconSize: [26, 26],
  iconAnchor: [13, 26],
});
const smallPin = L.divIcon({
  className: '',
  html: '<div style="width:14px;height:14px;border-radius:50%;background:#d97706;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

export const DEFAULT_CENTER = [22.7196, 75.8577]; // Indore

const NOMINATIM = 'https://nominatim.openstreetmap.org';

/** Turns a point into an address with OpenStreetMap (free, no key). */
export async function reverseGeocode(lat, lng) {
  try {
    const r = await fetch(`${NOMINATIM}/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`, { headers: { 'Accept-Language': 'en' } });
    const d = await r.json();
    const a = d.address || {};
    return {
      formattedAddress: d.display_name || '',
      area: a.suburb || a.neighbourhood || a.quarter || a.village || '',
      city: a.city || a.town || a.county || a.state_district || '',
      state: a.state || '',
      pincode: a.postcode || '',
      addressLine1: [a.house_number, a.road].filter(Boolean).join(', '),
    };
  } catch {
    return null;
  }
}

function ClickToMove({ onPick }) {
  useMapEvents({ click: e => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function Recenter({ center, zoom }) {
  const map = useMap();
  const last = useRef('');
  useEffect(() => {
    const key = center.join(',');
    if (key !== last.current) { last.current = key; map.setView(center, zoom ?? map.getZoom(), { animate: true }); }
  }, [center, zoom, map]);
  return null;
}

/**
 * A map to drop a pin on: click the map, drag the pin, search a place or use this computer's location.
 * `onChange({ latitude, longitude, address })` gets the point and, when found, its address.
 * `radiusKm` draws a circle (zones); `others` shows other pins for reference.
 */
export default function MapPicker({ latitude, longitude, onChange, radiusKm, height = 320, others = [], circleColor }) {
  const has = latitude != null && longitude != null && latitude !== '' && Number.isFinite(Number(latitude));
  const [center, setCenter] = useState(has ? [Number(latitude), Number(longitude)] : DEFAULT_CENTER);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const picks = useRef(0);

  const pick = async (lat, lng, recenter = false) => {
    const p = [Number(lat.toFixed(6)), Number(lng.toFixed(6))];
    picks.current += 1;
    const mine = picks.current;
    if (recenter) setCenter(p);
    onChange({ latitude: p[0], longitude: p[1], address: null });
    const address = await reverseGeocode(p[0], p[1]);
    // the pin may have moved again while the address was looked up: the newest one wins
    if (address && mine === picks.current) onChange({ latitude: p[0], longitude: p[1], address });
  };

  const search = async e => {
    e?.preventDefault();
    if (q.trim().length < 3) return;
    setBusy(true);
    try {
      const r = await fetch(`${NOMINATIM}/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`, { headers: { 'Accept-Language': 'en' } });
      const [hit] = await r.json();
      if (!hit) toast.error('No place found. Try a nearby landmark or area.');
      else await pick(Number(hit.lat), Number(hit.lon), true);
    } catch { toast.error('Search is not reachable right now.'); } finally { setBusy(false); }
  };

  const locate = () => {
    if (!navigator.geolocation) return toast.error('This browser cannot share its location.');
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      p => { setBusy(false); pick(p.coords.latitude, p.coords.longitude, true); },
      () => { setBusy(false); toast.error('Location permission was denied.'); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <form onSubmit={search} className="flex items-center gap-2 border-b border-line bg-surface-2 p-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search an area, street or landmark" className="h-8.5 w-full rounded-lg border border-line bg-surface pl-8 pr-3 text-sm outline-none focus:border-brand" />
        </div>
        <Button type="submit" size="sm" variant="secondary" disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : 'Search'}</Button>
        <Button size="sm" variant="secondary" icon={Crosshair} onClick={locate} disabled={busy}>My location</Button>
      </form>
      <div style={{ height }} className="relative z-0">
        <MapContainer center={center} zoom={has ? 15 : 12} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <Recenter center={center} />
          <ClickToMove onPick={(a, b) => pick(a, b)} />
          {others.map(o => <Marker key={o.id} position={[o.latitude, o.longitude]} icon={smallPin} title={o.name} />)}
          {has && (
            <>
              <Marker position={[Number(latitude), Number(longitude)]} icon={pin} draggable eventHandlers={{ dragend: e => { const p = e.target.getLatLng(); pick(p.lat, p.lng); } }} />
              {radiusKm > 0 && <Circle center={[Number(latitude), Number(longitude)]} radius={radiusKm * 1000} pathOptions={{ color: circleColor || '#0e7c66', weight: 2, fillOpacity: 0.12 }} />}
            </>
          )}
        </MapContainer>
        {!has && <div className="pointer-events-none absolute inset-x-0 bottom-3 z-[400] mx-auto w-fit rounded-full bg-black/70 px-3 py-1.5 text-xs text-white">Click on the map to drop the pin</div>}
      </div>
    </div>
  );
}
