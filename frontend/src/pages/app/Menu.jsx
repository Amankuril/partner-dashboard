import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Copy, Edit3, FolderPlus, ImageOff, LayoutGrid, List, Package, Plus, Search, Sparkles, Trash2, UtensilsCrossed } from 'lucide-react';
import { api } from '../../api/client';
import { useVocab } from '../../lib/vocab';
import { inr } from '../../lib/format';
import { DAYS, KIND, MEAL_TIMES } from '../../lib/validate';
import {
  Badge, Button, Card, Checkbox, Chip, ConfirmDialog, Drawer, Empty, ErrorState, Field, IconButton, Label, Modal, PageHeader, PageLoader, Segmented, Select, Switch, Table, Tabs, VegMark, cx,
} from '../../components/ui';
import { ImageUpload, MultiImageUpload } from '../../components/ui/ImageUpload';

const round = v => Math.round(Number(v) * 100) / 100;
const sell = (base, pct) => round((Number(base) || 0) * (1 - (Number(pct) || 0) / 100));

/** The stock shown in the list: the sum of the variants when the product is sold in sizes. */
const stockOf = it => {
  if (!it.variantsEnabled) return it.stockQty;
  const tracked = it.variants.filter(x => x.stockQty != null);
  return tracked.length ? tracked.reduce((s, x) => s + x.stockQty, 0) : null;
};

// ---------- category form ----------

