import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, BadgePercent, Boxes, CheckCircle2, ChefHat, Circle, ClipboardList, Clock, ImageOff, IndianRupee, MapPinned, PackageCheck,
  PartyPopper, Plus, ShoppingBag, Star, Store, Timer, TrendingUp, Wallet, X, XCircle,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useVocab } from '../../lib/vocab';
import { inr, number, timeAgo } from '../../lib/format';
import { outletState } from '../../lib/outletState';
import { Avatar, Badge, Button, Card, CardHeader, Empty, ErrorState, PageLoader, Progress, Stat, cx } from '../../components/ui';
import { BarsChart, TrendChart } from '../../components/Charts';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

/** The first steps after sign-up, each ticked off from real data. */
function SetupChecklist({ data, onDismiss }) {
  const v = useVocab();
  const steps = [
    { done: true, label: 'Create your account', sub: 'Approved instantly', to: '/profile' },
    { done: data.outlet.complete, label: `Complete ${v.outlet} details`, sub: data.outlet.complete ? 'Address, pin and timings set' : `Missing: ${data.outlet.missing.join(', ')}`, to: `/outlets/${data.outlet._id}` },
    { done: data.zones > 0, label: 'Set a delivery zone', sub: 'Where you deliver', to: '/zones' },
    { done: data.insights.catalog.total >= 3, label: `Add ${v.items} to your ${v.menu}`, sub: `${data.insights.catalog.total} added so far`, to: '/menu' },
    { done: data.outlet.isAcceptingOrders, label: 'Go online', sub: 'Start taking orders', to: `/outlets/${data.outlet._id}` },
    { done: data.coupons > 0, label: 'Create your first offer', sub: 'Bring in new customers', to: '/offers' },
  ];
  const done = steps.filter(s => s.done).length;
  if (done === steps.length) return null;
  return (
    <Card className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_left,black,transparent_60%)]" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[15px] font-semibold text-ink">Get ready for your first order</p>
          <p className="mt-0.5 text-[13px] text-ink-3">{done} of {steps.length} done. Finish these to start selling.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-40"><Progress value={(done / steps.length) * 100} /></div>
          <button type="button" onClick={onDismiss} className="rounded-md p-1 text-ink-3 hover:bg-surface-3 hover:text-ink" aria-label="Hide"><X className="size-4" /></button>
        </div>
      </div>
      <div className="relative mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {steps.map(s => (
          <Link key={s.label} to={s.to} className={cx('group flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors', s.done ? 'border-line bg-surface-2' : 'border-line bg-surface hover:border-brand/50')}>
            {s.done ? <CheckCircle2 className="size-5 shrink-0 text-brand" /> : <Circle className="size-5 shrink-0 text-line-strong" />}
            <span className="min-w-0 flex-1">
              <span className={cx('block text-[13px] font-medium', s.done ? 'text-ink-3 line-through decoration-ink-3/40' : 'text-ink')}>{s.label}</span>
              <span className="block truncate text-xs text-ink-3">{s.sub}</span>
            </span>
            {!s.done && <ArrowRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />}
          </Link>
        ))}
      </div>
    </Card>
  );
}

