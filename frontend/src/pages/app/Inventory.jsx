import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, Boxes, History, ImageOff, PackageX, Plus, Save, Search, ToggleLeft } from 'lucide-react';
import { api } from '../../api/client';
import { useLatest } from '../../hooks/useLatest';
import { useVocab } from '../../lib/vocab';
import { dateTime, inr, number, titleCase } from '../../lib/format';
import { KIND } from '../../lib/validate';
import { Badge, Button, Card, Checkbox, Drawer, Empty, ErrorState, Field, Modal, PageHeader, PageLoader, Segmented, Select, Stat, Switch, Table, VegMark, cx } from '../../components/ui';

/** Restaurants: switch dishes on and off for the day (the partner app's "Item Inventory & Stock (86)"). */
function Availability() {
  const v = useVocab();
  const [items, setItems] = useState(null);
  const [cats, setCats] = useState([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [picked, setPicked] = useState([]);
  const [error, setError] = useState(null);
  const load = async () => {
    const [i, c] = await Promise.all([api('/catalog/items'), api('/catalog/categories')]);
    setItems(i.items);
    setCats(c.categories);
    setError(null);
  };
  useEffect(() => { load().catch(setError); }, []);
  const shown = useMemo(() => (items || []).filter(i => (filter === 'all' || (filter === 'off' ? !i.isAvailable : i.isAvailable)) && (!q || i.name.toLowerCase().includes(q.toLowerCase()))), [items, q, filter]);
  if (error && !items) return <ErrorState error={error} onRetry={() => load().catch(setError)} />;
  if (!items) return <PageLoader />;
  const off = items.filter(i => !i.isAvailable).length;
  const setMany = async on => {
    try {
      await api('/catalog/items/availability', { method: 'POST', body: { ids: picked, isAvailable: on } });
      toast.success(`${picked.length} ${v.items} ${on ? 'back on' : 'marked sold out'}`);
      setPicked([]);
      await load();
    } catch (e) { toast.error(e.message); }
  };
  const groups = cats.map(c => ({ ...c, list: shown.filter(i => String(i.categoryId) === c.id) })).filter(g => g.list.length);
  return (
    <div>
      <PageHeader title="Item Availability" subtitle="Ran out of something? Switch it off here. Customers cannot order it until you switch it back on." />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*:first-child]:col-span-2 sm:[&>*:first-child]:col-span-1">
        <Stat label="Dishes on the menu" value={items.length} icon={Boxes} />
        <Stat label="Available now" value={items.length - off} icon={ToggleLeft} tone="success" />
        <Stat label="Sold out" value={off} icon={PackageX} tone="danger" />
      </div>
      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-60 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search dishes" className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-brand" />
          </div>
          <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'on', label: 'Available' }, { value: 'off', label: 'Sold out' }]} />
          {picked.length > 0 && <><Button size="sm" variant="danger-soft" onClick={() => setMany(false)}>Mark {picked.length} sold out</Button><Button size="sm" variant="soft" onClick={() => setMany(true)}>Turn {picked.length} on</Button></>}
        </div>
        {!items.length ? <Empty icon={Boxes} title="No dishes yet" action={<Link to="/menu?add=1"><Button icon={Plus}>Add a dish</Button></Link>}>Add dishes to your menu to manage their availability here.</Empty> : (
          <div className="divide-y divide-line">
            {groups.map(g => (
              <div key={g.id}>
                <p className="bg-surface-2 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-ink-3">{g.name} · {g.list.length}</p>
                <ul className="grid sm:grid-cols-2">
                  {g.list.map(it => (
                    <li key={it.id} className="flex items-center gap-3 border-b border-line px-5 py-3 sm:odd:border-r">
                      <Checkbox checked={picked.includes(it.id)} onChange={x => setPicked(p => (x ? [...p, it.id] : p.filter(y => y !== it.id)))} label="" />
                      {it.images?.[0] ? <img src={it.images[0]} alt="" className="size-10 rounded-lg object-cover" /> : <span className="flex size-10 items-center justify-center rounded-lg bg-surface-3"><ImageOff className="size-4 text-ink-3" /></span>}
                      <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 truncate text-sm font-medium text-ink"><VegMark type={it.foodType} />{it.name}</span><span className="text-xs text-ink-3">{inr(it.price)}</span></span>
                      <span className={cx('text-xs font-medium', it.isAvailable ? 'text-success' : 'text-danger')}>{it.isAvailable ? 'Available' : 'Sold out'}</span>
                      <Switch checked={it.isAvailable} onChange={async x => { setItems(l => l.map(y => (y.id === it.id ? { ...y, isAvailable: x } : y))); await api(`/catalog/items/${it.id}`, { method: 'PATCH', body: { isAvailable: x } }).catch(e => { toast.error(e.message); load(); }); }} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

const STATUS = { in: ['In stock', 'success'], low: ['Low stock', 'warning'], out: ['Out of stock', 'danger'], untracked: ['Not tracked', 'neutral'] };

/** Grocery stores: stock levels, quick adjust, bulk edit and the history of every change. */
function Stock() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const [data, setData] = useState(null);
  const [cats, setCats] = useState([]);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [adjust, setAdjust] = useState(null);
  const [history, setHistory] = useState(null);
  const [bulk, setBulk] = useState(false);
  const [edits, setEdits] = useState({});
  const latest = useLatest();

  const load = async () => {
    const current = latest();
    try {
      const qs = new URLSearchParams({ ...(status !== 'all' ? { status } : {}), ...(q ? { q } : {}), ...(cat ? { categoryId: cat } : {}) });
      const d = await api(`/catalog/stock?${qs}`);
      if (current()) { setData(d); setError(null); }
    } catch (e) { if (current()) setError(e); }
  };
  useEffect(() => { api('/catalog/categories').then(d => setCats(d.categories)).catch(() => {}); }, []);
  useEffect(() => { const t = setTimeout(load, q ? 300 : 0); return () => clearTimeout(t); }, [status, q, cat]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveBulk = async () => {
    const rows = Object.entries(edits).filter(([, x]) => x !== '').map(([key, value]) => { const [itemId, variantId] = key.split(':'); return { itemId, variantId: variantId || undefined, mode: 'set', value: Number(value) }; });
    if (!rows.length) return setBulk(false);
    try {
      await api('/catalog/stock/bulk', { method: 'POST', body: { rows } });
      toast.success(`${rows.length} stock levels updated`);
      setEdits({});
      setBulk(false);
      load();
    } catch (e) { toast.error(e.message); }
  };

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const s = data.summary;
  const key = r => `${r.itemId}:${r.variantId}`;
  return (
    <div>
      <PageHeader title="Stock" subtitle="Keep counts right so customers only order what is on your shelf."
        actions={bulk ? <><Button variant="secondary" onClick={() => { setBulk(false); setEdits({}); }}>Cancel</Button><Button icon={Save} onClick={saveBulk}>Save {Object.values(edits).filter(x => x !== '').length} changes</Button></> : <><Link to="/bulk-upload"><Button variant="secondary">Upload a sheet</Button></Link><Button onClick={() => setBulk(true)}>Edit many</Button></>} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[['all', 'All products', s.total, Boxes, 'brand'], ['low', 'Low stock', s.low || 0, AlertTriangle, 'warning'], ['out', 'Out of stock', s.out || 0, PackageX, 'danger'], ['in', 'Stock value', inr(s.value), Boxes, 'success']].map(([k, l, val, I, tone]) => (
          <button key={k} type="button" onClick={() => setParams(k === 'all' || k === 'in' ? {} : { status: k })} className="text-left">
            <Stat label={l} value={typeof val === 'number' ? number(val) : val} icon={I} tone={tone} className={cx(status === k && 'ring-2 ring-brand')} />
          </button>
        ))}
      </div>
      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-60 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search products" className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-brand" />
          </div>
          <Select className="w-52" value={cat} onChange={setCat} placeholder="All categories" options={cats.filter(c => c.itemCount).map(c => ({ value: c.id, label: c.name }))} />
          <Segmented value={status} onChange={x => setParams(x === 'all' ? {} : { status: x })} options={[{ value: 'all', label: 'All' }, { value: 'low', label: 'Low' }, { value: 'out', label: 'Out' }, { value: 'untracked', label: 'Not tracked' }]} />
        </div>
        <Table rows={data.rows} rowKey={key}
          empty={<Empty icon={Boxes} title={s.total ? 'Nothing here' : 'No products yet'} action={!s.total && <Link to="/menu?add=1"><Button icon={Plus}>Add a product</Button></Link>}>{s.total ? 'No product matches these filters.' : 'Add products to start tracking stock.'}</Empty>}
          columns={[
            { key: 'name', label: 'Product', render: r => (
              <span className="flex items-center gap-3">
                {r.image ? <img src={r.image} alt="" className="size-9 rounded-md object-cover" /> : <span className="flex size-9 items-center justify-center rounded-md bg-surface-3"><ImageOff className="size-4 text-ink-3" /></span>}
                <span><span className="block font-medium text-ink">{r.name}{r.variantName && <span className="text-ink-3"> · {r.variantName}</span>}</span><span className="text-xs text-ink-3">{[r.unitLabel, r.sku].filter(Boolean).join(' · ')}</span></span>
              </span>
            ) },
            { key: 'price', label: 'Price', render: r => inr(r.price) },
            { key: 'status', label: 'Status', render: r => <Badge tone={STATUS[r.status][1]} dot>{STATUS[r.status][0]}</Badge> },
            { key: 'low', label: 'Alert at', align: 'right', render: r => r.lowStockThreshold ?? '—' },
            { key: 'qty', label: 'In stock', align: 'right', render: r => (bulk
              ? <input value={edits[key(r)] ?? ''} placeholder={r.stockQty ?? '—'} onChange={e => setEdits(p => ({ ...p, [key(r)]: KIND.int(e.target.value) }))} className="h-8 w-24 rounded-md border border-line bg-surface px-2 text-right text-sm outline-none focus:border-brand" />
              : <span className="font-display text-base font-bold text-ink">{r.stockQty ?? '—'}</span>) },
            { key: 'act', label: '', align: 'right', render: r => !bulk && <span className="inline-flex gap-1"><Button size="xs" variant="secondary" onClick={() => setAdjust(r)}>Adjust</Button><Button size="xs" variant="ghost" icon={History} onClick={() => setHistory(r)}>History</Button></span> },
          ]} />
      </Card>
      <AdjustModal row={adjust} onClose={() => setAdjust(null)} onDone={load} />
      <HistoryDrawer row={history} onClose={() => setHistory(null)} />
    </div>
  );
}

function AdjustModal({ row, onClose, onDone }) {
  const [mode, setMode] = useState('add');
  const [value, setValue] = useState('');
  const [low, setLow] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (row) { setMode('add'); setValue(''); setLow(row.lowStockThreshold ?? ''); setNote(''); } }, [row]);
  if (!row) return null;
  const after = mode === 'add' ? (row.stockQty || 0) + (Number(value) || 0) : Number(value) || 0;
  const save = async () => {
    setBusy(true);
    try {
      await api('/catalog/stock', { method: 'PATCH', body: { itemId: row.itemId, variantId: row.variantId || undefined, mode, value: Number(value) || 0, lowStockThreshold: low === '' ? null : Number(low), note } });
      toast.success('Stock updated');
      onDone();
      onClose();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`Adjust stock · ${row.name}${row.variantName ? ` (${row.variantName})` : ''}`} size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={value === '' || after < 0} onClick={save}>Save</Button></>}>
      <div className="space-y-4">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'add', label: 'Add / remove' }, { value: 'set', label: 'Set exact count' }]} />
        <Field label={mode === 'add' ? 'Change by (use - to remove)' : 'New count'} autoFocus value={value} filter={x => (mode === 'add' ? x.replace(/[^\d-]/g, '').replace(/(?!^)-/g, '') : KIND.int(x))} onChange={setValue} />
        <div className="flex items-center justify-between rounded-lg bg-surface-2 px-4 py-3 text-sm"><span className="text-ink-3">Now {row.stockQty ?? 0}</span><span className="font-semibold text-ink">After: <span className={after < 0 ? 'text-danger' : ''}>{after}</span></span></div>
        <Field label="Alert me when stock is at or below" value={low} filter={KIND.int} onChange={setLow} />
        <Field label="Note" hint="Optional" value={note} onChange={setNote} placeholder="e.g. New delivery from supplier" />
      </div>
    </Modal>
  );
}

function HistoryDrawer({ row, onClose }) {
  const [list, setList] = useState(null);
  useEffect(() => { if (row) { setList(null); api(`/catalog/stock/history?itemId=${row.itemId}&variantId=${row.variantId || ''}`).then(d => setList(d.history)).catch(() => setList([])); } }, [row]);
  if (!row) return null;
  return (
    <Drawer open onClose={onClose} title="Stock history" subtitle={`${row.name}${row.variantName ? ` · ${row.variantName}` : ''}`}>
      {!list ? <PageLoader /> : !list.length ? <Empty icon={History} title="No changes yet" /> : (
        <ol className="space-y-3">
          {list.map(m => (
            <li key={m._id} className="flex items-center gap-3 rounded-xl border border-line p-3">
              <span className={cx('flex size-9 items-center justify-center rounded-lg text-sm font-bold tnum', m.change >= 0 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>{m.change > 0 ? '+' : ''}{m.change}</span>
              <span className="flex-1"><span className="block text-sm font-medium text-ink">{m.before} → {m.after}</span><span className="text-xs text-ink-3">{titleCase(m.source)}{m.note ? ` · ${m.note}` : ''}</span></span>
              <span className="text-xs text-ink-3">{dateTime(m.createdAt)}</span>
            </li>
          ))}
        </ol>
      )}
    </Drawer>
  );
}

export default function Inventory() {
  return useVocab().isQc ? <Stock /> : <Availability />;
}
