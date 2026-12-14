import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Gift, Percent, Receipt, Truck, Wallet } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { inr } from '../../lib/format';
import { Card, ErrorState, PageHeader, PageLoader } from '../../components/ui';

/** Commission, payouts, taxes and other terms for this partner type. */
export default function Rules() {
  const { partner } = useAuth();
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  const load = async () => { try { setR(await api('/rules')); setError(null); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, []);
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!r) return <PageLoader />;
  const blocks = [
    { icon: Percent, title: 'Commission', big: `${r.commission.percent}%`, text: r.commission.note },
    { icon: Wallet, title: 'Payouts', big: r.payouts.cycle, text: `${r.payouts.note} Minimum withdrawal: ${inr(r.payouts.minimumWithdrawal)}.` },
    { icon: Receipt, title: 'Taxes', big: `${r.tax.tdsPercent}% TDS`, text: r.tax.note },
    { icon: Truck, title: 'Delivery', big: `Free above ${inr(r.delivery.freeDeliveryAbove)}`, text: r.delivery.note },
    { icon: Ban, title: 'Cancellations', big: 'Keep them low', text: r.cancellation.note },
    { icon: Gift, title: 'Referrals', big: `${inr(r.referral.rewardPerApproval)} each`, text: `${r.referral.note} Up to ${r.referral.limit} referrals.` },
  ];
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Commission & Payout Rules" subtitle={`The terms for ${partner.type === 'grocery' ? 'grocery stores' : 'restaurants'} on the platform.`} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {blocks.map(b => (
          <Card key={b.title} className="flex flex-col">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand-text"><b.icon className="size-5" /></span>
            <p className="mt-4 text-sm font-medium text-ink-3">{b.title}</p>
            <p className="font-display text-xl font-bold text-ink">{b.big}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">{b.text}</p>
          </Card>
        ))}
      </div>
      {r.bulk?.enabled && <Card className="mt-4 text-sm text-ink-2">Bulk pricing: you can give up to <span className="font-semibold text-ink">{r.bulk.maxDiscountPercent}%</span> off for larger quantities on any product.</Card>}
      <p className="mt-6 text-sm text-ink-3">Read the full <Link className="font-medium text-brand-text hover:underline" to="/policies/commission-policy">commission policy</Link> and <Link className="font-medium text-brand-text hover:underline" to="/policies/partner-terms">partner terms</Link>.</p>
    </div>
  );
}
