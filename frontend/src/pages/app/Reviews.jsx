import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MessageCircleReply, Star } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useLatest } from '../../hooks/useLatest';
import { useVocab } from '../../lib/vocab';
import { date } from '../../lib/format';
import { Avatar, Badge, Button, Card, Empty, ErrorState, Field, PageHeader, PageLoader, Progress, Segmented, cx } from '../../components/ui';

export const Stars = ({ value, size = 'size-4' }) => (
  <span className="inline-flex">{[1, 2, 3, 4, 5].map(i => <Star key={i} className={cx(size, i <= value ? 'fill-amber-400 text-amber-400' : 'text-line-strong')} />)}</span>
);

/** What customers say, with the owner's public reply. */
export default function Reviews() {
  const v = useVocab();
  const { outlets } = useAuth();
  const [scope, setScope] = useState('this');
  const [params] = useSearchParams();
  const [filter, setFilter] = useState(params.get('replied') === 'no' ? 'unreplied' : 'all');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [replying, setReplying] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const latest = useLatest();
  const load = async () => {
    const current = latest();
    try {
      const qs = new URLSearchParams({ ...(scope === 'all' ? { outlet: 'all' } : {}), ...(filter === 'unreplied' ? { replied: 'no' } : /^\d$/.test(filter) ? { stars: filter } : {}) });
      const d = await api(`/reviews?${qs}`);
      if (current()) { setData(d); setError(null); }
    } catch (e) { if (current()) setError(e); }
  };
  useEffect(() => { load(); }, [scope, filter]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!data) return <PageLoader />;
  const s = data.summary;
  const reply = async id => {
    setBusy(true);
    try { await api(`/reviews/${id}/reply`, { method: 'POST', body: { reply: text } }); toast.success('Reply posted'); setReplying(null); setText(''); load(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHeader title="Ratings & Reviews" subtitle="Thank happy customers and answer unhappy ones. Replies are public."
        actions={outlets.length > 1 && <Segmented value={scope} onChange={setScope} options={[{ value: 'this', label: `This ${v.outlet}` }, { value: 'all', label: `All ${v.outlets}` }]} />} />
      <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
        <Card className="self-start">
          <div className="text-center">
            <p className="font-display text-5xl font-extrabold text-ink">{s.totalRatings ? s.rating.toFixed(1) : '—'}</p>
            <div className="mt-2"><Stars value={Math.round(s.rating)} size="size-5" /></div>
            <p className="mt-1 text-sm text-ink-3">{s.totalRatings} rating{s.totalRatings === 1 ? '' : 's'}</p>
          </div>
          <div className="mt-5 space-y-2">
            {[5, 4, 3, 2, 1].map(n => (
              <button key={n} type="button" onClick={() => setFilter(String(n))} className="flex w-full items-center gap-2 text-xs">
                <span className="w-6 text-ink-2">{n}★</span>
                <Progress value={s.totalRatings ? (s.breakdown[n] / s.totalRatings) * 100 : 0} tone={n >= 4 ? 'success' : n === 3 ? 'warning' : 'danger'} />
                <span className="w-8 text-right text-ink-3 tnum">{s.breakdown[n]}</span>
              </button>
            ))}
          </div>
          <div className="mt-5 rounded-xl bg-surface-2 p-3 text-center"><p className="text-xs text-ink-3">Reply rate</p><p className="font-display text-xl font-bold text-ink">{s.replyRate}%</p></div>
        </Card>
        <div>
          <Segmented className="mb-4" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'unreplied', label: 'Not replied' }, { value: '5', label: '5★' }, { value: '4', label: '4★' }, { value: '3', label: '3★' }, { value: '2', label: '2★' }, { value: '1', label: '1★' }]} />
          {!data.reviews.length ? (
            <Card><Empty icon={Star} title={filter === 'all' ? 'No reviews yet' : 'No reviews match'}>{filter === 'all' ? 'Customers rate their order after delivery. Their ratings and comments will appear here.' : 'Try another filter.'}</Empty></Card>
          ) : (
            <div className="space-y-3">
              {data.reviews.map(r => (
                <Card key={r.id}>
                  <div className="flex items-start gap-3">
                    <Avatar name={r.customerName} size={38} rounded="rounded-full" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-ink">{r.customerName}</p><Stars value={r.rating} size="size-3.5" /><span className="text-xs text-ink-3">{date(r.createdAt)} · {r.orderId}</span></div>
                      {r.comment ? <p className="mt-1.5 text-sm text-ink-2">{r.comment}</p> : <p className="mt-1.5 text-sm italic text-ink-3">No comment</p>}
                      {r.items?.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{r.items.slice(0, 4).map(i => <Badge key={i}>{i}</Badge>)}</div>}
                      {r.reply ? (
                        <div className="mt-3 rounded-xl border-l-2 border-brand bg-surface-2 px-3.5 py-2.5"><p className="text-xs font-semibold text-brand-text">Your reply · {date(r.repliedAt)}</p><p className="mt-0.5 text-sm text-ink-2">{r.reply}</p></div>
                      ) : replying === r.id ? (
                        <div className="mt-3 space-y-2">
                          <Field multiline rows={2} autoFocus value={text} onChange={setText} placeholder={r.rating >= 4 ? 'Thank you! We are glad you enjoyed…' : 'We are sorry about this. We have…'} />
                          <div className="flex gap-2"><Button size="sm" loading={busy} disabled={text.trim().length < 2} onClick={() => reply(r.id)}>Post reply</Button><Button size="sm" variant="ghost" onClick={() => setReplying(null)}>Cancel</Button></div>
                        </div>
                      ) : <Button className="mt-3" size="sm" variant="secondary" icon={MessageCircleReply} onClick={() => { setReplying(r.id); setText(''); }}>Reply</Button>}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
