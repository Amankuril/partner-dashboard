import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Clock, MapPin, Phone, Store, Truck, UtensilsCrossed } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useConfig } from '../../context/ConfigContext';
import { useVocab } from '../../lib/vocab';
import { DAYS, KIND } from '../../lib/validate';
import { Alert, Button, Card, CardHeader, Checkbox, Chip, ErrorState, Field, Label, PageLoader, Segmented } from '../../components/ui';
import { ImageUpload, MultiImageUpload } from '../../components/ui/ImageUpload';
import MapPicker from '../../components/MapPicker';

const FALLBACK_CUISINES = ['North Indian', 'South Indian', 'Chinese', 'Fast Food', 'Pizza', 'Biryani', 'Desserts', 'Beverages', 'Street Food', 'Healthy', 'Bakery', 'Cafe'];

/** Everything about one outlet: how customers see it, where it is, when it is open and how it delivers. */
export default function OutletEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const v = useVocab();
  const { refresh } = useAuth();
  const config = useConfig();
  const [f, setF] = useState(null);
  const [meta, setMeta] = useState(null);
  const [zones, setZones] = useState([]);
  const [error, setError] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api(`/outlets/${id}`), api('/zones')]).then(([d, z]) => {
      const o = d.outlet;
      setMeta(o);
      setZones(z.zones);
      setF({
        name: o.name, logo: o.logo, images: o.images, description: o.description,
        addressLine1: o.addressLine1, area: o.area, landmark: o.landmark, city: o.city, state: o.state, pincode: o.pincode, formattedAddress: o.formattedAddress,
        latitude: o.latitude, longitude: o.longitude, openingTime: o.openingTime, closingTime: o.closingTime, openDays: o.openDays,
        isVeg: o.isVeg, cuisines: o.cuisines, menuImages: o.menuImages, estimatedDeliveryTimeMinutes: String(o.estimatedDeliveryTimeMinutes ?? ''), preparationTimeMinutes: String(o.preparationTimeMinutes ?? ''),
        deliveryRadiusKm: String(o.deliveryRadiusKm ?? ''), delivery: o.delivery, pickup: o.pickup, contactNumber: o.contactNumber, email: o.email, minOrderValue: String(o.minOrderValue || ''), packagingCharge: String(o.packagingCharge || ''),
      });
    }).catch(setError);
  }, [id]);

  if (error) return <ErrorState error={error} />;
  if (!f) return <PageLoader />;
  const set = (k, x) => { setF(p => ({ ...p, [k]: x })); setErrors(p => ({ ...p, [k]: undefined })); };
  const toggle = (k, x) => set(k, f[k].includes(x) ? f[k].filter(y => y !== x) : [...f[k], x]);
  const zoneHit = zones.find(z => z.outlets.some(o => o.id === id));

  const save = async () => {
    const e = {};
    if (f.name.trim().length < 2) e.name = `Enter the ${v.outlet} name.`;
    if (!f.addressLine1.trim()) e.addressLine1 = 'Enter the address.';
    if (!f.city.trim()) e.city = 'Enter the city.';
    if (f.pincode && !/^\d{6}$/.test(f.pincode)) e.pincode = 'Pincode is 6 digits.';
    if (f.latitude == null) e.location = 'Drop the pin on the map.';
    if (f.contactNumber && !/^[6-9]\d{9}$/.test(f.contactNumber)) e.contactNumber = 'Enter a valid 10-digit number.';
    if (!v.isQc && !f.cuisines.length) e.cuisines = 'Pick at least one cuisine.';
    if (!f.delivery && !f.pickup) e.delivery = 'Offer delivery, pickup or both.';
    setErrors(e);
    if (Object.keys(e).length) return toast.error(Object.values(e)[0]);
    setBusy(true);
    try {
      const d = await api(`/outlets/${id}`, { method: 'PUT', body: { ...f, estimatedDeliveryTimeMinutes: Number(f.estimatedDeliveryTimeMinutes) || 30, preparationTimeMinutes: Number(f.preparationTimeMinutes) || 0, deliveryRadiusKm: Number(f.deliveryRadiusKm) || 5, minOrderValue: Number(f.minOrderValue) || 0, packagingCharge: Number(f.packagingCharge) || 0 } });
      // the first time an outlet is complete, put it online
      if (d.outlet.complete && !meta.complete && !d.outlet.isAcceptingOrders) await api(`/outlets/${id}/accepting`, { method: 'PATCH', body: { isAcceptingOrders: true } });
      toast.success(d.outlet.complete && !meta.complete ? `${v.Outlet} is complete and online!` : 'Saved');
      await refresh();
      window.dispatchEvent(new Event('pd:outlet-changed'));
      nav('/outlets');
    } catch (err) { if (err.fields) setErrors(err.fields); toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/outlets" className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-3 hover:text-ink"><ArrowLeft className="size-4" />{v.isQc ? 'My Store' : 'My Outlets'}</Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-[22px] font-bold text-ink">{meta.complete ? `Edit ${v.outlet}` : `Set up ${meta.name}`}</h1><p className="mt-1 text-sm text-ink-3">Changes are visible to customers as soon as you save.</p></div>
        <Button loading={busy} onClick={save}>Save {v.outlet}</Button>
      </div>
      {!meta.complete && <Alert tone="warning" className="mb-5" title="Almost there">Add the address with a map pin, {v.isQc ? '' : 'cuisines, '}timings and a contact number. The {v.outlet} goes online once it is complete.</Alert>}
      <div className="space-y-5">
        <Card>
          <CardHeader icon={Store} title={v.Outlet} subtitle={`How customers see this ${v.outlet}.`} />
          <div className="grid gap-5 md:grid-cols-[150px_1fr]">
            <ImageUpload label="Logo" hint="Optional" value={f.logo} onChange={x => set('logo', x)} aspect="aspect-square" />
            <div className="space-y-4">
              <Field label={`${v.Outlet} name`} required value={f.name} onChange={x => set('name', x)} error={errors.name} />
              <Field label="Description" hint="Optional" multiline rows={2} value={f.description} onChange={x => set('description', x.slice(0, 500))} />
              <MultiImageUpload label={`${v.Outlet} photos`} values={f.images} onChange={x => set('images', x)} max={10} />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader icon={MapPin} title="Location & address" subtitle="Pin the exact spot. Your delivery zone is found from the pin." action={zoneHit ? <span className="text-xs text-success">In zone: {zoneHit.name}</span> : <Link to="/zones" className="text-xs font-medium text-brand-text hover:underline">Add a delivery zone</Link>} />
          <MapPicker latitude={f.latitude} longitude={f.longitude} radiusKm={Number(f.deliveryRadiusKm) || 0} height={340}
            onChange={({ latitude, longitude, address }) => {
              setF(p => ({ ...p, latitude, longitude, ...(address ? { formattedAddress: address.formattedAddress, addressLine1: p.addressLine1 || address.addressLine1, area: address.area || p.area, city: address.city || p.city, state: address.state || p.state, pincode: (address.pincode || '').replace(/\D/g, '').slice(0, 6) || p.pincode } : {}) }));
              setErrors(p => ({ ...p, location: undefined }));
            }} />
          {errors.location && <p className="mt-2 text-xs text-danger">{errors.location}</p>}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field className="sm:col-span-2" label="Address (shop no., building, street)" required value={f.addressLine1} onChange={x => set('addressLine1', x)} error={errors.addressLine1} />
            <Field label="Area" hint="Optional" value={f.area} onChange={x => set('area', x)} />
            <Field label="Landmark" hint="Optional" value={f.landmark} onChange={x => set('landmark', x)} />
            <Field label="City" required value={f.city} onChange={x => set('city', x)} error={errors.city} />
            <div className="grid grid-cols-2 gap-4">
              <Field label="State" value={f.state} onChange={x => set('state', x)} />
              <Field label="Pincode" value={f.pincode} filter={KIND.pin} onChange={x => set('pincode', x)} error={errors.pincode} />
            </div>
          </div>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader icon={Clock} title="Timings" subtitle={<>Set different hours per day in <Link to="/timings" className="text-brand-text hover:underline">Operating Hours</Link>.</>} />
            <div className="grid grid-cols-2 gap-4">
              <Field label="Opens at" type="time" value={f.openingTime} onChange={x => set('openingTime', x)} error={errors.openingTime} />
              <Field label="Closes at" type="time" value={f.closingTime} onChange={x => set('closingTime', x)} error={errors.closingTime} />
            </div>
            <Label>Open on</Label>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map(d => <Chip key={d} size="sm" on={f.openDays.includes(d)} onClick={() => toggle('openDays', d)}>{d.slice(0, 3)}</Chip>)}
              <Chip size="sm" on={f.openDays.length === 7} onClick={() => set('openDays', f.openDays.length === 7 ? [] : DAYS)}>All days</Chip>
            </div>
          </Card>
          <Card>
            <CardHeader icon={Phone} title="Contact" subtitle="For customers and delivery partners." />
            <div className="space-y-4">
              <Field label={`${v.Outlet} contact number`} prefix="+91" value={f.contactNumber} filter={KIND.phone} onChange={x => set('contactNumber', x)} error={errors.contactNumber} />
              <Field label={`${v.Outlet} email`} hint="Optional" type="email" value={f.email} onChange={x => set('email', x)} error={errors.email} />
            </div>
          </Card>
        </div>

        {!v.isQc && (
          <Card>
            <CardHeader icon={UtensilsCrossed} title="Food" subtitle="Helps customers find you in search and filters." />
            <Label>Menu type</Label>
            <Segmented value={f.isVeg ? 'veg' : 'both'} onChange={x => set('isVeg', x === 'veg')} options={[{ value: 'veg', label: 'Pure veg' }, { value: 'both', label: 'Veg & non-veg' }]} />
            <div className="mt-5"><Label required>Cuisines</Label>
              <div className="flex flex-wrap gap-1.5">{(config.cuisines?.length ? config.cuisines : FALLBACK_CUISINES).map(c => <Chip key={c} size="sm" on={f.cuisines.includes(c)} onClick={() => toggle('cuisines', c)}>{c}</Chip>)}</div>
              {errors.cuisines && <p className="mt-1.5 text-xs text-danger">{errors.cuisines}</p>}
            </div>
            <div className="mt-5"><MultiImageUpload label="Menu card photos" hint="Optional" values={f.menuImages} onChange={x => set('menuImages', x)} max={10} /></div>
          </Card>
        )}

        <Card>
          <CardHeader icon={Truck} title="Delivery" subtitle="How fast and how far you deliver." />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Delivery time" suffix="min" value={f.estimatedDeliveryTimeMinutes} filter={KIND.int} onChange={x => set('estimatedDeliveryTimeMinutes', x)} error={errors.estimatedDeliveryTimeMinutes} />
            <Field label={`${v.prep} time`} suffix="min" value={f.preparationTimeMinutes} filter={KIND.int} onChange={x => set('preparationTimeMinutes', x)} error={errors.preparationTimeMinutes} />
            <Field label="Delivery radius" suffix="km" value={f.deliveryRadiusKm} filter={KIND.decimal} onChange={x => set('deliveryRadiusKm', x)} error={errors.deliveryRadiusKm} />
            <Field label="Minimum order" prefix="₹" hint="Optional" value={f.minOrderValue} filter={KIND.int} onChange={x => set('minOrderValue', x)} />
            <Field label="Packaging charge" prefix="₹" hint="Per order" value={f.packagingCharge} filter={KIND.int} onChange={x => set('packagingCharge', x)} />
          </div>
          <div className="mt-4 flex flex-wrap gap-6">
            <Checkbox checked={f.delivery} onChange={x => set('delivery', x)} label="Delivery" description="Our delivery partners bring orders to customers." />
            <Checkbox checked={f.pickup} onChange={x => set('pickup', x)} label="Pickup" description="Customers collect from your counter." />
          </div>
          {errors.delivery && <p className="mt-1.5 text-xs text-danger">{errors.delivery}</p>}
        </Card>

        <div className="flex justify-end gap-2 pb-4"><Link to="/outlets"><Button variant="secondary">Cancel</Button></Link><Button loading={busy} onClick={save}>Save {v.outlet}</Button></div>
      </div>
    </div>
  );
}
