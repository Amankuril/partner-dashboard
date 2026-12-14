import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BadgePercent, Copy, Edit3, Gift, Plus, Repeat2, Ticket, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useVocab } from '../../lib/vocab';
import { date, inr } from '../../lib/format';
import { KIND } from '../../lib/validate';
import { Alert, Badge, Button, Card, CardHeader, Chip, ConfirmDialog, Drawer, Empty, ErrorState, Field, IconButton, Label, PageHeader, PageLoader, Segmented, Select, Switch, Tabs, cx } from '../../components/ui';

const STATE = { active: ['Active', 'success'], paused: ['Paused', 'neutral'], expired: ['Expired', 'danger'], scheduled: ['Scheduled', 'info'], used_up: ['Used up', 'warning'] };

function CouponDrawer({ coupon, onClose, onSaved }) {
  const { outlets } = useAuth();
  const v = useVocab();
  const editing = coupon && coupon !== 'new';
  const [f, setF] = useState(editing
    ? { code: coupon.code, title: coupon.title, discountType: coupon.discountType, discountValue: String(coupon.discountValue), minOrderValue: String(coupon.minOrderValue || ''), maxDiscount: coupon.maxDiscount != null ? String(coupon.maxDiscount) : '', usageLimit: coupon.usageLimit != null ? String(coupon.usageLimit) : '', perUserLimit: String(coupon.perUserLimit || 1), outletIds: coupon.outletIds.map(String), customerScope: coupon.customerScope, startDate: coupon.startDate?.slice(0, 10) || '', endDate: coupon.endDate?.slice(0, 10) || '' }
    : { code: '', title: '', discountType: 'percentage', discountValue: '', minOrderValue: '', maxDiscount: '', usageLimit: '', perUserLimit: '1', outletIds: [], customerScope: 'all', startDate: new Date().toISOString().slice(0, 10), endDate: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k, x) => { setF(p => ({ ...p, [k]: x })); setErrors(p => ({ ...p, [k]: undefined })); };
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, discountValue: Number(f.discountValue), minOrderValue: Number(f.minOrderValue) || 0, maxDiscount: f.maxDiscount === '' ? null : Number(f.maxDiscount), usageLimit: f.usageLimit === '' ? null : Number(f.usageLimit), perUserLimit: Number(f.perUserLimit) || 1, endDate: f.endDate || null };
      if (editing) await api(`/offers/coupons/${coupon.id}`, { method: 'PUT', body }); else await api('/offers/coupons', { method: 'POST', body });
      toast.success('Coupon saved');
      onSaved();
    } catch (e) { if (e.fields) setErrors(e.fields); toast.error(e.message); } finally { setBusy(false); }
  };
  const example = Number(f.minOrderValue) || 500;
  const off = f.discountType === 'percentage' ? Math.min((example * (Number(f.discountValue) || 0)) / 100, Number(f.maxDiscount) || Infinity) : Number(f.discountValue) || 0;
  return (
    <Drawer open onClose={onClose} title={editing ? `Edit ${coupon.code}` : 'New coupon'} subtitle="A code customers enter at checkout. You fund the discount." width="max-w-2xl"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save coupon</Button></>}>
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-brand/50 bg-brand-soft p-5">
          <div className="flex items-center justify-between">
            <div><p className="font-mono text-2xl font-bold tracking-widest text-brand-text">{f.code || 'CODE'}</p><p className="mt-1 text-sm text-ink-2">{f.discountType === 'percentage' ? `${f.discountValue || 0}% off${f.maxDiscount ? ` up to ${inr(f.maxDiscount)}` : ''}` : `${inr(f.discountValue || 0)} off`}{Number(f.minOrderValue) ? ` on orders above ${inr(f.minOrderValue)}` : ''}</p></div>
            <Ticket className="size-10 text-brand/40" />
          </div>
          <p className="mt-3 text-xs text-ink-3">On a {inr(example)} order the customer saves <span className="font-semibold text-ink">{inr(off)}</span>.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Coupon code" required value={f.code} filter={KIND.code} onChange={x => set('code', x)} error={errors.code} placeholder="WELCOME50" />
          <Field label="Title" hint="Optional" value={f.title} onChange={x => set('title', x)} placeholder="e.g. Weekend special" />
          <div><Label>Discount type</Label><Segmented value={f.discountType} onChange={x => set('discountType', x)} options={[{ value: 'percentage', label: 'Percentage' }, { value: 'flat', label: 'Flat amount' }]} /></div>
          <Field label="Discount" required prefix={f.discountType === 'flat' ? '₹' : undefined} suffix={f.discountType === 'percentage' ? '%' : undefined} value={f.discountValue} filter={KIND.int} onChange={x => set('discountValue', x)} error={errors.discountValue} />
          <Field label="Minimum order" prefix="₹" value={f.minOrderValue} filter={KIND.int} onChange={x => set('minOrderValue', x)} error={errors.minOrderValue} />
          {f.discountType === 'percentage' && <Field label="Maximum discount" prefix="₹" hint="Optional" value={f.maxDiscount} filter={KIND.int} onChange={x => set('maxDiscount', x)} />}
          <Field label="Total uses" hint="Empty = unlimited" value={f.usageLimit} filter={KIND.int} onChange={x => set('usageLimit', x)} />
          <Field label="Uses per customer" value={f.perUserLimit} filter={KIND.int} onChange={x => set('perUserLimit', x)} />
          <Field label="Starts" type="date" value={f.startDate} onChange={x => set('startDate', x)} />
          <Field label="Ends" hint="Optional" type="date" value={f.endDate} onChange={x => set('endDate', x)} error={errors.endDate} />
        </div>
        <div><Label>Who can use it</Label><Segmented value={f.customerScope} onChange={x => set('customerScope', x)} options={[{ value: 'all', label: 'Everyone' }, { value: 'new', label: 'New customers' }, { value: 'returning', label: 'Returning customers' }]} /></div>
        {outlets.length > 1 && (
          <div><Label hint="None picked = all">Valid at</Label>
            <div className="flex flex-wrap gap-1.5">{outlets.map(o => <Chip key={o._id} size="sm" on={f.outletIds.includes(o._id)} onClick={() => set('outletIds', f.outletIds.includes(o._id) ? f.outletIds.filter(x => x !== o._id) : [...f.outletIds, o._id])}>{o.name}</Chip>)}</div>
            <p className="mt-1.5 text-xs text-ink-3">Leave empty to run it at every {v.outlet}.</p>
          </div>
        )}
      </div>
    </Drawer>
  );
}

