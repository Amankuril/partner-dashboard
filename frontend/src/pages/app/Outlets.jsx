import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, Clock, Edit3, MapPin, Phone, Plus, Store, Trash2, Truck } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useVocab } from '../../lib/vocab';
import { hhmm } from '../../lib/format';
import { Avatar, Badge, Button, Card, ConfirmDialog, ErrorState, Field, Modal, PageHeader, PageLoader, Switch, cx } from '../../components/ui';

export default function Outlets() {
  const v = useVocab();
  const nav = useNavigate();
  const { partner, refresh, outletId, switchOutlet } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);

  const load = async () => { try { setData(await api('/outlets')); setError(null); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, []);

  const create = async () => {
    setBusy(true);
    try {
      const d = await api('/outlets', { method: 'POST', body: { name } });
      await refresh();
      toast.success('Outlet created. Add its address and timings.');
      nav(`/outlets/${d.outlet.id}`);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const setAccepting = async (o, on) => {
    try {
      await api(`/outlets/${o.id}/accepting`, { method: 'PATCH', body: { isAcceptingOrders: on } });
      toast.success(on ? `${o.name} is online` : `${o.name} is offline`);
      load();
      refresh();
      window.dispatchEvent(new Event('pd:outlet-changed'));
    } catch (e) { toast.error(e.message); }
  };

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;

  return (
    <div>
      <PageHeader title={v.isQc ? 'My Store' : 'My Outlets'} subtitle={v.isQc ? 'Your store details, location and how customers see it.' : `${data.outlets.length} outlet${data.outlets.length > 1 ? 's' : ''} under ${partner.businessName}. Each has its own menu, timings and orders.`}
        actions={data.canAdd && <Button icon={Plus} onClick={() => { setName(''); setAdding(true); }}>Add outlet</Button>} />
      <div className="grid gap-5 lg:grid-cols-2">
        {data.outlets.map(o => (
          <Card key={o.id} padded={false} className={cx('overflow-hidden', o.id === outletId && 'ring-2 ring-brand/40')}>
            <div className="relative h-28 overflow-hidden bg-surface-3">
              {o.images?.[0] ? <img src={o.images[0]} alt="" className="h-full w-full object-cover" /> : <div className="bg-grid h-full w-full" />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
              <div className="absolute right-3 top-3 flex gap-1.5">
                {o.id === outletId && <Badge tone="brand">Current</Badge>}
                <Badge tone={o.state.live ? 'success' : o.state.reason === 'paused' ? 'warning' : 'neutral'} dot className="bg-surface">{o.state.live ? (o.state.reason === 'rush' ? 'Online · Rush' : 'Online') : o.state.reason === 'paused' ? 'Paused' : 'Offline'}</Badge>
              </div>
            </div>
            <div className="relative px-5 pb-5">
              <Avatar src={o.logo || partner.logo} name={o.name} size={56} rounded="rounded-xl" className="-mt-7 border-4 border-surface" />
              <div className="mt-2 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-lg font-bold text-ink">{o.name}</p>
                  <p className="text-xs text-ink-3">Code {o.outletCode}{o.zone && ` · Zone: ${o.zone.name}`}</p>
                </div>
                <div className="flex items-center gap-2 text-[13px] text-ink-2">Accepting orders<Switch checked={o.isAcceptingOrders && o.complete} disabled={!o.complete} onChange={x => setAccepting(o, x)} /></div>
              </div>
              {!o.complete && (
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-[13px] text-warning">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>Finish setting up to go live. Missing: {o.missing.join(', ')}.</span>
                </div>
              )}
              <dl className="mt-4 grid gap-3 text-[13px] sm:grid-cols-2">
                <div className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-ink-3" /><span className="text-ink-2">{[o.addressLine1, o.area, o.city, o.pincode].filter(Boolean).join(', ') || <span className="text-ink-3">No address yet</span>}</span></div>
                <div className="flex gap-2"><Clock className="size-4 shrink-0 text-ink-3" /><span className="text-ink-2">{hhmm(o.openingTime)} – {hhmm(o.closingTime)} · {o.openDays.length === 7 ? 'Every day' : `${o.openDays.length} days`}</span></div>
                <div className="flex gap-2"><Truck className="size-4 shrink-0 text-ink-3" /><span className="text-ink-2">{o.estimatedDeliveryTimeMinutes} min delivery · {o.deliveryRadiusKm} km · {[o.delivery && 'Delivery', o.pickup && 'Pickup'].filter(Boolean).join(' & ')}</span></div>
                <div className="flex gap-2"><Phone className="size-4 shrink-0 text-ink-3" /><span className="text-ink-2">{o.contactNumber ? `+91 ${o.contactNumber}` : <span className="text-ink-3">No contact</span>}</span></div>
              </dl>
              {!v.isQc && o.cuisines?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{o.isVeg && <Badge tone="success">Pure veg</Badge>}{o.cuisines.map(c => <Badge key={c}>{c}</Badge>)}</div>}
              <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                <Link to={`/outlets/${o.id}`}><Button size="sm" icon={Edit3}>{o.complete ? 'Edit details' : 'Complete setup'}</Button></Link>
                {o.id !== outletId && <Button size="sm" variant="secondary" icon={Store} onClick={() => { switchOutlet(o.id); toast.success(`Now working on ${o.name}`); }}>Work on this outlet</Button>}
                <Link to="/timings"><Button size="sm" variant="ghost" icon={Clock}>Hours</Button></Link>
                {data.canAdd && data.outlets.length > 1 && <Button size="sm" variant="ghost" icon={Trash2} className="ml-auto text-danger" onClick={() => setDel(o)}>Remove</Button>}
              </div>
            </div>
          </Card>
        ))}
      </div>
      <Modal open={adding} onClose={() => setAdding(false)} title="Add an outlet" subtitle="Another branch of your restaurant. It gets its own menu, timings and orders." size="sm"
        footer={<><Button variant="secondary" onClick={() => setAdding(false)}>Cancel</Button><Button loading={busy} disabled={name.trim().length < 2} onClick={create}>Create &amp; set up</Button></>}>
        <Field label="Outlet name" required autoFocus value={name} onChange={setName} placeholder={`e.g. ${partner.businessName}, Vijay Nagar`} help="You will add the address, map pin and timings next." />
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Remove this outlet?" message={`${del?.name} goes offline and is removed from your account. Its past orders stay in your reports.`} confirmLabel="Remove outlet"
        onConfirm={async () => {
          try { await api(`/outlets/${del.id}`, { method: 'DELETE' }); toast.success('Outlet removed'); await refresh(); load(); } catch (e) { toast.error(e.message); throw e; }
        }} />
    </div>
  );
}
