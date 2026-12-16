import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bike, CheckCircle2, ChefHat, CircleDot, ClipboardList, Clock, MapPin, PackageCheck, Phone, RefreshCw, Search, ShoppingBag, StickyNote, XCircle } from 'lucide-react';
import { api } from '../../api/client';
import { useLatest } from '../../hooks/useLatest';
import { useAuth } from '../../context/AuthContext';
import { useVocab } from '../../lib/vocab';
import { dateTime, inr, inr2, time, timeAgo, titleCase } from '../../lib/format';
import { Badge, Button, Card, ConfirmDialog, Drawer, Empty, ErrorState, PageHeader, Segmented, Skeleton, Table, Tabs, VegMark, cx } from '../../components/ui';

/** Stored status -> what the screen calls it (Aodo api/mappers.js appStatus). */
const STATUS = {
  created: { label: 'New', tone: 'info' },
  confirmed: { label: 'Accepted', tone: 'warning' },
  preparing: { label: 'Preparing', tone: 'warning' },
  ready_for_pickup: { label: 'Ready', tone: 'brand' },
  picked_up: { label: 'Picked up', tone: 'brand' },
  delivered: { label: 'Delivered', tone: 'success' },
  cancelled_by_restaurant: { label: 'Rejected', tone: 'danger' },
  cancelled_by_customer: { label: 'Cancelled', tone: 'danger' },
};

const TABS = ['new', 'preparing', 'ready', 'delivered', 'cancelled'];
const REJECT_REASONS = ['Item(s) out of stock', 'Kitchen is too busy', 'Closing soon', 'Cannot deliver to this address'];

/** The next button(s) for an order in a given state. */
function actionsFor(o, v) {
  switch (o.orderStatus) {
    case 'created': return [{ to: 'confirmed', label: 'Accept order', icon: CheckCircle2 }, { to: 'cancelled_by_restaurant', label: 'Reject', variant: 'danger-soft', icon: XCircle, reason: true }];
    case 'confirmed': return [{ to: 'preparing', label: v.isQc ? 'Start packing' : 'Start preparing', icon: ChefHat }, { to: 'ready_for_pickup', label: 'Mark ready', variant: 'secondary', icon: PackageCheck }, { to: 'cancelled_by_restaurant', label: 'Cancel', variant: 'danger-soft', icon: XCircle, reason: true }];
    case 'preparing': return [{ to: 'ready_for_pickup', label: 'Mark ready for pickup', icon: PackageCheck }, { to: 'cancelled_by_restaurant', label: 'Cancel', variant: 'danger-soft', icon: XCircle, reason: true }];
    case 'ready_for_pickup': return [{ to: 'picked_up', label: 'Handed to delivery partner', icon: Bike }];
    case 'picked_up': return [{ to: 'delivered', label: 'Mark delivered', icon: CheckCircle2 }];
    default: return [];
  }
}

