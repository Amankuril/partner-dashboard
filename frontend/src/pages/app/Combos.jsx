import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarRange, Edit3, Layers, Minus, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useVocab } from '../../lib/vocab';
import { date, inr, ymd } from '../../lib/format';
import { KIND } from '../../lib/validate';
import { Badge, Button, Card, ConfirmDialog, Drawer, Empty, ErrorState, Field, IconButton, Label, PageHeader, PageLoader, Select, Switch, VegMark } from '../../components/ui';
import { ImageUpload } from '../../components/ui/ImageUpload';

const STATE = { live: ['Live', 'success'], off: ['Off', 'neutral'], scheduled: ['Scheduled', 'info'], ended: ['Ended', 'warning'], sold_out: ['Sold out', 'danger'] };

function ComboDrawer({ combo, items, onClose, onSaved }) {
  const [f, setF] = useState(() => (combo && combo !== 'new'
    ? { name: combo.name, description: combo.description, image: combo.image, price: String(combo.price), components: combo.components.map(c => ({ itemId: String(c.itemId), variantId: c.variantId ? String(c.variantId) : '', quantity: c.quantity })), startDate: ymd(combo.startDate || null), endDate: ymd(combo.endDate || null), stockTotal: combo.stockTotal ?? '', isActive: combo.isActive }
    : { name: '', description: '', image: '', price: '', components: [{ itemId: '', variantId: '', quantity: 1 }, { itemId: '', variantId: '', quantity: 1 }], startDate: '', endDate: '', stockTotal: '', isActive: true }));
  const [busy, setBusy] = useState(false);
  const set = (k, x) => setF(p => ({ ...p, [k]: x }));
  const setComp = (i, patch) => set('components', f.components.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const unit = c => { const it = items.find(x => x.id === c.itemId); if (!it) return 0; const v = it.variants?.find(x => String(x._id) === c.variantId); return v ? v.price : it.price; };
  const strike = f.components.reduce((s, c) => s + unit(c) * c.quantity, 0);
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, price: Number(f.price), stockTotal: f.stockTotal === '' ? null : Number(f.stockTotal), components: f.components.filter(c => c.itemId).map(c => ({ ...c, variantId: c.variantId || null })) };
      if (combo === 'new') await api('/catalog/combos', { method: 'POST', body }); else await api(`/catalog/combos/${combo.id}`, { method: 'PUT', body });
      toast.success('Combo saved');
      onSaved();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Drawer open onClose={onClose} title={combo === 'new' ? 'New combo' : 'Edit combo'} subtitle="Bundle dishes at one price. A good combo is 10–20% cheaper than buying separately." width="max-w-2xl"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save combo</Button></>}>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
          <ImageUpload label="Photo" hint="Optional" value={f.image} onChange={x => set('image', x)} aspect="aspect-square" />
          <div className="space-y-4">
            <Field label="Combo name" required value={f.name} onChange={x => set('name', x)} placeholder="e.g. Family Feast for 4" />
            <Field label="Description" multiline rows={2} value={f.description} onChange={x => set('description', x)} placeholder="What is in the box" />
          </div>
        </div>
        <div>
          <Label required>Dishes in this combo</Label>
          <div className="space-y-2">
            {f.components.map((c, i) => {
              const it = items.find(x => x.id === c.itemId);
              return (
                <div key={i} className="flex items-center gap-2 rounded-xl border border-line p-2">
                  <Select className="flex-1" value={c.itemId} onChange={x => setComp(i, { itemId: x, variantId: '' })} placeholder="Pick a dish" options={items.map(x => ({ value: x.id, label: `${x.name} · ${inr(x.price)}` }))} />
                  {it?.variantsEnabled && <Select className="w-36" value={c.variantId} onChange={x => setComp(i, { variantId: x })} placeholder="Variant" options={it.variants.map(x => ({ value: String(x._id), label: `${x.name} · ${inr(x.price)}` }))} />}
                  <div className="flex items-center rounded-lg border border-line">
                    <IconButton size="sm" icon={Minus} label="Less" onClick={() => setComp(i, { quantity: Math.max(1, c.quantity - 1) })} />
                    <span className="w-6 text-center text-sm font-semibold tnum">{c.quantity}</span>
                    <IconButton size="sm" icon={Plus} label="More" onClick={() => setComp(i, { quantity: c.quantity + 1 })} />
                  </div>
                  <IconButton icon={Trash2} label="Remove" disabled={f.components.length <= 1} onClick={() => set('components', f.components.filter((_, j) => j !== i))} />
                </div>
              );
            })}
            <Button size="sm" variant="ghost" icon={Plus} onClick={() => set('components', [...f.components, { itemId: '', variantId: '', quantity: 1 }])}>Add a dish</Button>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><Label>Bought separately</Label><div className="flex h-9.5 items-center rounded-lg border border-line bg-surface-2 px-3 font-semibold text-ink-2 line-through tnum">{inr(strike)}</div></div>
          <Field label="Combo price" required prefix="₹" value={f.price} filter={KIND.decimal} onChange={x => set('price', x)} help={strike && Number(f.price) ? `${Math.round((1 - Number(f.price) / strike) * 100)}% saving for the customer` : ''} error={Number(f.price) >= strike && strike ? 'Must be below the separate price' : ''} />
          <Field label="Quantity available" hint="Optional" value={f.stockTotal} filter={KIND.int} onChange={x => set('stockTotal', x)} help="Empty = unlimited" />
          <Field label="Starts" type="date" value={f.startDate} onChange={x => set('startDate', x)} />
          <Field label="Ends" type="date" min={f.startDate || undefined} value={f.endDate} onChange={x => set('endDate', x)} />
          <div className="flex items-end justify-between rounded-lg border border-line px-3 py-2"><span className="text-sm text-ink-2">Active</span><Switch checked={f.isActive} onChange={x => set('isActive', x)} /></div>
        </div>
      </div>
    </Drawer>
  );
}