function Coupons() {
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const load = async () => { try { setList((await api('/offers/coupons')).coupons); setError(null); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, []);
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!list) return <PageLoader />;
  return (
    <>
      <div className="mb-4 flex justify-end"><Button icon={Plus} onClick={() => setEdit('new')}>New coupon</Button></div>
      {!list.length ? <Card><Empty icon={Ticket} title="No coupons yet" action={<Button icon={Plus} onClick={() => setEdit('new')}>Create your first coupon</Button>}>A welcome code like <span className="font-mono font-semibold">WELCOME50</span> brings first-time customers to you.</Empty></Card> : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map(c => (
            <Card key={c.id} padded={false} className={cx('overflow-hidden', c.state !== 'active' && 'opacity-80')}>
              <div className="flex items-stretch">
                <div className="flex w-28 shrink-0 flex-col items-center justify-center border-r-2 border-dashed border-line bg-brand-soft px-3 py-5 text-center">
                  <p className="font-display text-2xl font-extrabold leading-none text-brand-text">{c.discountType === 'percentage' ? `${c.discountValue}%` : inr(c.discountValue)}</p>
                  <p className="mt-1 text-[11px] font-semibold uppercase text-brand-text">off</p>
                </div>
                <div className="min-w-0 flex-1 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => { navigator.clipboard?.writeText(c.code); toast.success('Code copied'); }} className="flex items-center gap-1.5 font-mono text-[15px] font-bold tracking-wider text-ink hover:text-brand-text">{c.code}<Copy className="size-3.5 text-ink-3" /></button>
                    <Badge tone={STATE[c.state][1]} dot>{STATE[c.state][0]}</Badge>
                  </div>
                  {c.title && <p className="truncate text-[13px] text-ink-2">{c.title}</p>}
                  <p className="mt-1.5 text-xs text-ink-3">{c.minOrderValue ? `Min ${inr(c.minOrderValue)}` : 'No minimum'}{c.maxDiscount ? ` · up to ${inr(c.maxDiscount)}` : ''} · {c.customerScope === 'all' ? 'Everyone' : c.customerScope === 'new' ? 'New customers' : 'Returning'}</p>
                  <p className="text-xs text-ink-3">{c.endDate ? `Until ${date(c.endDate)}` : 'No end date'} · {c.outletNames.join(', ')}</p>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-line px-4 py-2">
                <span className="text-xs text-ink-3">Used <span className="font-semibold text-ink">{c.usedCount}</span>{c.usageLimit ? ` / ${c.usageLimit}` : ' times'}</span>
                <span className="flex items-center gap-1">
                  {!c.expired && <Switch size="sm" checked={c.status === 'active'} onChange={async x => { try { await api(`/offers/coupons/${c.id}/status`, { method: 'PATCH', body: { status: x ? 'active' : 'paused' } }); load(); } catch (e) { toast.error(e.message); } }} />}
                  <IconButton size="sm" icon={Edit3} label="Edit" onClick={() => setEdit(c)} />
                  <IconButton size="sm" icon={Trash2} label="Delete" onClick={() => setDel(c)} />
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
      {edit && <CouponDrawer coupon={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Delete this coupon?" message={`Customers can no longer use ${del?.code}.`} confirmLabel="Delete" onConfirm={async () => { await api(`/offers/coupons/${del.id}`, { method: 'DELETE' }); toast.success('Coupon deleted'); load(); }} />
    </>
  );
}

/** Buy one get one, and a free gift above an order amount: automatic offers of the current outlet. */
function AutoOffers() {
  const v = useVocab();
  const { outlet } = useAuth();
  const [items, setItems] = useState(null);
  const [bogo, setBogo] = useState(null);
  const [free, setFree] = useState(null);
  const [busy, setBusy] = useState('');
  useEffect(() => {
    Promise.all([api('/catalog/items'), api('/offers/outlet-offers')]).then(([i, o]) => {
      setItems(i.items);
      setBogo({ isActive: o.bogo.isActive, ids: o.bogo.offers.map(x => String(x.itemId)) });
      setFree({ isActive: o.freebie.isActive, tiers: o.freebie.tiers.map(t => ({ minOrder: String(t.minOrder), itemId: String(t.itemId) })) });
    }).catch(e => toast.error(e.message));
  }, []);
  if (!items) return <PageLoader />;
  const saveBogo = async () => {
    setBusy('bogo');
    try { await api('/offers/outlet-offers/bogo', { method: 'PUT', body: { isActive: bogo.isActive, offers: bogo.ids.map(itemId => ({ itemId })) } }); toast.success('Buy one get one saved'); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const saveFree = async () => {
    setBusy('free');
    try { await api('/offers/outlet-offers/freebie', { method: 'PUT', body: { isActive: free.isActive, tiers: free.tiers.filter(t => t.itemId && t.minOrder).map(t => ({ minOrder: Number(t.minOrder), itemId: t.itemId })) } }); toast.success('Free gift offer saved'); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  if (!items.length) return <Card><Empty icon={Gift} title={`Add ${v.items} first`}>Automatic offers are built from your own {v.items}.</Empty></Card>;
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader icon={Repeat2} title="Buy one, get one free" subtitle={`On the ${v.items} you pick, at ${outlet.name}.`} action={<Switch checked={bogo.isActive} onChange={x => setBogo({ ...bogo, isActive: x })} />} />
        <div className="max-h-72 space-y-1 overflow-y-auto rounded-xl border border-line p-2">
          {items.map(it => (
            <label key={it.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-surface-2">
              <input type="checkbox" className="size-4 accent-[var(--brand)]" checked={bogo.ids.includes(it.id)} onChange={e => setBogo({ ...bogo, ids: e.target.checked ? [...bogo.ids, it.id] : bogo.ids.filter(x => x !== it.id) })} />
              <span className="flex-1 text-sm text-ink">{it.name}</span><span className="text-xs text-ink-3">{inr(it.price)}</span>
            </label>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between"><span className="text-xs text-ink-3">{bogo.ids.length} picked</span><Button size="sm" loading={busy === 'bogo'} onClick={saveBogo}>Save</Button></div>
      </Card>
      <Card>
        <CardHeader icon={Gift} title="Free gift above an amount" subtitle="Customers get a free item when the order crosses the amount." action={<Switch checked={free.isActive} onChange={x => setFree({ ...free, isActive: x })} />} />
        <div className="space-y-2">
          {free.tiers.map((t, i) => (
            <div key={i} className="grid grid-cols-[140px_1fr_auto] items-end gap-2">
              <Field label={i === 0 ? 'Order above' : undefined} prefix="₹" value={t.minOrder} filter={KIND.int} onChange={x => setFree({ ...free, tiers: free.tiers.map((y, j) => (j === i ? { ...y, minOrder: x } : y)) })} />
              <Select label={i === 0 ? 'Free item' : undefined} value={t.itemId} onChange={x => setFree({ ...free, tiers: free.tiers.map((y, j) => (j === i ? { ...y, itemId: x } : y)) })} placeholder="Pick an item" options={items.map(it => ({ value: it.id, label: it.name }))} />
              <IconButton icon={Trash2} label="Remove" onClick={() => setFree({ ...free, tiers: free.tiers.filter((_, j) => j !== i) })} />
            </div>
          ))}
          {free.tiers.length < 3 && <Button size="sm" variant="ghost" icon={Plus} onClick={() => setFree({ ...free, tiers: [...free.tiers, { minOrder: '', itemId: '' }] })}>Add a step</Button>}
        </div>
        <Alert tone="info" className="mt-4">Up to 3 steps, like a free dessert above ₹499 and a free drink above ₹799.</Alert>
        <div className="mt-4 flex justify-end"><Button size="sm" loading={busy === 'free'} onClick={saveFree}>Save</Button></div>
      </Card>
    </div>
  );
}

export default function Offers() {
  const [tab, setTab] = useState('coupons');
  return (
    <div>
      <PageHeader title="Offers & Coupons" subtitle="Promotions you run and fund. They show on your listing and at checkout." />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: 'coupons', label: 'Coupon codes', icon: BadgePercent }, { value: 'auto', label: 'Automatic offers', icon: Gift }]} />
      {tab === 'coupons' ? <Coupons /> : <AutoOffers />}
    </div>
  );
}