function CategoryModal({ open, category, onClose, onSaved }) {
  const [f, setF] = useState({ name: '', image: '', foodTypeScope: 'Both', isActive: true });
  const [busy, setBusy] = useState(false);
  const v = useVocab();
  useEffect(() => { if (open) setF(category ? { name: category.name, image: category.image, foodTypeScope: category.foodTypeScope, isActive: category.isActive } : { name: '', image: '', foodTypeScope: 'Both', isActive: true }); }, [open, category]);
  const save = async () => {
    setBusy(true);
    try {
      const d = category ? await api(`/catalog/categories/${category.id}`, { method: 'PATCH', body: f }) : await api('/catalog/categories', { method: 'POST', body: f });
      toast.success(category ? 'Category updated' : 'Category added');
      onSaved(d.category);
      onClose();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={category ? 'Edit category' : 'New category'} subtitle={`Group your ${v.items} the way customers look for them.`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={f.name.trim().length < 2} onClick={save}>{category ? 'Save' : 'Add category'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
        <ImageUpload label="Image" hint="Optional" value={f.image} onChange={x => setF({ ...f, image: x })} aspect="aspect-square" />
        <div className="space-y-4">
          <Field label="Name" required autoFocus value={f.name} onChange={x => setF({ ...f, name: x })} placeholder={v.isQc ? 'e.g. Breakfast & Spreads' : 'e.g. Chef Specials'} />
          {!v.isQc && <div><Label>Food type</Label><Segmented value={f.foodTypeScope} onChange={x => setF({ ...f, foodTypeScope: x })} options={['Veg', 'Non-Veg', 'Both']} /></div>}
          <div className="flex items-center justify-between rounded-lg border border-line px-3 py-2.5"><span className="text-sm text-ink-2">Show to customers</span><Switch checked={f.isActive} onChange={x => setF({ ...f, isActive: x })} /></div>
        </div>
      </div>
    </Modal>
  );
}

// ---------- item form ----------

const blankItem = categoryId => ({
  name: '', categoryId: categoryId || '', description: '', images: [], foodType: 'Veg', basePrice: '', discountPercent: '0', variantsEnabled: false, variants: [],
  addonIds: [], isAvailable: true, isRecommended: false, preparationTime: '', availableDays: [], mealTimes: [],
  brand: '', unitLabel: '', sku: '', barcode: '', stockQty: '', lowStockThreshold: '', isReturnable: false, returnDays: '', minOrderQuantity: '1', maxOrderQuantity: '', bulkSlabs: [],
});

const toForm = it => ({
  ...blankItem(),
  ...it,
  categoryId: String(it.categoryId),
  basePrice: String(it.basePrice ?? ''),
  discountPercent: String(it.discountPercent ?? 0),
  variants: (it.variants || []).map(x => ({ ...x, basePrice: String(x.basePrice ?? x.price), stockQty: x.stockQty ?? '' })),
  addonIds: (it.addonIds || []).map(String),
  stockQty: it.stockQty ?? '',
  lowStockThreshold: it.lowStockThreshold ?? '',
  returnDays: String(it.returnDays ?? ''),
  minOrderQuantity: String(it.minOrderQuantity ?? 1),
  maxOrderQuantity: it.maxOrderQuantity ? String(it.maxOrderQuantity) : '',
  bulkSlabs: (it.bulkSlabs || []).map(s => ({ minQty: String(s.minQty), unitPrice: String(s.unitPrice) })),
});

function ItemDrawer({ open, item, categories, addons, brands, bulk, defaultCategory, onClose, onSaved }) {
  const v = useVocab();
  const [f, setF] = useState(blankItem());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  useEffect(() => { if (open) { setF(item ? toForm(item) : blankItem(defaultCategory)); setErr({}); } }, [open, item, defaultCategory]);
  const set = (k, x) => { setF(p => ({ ...p, [k]: x })); setErr(p => ({ ...p, [k]: undefined })); };
  const toggle = (k, x) => set(k, f[k].includes(x) ? f[k].filter(y => y !== x) : [...f[k], x]);
  const price = sell(f.basePrice, f.discountPercent);

  const save = async () => {
    const e = {};
    if (f.name.trim().length < 2) e.name = `Enter the ${v.item} name.`;
    if (!f.categoryId) e.categoryId = 'Pick a category.';
    if (!(Number(f.basePrice) > 0)) e.basePrice = 'Enter the price.';
    setErr(e);
    if (Object.keys(e).length) return;
    const body = {
      ...f,
      basePrice: Number(f.basePrice),
      discountPercent: Number(f.discountPercent) || 0,
      variants: f.variantsEnabled ? f.variants.map(x => ({ ...x, basePrice: Number(x.basePrice), stockQty: x.stockQty === '' ? null : Number(x.stockQty) })) : [],
      stockQty: f.stockQty === '' ? null : Number(f.stockQty),
      lowStockThreshold: f.lowStockThreshold === '' ? null : Number(f.lowStockThreshold),
      returnDays: Number(f.returnDays) || 0,
      minOrderQuantity: Number(f.minOrderQuantity) || 1,
      maxOrderQuantity: Number(f.maxOrderQuantity) || 0,
      bulkSlabs: f.bulkSlabs.filter(s => s.minQty && s.unitPrice).map(s => ({ minQty: Number(s.minQty), unitPrice: Number(s.unitPrice) })),
    };
    if (!v.isQc) ['brand', 'unitLabel', 'sku', 'barcode', 'stockQty', 'lowStockThreshold', 'isReturnable', 'returnDays', 'minOrderQuantity', 'maxOrderQuantity', 'bulkSlabs'].forEach(k => delete body[k]);
    ['_id', 'id', 'outletId', 'createdAt', 'updatedAt', '__v', 'price', 'approvalStatus', 'ordersCount'].forEach(k => delete body[k]);
    setBusy(true);
    try {
      const d = item ? await api(`/catalog/items/${item.id}`, { method: 'PATCH', body }) : await api('/catalog/items', { method: 'POST', body });
      toast.success(item ? `${v.Item} updated` : `${v.Item} added`);
      onSaved(d.item, !item);
    } catch (e2) { toast.error(e2.message); } finally { setBusy(false); }
  };

  return (
    <Drawer open={open} onClose={onClose} title={item ? `Edit ${v.item}` : `Add a ${v.item}`} subtitle={item ? item.name : `It goes live on your ${v.menu} as soon as you save.`} width="max-w-3xl"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{item ? 'Save changes' : `Add ${v.item}`}</Button></>}>
      <div className="space-y-7">
        <section>
          <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-ink-3">Basics</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field className="sm:col-span-2" label={`${v.Item} name`} required value={f.name} onChange={x => set('name', x)} error={err.name} placeholder={v.isQc ? 'e.g. Amul Toned Milk' : 'e.g. Paneer Butter Masala'} />
            <Select label="Category" required value={f.categoryId} onChange={x => set('categoryId', x)} error={err.categoryId} placeholder="Pick a category" options={categories.map(c => ({ value: c.id, label: `${c.name}${c.isGlobal ? '' : ' (yours)'}` }))} />
            {!v.isQc ? (
              <div><Label>Food type</Label><Segmented value={f.foodType} onChange={x => set('foodType', x)} options={['Veg', 'Non-Veg', 'Egg']} /></div>
            ) : (
              <Field label="Unit" value={f.unitLabel} onChange={x => set('unitLabel', x)} placeholder="e.g. 500 g, 1 L, 6 pcs" />
            )}
            <Field className="sm:col-span-2" label="Description" multiline rows={2} value={f.description} onChange={x => set('description', x)} placeholder={v.isQc ? 'Pack size, ingredients, how to use' : 'Ingredients, taste, serving size'} />
            <div className="sm:col-span-2"><MultiImageUpload label="Photos" values={f.images} onChange={x => set('images', x)} max={6} hint={`${f.images.length}/6 · the first one is the cover`} /></div>
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-ink-3">Pricing</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={v.isQc ? 'MRP' : 'Price'} required prefix="₹" value={f.basePrice} filter={KIND.decimal} onChange={x => set('basePrice', x)} error={err.basePrice} />
            <Field label="Discount" suffix="%" value={f.discountPercent} filter={x => String(Math.min(90, Number(KIND.int(x)) || 0))} onChange={x => set('discountPercent', x)} />
            <div><Label>Customer pays</Label><div className="flex h-9.5 items-center gap-2 rounded-lg border border-line bg-surface-2 px-3"><span className="font-semibold text-ink tnum">{inr(price)}</span>{Number(f.discountPercent) > 0 && <span className="text-xs text-ink-3 line-through tnum">{inr(f.basePrice)}</span>}</div></div>
          </div>
          <div className="mt-4 rounded-xl border border-line">
            <div className="flex items-center justify-between px-4 py-3">
              <div><p className="text-sm font-medium text-ink">{v.isQc ? 'Pack sizes' : 'Variants'}</p><p className="text-xs text-ink-3">{v.isQc ? 'Sell the same product in several sizes (500 g / 1 kg).' : 'Different portions at different prices (Half / Full).'}</p></div>
              <Switch checked={f.variantsEnabled} onChange={x => { set('variantsEnabled', x); if (x && !f.variants.length) set('variants', [{ name: '', basePrice: f.basePrice }]); }} />
            </div>
            {f.variantsEnabled && (
              <div className="space-y-2 border-t border-line p-4">
                {f.variants.map((x, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 border-b border-line pb-3 last:border-0 last:pb-0 sm:grid-cols-[1fr_120px_110px_auto] sm:border-0 sm:pb-0 [&>*:nth-child(3)]:col-span-2 sm:[&>*:nth-child(3)]:col-span-1">
                    <Field label={i === 0 ? 'Name' : undefined} value={x.name} onChange={n => set('variants', f.variants.map((y, j) => (j === i ? { ...y, name: n } : y)))} placeholder={v.isQc ? '1 kg' : 'Full'} />
                    <Field label={i === 0 ? 'Price' : undefined} prefix="₹" value={x.basePrice} filter={KIND.decimal} onChange={n => set('variants', f.variants.map((y, j) => (j === i ? { ...y, basePrice: n } : y)))} />
                    {v.isQc ? <Field label={i === 0 ? 'Stock' : undefined} value={x.stockQty ?? ''} filter={KIND.int} onChange={n => set('variants', f.variants.map((y, j) => (j === i ? { ...y, stockQty: n } : y)))} /> : <div className="pb-2.5 text-xs text-ink-3">Pays {inr(sell(x.basePrice, f.discountPercent))}</div>}
                    <IconButton icon={Trash2} label="Remove variant" onClick={() => set('variants', f.variants.filter((_, j) => j !== i))} />
                  </div>
                ))}
                <Button size="sm" variant="ghost" icon={Plus} onClick={() => set('variants', [...f.variants, { name: '', basePrice: '' }])}>Add {v.isQc ? 'size' : 'variant'}</Button>
              </div>
            )}
          </div>
        </section>

        {v.isQc ? (
          <>
            <section>
              <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-ink-3">Stock & identity</h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <Select label="Brand" value={brands.some(b => b.name === f.brand) ? f.brand : f.brand ? '__other' : ''} onChange={x => set('brand', x === '__other' ? ' ' : x)} placeholder="No brand" options={[...brands.map(b => ({ value: b.name, label: b.name })), { value: '__other', label: 'Other…' }]} />
                {f.brand && !brands.some(b => b.name === f.brand) && <Field label="Brand name" value={f.brand === ' ' ? '' : f.brand} onChange={x => set('brand', x || ' ')} />}
                <Field label="SKU" value={f.sku} onChange={x => set('sku', x)} placeholder="Your code" />
                <Field label="Barcode" value={f.barcode} filter={KIND.barcode} onChange={x => set('barcode', x)} placeholder="EAN / UPC" />
                {!f.variantsEnabled && <Field label="In stock" value={f.stockQty} filter={KIND.int} onChange={x => set('stockQty', x)} help="Leave empty to not track" />}
                <Field label="Low stock alert at" value={f.lowStockThreshold} filter={KIND.int} onChange={x => set('lowStockThreshold', x)} />
                <Field label="Min per order" value={f.minOrderQuantity} filter={KIND.int} onChange={x => set('minOrderQuantity', x)} />
                <Field label="Max per order" value={f.maxOrderQuantity} filter={KIND.int} onChange={x => set('maxOrderQuantity', x)} help="Empty = no limit" />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-line px-4 py-3">
                <Checkbox checked={f.isReturnable} onChange={x => set('isReturnable', x)} label="Returnable" description="Customers can ask to return it after delivery." />
                {f.isReturnable && <Field className="w-36" label="Return window" suffix="days" value={f.returnDays} filter={x => String(Math.min(30, Number(KIND.int(x)) || 0))} onChange={x => set('returnDays', x)} />}
              </div>
            </section>
            {bulk?.enabled && !f.variantsEnabled && (
              <section>
                <h3 className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-ink-3">Bulk prices</h3>
                <p className="mb-3 text-xs text-ink-3">A lower price per unit when a customer buys more. Up to {bulk.maxDiscountPercent}% below the normal price.</p>
                <div className="space-y-2">
                  {f.bulkSlabs.map((s, i) => (
                    <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 sm:grid-cols-[140px_160px_auto]">
                      <Field label={i === 0 ? 'From quantity' : undefined} value={s.minQty} filter={KIND.int} onChange={x => set('bulkSlabs', f.bulkSlabs.map((y, j) => (j === i ? { ...y, minQty: x } : y)))} placeholder="6" />
                      <Field label={i === 0 ? 'Price per unit' : undefined} prefix="₹" value={s.unitPrice} filter={KIND.decimal} onChange={x => set('bulkSlabs', f.bulkSlabs.map((y, j) => (j === i ? { ...y, unitPrice: x } : y)))} />
                      <IconButton icon={Trash2} label="Remove" onClick={() => set('bulkSlabs', f.bulkSlabs.filter((_, j) => j !== i))} />
                    </div>
                  ))}
                  {f.bulkSlabs.length < 5 && <Button size="sm" variant="ghost" icon={Plus} onClick={() => set('bulkSlabs', [...f.bulkSlabs, { minQty: '', unitPrice: '' }])}>Add a bulk price</Button>}
                </div>
              </section>
            )}
          </>
        ) : (
          <>
            <section>
              <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-ink-3">Kitchen</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Preparation time" suffix="min" value={String(f.preparationTime).replace(/\D/g, '')} filter={KIND.int} onChange={x => set('preparationTime', x ? `${x} min` : '')} placeholder="15" />
                <div className="flex items-end"><Checkbox checked={f.isRecommended} onChange={x => set('isRecommended', x)} label="Mark as recommended" description="Shown first with a ★ tag." /></div>
              </div>
              <div className="mt-4">
                <Label hint="Empty = every day">Available on</Label>
                <div className="flex flex-wrap gap-1.5">{DAYS.map(d => <Chip key={d} size="sm" on={f.availableDays.includes(d)} onClick={() => toggle('availableDays', d)}>{d.slice(0, 3)}</Chip>)}</div>
              </div>
              <div className="mt-4">
                <Label hint="Empty = all day">Meal times</Label>
                <div className="flex flex-wrap gap-1.5">{MEAL_TIMES.map(m => <Chip key={m.id} size="sm" on={f.mealTimes.includes(m.id)} onClick={() => toggle('mealTimes', m.id)}>{m.label}</Chip>)}</div>
              </div>
            </section>
            <section>
              <h3 className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-ink-3">Add-ons</h3>
              <p className="mb-3 text-xs text-ink-3">Extras the customer can add to this dish.</p>
              {addons.length ? (
                <div className="flex flex-wrap gap-1.5">{addons.map(a => <Chip key={a.id} size="sm" on={f.addonIds.includes(a.id)} onClick={() => toggle('addonIds', a.id)}>{a.name} · {inr(a.price)}</Chip>)}</div>
              ) : <p className="text-[13px] text-ink-3">No add-ons yet. Create them in the Add-ons tab.</p>}
            </section>
          </>
        )}

        <div className="flex items-center justify-between rounded-xl border border-line px-4 py-3">
          <div><p className="text-sm font-medium text-ink">In stock / available</p><p className="text-xs text-ink-3">Switch off to hide it from customers for now.</p></div>
          <Switch checked={f.isAvailable} onChange={x => set('isAvailable', x)} />
        </div>
      </div>
    </Drawer>
  );
}

// ---------- add-ons ----------

function AddonsTab() {
  const [data, setData] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [f, setF] = useState({ name: '', price: '', description: '', foodType: 'Veg' });
  const load = () => api('/catalog/addons').then(setData).catch(e => toast.error(e.message));
  useEffect(() => { load(); }, []);
  useEffect(() => { if (edit) setF(edit === 'new' ? { name: '', price: '', description: '', foodType: 'Veg' } : { name: edit.name, price: String(edit.price), description: edit.description, foodType: edit.foodType }); }, [edit]);
  const save = async () => {
    try {
      const body = { ...f, price: Number(f.price) };
      if (edit === 'new') await api('/catalog/addons', { method: 'POST', body }); else await api(`/catalog/addons/${edit.id}`, { method: 'PATCH', body });
      toast.success('Add-on saved');
      setEdit(null);
      load();
    } catch (e) { toast.error(e.message); }
  };
  if (!data) return <PageLoader />;
  return (
    <Card padded={false}>
      <div className="flex items-center justify-between p-5">
        <div><p className="text-[15px] font-semibold text-ink">Add-ons</p><p className="text-[13px] text-ink-3">Extras like cheese, dips or extra gravy. Attach them to dishes from the dish form.</p></div>
        <Button icon={Plus} onClick={() => setEdit('new')}>New add-on</Button>
      </div>
      <Table rows={data.addons} empty={<Empty icon={Sparkles} title="No add-ons yet">Add-ons raise the order value. Try “Extra cheese” or “Butter naan”.</Empty>}
        columns={[
          { key: 'name', label: 'Add-on', render: a => <span className="flex items-center gap-2 font-medium text-ink"><VegMark type={a.foodType} />{a.name}</span> },
          { key: 'price', label: 'Price', render: a => inr(a.price) },
          { key: 'usedBy', label: 'Used on', render: a => `${a.usedBy} dish${a.usedBy === 1 ? '' : 'es'}` },
          { key: 'avail', label: 'Available', render: a => <Switch size="sm" checked={a.isAvailable} label="Available" onChange={async x => { try { await api(`/catalog/addons/${a.id}`, { method: 'PATCH', body: { isAvailable: x } }); load(); } catch (e) { toast.error(e.message); } }} /> },
          { key: 'act', label: '', align: 'right', render: a => <span className="inline-flex gap-1"><IconButton size="sm" icon={Edit3} label="Edit" onClick={() => setEdit(a)} /><IconButton size="sm" icon={Trash2} label="Delete" onClick={() => setDel(a)} /></span> },
        ]} />
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'New add-on' : 'Edit add-on'} size="sm"
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button><Button disabled={f.name.trim().length < 2 || f.price === ''} onClick={save}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Name" required autoFocus value={f.name} onChange={x => setF({ ...f, name: x })} placeholder="e.g. Extra cheese" />
          <Field label="Price" required prefix="₹" value={f.price} filter={KIND.decimal} onChange={x => setF({ ...f, price: x })} help="0 for a free add-on" />
          <div><Label>Type</Label><Segmented value={f.foodType} onChange={x => setF({ ...f, foodType: x })} options={['Veg', 'Non-Veg']} /></div>
          <Field label="Description" hint="Optional" value={f.description} onChange={x => setF({ ...f, description: x })} />
        </div>
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Delete this add-on?" message={`${del?.name} is removed from every dish it is on.`} confirmLabel="Delete"
        onConfirm={async () => { await api(`/catalog/addons/${del.id}`, { method: 'DELETE' }); toast.success('Add-on deleted'); load(); }} />
    </Card>
  );
}

// ---------- page ----------

export default function Menu() {
  const v = useVocab();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('items');
  const [cats, setCats] = useState(null);
  const [items, setItems] = useState(null);
  const [extra, setExtra] = useState({ addons: [], brands: [], bulk: null });
  const [error, setError] = useState(null);
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [view, setView] = useState(() => localStorage.getItem('pd.menuView') || 'grid');
  const [editItem, setEditItem] = useState(null);
  const [catModal, setCatModal] = useState(null);
  const [del, setDel] = useState(null);

  const load = async () => {
    try {
      const [c, i, a, b] = await Promise.all([api('/catalog/categories'), api('/catalog/items'), v.isQc ? Promise.resolve({ addons: [] }) : api('/catalog/addons'), api('/catalog/item-brands')]);
      setCats(c.categories);
      setItems(i.items);
      setExtra({ addons: a.addons, brands: b.brands, bulk: i.bulk });
      setError(null);
    } catch (e) { setError(e); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (params.get('add') === '1' && cats) { setEditItem('new'); setParams({}); } }, [params, cats, setParams]);
  useEffect(() => { localStorage.setItem('pd.menuView', view); }, [view]);

  const shown = useMemo(() => (items || []).filter(i => (cat === 'all' || String(i.categoryId) === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase()))), [items, cat, q]);
  const usedCats = useMemo(() => (cats || []).filter(c => c.itemCount > 0 || !c.isGlobal), [cats]);
  const otherCats = useMemo(() => (cats || []).filter(c => c.itemCount === 0 && c.isGlobal), [cats]);
  const catName = id => cats?.find(c => c.id === String(id))?.name || '—';

  const toggleAvail = async (it, on) => {
    setItems(list => list.map(x => (x.id === it.id ? { ...x, isAvailable: on } : x)));
    try { await api(`/catalog/items/${it.id}`, { method: 'PATCH', body: { isAvailable: on } }); } catch (e) { toast.error(e.message); load(); }
  };
  const duplicate = async it => {
    try {
      const body = { ...toForm(it), name: `${it.name} (copy)` };
      ['_id', 'id', 'outletId', 'createdAt', 'updatedAt', '__v', 'price', 'approvalStatus', 'ordersCount'].forEach(k => delete body[k]);
      body.variants = body.variants.map(({ _id, ...x }) => x);
      await api('/catalog/items', { method: 'POST', body });
      toast.success('Copy created');
      load();
    } catch (e) { toast.error(e.message); }
  };

  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!cats || !items) return <PageLoader />;
  const current = cat === 'all' ? null : cats.find(c => c.id === cat);

  return (
    <div>
      <PageHeader title={v.isQc ? 'Products & Categories' : 'Menu & Categories'} subtitle={`${items.length} ${v.items} across ${usedCats.length} categories. Changes go live at once.`}
        actions={<><Button variant="secondary" icon={FolderPlus} onClick={() => setCatModal('new')}>New category</Button><Button icon={Plus} onClick={() => setEditItem('new')}>Add {v.item}</Button></>} />
      {!v.isQc && <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: 'items', label: 'Dishes', count: items.length }, { value: 'addons', label: 'Add-ons', count: extra.addons.length }]} />}

      {tab === 'addons' ? <AddonsTab /> : (
        <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
          {/* phones: categories as a swipeable row of chips */}
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:hidden">
            {[{ id: 'all', name: `All ${v.items}`, itemCount: items.length }, ...usedCats, ...otherCats].map(c => (
              <button key={c.id} type="button" onClick={() => setCat(c.id)}
                className={cx('flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors',
                  cat === c.id ? 'border-brand bg-brand text-on-brand' : 'border-line-input bg-surface text-ink-2', c.isActive === false && 'opacity-60')}>
                {c.name}{c.itemCount > 0 && <span className={cx('text-xs tnum', cat === c.id ? 'opacity-80' : 'text-ink-3')}>{c.itemCount}</span>}
              </button>
            ))}
          </div>
          <Card padded={false} className="hidden self-start lg:sticky lg:top-24 lg:block">
            <p className="border-b border-line px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-3">Categories</p>
            <ul className="max-h-[60vh] overflow-y-auto p-1.5">
              <li><button type="button" onClick={() => setCat('all')} className={cx('flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] font-medium', cat === 'all' ? 'bg-brand-soft text-brand-text' : 'text-ink-2 hover:bg-surface-3')}>All {v.items}<span className="text-xs tnum">{items.length}</span></button></li>
              {usedCats.map(c => (
                <li key={c.id}><button type="button" onClick={() => setCat(c.id)} className={cx('flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px]', cat === c.id ? 'bg-brand-soft font-medium text-brand-text' : 'text-ink-2 hover:bg-surface-3', !c.isActive && 'opacity-60')}>
                  <span className="truncate">{c.name}</span><span className="text-xs tnum">{c.itemCount}</span>
                </button></li>
              ))}
              {otherCats.length > 0 && <li className="px-3 pb-1 pt-3 text-[11px] text-ink-3">Empty platform categories</li>}
              {otherCats.map(c => (
                <li key={c.id}><button type="button" onClick={() => setCat(c.id)} className={cx('flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-[13px]', cat === c.id ? 'bg-brand-soft font-medium text-brand-text' : 'text-ink-3 hover:bg-surface-3')}><span className="truncate">{c.name}</span></button></li>
              ))}
            </ul>
          </Card>

          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="relative min-w-0 flex-1 basis-48">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${v.items}`} className="h-9.5 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-brand" />
              </div>
              {current && !current.isGlobal && (
                <div className="flex gap-1">
                  <Button variant="secondary" size="sm" icon={Edit3} onClick={() => setCatModal(current)}>Edit category</Button>
                  <Button variant="danger-soft" size="sm" icon={Trash2} disabled={!current.canDelete} title={current.canDelete ? '' : 'Move its items first'} onClick={() => setDel({ kind: 'category', ...current })}>Delete</Button>
                </div>
              )}
              <Segmented value={view} onChange={setView} options={[{ value: 'grid', label: <LayoutGrid className="size-4" /> }, { value: 'list', label: <List className="size-4" /> }]} />
            </div>

            {!shown.length ? (
              <Card><Empty icon={v.isQc ? Package : UtensilsCrossed} title={q ? 'Nothing matches your search' : current ? `No ${v.items} in ${current.name}` : `Your ${v.menu} is empty`}
                action={!q && <div className="flex gap-2"><Button icon={Plus} onClick={() => setEditItem('new')}>Add {v.item}</Button><Button variant="secondary" onClick={() => nav('/bulk-upload')}>Upload a sheet</Button></div>}>
                {!q && `Add ${v.items} one by one or upload your whole ${v.menu} from a sheet.`}
              </Empty></Card>
            ) : view === 'grid' ? (
              <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                {shown.map(it => (
                  <Card key={it.id} padded={false} className={cx('group flex flex-col overflow-hidden transition-shadow hover:shadow-card', !it.isAvailable && 'opacity-75')}>
                    <button type="button" onClick={() => setEditItem(it)} className="relative aspect-[16/9] overflow-hidden bg-surface-3">
                      {it.images?.[0] ? <img src={it.images[0]} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /> : <span className="flex h-full items-center justify-center text-ink-3"><ImageOff className="size-6" /></span>}
                      {it.discountPercent > 0 && <span className="absolute left-2.5 top-2.5 rounded-md bg-brand px-1.5 py-0.5 text-[11px] font-bold text-on-brand">{it.discountPercent}% OFF</span>}
                      {it.isRecommended && <span className="absolute right-2.5 top-2.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white">★ Recommended</span>}
                      {!it.isAvailable && <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-xs font-medium text-white">{v.isQc ? 'Out of stock' : 'Sold out'}</span>}
                    </button>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start gap-2">
                        {!v.isQc && <span className="mt-1"><VegMark type={it.foodType} /></span>}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink">{it.name}</p>
                          <p className="truncate text-xs text-ink-3">{catName(it.categoryId)}{it.unitLabel && ` · ${it.unitLabel}`}{it.variantsEnabled && ` · ${it.variants.length} ${v.isQc ? 'sizes' : 'variants'}`}</p>
                        </div>
                      </div>
                      {it.description && <p className="mt-2 line-clamp-2 text-[13px] text-ink-3">{it.description}</p>}
                      <div className="mt-auto flex items-center justify-between pt-4">
                        <span className="flex items-baseline gap-1.5"><span className="font-display text-lg font-bold text-ink tnum">{inr(it.price)}</span>{it.discountPercent > 0 && <span className="text-xs text-ink-3 line-through tnum">{inr(it.basePrice)}</span>}</span>
                        <span className="flex items-center gap-1">
                          {v.isQc && !it.variantsEnabled && it.stockQty != null && <Badge tone={it.stockQty <= 0 ? 'danger' : it.lowStockThreshold != null && it.stockQty <= it.lowStockThreshold ? 'warning' : 'neutral'}>{it.stockQty} in stock</Badge>}
                          <Switch size="sm" checked={it.isAvailable} onChange={x => toggleAvail(it, x)} label="Available" />
                        </span>
                      </div>
                    </div>
                    <div className="flex border-t border-line">
                      <button type="button" onClick={() => setEditItem(it)} className="flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-medium text-ink-2 hover:bg-surface-2"><Edit3 className="size-3.5" />Edit</button>
                      <button type="button" onClick={() => duplicate(it)} className="flex flex-1 items-center justify-center gap-1.5 border-x border-line py-2 text-xs font-medium text-ink-2 hover:bg-surface-2"><Copy className="size-3.5" />Duplicate</button>
                      <button type="button" onClick={() => setDel({ kind: 'item', ...it })} className="flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-medium text-danger hover:bg-danger-soft"><Trash2 className="size-3.5" />Delete</button>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Card padded={false}>
                <Table rows={shown} onRowClick={setEditItem} columns={[
                  { key: 'name', label: v.Item, render: it => (
                    <span className="flex items-center gap-3">
                      {it.images?.[0] ? <img src={it.images[0]} alt="" className="size-9 rounded-md object-cover" /> : <span className="flex size-9 items-center justify-center rounded-md bg-surface-3"><ImageOff className="size-4 text-ink-3" /></span>}
                      <span className="min-w-0"><span className="flex items-center gap-1.5 font-medium text-ink">{!v.isQc && <VegMark type={it.foodType} />}{it.name}</span><span className="text-xs text-ink-3">{it.unitLabel || it.preparationTime}</span></span>
                    </span>
                  ) },
                  { key: 'cat', label: 'Category', render: it => catName(it.categoryId) },
                  v.isQc && { key: 'stock', label: 'Stock', render: it => stockOf(it) ?? '—' },
                  { key: 'price', label: 'Price', align: 'right', render: it => <span><span className="font-semibold text-ink">{inr(it.price)}</span>{it.discountPercent > 0 && <span className="ml-1.5 text-xs text-ink-3 line-through">{inr(it.basePrice)}</span>}</span> },
                  { key: 'avail', label: 'Available', render: it => <span onClick={e => e.stopPropagation()}><Switch size="sm" checked={it.isAvailable} onChange={x => toggleAvail(it, x)} /></span> },
                  { key: 'act', label: '', align: 'right', render: it => <span onClick={e => e.stopPropagation()} className="inline-flex"><IconButton size="sm" icon={Copy} label="Duplicate" onClick={() => duplicate(it)} /><IconButton size="sm" icon={Trash2} label="Delete" onClick={() => setDel({ kind: 'item', ...it })} /></span> },
                ].filter(Boolean)} />
              </Card>
            )}
          </div>
        </div>
      )}

      <ItemDrawer open={!!editItem} item={editItem === 'new' ? null : editItem} categories={cats} addons={extra.addons} brands={extra.brands} bulk={extra.bulk}
        defaultCategory={cat !== 'all' ? cat : ''} onClose={() => setEditItem(null)} onSaved={() => { setEditItem(null); load(); }} />
      <CategoryModal open={!!catModal} category={catModal === 'new' ? null : catModal} onClose={() => setCatModal(null)} onSaved={c => { load(); if (c?._id || c?.id) setCat(String(c._id || c.id)); }} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={del?.kind === 'category' ? 'Delete this category?' : `Delete this ${v.item}?`}
        message={del?.kind === 'category' ? `${del?.name} will be removed.` : `${del?.name} will be removed from your ${v.menu}. This cannot be undone.`} confirmLabel="Delete"
        onConfirm={async () => {
          await api(del.kind === 'category' ? `/catalog/categories/${del.id}` : `/catalog/items/${del.id}`, { method: 'DELETE' });
          toast.success('Deleted');
          if (del.kind === 'category') setCat('all');
          load();
        }} />
    </div>
  );
}