function OrderFlow({ counts }) {
  const v = useVocab();
  const stages = [
    { key: 'new', label: 'New', sub: 'Waiting for you', icon: ShoppingBag, tone: 'text-info bg-info-soft' },
    { key: 'preparing', label: v.isQc ? 'Packing' : 'Preparing', sub: 'In progress', icon: ChefHat, tone: 'text-warning bg-warning-soft' },
    { key: 'ready', label: 'Ready', sub: 'For pickup', icon: PackageCheck, tone: 'text-brand-text bg-brand-soft' },
    { key: 'delivered', label: 'Delivered', sub: 'Today', icon: CheckCircle2, tone: 'text-success bg-success-soft' },
  ];
  return (
    <Card className="flex flex-col">
      <CardHeader title="Live orders" subtitle="Right now at this outlet" icon={ClipboardList} action={<Link to="/orders" className="text-[13px] font-medium text-brand-text hover:underline">Open</Link>} />
      <div className="grid flex-1 grid-cols-2 gap-2.5">
        {stages.map(s => (
          <Link key={s.key} to={`/orders?status=${s.key}`} className="group flex flex-col justify-between rounded-xl border border-line p-3.5 transition-colors hover:border-brand/40 hover:bg-surface-2">
            <span className={cx('flex size-8 items-center justify-center rounded-lg', s.tone)}><s.icon className="size-4" /></span>
            <span className="mt-3">
              <span className="font-display block text-2xl font-bold text-ink tnum">{counts[s.key] || 0}</span>
              <span className="block text-[13px] font-medium text-ink-2">{s.label}</span>
              <span className="block text-[11px] text-ink-3">{s.sub}</span>
            </span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const { partner, outlet: current, outlets } = useAuth();
  const v = useVocab();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [hideSetup, setHideSetup] = useState(() => sessionStorage.getItem('pd.hideSetup') === '1');

  const load = async () => {
    try {
      const [finance, insights, orders, outlet, zones, coupons, recent, summary] = await Promise.all([
        api('/finance'), api('/insights?days=7'), api('/orders?limit=1'), api(`/outlets/${current._id}`), api('/zones'), api('/offers/coupons'), api('/orders?limit=6'), api('/outlets/summary'),
      ]);
      setData({ finance, insights, counts: { ...orders.counts, delivered: summary.outlets.find(o => o.id === current._id)?.deliveredToday || 0 }, outlet: outlet.outlet, zones: zones.zones.length, coupons: coupons.coupons.length, recent: recent.orders, summary });
      setError(null);
    } catch (e) { setError(e); }
  };
  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 45000);
    const on = () => load();
    window.addEventListener('pd:outlet-changed', on);
    return () => { clearInterval(t); window.removeEventListener('pd:outlet-changed', on); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !data) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;

  const { finance, insights } = data;
  const today = finance.summary.today;
  const yest = finance.summary.yesterday;
  const change = (a, b) => (b ? Math.round(((a - b) / b) * 100) : 0);
  const series = finance.daily.slice(-14).map(d => ({ ...d, label: new Date(`${d.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }));
  const welcome = params.get('welcome') === '1';

  return (
    <div className="space-y-6">
      {welcome && (
        <div className="animate-in relative overflow-hidden rounded-2xl border border-brand/30 bg-brand-soft p-6">
          <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-brand text-on-brand"><PartyPopper className="size-6" /></span>
              <div>
                <p className="font-display text-lg font-bold text-ink">Welcome aboard, {partner.ownerName.split(' ')[0]}! Your account is live.</p>
                <p className="text-sm text-ink-2">{partner.businessName} is approved. Follow the checklist below to take your first order.</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => setParams({})}>Got it</Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-3">{greeting()}, {partner.ownerName.split(' ')[0]}</p>
          <h1 className="mt-0.5 text-[24px] font-bold text-ink">{current?.name}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={TrendingUp} onClick={() => nav('/reports')}>Reports</Button>
          <Button icon={Plus} onClick={() => nav('/menu?add=1')}>Add {v.item}</Button>
        </div>
      </div>

      {!hideSetup && <SetupChecklist data={data} onDismiss={() => { sessionStorage.setItem('pd.hideSetup', '1'); setHideSetup(true); }} />}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Sales today" value={inr(today.sales)} icon={IndianRupee} delta={change(today.sales, yest.sales)} sub={`Yesterday ${inr(yest.sales)}`} />
        <Stat label="Orders today" value={number(today.orders)} icon={ShoppingBag} tone="info" delta={change(today.orders, yest.orders)} sub={`${today.delivered} delivered · ${today.cancelled} cancelled`} />
        <Stat label="Earnings today" value={inr(today.earnings)} icon={TrendingUp} tone="success" sub={`This month ${inr(finance.summary.thisMonth.earnings)}`} />
        <Stat label="Wallet balance" value={inr(finance.wallet.balance)} icon={Wallet} tone="warning" sub={<Link to="/earnings" className="font-medium text-brand-text hover:underline">Withdraw</Link>} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Sales trend" subtitle="Delivered order value, last 14 days, all outlets" icon={TrendingUp}
            action={<span className="text-right"><span className="font-display block text-lg font-bold text-ink tnum">{inr(finance.summary.last7Days.sales)}</span><span className="text-xs text-ink-3">last 7 days</span></span>} />
          <TrendChart data={series} xKey="label" series={[{ key: 'sales', name: 'Sales', color: 'var(--chart-1)' }, { key: 'earnings', name: 'Earnings', color: 'var(--chart-2)' }]} height={250} />
          {!series.some(d => d.sales) && <p className="-mt-32 mb-24 text-center text-[13px] text-ink-3">Your sales will appear here once orders are delivered.</p>}
        </Card>
        <OrderFlow counts={data.counts} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title={`${v.kitchen} performance`} subtitle="Last 7 days" icon={Timer} />
          <div className="space-y-4">
            {[
              { label: 'Acceptance rate', value: `${insights.acceptanceRate}%`, bar: insights.acceptanceRate, tone: 'brand', icon: CheckCircle2 },
              { label: `Avg. ${v.prep.toLowerCase()} time`, value: insights.avgPrepMinutes ? `${insights.avgPrepMinutes} min` : '—', bar: insights.avgPrepMinutes ? Math.max(0, 100 - insights.avgPrepMinutes * 2) : 0, tone: 'warning', icon: Clock },
              { label: 'Cancellation rate', value: `${insights.cancellations.rate}%`, bar: insights.cancellations.rate, tone: 'danger', icon: XCircle },
              { label: 'Customer rating', value: insights.rating ? `${insights.rating} ★` : 'No ratings yet', bar: insights.rating * 20, tone: 'success', icon: Star },
            ].map(r => (
              <div key={r.label}>
                <div className="mb-1.5 flex items-center justify-between text-[13px]"><span className="flex items-center gap-2 text-ink-2"><r.icon className="size-4 text-ink-3" />{r.label}</span><span className="font-semibold text-ink tnum">{r.value}</span></div>
                <Progress value={r.bar} tone={r.tone} />
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Busiest hours" subtitle={insights.peakHour.orders ? `Peak at ${insights.peakHour.label}` : 'Orders by hour of day'} icon={Clock} />
          <BarsChart data={insights.byHour.filter((_, i) => i >= 7)} xKey="label" yKey="orders" name="Orders" height={190} highlightMax />
        </Card>
        <Card>
          <CardHeader title={`Top ${v.items}`} subtitle="By quantity sold, last 7 days" icon={Star} action={<Link to="/menu" className="text-[13px] font-medium text-brand-text hover:underline">{v.Menu}</Link>} />
          {insights.topItems.length ? (
            <ol className="space-y-3">
              {insights.topItems.map((it, i) => (
                <li key={it.name} className="flex items-center gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-surface-3 text-xs font-bold text-ink-2">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{it.name}</span>
                  <span className="text-xs text-ink-3 tnum">{it.quantity} sold</span>
                  <span className="w-16 text-right text-[13px] font-semibold text-ink tnum">{inr(it.revenue)}</span>
                </li>
              ))}
            </ol>
          ) : <Empty icon={Star} title="No sales yet" className="py-6">Your best sellers will show here.</Empty>}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card padded={false} className="xl:col-span-2">
          <div className="p-5 pb-0"><CardHeader title="Recent orders" subtitle="The latest orders at this outlet" icon={ClipboardList} action={<Link to="/orders" className="text-[13px] font-medium text-brand-text hover:underline">View all</Link>} /></div>
          {data.recent.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {data.recent.map(o => (
                <li key={o._id}><Link to={`/orders?open=${o._id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-surface-2">
                  <span className="font-mono text-[13px] font-semibold text-ink">{o.orderId}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] text-ink-3">{o.items.map(i => `${i.quantity}× ${i.name}`).join(', ')}</span>
                  <span className="text-xs text-ink-3">{timeAgo(o.createdAt)}</span>
                  <span className="w-20 text-right text-[13px] font-semibold text-ink tnum">{inr(o.pricing.total)}</span>
                </Link></li>
              ))}
            </ul>
          ) : (
            <Empty icon={ShoppingBag} title="No orders yet" className="border-t border-line">
              {data.outlet.state.reason === 'closed' ? 'You are outside your operating hours. Orders start again when you open.' : data.outlet.isAcceptingOrders ? 'You are online. New orders will ring here and appear in Orders.' : `Go online from the status menu at the top to start receiving orders.`}
            </Empty>
          )}
        </Card>
        <Card>
          <CardHeader title={`${v.Menu} health`} subtitle={`${insights.catalog.total} ${v.items} at this ${v.outlet}`} icon={Boxes} />
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Live', value: insights.catalog.total - insights.catalog.unavailable, tone: 'text-success', to: '/menu' },
              { label: 'Switched off', value: insights.catalog.unavailable, tone: 'text-ink-2', to: '/inventory' },
              v.isQc ? { label: 'Low stock', value: insights.catalog.lowStock, tone: 'text-warning', to: '/inventory?status=low' } : { label: 'Without photo', value: insights.catalog.withoutImage, tone: 'text-warning', to: '/menu' },
              v.isQc ? { label: 'Out of stock', value: insights.catalog.outOfStock, tone: 'text-danger', to: '/inventory?status=out' } : { label: 'Coupons', value: data.coupons, tone: 'text-info', to: '/offers' },
            ].map(x => (
              <Link key={x.label} to={x.to} className="rounded-xl border border-line p-3 hover:bg-surface-2">
                <span className={cx('font-display block text-xl font-bold tnum', x.tone)}>{x.value}</span>
                <span className="text-xs text-ink-3">{x.label}</span>
              </Link>
            ))}
          </div>
          {insights.catalog.withoutImage > 0 && <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-3"><ImageOff className="size-3.5" />{insights.catalog.withoutImage} {v.items} have no photo. Items with photos sell more.</p>}
          <div className="mt-4 flex gap-2">
            <Button variant="soft" size="sm" icon={BadgePercent} onClick={() => nav('/offers')}>Create offer</Button>
            <Button variant="secondary" size="sm" icon={MapPinned} onClick={() => nav('/zones')}>Zones</Button>
          </div>
        </Card>
      </div>

      {outlets.length > 1 && (
        <Card padded={false}>
          <div className="p-5 pb-3"><CardHeader className="mb-0" title="All outlets today" subtitle={`${data.summary.totals.live} of ${outlets.length} online · ${data.summary.totals.ordersToday} orders · ${inr(data.summary.totals.revenueToday)} sales`} icon={Store} /></div>
          <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
            {data.summary.outlets.map(o => (
              <div key={o.id} className="bg-surface p-4">
                <div className="flex items-center gap-2.5">
                  <Avatar src={o.logo || partner.logo} name={o.name} size={30} rounded="rounded-md" />
                  <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold text-ink">{o.name}</p><p className="truncate text-[11px] text-ink-3">{o.city || 'Address not set'}</p></div>
                  <Badge tone={outletState(o.state).tone} dot>{outletState(o.state).label}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-3 text-center">
                  <div><p className="text-sm font-bold text-ink tnum">{o.ordersToday}</p><p className="text-[11px] text-ink-3">Orders</p></div>
                  <div><p className="text-sm font-bold text-ink tnum">{inr(o.revenueToday)}</p><p className="text-[11px] text-ink-3">Sales</p></div>
                  <div><p className="text-sm font-bold text-ink tnum">{o.waiting}</p><p className="text-[11px] text-ink-3">Open</p></div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