function OrderDetail({ order, onClose, onChanged }) {
  const v = useVocab();
  const [busy, setBusy] = useState('');
  const [reject, setReject] = useState(null);
  if (!order) return null;
  const move = async (to, note) => {
    setBusy(to);
    try {
      const d = await api(`/orders/${order._id}/status`, { method: 'PATCH', body: { orderStatus: to, note } });
      toast.success(`Order ${STATUS[to].label.toLowerCase()}`);
      onChanged(d.order);
    } finally { setBusy(''); }
  };
  const st = STATUS[order.orderStatus];
  const p = order.pricing;
  const steps = ['created', 'confirmed', 'preparing', 'ready_for_pickup', 'picked_up', 'delivered'];
  const at = steps.indexOf(order.orderStatus);
  return (
    <Drawer open onClose={onClose} title={`Order ${order.orderId}`} subtitle={`${dateTime(order.createdAt)} · ${timeAgo(order.createdAt)}`} width="max-w-2xl"
      footer={actionsFor(order, v).map(a => (
        <Button key={a.to} variant={a.variant || 'primary'} icon={a.icon} loading={busy === a.to} onClick={() => (a.reason ? setReject(a) : move(a.to).catch(e => toast.error(e.message)))}>{a.label}</Button>
      ))}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={st.tone} dot>{st.label}</Badge>
          <Badge tone={order.payment.method === 'COD' ? 'warning' : 'neutral'}>{order.payment.method === 'COD' ? 'Cash on delivery' : 'Paid online'}</Badge>
        </div>
        {at >= 0 && (
          <ol className="grid grid-cols-6 gap-1">
            {steps.map((s, i) => (
              <li key={s} className="text-center">
                <div className={cx('h-1.5 rounded-full', i <= at ? 'bg-brand' : 'bg-surface-3')} />
                <p className={cx('mt-1.5 text-[11px]', i <= at ? 'font-medium text-ink' : 'text-ink-3')}>{STATUS[s].label}</p>
              </li>
            ))}
          </ol>
        )}
        <Card padded={false}>
          <div className="border-b border-line px-4 py-3 text-[13px] font-semibold text-ink">Items</div>
          <ul className="divide-y divide-line">
            {order.items.map((i, k) => (
              <li key={k} className="flex items-center gap-3 px-4 py-3">
                {i.isVeg !== undefined && <VegMark type={i.isVeg ? 'Veg' : 'Non-Veg'} />}
                <span className="flex-1 text-sm text-ink"><span className="font-semibold">{i.quantity}×</span> {i.name}{i.variantName && <span className="text-ink-3"> · {i.variantName}</span>}{i.isFree && <Badge tone="success" className="ml-2">Free</Badge>}</span>
                <span className="text-sm text-ink-2 tnum">{inr2(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-1.5 border-t border-line bg-surface-2 px-4 py-3 text-[13px]">
            {[['Item total', p.subtotal], ['Packaging', p.packaging], ['Taxes', p.tax], ['Delivery fee', p.deliveryFee], ['Discount', -p.discount]].filter(([, x]) => x).map(([k, x]) => (
              <div key={k} className="flex justify-between text-ink-2"><dt>{k}</dt><dd className="tnum">{inr2(x)}</dd></div>
            ))}
            <div className="flex justify-between border-t border-line pt-1.5 font-semibold text-ink"><dt>Customer paid</dt><dd className="tnum">{inr2(p.total)}</dd></div>
            <div className="flex justify-between text-ink-3"><dt>Commission</dt><dd className="tnum">−{inr2(p.commission)}</dd></div>
            <div className="flex justify-between font-semibold text-success"><dt>Your earning</dt><dd className="tnum">{inr2(order.partnerEarning)}</dd></div>
          </dl>
        </Card>
        {order.note && <div className="flex gap-2.5 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning"><StickyNote className="mt-0.5 size-4 shrink-0" /><span><span className="font-semibold">Customer note:</span> {order.note}</span></div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Card className="p-4">
            <p className="text-xs text-ink-3">Customer</p>
            <p className="mt-1 text-sm font-semibold text-ink">{order.customerName}</p>
            {order.customerPhone && <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-2"><Phone className="size-3.5" />{order.customerPhone}</p>}
            {order.deliveryAddress && <p className="mt-1 flex items-start gap-1.5 text-[13px] text-ink-2"><MapPin className="mt-0.5 size-3.5 shrink-0" />{order.deliveryAddress}</p>}
          </Card>
          <Card className="p-4">
            <p className="text-xs text-ink-3">Delivery partner</p>
            {order.rider?.name ? (
              <>
                <p className="mt-1 text-sm font-semibold text-ink">{order.rider.name}</p>
                <p className="mt-1 text-[13px] text-ink-2">{[order.rider.phone, order.rider.vehicle].filter(Boolean).join(' · ')}</p>
              </>
            ) : <p className="mt-1 text-sm text-ink-3">Assigned when the order is ready.</p>}
          </Card>
        </div>
        {order.timeline?.length > 0 && (
          <div>
            <p className="mb-2 text-[13px] font-semibold text-ink">Timeline</p>
            <ol className="space-y-2 border-l border-line pl-4">
              {order.timeline.map((t, i) => (
                <li key={i} className="relative text-[13px]">
                  <span className="absolute -left-[21px] top-1 size-2.5 rounded-full border-2 border-surface bg-brand" />
                  <span className="font-medium text-ink">{STATUS[t.status]?.label || titleCase(t.status)}</span> <span className="text-ink-3">· {time(t.at)}</span>
                  {t.note && <p className="text-ink-3">{t.note}</p>}
                </li>
              ))}
            </ol>
          </div>
        )}
        {order.cancellationReason && <p className="text-sm text-danger">Reason: {order.cancellationReason}</p>}
      </div>
      <ConfirmDialog open={!!reject} onClose={() => setReject(null)} title={reject?.label === 'Reject' ? 'Reject this order?' : 'Cancel this order?'}
        message="The customer is told right away and refunded." suggestions={REJECT_REASONS}
        reason reasonLabel="Reason for the customer" reasonPlaceholder="e.g. Item(s) out of stock" confirmLabel={reject?.label === 'Reject' ? 'Reject order' : 'Cancel order'}
        onConfirm={note => move('cancelled_by_restaurant', note)} />
    </Drawer>
  );
}

export default function Orders() {
  const v = useVocab();
  const { outlets } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('status')) ? params.get('status') : 'new';
  const latest = useLatest();
  const [scope, setScope] = useState('this');
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);

  const path = useMemo(() => `/orders?status=${tab}${scope === 'all' ? '&outlet=all' : ''}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`, [tab, scope, q]);
  const load = async () => {
    const current = latest();
    try { const d = await api(path); if (current()) { setData(d); setError(null); } } catch (e) { if (current()) setError(e); }
  };
  useEffect(() => {
    const t0 = setTimeout(load, q ? 300 : 0);
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 20000);
    return () => { clearTimeout(t0); clearInterval(t); };
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  // ?open=<id> (from a dashboard row or an alert) opens that order
  useEffect(() => {
    const id = params.get('open');
    if (id) api(`/orders/${id}`).then(d => setOpen(d.order)).catch(() => toast.error('That order could not be found.'));
  }, [params]);

  const tabs = [
    { value: 'new', label: 'New', icon: ShoppingBag },
    { value: 'preparing', label: v.isQc ? 'Packing' : 'Preparing', icon: ChefHat },
    { value: 'ready', label: 'Ready', icon: PackageCheck },
    { value: 'delivered', label: 'Delivered', icon: CheckCircle2 },
    { value: 'cancelled', label: 'Cancelled', icon: XCircle },
  ].map(t => ({ ...t, count: data?.counts?.[t.value] ?? undefined }));

  const EMPTY = {
    new: ['No new orders', 'New orders ring and appear here. Keep this page open during business hours.'],
    preparing: [`Nothing ${v.isQc ? 'being packed' : 'in the kitchen'}`, 'Orders you accept move here.'],
    ready: ['Nothing waiting for pickup', 'Orders marked ready wait here for the delivery partner.'],
    delivered: ['No delivered orders yet', 'Completed orders and their earnings are listed here.'],
    cancelled: ['No cancelled orders', 'Orders you reject or customers cancel appear here.'],
  }[tab];

  return (
    <div>
      <PageHeader title="Orders" subtitle="Accept new orders, track the kitchen and hand over to delivery partners."
        actions={<>
          {outlets.length > 1 && <Segmented value={scope} onChange={setScope} options={[{ value: 'this', label: `This ${v.outlet}` }, { value: 'all', label: `All ${v.outlets}` }]} />}
          <Button variant="secondary" icon={RefreshCw} onClick={load}>Refresh</Button>
        </>} />
      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pt-3 sm:px-5 sm:pt-4">
          <Tabs tabs={tabs} value={tab} onChange={s => setParams({ status: s })} className="w-full min-w-0 border-0 sm:w-auto sm:flex-1" />
          <div className="relative mb-3 w-full sm:mb-2 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Order ID or customer" className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-brand" />
          </div>
        </div>
        <div className="border-t border-line">
          {error ? <div className="p-5"><ErrorState error={error} onRetry={load} /></div> : !data ? (
            <div className="space-y-2 p-5">{[0, 1, 2].map(i => <Skeleton key={i} className="h-12" />)}</div>
          ) : (
            <Table
              rows={data.orders}
              onRowClick={setOpen}
              empty={<Empty icon={tab === 'new' ? ClipboardList : CircleDot} title={EMPTY[0]}>{EMPTY[1]}</Empty>}
              columns={[
                { key: 'orderId', label: 'Order', render: o => <span className="font-mono text-[13px] font-semibold text-ink">{o.orderId}</span> },
                { key: 'time', label: 'Placed', render: o => <span className="flex items-center gap-1.5 whitespace-nowrap"><Clock className="size-3.5 text-ink-3" />{timeAgo(o.createdAt)}</span> },
                { key: 'customer', label: 'Customer', render: o => <span className="text-ink">{o.customerName}</span> },
                { key: 'items', label: 'Items', className: 'max-w-xs', render: o => <span className="line-clamp-1">{o.items.map(i => `${i.quantity}× ${i.name}`).join(', ')}</span> },
                scope === 'all' && { key: 'outlet', label: v.Outlet, render: o => outlets.find(x => x._id === o.outletId)?.name || '—' },
                { key: 'status', label: 'Status', render: o => <Badge tone={STATUS[o.orderStatus].tone} dot>{STATUS[o.orderStatus].label}</Badge> },
                { key: 'pay', label: 'Payment', render: o => (o.payment.method === 'COD' ? 'Cash' : 'Online') },
                { key: 'total', label: 'Total', align: 'right', render: o => <span className="font-semibold text-ink">{inr(o.pricing.total)}</span> },
              ].filter(Boolean)}
            />
          )}
        </div>
      </Card>
      {open && <OrderDetail order={open} onClose={() => { setOpen(null); if (params.get('open')) { params.delete('open'); setParams(params); } }} onChanged={o => { setOpen(o); load(); }} />}
    </div>
  );
}
