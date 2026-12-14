import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareWarning, ShieldCheck } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useVocab } from '../../lib/vocab';
import { date, inr } from '../../lib/format';
import { Alert, Badge, Button, Card, Empty, ErrorState, PageHeader, PageLoader, Segmented, Table } from '../../components/ui';
import { Stars } from './Reviews';

/** Complaints: the 1 and 2 star ratings, with the order they were about. */
export default function Complaints() {
  const v = useVocab();
  const { outlets } = useAuth();
  const [scope, setScope] = useState('this');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const load = async () => { try { setData(await api(`/complaints${scope === 'all' ? '?outlet=all' : ''}`)); setError(null); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, [scope]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const open = data.complaints.filter(c => c.status === 'open').length;
  return (
    <div>
      <PageHeader title="Customer Complaints & Claims" subtitle="Low ratings (1 or 2 stars) and what went wrong. Answer them to win the customer back."
        actions={outlets.length > 1 && <Segmented value={scope} onChange={setScope} options={[{ value: 'this', label: `This ${v.outlet}` }, { value: 'all', label: `All ${v.outlets}` }]} />} />
      {open > 0 && <Alert tone="warning" className="mb-5" title={`${open} complaint${open > 1 ? 's' : ''} waiting for a reply`}>A quick, polite reply often turns a 1-star into a returning customer.</Alert>}
      <Card padded={false}>
        <Table rows={data.complaints}
          empty={<Empty icon={ShieldCheck} title="No complaints. Well done!">When a customer rates an order 1 or 2 stars it shows here, with the order details, so you can respond.</Empty>}
          columns={[
            { key: 'order', label: 'Order', render: c => <span className="font-mono text-[13px] font-semibold text-ink">{c.orderId}</span> },
            { key: 'date', label: 'Date', render: c => date(c.createdAt) },
            { key: 'customer', label: 'Customer', render: c => c.customerName },
            { key: 'rating', label: 'Rating', render: c => <Stars value={c.rating} size="size-3.5" /> },
            { key: 'issue', label: 'What they said', className: 'max-w-sm', render: c => <span className="line-clamp-2 text-ink">{c.issue}</span> },
            { key: 'total', label: 'Order value', align: 'right', render: c => inr(c.total) },
            { key: 'status', label: 'Status', render: c => <Badge tone={c.status === 'open' ? 'warning' : 'success'} dot>{c.status === 'open' ? 'Needs reply' : 'Responded'}</Badge> },
            { key: 'act', label: '', align: 'right', render: c => c.status === 'open' && <Link to="/reviews?replied=no"><Button size="xs" variant="secondary" icon={MessageSquareWarning}>Reply</Button></Link> },
          ]} />
      </Card>
    </div>
  );
}
