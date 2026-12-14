import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, CheckCircle2, Clock, ImageOff, Lightbulb, PackageX, Star, Timer, TrendingUp } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useVocab } from '../../lib/vocab';
import { dateShort, inr } from '../../lib/format';
import { BarsChart, TrendChart } from '../../components/Charts';
import { Card, CardHeader, ErrorState, PageHeader, PageLoader, Progress, Segmented, Stat, cx } from '../../components/ui';

/** Business insights: how the kitchen or store performs, and what to fix. */
export default function Analytics() {
  const v = useVocab();
  const { outlet } = useAuth();
  const [days, setDays] = useState('7');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const load = async () => { try { setData(await api(`/insights?days=${days}`)); setError(null); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, [days]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const d = data;
  const delta = (a, b) => (b ? Math.round(((a - b) / b) * 1000) / 10 : 0);
  const tips = [];
  if (d.catalog.withoutImage) tips.push({ icon: ImageOff, text: `${d.catalog.withoutImage} ${v.items} have no photo. ${v.Items} with photos sell more.`, to: '/menu' });
  if (d.catalog.outOfStock) tips.push({ icon: PackageX, text: `${d.catalog.outOfStock} ${v.items} are out of stock.`, to: '/inventory' });
  if (d.catalog.lowStock) tips.push({ icon: PackageX, text: `${d.catalog.lowStock} ${v.items} are running low.`, to: '/inventory' });
  if (d.catalog.unavailable) tips.push({ icon: Ban, text: `${d.catalog.unavailable} ${v.items} are switched off.`, to: '/inventory' });
  if (d.orders && d.acceptanceRate < 90) tips.push({ icon: CheckCircle2, text: `You accepted ${d.acceptanceRate}% of orders. Aim for 95% or more to rank higher.`, to: '/orders' });
  if (d.orders && d.avgPrepMinutes > 20) tips.push({ icon: Timer, text: `Orders take ${d.avgPrepMinutes} minutes to get ready on average. Faster prep means better ratings.`, to: '/orders' });
  if (!d.catalog.total) tips.push({ icon: Lightbulb, text: `Add your first ${v.item} so customers can order.`, to: '/menu' });
  if (!tips.length) tips.push({ icon: Lightbulb, text: 'Everything looks good. Keep it up!' });
  return (
    <div>
      <PageHeader title="Business Insights" subtitle={`How ${outlet.name} is doing, and what to improve.`}
        actions={<Segmented value={days} onChange={setDays} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Orders" value={d.orders} delta={delta(d.orders, d.previous.orders)} icon={TrendingUp} />
        <Stat label="Acceptance rate" value={`${d.acceptanceRate}%`} sub="Orders you accepted" icon={CheckCircle2} tone="success" />
        <Stat label={v.isQc ? 'Average packing time' : 'Average prep time'} value={`${d.avgPrepMinutes} min`} sub="Accepted to ready" icon={Timer} tone="info" />
        <Stat label="Rating" value={d.rating ? `${d.rating} ★` : '—'} sub={`${d.ratings} ratings`} icon={Star} tone="warning" />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Sales" subtitle={`Last ${days} days`} icon={TrendingUp} />
          <TrendChart data={d.series} xFormatter={dateShort} series={[{ key: 'sales', name: 'Sales', color: 'var(--chart-1)' }, { key: 'earnings', name: 'Earnings', color: 'var(--chart-3)' }]} />
        </Card>
        <Card>
          <CardHeader title="What to do next" subtitle="Suggestions from your data" icon={Lightbulb} />
          <ul className="space-y-2">{tips.map((t, i) => {
            const body = <><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning"><t.icon className="size-4" /></span><span className="text-sm text-ink-2">{t.text}</span></>;
            return <li key={i}>{t.to ? <Link to={t.to} className="flex items-start gap-3 rounded-xl p-2 hover:bg-surface-2">{body}</Link> : <div className="flex items-start gap-3 p-2">{body}</div>}</li>;
          })}</ul>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="When orders come in" subtitle={d.peakHour.orders ? `Busiest at ${d.peakHour.label}` : 'No orders yet in this period'} icon={Clock} />
          <BarsChart data={d.byHour} xKey="label" yKey="orders" name="Orders" highlightMax />
        </Card>
        <Card>
          <CardHeader title="Cancellations" icon={Ban} />
          <p className="font-display text-3xl font-bold text-ink">{d.cancellations.rate}%</p>
          <p className="text-sm text-ink-3">of orders were cancelled</p>
          <div className="mt-4 space-y-3 text-sm">
            <div><div className="mb-1 flex justify-between"><span className="text-ink-2">By you</span><span className="tnum">{d.cancellations.byYou}</span></div><Progress tone="danger" value={d.orders ? (d.cancellations.byYou / d.orders) * 100 : 0} /></div>
            <div><div className="mb-1 flex justify-between"><span className="text-ink-2">By customers</span><span className="tnum">{d.cancellations.byCustomer}</span></div><Progress tone="warning" value={d.orders ? (d.cancellations.byCustomer / d.orders) * 100 : 0} /></div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-2">
            {[['Total', d.catalog.total], ['Switched off', d.catalog.unavailable], ['Low stock', d.catalog.lowStock], ['No photo', d.catalog.withoutImage]].map(([k, x]) => (
              <div key={k} className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-ink-3">{v.Items}: {k.toLowerCase()}</p><p className={cx('font-display text-lg font-bold', k !== 'Total' && x ? 'text-warning' : 'text-ink')}>{x}</p></div>
            ))}
          </div>
        </Card>
        <Card className="xl:col-span-3">
          <CardHeader title={`Top ${v.items}`} icon={Star} />
          {d.topItems.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{d.topItems.map((i, k) => (
              <div key={i.name} className="rounded-xl border border-line p-4"><p className="text-xs font-semibold text-brand-text">#{k + 1}</p><p className="mt-1 truncate font-medium text-ink">{i.name}</p><p className="text-xs text-ink-3">{i.quantity} sold · {inr(i.revenue)}</p></div>
            ))}</div>
          ) : <p className="text-sm text-ink-3">Your best sellers show here once orders are delivered.</p>}
        </Card>
      </div>
    </div>
  );
}
