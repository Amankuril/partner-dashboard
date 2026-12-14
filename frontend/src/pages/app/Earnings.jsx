import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowDownLeft, ArrowUpRight, Banknote, CalendarClock, Landmark, Wallet } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { dateShort, dateTime, inr, inr2, titleCase } from '../../lib/format';
import { KIND } from '../../lib/validate';
import { TrendChart } from '../../components/Charts';
import { Alert, Badge, Button, Card, CardHeader, Empty, ErrorState, Field, Modal, PageHeader, PageLoader, Segmented, Stat, Table, Tabs, cx } from '../../components/ui';

const W_STATUS = { pending: ['Requested', 'warning'], processing: ['Processing', 'info'], completed: ['Paid', 'success'], rejected: ['Returned to wallet', 'danger'] };
const REASON = { order: 'Order earning', withdrawal: 'Withdrawal', withdrawal_reversal: 'Withdrawal returned', referral: 'Referral reward', adjustment: 'Adjustment' };

function WithdrawModal({ open, onClose, data, onDone }) {
  const { partner } = useAuth();
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setAmount(String(Math.floor(data.wallet.balance))); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasBank = !!partner.bank?.accountNumberMasked;
  const submit = async () => {
    setBusy(true);
    try { await api('/withdraw', { method: 'POST', body: { amount: Number(amount) } }); toast.success('Withdrawal requested'); onDone(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Withdraw to bank" subtitle={`Wallet balance ${inr2(data.wallet.balance)}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!hasBank || !(Number(amount) >= data.wallet.minimumWithdrawal)} onClick={submit}>Withdraw {Number(amount) ? inr(amount) : ''}</Button></>}>
      {!hasBank ? <Alert tone="warning" title="Add your bank account first" action={<Link to="/profile"><Button size="sm" variant="secondary">Open profile</Button></Link>}>Payouts go to the account in your business profile.</Alert> : (
        <div className="space-y-4">
          <Field label="Amount" prefix="₹" value={amount} filter={KIND.decimal} onChange={setAmount} help={`Minimum ${inr(data.wallet.minimumWithdrawal)}.`} />
          <div className="flex gap-2">{[0.25, 0.5, 1].map(f => <Button key={f} size="xs" variant="secondary" onClick={() => setAmount(String(Math.floor(data.wallet.balance * f)))}>{f === 1 ? 'All' : `${f * 100}%`}</Button>)}</div>
          <div className="flex items-center gap-3 rounded-xl border border-line p-3.5">
            <span className="flex size-10 items-center justify-center rounded-lg bg-surface-2"><Landmark className="size-5 text-ink-2" /></span>
            <div><p className="text-sm font-medium text-ink">{partner.bank.bankName}</p><p className="text-xs text-ink-3">{partner.bank.accountNumberMasked} · {partner.bank.ifscCode}</p></div>
          </div>
          <p className="text-xs text-ink-3">Reaches your bank in 1 to 2 working days.</p>
        </div>
      )}
    </Modal>
  );
}

export default function Earnings() {
  const [data, setData] = useState(null);
  const [wd, setWd] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('txns');
  const [metric, setMetric] = useState('earnings');
  const [open, setOpen] = useState(false);
  const load = async () => {
    try { const [f, w] = await Promise.all([api('/finance'), api('/withdrawals')]); setData(f); setWd(w.withdrawals); setError(null); } catch (e) { setError(e); }
  };
  useEffect(() => { load(); }, []);
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const { wallet, summary } = data;
  const canWithdraw = wallet.balance >= wallet.minimumWithdrawal;
  return (
    <div>
      <PageHeader title="Earnings & Wallet" subtitle={`Every delivered order credits your wallet with the order value less ${data.commissionPercent}% commission.`} />
      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <div className="relative overflow-hidden rounded-2xl bg-brand p-6 text-on-brand shadow-card">
          <div className="bg-grid pointer-events-none absolute inset-0 opacity-20" />
          <div className="relative">
            <div className="flex items-center gap-2 text-sm opacity-90"><Wallet className="size-4" />Wallet balance</div>
            <p className="mt-2 font-display text-4xl font-extrabold tnum">{inr2(wallet.balance)}</p>
            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-white/12 p-3"><p className="text-xs opacity-80">On the way to bank</p><p className="mt-0.5 font-semibold tnum">{inr2(wallet.pendingWithdrawal)}</p></div>
              <div className="rounded-xl bg-white/12 p-3"><p className="text-xs opacity-80">Lifetime earnings</p><p className="mt-0.5 font-semibold tnum">{inr(wallet.lifetimeEarnings)}</p></div>
            </div>
            <Button className="mt-5 w-full !bg-white !text-brand-text hover:!bg-white/90" icon={Banknote} disabled={!canWithdraw} onClick={() => setOpen(true)}>Withdraw to bank</Button>
            <p className="mt-2 text-center text-xs opacity-80">{canWithdraw ? `Payout cycle: ${data.payoutCycle}` : `You can withdraw from ${inr(wallet.minimumWithdrawal)}.`}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <Stat label="Today" value={inr(summary.today.earnings)} sub={`${summary.today.delivered} delivered orders`} />
          <Stat label="Yesterday" value={inr(summary.yesterday.earnings)} sub={`${summary.yesterday.delivered} delivered orders`} tone="info" />
          <Stat label="Last 7 days" value={inr(summary.last7Days.earnings)} sub={`Sales ${inr(summary.last7Days.sales)}`} tone="warning" />
          <Stat label="This month" value={inr(summary.thisMonth.earnings)} sub={`Commission ${inr(summary.thisMonth.commission)}`} tone="success" />
        </div>
      </div>
      <Card className="mt-5">
        <CardHeader icon={CalendarClock} title="Last 30 days" subtitle="Across all your outlets" action={<Segmented size="sm" value={metric} onChange={setMetric} options={[{ value: 'earnings', label: 'Earnings' }, { value: 'sales', label: 'Sales' }, { value: 'orders', label: 'Orders' }]} />} />
        <TrendChart data={data.daily} money={metric !== 'orders'} xFormatter={dateShort} series={[{ key: metric, name: titleCase(metric), color: 'var(--chart-1)' }]} />
      </Card>
      <Tabs className="mb-4 mt-6" value={tab} onChange={setTab} tabs={[{ value: 'txns', label: 'Wallet history' }, { value: 'wd', label: 'Withdrawals', count: wd.length }]} />
      <Card padded={false}>
        {tab === 'txns' ? (
          <Table rows={data.transactions} empty={<Empty icon={Wallet} title="No wallet activity yet">Delivered orders and withdrawals show up here.</Empty>}
            columns={[
              { key: 't', label: '', className: 'w-12', render: t => <span className={cx('flex size-8 items-center justify-center rounded-lg', t.type === 'credit' ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>{t.type === 'credit' ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}</span> },
              { key: 'what', label: 'Entry', render: t => <div><p className="font-medium text-ink">{REASON[t.reason]}</p><p className="text-xs text-ink-3">{t.note}</p></div> },
              { key: 'when', label: 'Date', render: t => dateTime(t.createdAt) },
              { key: 'amt', label: 'Amount', align: 'right', render: t => <span className={cx('font-semibold tnum', t.type === 'credit' ? 'text-success' : 'text-ink')}>{t.type === 'credit' ? '+' : '−'}{inr2(t.amount)}</span> },
              { key: 'bal', label: 'Balance', align: 'right', render: t => <span className="tnum text-ink-2">{t.balanceAfter != null ? inr2(t.balanceAfter) : '—'}</span> },
            ]} />
        ) : (
          <Table rows={wd} empty={<Empty icon={Banknote} title="No withdrawals yet">Withdraw from your wallet once you have {inr(wallet.minimumWithdrawal)}.</Empty>}
            columns={[
              { key: 'ref', label: 'Reference', render: w => <span className="font-mono text-[13px] text-ink">{w.reference}</span> },
              { key: 'when', label: 'Requested', render: w => dateTime(w.requestedAt) },
              { key: 'bank', label: 'To', render: w => `${w.bank?.bankName || ''} •••• ${w.bank?.accountLast4 || ''}` },
              { key: 'status', label: 'Status', render: w => <Badge tone={W_STATUS[w.status][1]} dot>{W_STATUS[w.status][0]}</Badge> },
              { key: 'amt', label: 'Amount', align: 'right', render: w => <span className="font-semibold tnum">{inr2(w.amount)}</span> },
            ]} />
        )}
      </Card>
      <WithdrawModal open={open} onClose={() => setOpen(false)} data={data} onDone={() => { setOpen(false); load(); }} />
    </div>
  );
}
