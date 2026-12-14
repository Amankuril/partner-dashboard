import { useEffect, useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { dateTime, inr2 } from '../../lib/format';
import { Badge, Button, Card, Drawer, Empty, ErrorState, PageHeader, PageLoader, Segmented, Spinner, Table } from '../../components/ui';

function Statement({ inv, meta, onClose }) {
  const [orders, setOrders] = useState(null);
  useEffect(() => { api(`/invoices/${inv.month}/orders`).then(d => setOrders(d.orders)).catch(() => setOrders([])); }, [inv.month]);
  const csv = () => {
    const rows = [['Order', 'Date', 'Item total', 'Discount', 'Commission', 'Your earning'], ...orders.map(o => [o.orderId, new Date(o.createdAt).toISOString(), o.pricing.subtotal, o.pricing.discount || 0, o.pricing.commission || 0, o.partnerEarning])];
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' })), download: `${inv.id}.csv` });
    a.click();
  };
  const lines = [['Delivered orders', inv.orders, true], ['Item sales', inv.sales], ['Discounts you funded', -inv.discounts], ['Commission', -inv.commission], [`GST on commission (${meta.tax.gstOnCommissionPercent}%)`, -inv.gstOnCommission], [`TDS (${meta.tax.tdsPercent}%)`, -inv.tds]];
  return (
    <Drawer open onClose={onClose} title={`Statement · ${inv.label}`} subtitle={inv.id} width="max-w-2xl"
      footer={<><Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button><Button icon={Download} disabled={!orders?.length} onClick={csv}>Download orders (CSV)</Button></>}>
      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex justify-between"><div><p className="font-semibold text-ink">{meta.businessName}</p><p className="text-xs text-ink-3">{meta.gstNumber ? `GSTIN ${meta.gstNumber}` : 'GSTIN not added'} · PAN {meta.panNumber || '—'}</p></div><Badge tone={inv.status === 'open' ? 'info' : 'success'}>{inv.status === 'open' ? 'Month in progress' : 'Final'}</Badge></div>
          <dl className="mt-5 space-y-2 text-sm">
            {lines.map(([k, x, count]) => <div key={k} className="flex justify-between"><dt className="text-ink-3">{k}</dt><dd className="tnum text-ink">{count ? x : `${x < 0 ? '−' : ''}${inr2(Math.abs(x))}`}</dd></div>)}
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Net payable to you</dt><dd className="tnum text-success">{inr2(inv.earnings)}</dd></div>
          </dl>
        </Card>
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">Orders</p>
          {!orders ? <div className="flex justify-center py-8"><Spinner /></div> : (
            <Card padded={false}><Table dense rows={orders} empty={<Empty icon={FileText} title="No delivered orders this month" />}
              columns={[
                { key: 'o', label: 'Order', render: o => <span className="font-mono text-xs">{o.orderId}</span> },
                { key: 'd', label: 'Date', render: o => dateTime(o.createdAt) },
                { key: 's', label: 'Items', align: 'right', render: o => inr2(o.pricing.subtotal) },
                { key: 'e', label: 'Earning', align: 'right', render: o => <span className="font-semibold">{inr2(o.partnerEarning)}</span> },
              ]} /></Card>
          )}
        </div>
      </div>
    </Drawer>
  );
}

export default function Invoices() {
  const { partner } = useAuth();
  const [months, setMonths] = useState('6');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);
  const load = async () => { try { setData(await api(`/invoices?months=${months}`)); setError(null); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, [months]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const sum = k => data.invoices.reduce((s, i) => s + i[k], 0);
  return (
    <div>
      <PageHeader title="Invoices & Taxes" subtitle={`Monthly statements for ${partner.businessName}: commission, GST and TDS.`}
        actions={<Segmented value={months} onChange={setMonths} options={[{ value: '3', label: '3 months' }, { value: '6', label: '6 months' }, { value: '12', label: '12 months' }]} />} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[['Sales', sum('sales')], ['Commission', sum('commission')], ['GST on commission', sum('gstOnCommission')], ['TDS deducted', sum('tds')]].map(([k, x]) => (
          <Card key={k} className="p-4"><p className="text-xs text-ink-3">{k}</p><p className="mt-1 font-display text-xl font-bold text-ink tnum">{inr2(x)}</p><p className="text-[11px] text-ink-3">Last {months} months</p></Card>
        ))}
      </div>
      <Card padded={false}>
        <Table rows={data.invoices} onRowClick={setOpen}
          columns={[
            { key: 'm', label: 'Month', className: 'whitespace-nowrap', render: i => <div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-lg bg-surface-2"><FileText className="size-4 text-ink-2" /></span><div><p className="font-medium text-ink">{i.label}</p><p className="font-mono text-[11px] text-ink-3">{i.id}</p></div></div> },
            { key: 'o', label: 'Orders', align: 'right', render: i => i.orders },
            { key: 's', label: 'Sales', align: 'right', render: i => inr2(i.sales) },
            { key: 'c', label: 'Commission', align: 'right', render: i => inr2(i.commission) },
            { key: 'g', label: 'GST + TDS', align: 'right', render: i => inr2(i.gstOnCommission + i.tds) },
            { key: 'e', label: 'Net earnings', align: 'right', render: i => <span className="font-semibold text-ink">{inr2(i.earnings)}</span> },
            { key: 'st', label: '', align: 'right', render: i => <Badge tone={i.status === 'open' ? 'info' : 'success'}>{i.status === 'open' ? 'In progress' : 'Final'}</Badge> },
          ]} />
      </Card>
      <p className="mt-3 text-xs text-ink-3">{data.tax.note}</p>
      {open && <Statement inv={open} meta={data} onClose={() => setOpen(null)} />}
    </div>
  );
}