export default function Combos() {
  const v = useVocab();
  const [data, setData] = useState(null);
  const [items, setItems] = useState([]);
  const [error, setError] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const load = async () => {
    try {
      const [c, i] = await Promise.all([api('/catalog/combos'), api('/catalog/items')]);
      setData(c.combos);
      setItems(i.items);
      setError(null);
    } catch (e) { setError(e); }
  };
  useEffect(() => { load(); }, []);
  if (v.isQc) return <Navigate to="/menu" replace />;
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  return (
    <div>
      <PageHeader title="Combos" subtitle="Bundle your dishes at a special price to raise the order value." actions={<Button icon={Plus} disabled={items.length < 2} onClick={() => setEdit('new')}>New combo</Button>} />
      {!data.length ? (
        <Card><Empty icon={Layers} title="No combos yet" action={items.length < 2 ? <Link to="/menu?add=1"><Button variant="secondary">Add dishes first</Button></Link> : <Button icon={Plus} onClick={() => setEdit('new')}>Create a combo</Button>}>
          {items.length < 2 ? 'You need at least two dishes on your menu to build a combo.' : 'Try a meal for one (main + bread + drink) or a family pack.'}
        </Empty></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {data.map(c => (
            <Card key={c.id} padded={false} className="flex flex-col overflow-hidden">
              <div className="flex gap-4 p-5">
                {c.image ? <img src={c.image} alt="" className="size-20 shrink-0 rounded-xl object-cover" /> : <span className="flex size-20 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text"><Layers className="size-7" /></span>}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2"><p className="truncate font-semibold text-ink">{c.name}</p><Badge tone={STATE[c.state][1]} dot>{STATE[c.state][0]}</Badge></div>
                  <p className="mt-1 flex items-baseline gap-2"><span className="font-display text-xl font-bold text-ink">{inr(c.price)}</span><span className="text-sm text-ink-3 line-through">{inr(c.strikePrice)}</span><span className="text-xs font-semibold text-success">{Math.round((1 - c.price / c.strikePrice) * 100)}% off</span></p>
                  {(c.startDate || c.endDate) && <p className="mt-1 flex items-center gap-1 text-xs text-ink-3"><CalendarRange className="size-3.5" />{c.startDate ? date(c.startDate) : 'Now'} – {c.endDate ? date(c.endDate) : 'no end'}</p>}
                </div>
              </div>
              <ul className="flex-1 space-y-1.5 border-t border-line px-5 py-3">
                {c.components.map((x, i) => {
                  const it = items.find(y => y.id === String(x.itemId));
                  return <li key={i} className="flex items-center gap-2 text-[13px] text-ink-2">{it && <VegMark type={it.foodType} />}<span className="font-semibold">{x.quantity}×</span>{x.name}{x.variantName && <span className="text-ink-3">({x.variantName})</span>}</li>;
                })}
              </ul>
              <div className="flex items-center justify-between border-t border-line px-5 py-2.5">
                <span className="flex items-center gap-2 text-[13px] text-ink-2"><Switch size="sm" checked={c.isActive} label="Active" onChange={async x => { try { await api(`/catalog/combos/${c.id}/status`, { method: 'PATCH', body: { isActive: x } }); load(); } catch (e) { toast.error(e.message); } }} />{c.stock != null ? `${c.stock} left` : 'Unlimited'}</span>
                <span className="flex gap-1"><IconButton size="sm" icon={Edit3} label="Edit" onClick={() => setEdit(c)} /><IconButton size="sm" icon={Trash2} label="Delete" onClick={() => setDel(c)} /></span>
              </div>
            </Card>
          ))}
        </div>
      )}
      {edit && <ComboDrawer combo={edit} items={items} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Delete this combo?" message={`${del?.name} is removed from your menu.`} confirmLabel="Delete"
        onConfirm={async () => { await api(`/catalog/combos/${del.id}`, { method: 'DELETE' }); toast.success('Combo deleted'); load(); }} />
    </div>
  );
}
