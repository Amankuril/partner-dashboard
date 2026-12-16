import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell, CheckCheck, CreditCard, LifeBuoy, Megaphone, ShoppingBag, Star, Trash2, User, UtensilsCrossed } from 'lucide-react';
import { api } from '../../api/client';
import { useLatest } from '../../hooks/useLatest';
import { dateTime, timeAgo } from '../../lib/format';
import { Button, Card, ConfirmDialog, Empty, ErrorState, IconButton, PageHeader, PageLoader, Segmented, cx } from '../../components/ui';

const CAT = {
  order: [ShoppingBag, 'bg-info-soft text-info'], payment: [CreditCard, 'bg-success-soft text-success'], review: [Star, 'bg-warning-soft text-warning'],
  menu: [UtensilsCrossed, 'bg-brand-soft text-brand-text'], offer: [Megaphone, 'bg-brand-soft text-brand-text'], support: [LifeBuoy, 'bg-info-soft text-info'],
  account: [User, 'bg-surface-3 text-ink-2'], system: [Bell, 'bg-surface-3 text-ink-2'],
};
const counts = () => window.dispatchEvent(new Event('pd:counts'));

export default function Notifications() {
  const nav = useNavigate();
  const [cat, setCat] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [clear, setClear] = useState(false);
  const latest = useLatest();
  const load = async () => {
    const current = latest();
    try { const d = await api(`/notifications?limit=100&category=${cat}${unreadOnly ? '&unread=true' : ''}`); if (current()) { setData(d); setError(null); } } catch (e) { if (current()) setError(e); }
  };
  useEffect(() => { load(); }, [cat, unreadOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const call = async (path, method) => { try { await api(path, { method }); await load(); counts(); } catch (e) { toast.error(e.message); } };
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Notifications" subtitle={data.unreadCount ? `${data.unreadCount} unread` : 'You are all caught up.'}
        actions={<>
          <Button variant="secondary" icon={CheckCheck} disabled={!data.unreadCount} onClick={() => call('/notifications/read-all', 'PATCH')}>Mark all read</Button>
          <Button variant="ghost" icon={Trash2} disabled={!data.items.length} onClick={() => setClear(true)}>Clear all</Button>
        </>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={cat} onChange={setCat} options={[{ value: 'all', label: 'All' }, { value: 'order', label: 'Orders' }, { value: 'payment', label: 'Payments' }, { value: 'review', label: 'Reviews' }, { value: 'support', label: 'Support' }, { value: 'account', label: 'Account' }, { value: 'system', label: 'Updates' }]} />
        <label className="flex items-center gap-2 text-sm text-ink-2"><input type="checkbox" className="size-4 accent-[var(--brand)]" checked={unreadOnly} onChange={e => setUnreadOnly(e.target.checked)} />Unread only</label>
      </div>
      <Card padded={false}>
        {!data.items.length ? <Empty icon={Bell} title="No notifications">Updates about orders, payments and your account will show here.</Empty> : (
          <ul className="divide-y divide-line">
            {data.items.map(n => {
              const [Icon, tone] = CAT[n.category] || CAT.system;
              return (
                <li key={n._id} className={cx('group flex items-start gap-4 px-5 py-4', !n.isRead && 'bg-brand-soft/40')}>
                  <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl', tone)}><Icon className="size-[18px]" /></span>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={async () => { if (!n.isRead) await call(`/notifications/${n._id}/read`, 'PATCH'); if (n.link) nav(n.link); }}>
                    <p className="flex items-center gap-2 text-sm font-semibold text-ink">{n.title}{!n.isRead && <span className="size-2 rounded-full bg-brand" />}</p>
                    {n.message && <p className="mt-0.5 text-sm text-ink-2">{n.message}</p>}
                    <p className="mt-1 text-xs text-ink-3" title={dateTime(n.createdAt)}>{timeAgo(n.createdAt)}</p>
                  </button>
                  <span className="flex gap-1 reveal-on-hover opacity-0 transition-opacity group-hover:opacity-100">
                    {!n.isRead && <IconButton size="sm" icon={CheckCheck} label="Mark read" onClick={() => call(`/notifications/${n._id}/read`, 'PATCH')} />}
                    <IconButton size="sm" icon={Trash2} label="Delete" onClick={() => call(`/notifications/${n._id}`, 'DELETE')} />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <ConfirmDialog open={clear} onClose={() => setClear(false)} title="Clear all notifications?" message="This removes every notification. It cannot be undone." confirmLabel="Clear all"
        onConfirm={async () => { await api('/notifications', { method: 'DELETE' }); toast.success('Cleared'); load(); counts(); }} />
    </div>
  );
}
