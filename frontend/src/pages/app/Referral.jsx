import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Gift, MessageCircle, Share2, Users } from 'lucide-react';
import { api } from '../../api/client';
import { date, inr, titleCase } from '../../lib/format';
import { Badge, Button, Card, CardHeader, Empty, ErrorState, PageHeader, PageLoader, Stat, Table } from '../../components/ui';

export default function Referral() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const load = async () => { try { setData(await api('/referral')); setError(null); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, []);
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const link = `${window.location.origin}/?ref=${data.code}`;
  const message = `Join me as a partner on Partner Dashboard and grow your sales. Use my referral code ${data.code} when you sign up: ${link}`;
  const copy = (t, what) => { navigator.clipboard?.writeText(t); toast.success(`${what} copied`); };
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Refer & Earn" subtitle="Invite other restaurants and stores. Earn when they start selling." />
      <Card className="relative mb-5 overflow-hidden p-8">
        <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-md">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-brand text-on-brand"><Gift className="size-6" /></span>
            <h2 className="mt-4 text-2xl font-bold text-ink">Earn {inr(data.reward)} for every partner you bring</h2>
            <p className="mt-2 text-sm text-ink-3">{data.note} Up to {data.limit} referrals.</p>
          </div>
          <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-card">
            <p className="text-xs font-medium uppercase tracking-wider text-ink-3">Your referral code</p>
            <div className="mt-2 flex items-center justify-between rounded-xl border-2 border-dashed border-brand/50 bg-brand-soft px-4 py-3">
              <span className="font-mono text-2xl font-bold tracking-[0.2em] text-brand-text">{data.code}</span>
              <Button size="sm" variant="secondary" icon={Copy} onClick={() => copy(data.code, 'Code')}>Copy</Button>
            </div>
            <div className="mt-3 flex gap-2">
              <Button className="flex-1" icon={MessageCircle} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank')}>WhatsApp</Button>
              <Button className="flex-1" variant="secondary" icon={Share2} onClick={() => (navigator.share ? navigator.share({ text: message }).catch(() => {}) : copy(message, 'Invite message'))}>Share</Button>
            </div>
          </div>
        </div>
      </Card>
      <div className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-3 sm:gap-4">
        <Stat label="Partners invited" value={data.stats.invited} icon={Users} />
        <Stat label="Active partners" value={data.stats.approved} icon={Users} tone="success" />
        <Stat label="Rewards earned" value={inr(data.stats.earned)} icon={Gift} tone="warning" />
      </div>
      <Card padded={false}>
        <div className="p-5 pb-0"><CardHeader title="Your referrals" subtitle="Partners who signed up with your code" icon={Users} /></div>
        <Table rows={data.referrals}
          empty={<Empty icon={Users} title="No referrals yet">Share your code with other business owners you know.</Empty>}
          columns={[
            { key: 'name', label: 'Business', render: r => <span className="font-medium text-ink">{r.name}</span> },
            { key: 'type', label: 'Type', render: r => titleCase(r.type) },
            { key: 'joined', label: 'Joined', render: r => date(r.joinedAt) },
            { key: 'status', label: 'Status', render: r => <Badge tone={r.status === 'approved' ? 'success' : 'neutral'} dot>{r.status === 'approved' ? 'Active' : titleCase(r.status)}</Badge> },
            { key: 'reward', label: 'Reward', align: 'right', render: () => <span className="text-ink-3">After 25 orders</span> },
          ]} />
      </Card>
    </div>
  );
}
