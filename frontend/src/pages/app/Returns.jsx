import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, PackageCheck, Undo2, X } from 'lucide-react';
import { api } from '../../api/client';
import { useVocab } from '../../lib/vocab';
import { dateTime, inr } from '../../lib/format';
import { Badge, Button, Card, Checkbox, ConfirmDialog, Drawer, Empty, ErrorState, PageHeader, PageLoader, Table, Tabs } from '../../components/ui';

const STATUS = { requested: ['New request', 'warning'], approved: ['Approved · awaiting item', 'info'], rejected: ['Rejected', 'danger'], received: ['Received', 'success'], refunded: ['Refunded', 'success'] };

/** Returns of delivered grocery orders: approve or reject, then mark the item received (and restock it). */
export default function Returns() {
  const v = useVocab();
  const [tab, setTab] = useState('open');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);
  const [reject, setReject] = useState(null);
  const [restock, setRestock] = useState(true);
  const [busy, setBusy] = useState('');
  const load = async () => { try { setData(await api(`/returns?status=${tab}`)); setError(null); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!v.isQc) return <Navigate to="/complaints" replace />;
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const act = async (path, body, msg) => {
    setBusy(path);
    try { const d = await api(`/returns/${open._id}/${path}`, { method: 'PATCH', body }); toast.success(msg); setOpen(d.return); load(); } finally { setBusy(''); }
  };
  return (
    <div>
      <PageHeader title="Returns" subtitle="Customers can return returnable products within the return window you set on each product." />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: 'open', label: 'Open', count: data.actionNeeded }, { value: 'closed', label: 'Closed' }, { value: 'all', label: 'All' }]} />
      <Card padded={false}>
        <Table rows={data.returns} onRowClick={setOpen}
          empty={<Empty icon={Undo2} title={tab === 'open' ? 'No open returns' : 'No returns yet'}>Return requests from customers appear here with their photos and reason.</Empty>}
          columns={[
            { key: 'order', label: 'Order', render: r => <span className="font-mono text-[13px] font-semibold text-ink">{r.orderNumber}</span> },
            { key: 'date', label: 'Requested', render: r => dateTime(r.createdAt) },
            { key: 'customer', label: 'Customer', render: r => r.customerName },
            { key: 'items', label: 'Items', render: r => r.items.map(i => `${i.quantity}× ${i.name}`).join(', ') },
            { key: 'reason', label: 'Reason', className: 'max-w-xs', render: r => <span className="line-clamp-1">{r.reason}</span> },
            { key: 'amount', label: 'Refund', align: 'right', render: r => inr(r.refundAmount) },
            { key: 'status', label: 'Status', render: r => <Badge tone={STATUS[r.status][1]} dot>{STATUS[r.status][0]}</Badge> },
          ]} />
      </Card>
      {open && (
        <Drawer open onClose={() => setOpen(null)} title={`Return for ${open.orderNumber}`} subtitle={dateTime(open.createdAt)}
          footer={open.status === 'requested' ? <><Button variant="danger-soft" icon={X} onClick={() => setReject(open)}>Reject</Button><Button icon={Check} loading={busy === 'approve'} onClick={() => act('approve', {}, 'Return approved').catch(e => toast.error(e.message))}>Approve return</Button></>
            : open.status === 'approved' ? <><Checkbox checked={restock} onChange={setRestock} label="Put the items back in stock" /><Button icon={PackageCheck} loading={busy === 'received'} onClick={() => act('received', { restock }, 'Marked received').catch(e => toast.error(e.message))}>Item received</Button></> : null}>
          <div className="space-y-4">
            <Badge tone={STATUS[open.status][1]} dot>{STATUS[open.status][0]}</Badge>
            <Card className="p-4"><p className="text-xs text-ink-3">Reason</p><p className="mt-1 text-sm text-ink">{open.reason}</p>{open.rejectReason && <p className="mt-2 text-sm text-danger">Rejected: {open.rejectReason}</p>}</Card>
            <ul className="divide-y divide-line rounded-xl border border-line">{open.items.map((i, k) => <li key={k} className="flex justify-between px-4 py-2.5 text-sm"><span>{i.quantity}× {i.name}</span><span className="tnum">{inr(i.price * i.quantity)}</span></li>)}</ul>
            {open.photos?.length > 0 && <div className="grid grid-cols-3 gap-2">{open.photos.map(p => <a key={p} href={p} target="_blank" rel="noreferrer"><img src={p} alt="" className="aspect-square rounded-lg object-cover" /></a>)}</div>}
            <p className="text-sm text-ink-2">Refund to customer: <span className="font-semibold text-ink">{inr(open.refundAmount)}</span> (taken from your next payout)</p>
          </div>
        </Drawer>
      )}
      <ConfirmDialog open={!!reject} onClose={() => setReject(null)} title="Reject this return?" reason reasonLabel="Reason for the customer" reasonPlaceholder="e.g. The seal was opened" confirmLabel="Reject"
        onConfirm={r => act('reject', { reason: r }, 'Return rejected')} />
    </div>
  );
}
