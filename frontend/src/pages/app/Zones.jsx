import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Circle as CircleIcon, Edit3, MapPinned, Plus, Store, Trash2 } from 'lucide-react';
import { Circle, MapContainer, Marker, TileLayer, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import { api } from '../../api/client';
import { useVocab } from '../../lib/vocab';
import { KIND } from '../../lib/validate';
import { Badge, Button, Card, ConfirmDialog, Drawer, Empty, ErrorState, Field, PageHeader, PageLoader, Switch } from '../../components/ui';
import MapPicker, { DEFAULT_CENTER } from '../../components/MapPicker';

const COLORS = ['#0e7c66', '#d97706', '#6366f1', '#db2777', '#0891b2', '#65a30d'];
const dot = L.divIcon({ className: '', html: '<div style="width:14px;height:14px;border-radius:4px;background:#111;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>', iconSize: [14, 14], iconAnchor: [7, 7] });

function ZoneDrawer({ zone, outlets, onClose, onSaved }) {
  const [f, setF] = useState(zone === 'new' ? { name: '', serviceLocation: '', latitude: null, longitude: null, radiusKm: '5' } : { name: zone.name, serviceLocation: zone.serviceLocation, latitude: zone.latitude, longitude: zone.longitude, radiusKm: String(zone.radiusKm), isActive: zone.isActive });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, radiusKm: Number(f.radiusKm) };
      if (zone === 'new') await api('/zones', { method: 'POST', body }); else await api(`/zones/${zone.id}`, { method: 'PATCH', body });
      toast.success('Zone saved. Outlets inside it were updated.');
      onSaved();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Drawer open onClose={onClose} title={zone === 'new' ? 'New delivery zone' : `Edit ${zone.name}`} subtitle="A circle on the map: its centre and how far it reaches." width="max-w-2xl"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={f.name.trim().length < 2 || f.latitude == null || !Number(f.radiusKm)} onClick={save}>Save zone</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Zone name" required value={f.name} onChange={x => setF({ ...f, name: x })} placeholder="e.g. Indore Central" />
          <Field label="Area served" hint="Optional" value={f.serviceLocation} onChange={x => setF({ ...f, serviceLocation: x })} placeholder="e.g. Vijay Nagar, Palasia" />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between"><span className="text-[13px] font-medium text-ink-2">Radius: <span className="font-semibold text-ink">{f.radiusKm || 0} km</span></span><Field className="w-24" suffix="km" value={f.radiusKm} filter={KIND.decimal} onChange={x => setF({ ...f, radiusKm: x })} /></div>
          <input type="range" min="0.5" max="20" step="0.5" value={Number(f.radiusKm) || 0.5} onChange={e => setF({ ...f, radiusKm: e.target.value })} className="w-full accent-[var(--brand)]" />
        </div>
        <MapPicker latitude={f.latitude} longitude={f.longitude} radiusKm={Number(f.radiusKm) || 0} height={380} others={outlets.filter(o => o.latitude != null)}
          onChange={({ latitude, longitude, address }) => setF(p => ({ ...p, latitude, longitude, serviceLocation: p.serviceLocation || (address ? [address.area, address.city].filter(Boolean).join(', ') : '') }))} />
        <p className="text-xs text-ink-3">Orange dots are your outlets. Click the map to set the centre; drag the pin to move it.</p>
        {zone !== 'new' && <div className="flex items-center justify-between rounded-lg border border-line px-3 py-2.5"><span className="text-sm text-ink-2">Zone active</span><Switch checked={f.isActive} onChange={x => setF({ ...f, isActive: x })} /></div>}
      </div>
    </Drawer>
  );
}

export default function Zones() {
  const v = useVocab();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const load = async () => { try { setData(await api('/zones')); setError(null); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, []);
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const pinned = data.outlets.filter(o => o.latitude != null);
  const center = data.zones[0] ? [data.zones[0].latitude, data.zones[0].longitude] : pinned[0] ? [pinned[0].latitude, pinned[0].longitude] : DEFAULT_CENTER;
  return (
    <div>
      <PageHeader title="Delivery Zones & Radius" subtitle={`Where you deliver. Each ${v.outlet} is placed in the zone that holds its map pin.`} actions={<Button icon={Plus} onClick={() => setEdit('new')}>New zone</Button>} />
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <Card padded={false} className="overflow-hidden">
          <div className="relative z-0 h-[340px] sm:h-[460px] xl:h-[560px]">
            <MapContainer center={center} zoom={12} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
              <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {data.zones.map((z, i) => (
                <Circle key={z.id} center={[z.latitude, z.longitude]} radius={z.radiusKm * 1000} pathOptions={{ color: COLORS[i % COLORS.length], weight: 2, fillOpacity: z.isActive ? 0.14 : 0.04, dashArray: z.isActive ? undefined : '6 6' }}>
                  <Tooltip>{z.name} · {z.radiusKm} km</Tooltip>
                </Circle>
              ))}
              {pinned.map(o => <Marker key={o.id} position={[o.latitude, o.longitude]} icon={dot}><Tooltip>{o.name}</Tooltip></Marker>)}
            </MapContainer>
          </div>
        </Card>
        <div className="space-y-3">
          {!data.zones.length && <Card><Empty icon={MapPinned} title="No delivery zones yet" action={<Button icon={Plus} onClick={() => setEdit('new')}>Create a zone</Button>}>Draw the area you deliver to. Most kitchens cover 4–7 km.</Empty></Card>}
          {data.zones.map((z, i) => (
            <Card key={z.id} className="p-4">
              <div className="flex items-start gap-3">
                <CircleIcon className="mt-1 size-4 shrink-0" style={{ color: COLORS[i % COLORS.length], fill: COLORS[i % COLORS.length], fillOpacity: 0.25 }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2"><p className="truncate font-semibold text-ink">{z.name}</p>{!z.isActive && <Badge>Inactive</Badge>}</div>
                  <p className="text-xs text-ink-3">{z.radiusKm} km radius{z.serviceLocation && ` · ${z.serviceLocation}`}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">{z.outlets.length ? z.outlets.map(o => <Badge key={o.id} tone="brand"><Store className="size-3" />{o.name}</Badge>) : <span className="text-xs text-ink-3">No {v.outlet} inside yet</span>}</div>
                </div>
                <div className="flex gap-0.5"><Button size="xs" variant="ghost" icon={Edit3} onClick={() => setEdit(z)}>Edit</Button><Button size="xs" variant="ghost" icon={Trash2} className="text-danger" onClick={() => setDel(z)} /></div>
              </div>
            </Card>
          ))}
          {data.outlets.filter(o => !o.zoneId).length > 0 && data.zones.length > 0 && (
            <Card className="border-warning/40 p-4"><p className="text-[13px] font-medium text-warning">Outside every zone</p><p className="mt-1 text-xs text-ink-3">{data.outlets.filter(o => !o.zoneId).map(o => o.name).join(', ')}. Widen a zone or add one around {data.outlets.filter(o => !o.zoneId).length > 1 ? 'them' : 'it'}.</p></Card>
          )}
        </div>
      </div>
      {edit && <ZoneDrawer zone={edit} outlets={data.outlets} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Delete this zone?" message={`${del?.name} will be removed.`} confirmLabel="Delete zone"
        onConfirm={async () => { try { await api(`/zones/${del.id}`, { method: 'DELETE' }); toast.success('Zone deleted'); load(); } catch (e) { toast.error(e.message); throw e; } }} />
    </div>
  );
}
