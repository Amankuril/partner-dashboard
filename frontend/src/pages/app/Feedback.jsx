import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { MessageSquareHeart, Send, Star } from 'lucide-react';
import { api } from '../../api/client';
import { date, titleCase } from '../../lib/format';
import { Button, Card, CardHeader, Chip, Empty, Field, Label, PageHeader, cx } from '../../components/ui';
import { Stars } from './Reviews';

const WORDS = ['', 'Very poor', 'Poor', 'Okay', 'Good', 'Excellent'];
const CATS = ['general', 'dashboard', 'orders', 'payments', 'support', 'feature request'];

/** Tell the platform how the partner experience is going. */
export default function Feedback() {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [category, setCategory] = useState('general');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);
  const load = () => api('/feedback').then(d => setHistory(d.feedback)).catch(() => {});
  useEffect(() => { load(); }, []);
  const submit = async () => {
    setBusy(true);
    try { await api('/feedback', { method: 'POST', body: { rating, category, comment } }); toast.success('Thank you for the feedback!'); setRating(0); setComment(''); load(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const shown = hover || rating;
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Share Feedback" subtitle="Tell us what works and what does not. We read every message." />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card className="p-7">
          <p className="text-center text-sm font-medium text-ink-3">How is your experience as a partner?</p>
          <div className="mt-4 flex justify-center gap-2" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map(i => (
              <button key={i} type="button" aria-label={`${i} stars`} onMouseEnter={() => setHover(i)} onClick={() => setRating(i)} className="rounded-lg p-1 transition-transform hover:scale-110">
                <Star className={cx('size-10', i <= shown ? 'fill-amber-400 text-amber-400' : 'text-line-strong')} />
              </button>
            ))}
          </div>
          <p className="mt-2 h-5 text-center text-sm font-semibold text-ink">{WORDS[shown]}</p>
          <div className="mt-6"><Label>About</Label><div className="flex flex-wrap gap-1.5">{CATS.map(c => <Chip key={c} on={category === c} onClick={() => setCategory(c)}>{titleCase(c)}</Chip>)}</div></div>
          <Field className="mt-5" label="Anything to add?" hint="Optional" multiline rows={5} value={comment} onChange={setComment} placeholder="What should we improve? What do you like?" />
          <div className="mt-5 flex justify-end"><Button icon={Send} loading={busy} disabled={!rating} onClick={submit}>Send feedback</Button></div>
        </Card>
        <Card className="self-start">
          <CardHeader title="What you sent" icon={MessageSquareHeart} />
          {!history.length ? <Empty className="py-6" icon={MessageSquareHeart} title="Nothing yet">Your feedback will be listed here.</Empty> : (
            <ul className="space-y-3">{history.map(f => (
              <li key={f._id} className="rounded-xl border border-line p-3">
                <div className="flex items-center justify-between"><Stars value={f.rating} size="size-3.5" /><span className="text-[11px] text-ink-3">{date(f.createdAt)}</span></div>
                <p className="mt-1 text-xs font-medium text-ink-3">{titleCase(f.category)}</p>
                {f.comment && <p className="mt-1 line-clamp-3 text-sm text-ink-2">{f.comment}</p>}
              </li>
            ))}</ul>
          )}
        </Card>
      </div>
    </div>
  );
}
