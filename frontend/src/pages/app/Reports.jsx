import { useEffect, useState } from 'react';
import { BarChart3, Clock, CreditCard, Download, ShoppingBag, Store, TrendingUp } from 'lucide-react';
import { api } from '../../api/client';
import { useLatest } from '../../hooks/useLatest';
import { useVocab } from '../../lib/vocab';
import { date, dateShort, inr, number, titleCase } from '../../lib/format';
import { BarsChart, DonutChart, TrendChart } from '../../components/Charts';
import { Alert, Button, Card, CardHeader, Empty, ErrorState, Field, PageHeader, PageLoader, Progress, Segmented, Select, Stat, Table } from '../../components/ui';

const RANGES = [{ value: 'today', label: 'Today' }, { value: 'week', label: '7 days' }, { value: 'month', label: 'This month' }, { value: 'year', label: 'This year' }, { value: 'custom', label: 'Custom' }];

function toCsv(rows) {
  const keys = Object.keys(rows[0] || {});
  return [keys.join(','), ...rows.map(r => keys.map(k => JSON.stringify(r[k] ?? '')).join(','))].join('\n');
}

/** Daily sales and reports for any period, one outlet or all. */
export default function Reports() {
  const v = useVocab();
  const [range, setRange] = useState('week');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [outlet, setOutlet] = useState('all');
  const [metric, setMetric] = useState('sales');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const latest = useLatest();
  const load = async () => {
    if (range === 'custom' && !(from && to)) return;
    setLoading(true);
    const current = latest();
    try { const d = await api(`/reports?${new URLSearchParams({ range, outlet, ...(range === 'custom' ? { from, to } : {}) })}`); if (current()) { setData(d); setError(null); } } catch (e) { if (current()) setError(e); } finally { if (current()) setLoading(false); }
  };
  useEffect(() => { load(); }, [range, outlet, from, to]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error && !data) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const t = data.totals;
  const exportCsv = () => {
    const blob = new Blob([toCsv(data.series)], { type: 'text/csv' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `sales-${data.period.from}-to-${data.period.to}.csv` });
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const maxItem = Math.max(1, ...data.topItems.map(i => i.quantity));
  return (
    <div>
      <PageHeader title="Daily Sales & Reports" subtitle={`${date(data.period.from)} – ${date(data.period.to)}, compared with the period before.`}
        actions={<Button variant="secondary" icon={Download} onClick={exportCsv}>Export CSV</Button>} />
      <Card className="mb-5 flex flex-wrap items-end gap-3 p-4">
        <Segmented value={range} onChange={setRange} options={RANGES} />
        {range === 'custom' && <><Field type="date" label="From" value={from} onChange={setFrom} max={to || undefined} /><Field type="date" label="To" value={to} onChange={setTo} min={from || undefined} /></>}
        {data.outlets.length > 1 && <div className="ml-auto w-60"><Select value={outlet} onChange={setOutlet} options={[{ value: 'all', label: `All ${v.outlets}` }, ...data.outlets.map(o => ({ value: o.id, label: o.name }))]} /></div>}
        {loading && <span className="text-xs text-ink-3">Updating…</span>}
      </Card>
      {error && <Alert tone="danger" className="mb-5" title="This period could not be loaded">{error.message} The numbers below are from the last period you opened.</Alert>}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <Stat label="Orders" value={number(t.orders)} delta={data.change.orders} icon={ShoppingBag} />
        <Stat label="Sales" value={inr(t.sales)} delta={data.change.sales} icon={TrendingUp} tone="info" />
        <Stat label="Your earnings" value={inr(t.earnings)} delta={data.change.earnings} icon={CreditCard} tone="success" />
        <Stat label="Average order" value={inr(t.avgOrderValue)} delta={data.change.avgOrderValue} icon={BarChart3} tone="warning" />
        <Stat label="Cancelled" value={number(t.cancelled)} delta={data.change.cancelled} invert icon={Clock} tone="danger" />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Trend" subtitle="Day by day" icon={TrendingUp} action={<Segmented size="sm" value={metric} onChange={setMetric} options={[{ value: 'sales', label: 'Sales' }, { value: 'earnings', label: 'Earnings' }, { value: 'orders', label: 'Orders' }]} />} />
          <TrendChart data={data.series} money={metric !== 'orders'} xFormatter={dateShort} series={[{ key: metric, name: titleCase(metric), color: 'var(--chart-1)' }]} />
        </Card>
        <Card>
          <CardHeader title="Money breakdown" subtitle="Delivered orders" icon={CreditCard} />
          <dl className="space-y-2.5 text-sm">
            {[['Item sales', t.sales], ['Discounts you funded', -t.discounts], ['Commission', -t.commission], ['Taxes collected', t.tax]].map(([k, x]) => (
              <div key={k} className="flex justify-between"><dt className="text-ink-3">{k}</dt><dd className="tnum text-ink">{x < 0 ? '−' : ''}{inr(Math.abs(x))}</dd></div>
            ))}
            <div className="flex justify-between border-t border-line pt-2.5 font-semibold"><dt className="text-ink">Your earnings</dt><dd className="tnum text-success">{inr(t.earnings)}</dd></div>
          </dl>
          <div className="mt-5">
            <p className="mb-2 text-xs font-medium text-ink-3">Payment mode</p>
            {data.paymentMix.length ? (
              <div className="flex items-center gap-4">
                <div className="w-28"><DonutChart data={data.paymentMix} nameKey="method" valueKey="amount" height={110} money /></div>
                <ul className="space-y-1.5 text-sm">{data.paymentMix.map((p, i) => <li key={p.method} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: `var(--chart-${i + 1})` }} />{p.method}<span className="text-ink-3">· {p.orders} orders</span></li>)}</ul>
              </div>
            ) : <p className="text-sm text-ink-3">No delivered orders in this period.</p>}
          </div>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Busiest hours" subtitle="Orders placed, by hour of the day" icon={Clock} />
          <BarsChart data={data.peakHours} xKey="label" yKey="orders" name="Orders" highlightMax />
        </Card>
        <Card>
          <CardHeader title={`Best-selling ${v.items}`} subtitle="By quantity" icon={ShoppingBag} />
          {data.topItems.length ? (
            <ul className="space-y-3">{data.topItems.map((i, k) => (
              <li key={i.name}><div className="mb-1 flex justify-between text-sm"><span className="truncate text-ink"><span className="mr-2 text-ink-3">{k + 1}</span>{i.name}</span><span className="text-ink-3 tnum">{i.quantity} · {inr(i.revenue)}</span></div><Progress value={(i.quantity / maxItem) * 100} /></li>
            ))}</ul>
          ) : <Empty icon={ShoppingBag} title="Nothing sold yet" className="py-6">Top sellers appear once orders are delivered.</Empty>}
        </Card>
      </div>
      {data.outlets.length > 1 && outlet === 'all' && (
        <Card padded={false} className="mt-5">
          <div className="p-5 pb-0"><CardHeader title={`By ${v.outlet}`} icon={Store} /></div>
          <Table rows={data.byOutlet} rowKey={r => r.outletId} empty={<Empty icon={Store} title="No orders in this period" />}
            columns={[
              { key: 'n', label: titleCase(v.outlet), render: r => <span className="font-medium text-ink">{r.name}</span> },
              { key: 'o', label: 'Orders', align: 'right', render: r => number(r.orders) },
              { key: 's', label: 'Sales', align: 'right', render: r => inr(r.sales) },
              { key: 'e', label: 'Earnings', align: 'right', render: r => <span className="font-semibold">{inr(r.earnings)}</span> },
            ]} />
        </Card>
      )}
    </div>
  );
}
